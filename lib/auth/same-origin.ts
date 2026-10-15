export function isSameOriginRequest(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    const expectedOrigin = process.env.AUTH_URL
      ? new URL(process.env.AUTH_URL).origin
      : new URL(request.url).origin;
    return new URL(origin).origin === expectedOrigin;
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
