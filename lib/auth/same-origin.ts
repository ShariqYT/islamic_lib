function publicRequestHost(request: Request) {
  const forwarded = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  return (forwarded || request.headers.get("host")?.trim() || "").toLowerCase();
}

export function isSameOriginRequest(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    const originUrl = new URL(origin);
    if (process.env.AUTH_URL) return originUrl.origin === new URL(process.env.AUTH_URL).origin;
    if (originUrl.origin === new URL(request.url).origin) return true;
    // Behind a reverse proxy, or with a dev server bound to 0.0.0.0, the request URL does not carry the
    // public host the browser used. Fall back to the forwarded/Host header, as Next.js does for Server
    // Actions. Browsers cannot forge these headers on cross-site requests.
    const host = publicRequestHost(request);
    return host !== "" && originUrl.host === host;
  } catch {
    return false;
  }
}

export function sameOriginFailureResponse(request: Request) {
  if (isSameOriginRequest(request)) return null;
  return Response.json(
    { error: "Request origin could not be verified." },
    { status: 403, headers: { "Cache-Control": "no-store" } },
  );
}
