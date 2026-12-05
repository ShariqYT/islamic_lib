import "server-only";
import { Types } from "mongoose";
import { connectToDatabase } from "@/lib/db/connect";
import { UserModel } from "@/models/user";
import { NativeAuthorizationCodeModel } from "@/models/native-authorization-code";
import { NativeSessionModel } from "@/models/native-session";
import {
  hashOpaqueToken,
  nativeRedirectUri,
  pkceChallenge,
  randomOpaqueToken,
} from "@/lib/native-auth/pkce";

const authorizationCodeLifetimeMs = 2 * 60 * 1000;
const accessTokenLifetimeMs = 15 * 60 * 1000;
const refreshTokenLifetimeMs = 30 * 24 * 60 * 60 * 1000;

export class NativeAuthError extends Error {
  constructor(
    readonly status: 400 | 401 | 403,
    message: string,
  ) {
    super(message);
    this.name = "NativeAuthError";
  }
}

type NativeTokenPair = {
  token_type: "Bearer";
  access_token: string;
  expires_in: number;
  refresh_token: string;
};

function makePair() {
  return {
    accessToken: randomOpaqueToken(),
    refreshToken: randomOpaqueToken(),
  };
}

export async function createNativeAuthorizationCode(input: {
  userId: string;
  codeChallenge: string;
  redirectUri: string;
}) {
  if (input.redirectUri !== nativeRedirectUri)
    throw new NativeAuthError(400, "Unsupported native redirect URI.");
  await connectToDatabase();
  const user = await UserModel.findById(input.userId)
    .select("status sessionVersion")
    .lean();
  if (!user || user.status !== "ACTIVE") {
    throw new NativeAuthError(
      401,
      "Your IslamicLib session has expired. Sign in again.",
    );
  }
  const code = randomOpaqueToken(32);
  await NativeAuthorizationCodeModel.create({
    codeHash: hashOpaqueToken(code),
    user: new Types.ObjectId(input.userId),
    sessionVersion: user.sessionVersion ?? 0,
    codeChallenge: input.codeChallenge,
    redirectUri: input.redirectUri,
    expiresAt: new Date(Date.now() + authorizationCodeLifetimeMs),
  });
  return code;
}

export async function exchangeNativeAuthorizationCode(input: {
  code: string;
  codeVerifier: string;
  redirectUri: string;
  deviceName?: string;
}): Promise<NativeTokenPair> {
  if (input.redirectUri !== nativeRedirectUri)
    throw new NativeAuthError(400, "Unsupported native redirect URI.");
  await connectToDatabase();
  const codeHash = hashOpaqueToken(input.code);
  const record = await NativeAuthorizationCodeModel.findOne({
    codeHash,
    expiresAt: { $gt: new Date() },
  })
    .select(
      "+codeHash +codeChallenge user sessionVersion redirectUri expiresAt",
    )
    .lean();
  if (
    !record ||
    record.redirectUri !== input.redirectUri ||
    record.codeChallenge !== pkceChallenge(input.codeVerifier)
  ) {
    throw new NativeAuthError(401, "Authorization code is invalid or expired.");
  }

  const user = await UserModel.findById(record.user)
    .select("status sessionVersion")
    .lean();
  if (
    !user ||
    user.status !== "ACTIVE" ||
    (user.sessionVersion ?? 0) !== record.sessionVersion
  ) {
    await NativeAuthorizationCodeModel.deleteOne({ _id: record._id });
    throw new NativeAuthError(
      401,
      "Your IslamicLib session is no longer active. Sign in again.",
    );
  }

  // Delete only after PKCE validation; the conditional delete makes the code single-use under races.
  const consumed = await NativeAuthorizationCodeModel.findOneAndDelete({
    _id: record._id,
    codeHash,
    expiresAt: { $gt: new Date() },
  })
    .select("_id")
    .lean();
  if (!consumed)
    throw new NativeAuthError(401, "Authorization code has already been used.");

  const pair = makePair();
  const now = Date.now();
  await NativeSessionModel.create({
    user: record.user,
    sessionVersion: record.sessionVersion,
    accessTokenHash: hashOpaqueToken(pair.accessToken),
    accessExpiresAt: new Date(now + accessTokenLifetimeMs),
    refreshTokenHash: hashOpaqueToken(pair.refreshToken),
    refreshExpiresAt: new Date(now + refreshTokenLifetimeMs),
    deviceName: input.deviceName?.trim().slice(0, 80),
    lastUsedAt: new Date(now),
  });
  return {
    token_type: "Bearer",
    access_token: pair.accessToken,
    expires_in: accessTokenLifetimeMs / 1000,
    refresh_token: pair.refreshToken,
  };
}

