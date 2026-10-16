/**
 * Digital Asset Links for the Android app (a Trusted Web Activity built from this site — see
 * docs/MOBILE_APP.md). Configure ANDROID_TWA_PACKAGE_NAME and ANDROID_TWA_SHA256_FINGERPRINTS.
 */
export async function GET() {
  const packageName = process.env.ANDROID_TWA_PACKAGE_NAME?.trim();
  const fingerprints = (process.env.ANDROID_TWA_SHA256_FINGERPRINTS ?? "").split(",").map((value) => value.trim().toUpperCase()).filter((value) => /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(value));
  if (!packageName || !fingerprints.length) return Response.json([], { headers: { "Cache-Control": "public, max-age=300" } });
  return Response.json([{
    relation: ["delegate_permission/common.handle_all_urls"],
    target: { namespace: "android_app", package_name: packageName, sha256_cert_fingerprints: fingerprints },
  }], { headers: { "Cache-Control": "public, max-age=3600" } });
}
