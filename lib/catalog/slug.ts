/** Accept URL-encoded callers as well as Next's already-decoded route params.
 * Keep the original spelling for legacy NFKD slugs; never turn input into regex.
 */
export function slugCandidates(value: string): string[] {
  let decoded = value;
  try { decoded = decodeURIComponent(value); } catch { /* Malformed escapes simply do not match. */ }
  return [...new Set([value, decoded, decoded.normalize("NFC"), decoded.normalize("NFKD")])];
}
