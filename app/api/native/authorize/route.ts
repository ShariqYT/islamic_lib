import { auth } from "@/auth";
import { consumeAuthAttempt } from "@/lib/auth/rate-limit";
import {
  createNativeAuthorizationCode,
  NativeAuthError,
} from "@/lib/native-auth/service";
import {
  isValidPkceChallenge,
  nativeClientId,
  nativeRedirectUri,
} from "@/lib/native-auth/pkce";

const noStore = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
};

/** Starts a first-party authorization-code + PKCE flow for the installed IslamicLib Player. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const clientId = url.searchParams.get("client_id") ?? "";
  const responseType = url.searchParams.get("response_type") ?? "";
  const redirectUri = url.searchParams.get("redirect_uri") ?? "";
  const state = url.searchParams.get("state") ?? "";
  const challenge = url.searchParams.get("code_challenge") ?? "";
  const method = url.searchParams.get("code_challenge_method") ?? "";
  if (
    clientId !== nativeClientId ||
    responseType !== "code" ||
    redirectUri !== nativeRedirectUri ||
    !/^[A-Za-z0-9_-]{32,128}$/.test(state) ||
    method !== "S256" ||
    !isValidPkceChallenge(challenge)
  ) {
    return Response.json(
      { error: "Invalid native authorization request." },
      { status: 400, headers: noStore },
    );
  }

  const session = await auth();
  if (!session?.user?.id) {
    const callbackUrl = `${url.pathname}${url.search}`;
    const login = new URL("/login", url.origin);
    login.searchParams.set("callbackUrl", callbackUrl);
    return Response.redirect(login, 303);
  }

  try {
    const allowed = await consumeAuthAttempt({
      purpose: "native-auth",
      email: session.user.id,
      request,
      limit: 20,
      windowSeconds: 15 * 60,
    });
    if (!allowed)
      return Response.json(
        { error: "Too many native sign-in attempts. Wait and try again." },
        { status: 429, headers: noStore },
      );
    const code = await createNativeAuthorizationCode({
      userId: session.user.id,
      codeChallenge: challenge,
      redirectUri,
    });
    const callback = new URL(redirectUri);
    callback.searchParams.set("code", code);
    callback.searchParams.set("state", state);
    return Response.redirect(callback, 303);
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
