import "server-only";

import { connectToDatabase } from "@/lib/db/connect";
import { UserModel, type OAuthAccountRecord, type UserRole } from "@/models/user";
import { z } from "zod";

export type OAuthProviderId = OAuthAccountRecord["provider"];

export interface VerifiedOAuthIdentity {
  provider: OAuthProviderId;
  providerAccountId: string;
  email: string;
  name: string;
}

export interface OAuthSessionUser {
  id: string;
  role: UserRole;
  sessionVersion: number;
}

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function getText(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function normalizeEmail(value: unknown) {
  const email = getText(value).toLowerCase();
  return email.length <= 254 && z.email().safeParse(email).success ? email : null;
}

export async function getVerifiedOAuthIdentity(input: {
  provider: OAuthProviderId;
  providerAccountId?: string;
  accessToken?: string | null;
  profile?: unknown;
}): Promise<VerifiedOAuthIdentity | null> {
  const providerAccountId = getText(input.providerAccountId);
  const profile = record(input.profile);
  if (!providerAccountId || !profile) return null;

  let email: string | null = null;
  if (input.provider === "google") {
    const verified = profile.email_verified === true || profile.email_verified === "true";
    if (verified) email = normalizeEmail(profile.email);
  } else if (input.provider === "github" && input.accessToken) {
    try {
      const response = await fetch("https://api.github.com/user/emails", {
        headers: {
          Accept: "application/vnd.github+json",
          Authorization: `Bearer ${input.accessToken}`,
          "X-GitHub-Api-Version": "2022-11-28",
        },
        cache: "no-store",
        signal: AbortSignal.timeout(5_000),
      });
      if (!response.ok) return null;
      const addresses: unknown = await response.json();
      if (!Array.isArray(addresses)) return null;
      const verifiedAddresses = addresses
        .map(record)
        .filter((address): address is Record<string, unknown> => address?.verified === true)
        .map((address) => ({ address, email: normalizeEmail(address.email) }))
        .filter((entry): entry is { address: Record<string, unknown>; email: string } => Boolean(entry.email));
      email = verifiedAddresses.find(({ address }) => address.primary === true)?.email
        ?? verifiedAddresses[0]?.email
        ?? null;
    } catch {
      return null;
    }
  }

  if (!email) return null;
  const name = getText(profile.name) || getText(profile.login) || email.split("@")[0];
  return { provider: input.provider, providerAccountId, email, name: name.slice(0, 100) };
}

type OAuthAccountOwner = { status: string; emailVerifiedAt?: Date | null; _id: unknown; role: UserRole; sessionVersion?: number };

function userCanSignIn(user: OAuthAccountOwner | null): user is OAuthAccountOwner {
  return Boolean(user && user.status === "ACTIVE" && user.emailVerifiedAt);
}

function toSessionUser(user: { _id: unknown; role: UserRole; sessionVersion?: number }): OAuthSessionUser {
  return {
    id: String(user._id),
    role: user.role,
    sessionVersion: typeof user.sessionVersion === "number" ? user.sessionVersion : 0,
  };
}

async function findOAuthUser(provider: OAuthProviderId, providerAccountId: string) {
  return UserModel.findOne({ "oauthAccounts.provider": provider, "oauthAccounts.providerAccountId": providerAccountId })
    .select("email name role status sessionVersion emailVerifiedAt")
    .exec();
}

export async function connectVerifiedOAuthAccount(identity: VerifiedOAuthIdentity): Promise<OAuthSessionUser | null> {
  await connectToDatabase();
  const oauthAccount: OAuthAccountRecord = {
    provider: identity.provider,
    providerAccountId: identity.providerAccountId,
  };
  const now = new Date();

  try {
    let user = await findOAuthUser(identity.provider, identity.providerAccountId);
    if (!user) {
      user = await UserModel.findOne({ email: identity.email }).select("email name role status sessionVersion emailVerifiedAt").exec();
      if (user) {
        if (user.status !== "ACTIVE") return null;
        await UserModel.updateOne({ _id: user._id, status: "ACTIVE" }, {
          $set: { emailVerifiedAt: user.emailVerifiedAt ?? now },
          $addToSet: { oauthAccounts: oauthAccount },
          $unset: { verificationTokenHash: 1, verificationCodeHash: 1, verificationExpiresAt: 1 },
        });
        user = await findOAuthUser(identity.provider, identity.providerAccountId);
      } else {
        await UserModel.create({
          email: identity.email,
          name: identity.name,
          role: "USER",
          status: "ACTIVE",
          sessionVersion: 0,
          emailVerifiedAt: now,
          oauthAccounts: [oauthAccount],
        });
        user = await findOAuthUser(identity.provider, identity.providerAccountId);
      }
    }

    return userCanSignIn(user) ? toSessionUser(user) : null;
  } catch (error) {
    if (typeof error !== "object" || error === null || !("code" in error) || error.code !== 11000) return null;

    // Concurrent first sign-ins can race on the unique email or provider-account index.
    try {
      let user = await findOAuthUser(identity.provider, identity.providerAccountId);
      if (!user) {
        const emailOwner = await UserModel.findOne({ email: identity.email })
          .select("email name role status sessionVersion emailVerifiedAt")
          .exec();
        if (!emailOwner || emailOwner.status !== "ACTIVE") return null;
        await UserModel.updateOne({ _id: emailOwner._id, status: "ACTIVE" }, {
          $set: { emailVerifiedAt: emailOwner.emailVerifiedAt ?? now },
          $addToSet: { oauthAccounts: oauthAccount },
          $unset: { verificationTokenHash: 1, verificationCodeHash: 1, verificationExpiresAt: 1 },
        });
        user = await findOAuthUser(identity.provider, identity.providerAccountId);
      }
      return userCanSignIn(user) ? toSessionUser(user) : null;
    } catch {
      return null;
    }
  }
}