export async function refreshNativeSession(
  refreshToken: string,
): Promise<NativeTokenPair> {
  await connectToDatabase();
  const refreshTokenHash = hashOpaqueToken(refreshToken);
  const existing = await NativeSessionModel.findOne({
    refreshTokenHash,
    refreshExpiresAt: { $gt: new Date() },
  })
    .select("+refreshTokenHash user sessionVersion deviceName")
    .lean();
  if (!existing)
    throw new NativeAuthError(
      401,
      "Refresh token is invalid or expired. Sign in again.",
    );
  const user = await UserModel.findById(existing.user)
    .select("status sessionVersion")
    .lean();
  if (
    !user ||
    user.status !== "ACTIVE" ||
    (user.sessionVersion ?? 0) !== existing.sessionVersion
  ) {
    await NativeSessionModel.deleteOne({ _id: existing._id });
    throw new NativeAuthError(
      401,
      "Your IslamicLib session has expired. Sign in again.",
    );
  }

  const removed = await NativeSessionModel.findOneAndDelete({
    _id: existing._id,
    refreshTokenHash,
  })
    .select("_id")
    .lean();
  if (!removed)
    throw new NativeAuthError(
      401,
      "Refresh token has already been rotated. Sign in again.",
    );

  const pair = makePair();
  const now = Date.now();
  await NativeSessionModel.create({
    user: existing.user,
    sessionVersion: existing.sessionVersion,
    accessTokenHash: hashOpaqueToken(pair.accessToken),
    accessExpiresAt: new Date(now + accessTokenLifetimeMs),
    refreshTokenHash: hashOpaqueToken(pair.refreshToken),
    refreshExpiresAt: new Date(now + refreshTokenLifetimeMs),
    deviceName: existing.deviceName,
    lastUsedAt: new Date(now),
  });
  return {
    token_type: "Bearer",
    access_token: pair.accessToken,
    expires_in: accessTokenLifetimeMs / 1000,
    refresh_token: pair.refreshToken,
  };
}

export async function revokeNativeSession(
  refreshToken?: string,
  accessToken?: string,
) {
  if (!refreshToken && !accessToken) return;
  await connectToDatabase();
  const filter = refreshToken
    ? { refreshTokenHash: hashOpaqueToken(refreshToken) }
    : { accessTokenHash: hashOpaqueToken(accessToken!) };
  await NativeSessionModel.deleteOne(filter);
}

export async function resolveNativeAccessToken(
  token: string,
): Promise<{
  id: string;
  role: "USER" | "CREATOR" | "MODERATOR" | "ADMIN" | "SUPER_ADMIN";
} | null> {
  await connectToDatabase();
  const now = new Date();
  const session = await NativeSessionModel.findOne({
    accessTokenHash: hashOpaqueToken(token),
    accessExpiresAt: { $gt: now },
    refreshExpiresAt: { $gt: now },
  })
    .select("user sessionVersion")
    .lean();
  if (!session) return null;
  const user = await UserModel.findById(session.user)
    .select("role status sessionVersion")
    .lean();
  if (
    !user ||
    user.status !== "ACTIVE" ||
    (user.sessionVersion ?? 0) !== session.sessionVersion
  ) {
    await NativeSessionModel.deleteOne({ _id: session._id });
    return null;
  }
  void NativeSessionModel.updateOne(
    { _id: session._id },
    { $set: { lastUsedAt: now } },
  ).catch(() => undefined);
  return { id: user._id.toString(), role: user.role };
}
