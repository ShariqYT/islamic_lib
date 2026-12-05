import { z } from "zod";
import { consumeAuthAttempt } from "@/lib/auth/rate-limit";
import {
  NativeAuthError,
  exchangeNativeAuthorizationCode,
  refreshNativeSession,
} from "@/lib/native-auth/service";
import {
  hashOpaqueToken,
  isValidPkceVerifier,
  nativeRedirectUri,
} from "@/lib/native-auth/pkce";

const noStore = { "Cache-Control": "no-store", Pragma: "no-cache" };
const tokenRequestSchema = z.discriminatedUnion("grant_type", [
  z.object({
    grant_type: z.literal("authorization_code"),
    code: z.string().min(32).max(128),
    code_verifier: z.string().min(43).max(128),
    redirect_uri: z.literal(nativeRedirectUri),
    device_name: z.string().trim().max(80).optional(),
  }),
  z.object({
    grant_type: z.literal("refresh_token"),
    refresh_token: z.string().min(32).max(128),
  }),
]);

export async function POST(request: Request) {
  const raw = await request.json().catch(() => null);
  const parsed = tokenRequestSchema.safeParse(raw);
  if (!parsed.success)
    return Response.json(
      { error: "Invalid token request." },
      { status: 400, headers: noStore },
    );
  if (
    parsed.data.grant_type === "authorization_code" &&
    !isValidPkceVerifier(parsed.data.code_verifier)
  ) {
    return Response.json(
      { error: "Invalid PKCE verifier." },
      { status: 400, headers: noStore },
    );
  }

  try {
    const identifier =
      parsed.data.grant_type === "authorization_code"
        ? `code:${hashOpaqueToken(parsed.data.code)}`
        : `refresh:${hashOpaqueToken(parsed.data.refresh_token)}`;
    const allowed = await consumeAuthAttempt({
      purpose: "native-auth",
      email: identifier,
      request,
      limit: 12,
      windowSeconds: 15 * 60,
    });
    if (!allowed)
      return Response.json(
        { error: "Too many token requests. Try again later." },
        { status: 429, headers: noStore },
      );

    const tokens =
      parsed.data.grant_type === "authorization_code"
        ? await exchangeNativeAuthorizationCode({
            code: parsed.data.code,
            codeVerifier: parsed.data.code_verifier,
            redirectUri: parsed.data.redirect_uri,
            deviceName: parsed.data.device_name,
          })
        : await refreshNativeSession(parsed.data.refresh_token);
    return Response.json(tokens, { headers: noStore });
  } catch (error) {
    const status = error instanceof NativeAuthError ? error.status : 503;
    return Response.json(
      {
        error:
          error instanceof NativeAuthError
            ? error.message
            : "Native sign-in is temporarily unavailable.",
      },
      { status, headers: noStore },
    );
  }
}
