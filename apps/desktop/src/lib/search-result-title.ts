/** Tidy obvious filename noise for display only; keep the source title for search and metadata. */
export function searchResultTitle(title: string, filenameBased: boolean): string {
  if (!filenameBased) return title;
  const cleaned = title
    .replace(/_+/g, " ")
    .replace(/\s*[\[(]\s*(?:youtube|(?:\d{2,4})\s*k(?:bps|b\/s)?)\s*[\])]\s*$/i, "")
    .replace(/\s*[\[(]\s*(?:youtube|(?:\d{2,4})\s*k(?:bps|b\/s)?)\s*[\])]\s*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned || title;
}
