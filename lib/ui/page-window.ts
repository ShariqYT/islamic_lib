/**
 * Page numbers to show in a pagination bar: always the first and last page, the current page with
 * `radius` neighbours on each side, and "gap" markers where pages are skipped.
 */
export function pageWindow(page: number, pages: number, radius = 1): Array<number | "gap"> {
  const total = Math.max(1, Math.floor(pages));
  const current = Math.min(Math.max(1, Math.floor(page)), total);
  if (total <= radius * 2 + 5) return Array.from({ length: total }, (_, index) => index + 1);
  const start = Math.max(2, current - radius);
  const end = Math.min(total - 1, current + radius);
  const items: Array<number | "gap"> = [1];
  if (start > 2) items.push(start === 3 ? 2 : "gap");
  for (let value = start; value <= end; value += 1) items.push(value);
  if (end < total - 1) items.push(end === total - 2 ? total - 1 : "gap");
  items.push(total);
  return items;
}

/** Reads a 1-based `?page=` value from search params, falling back to 1 for anything invalid. */
export function parsePageParam(value?: string | string[] | null, max = 10_000): number {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw || !/^\d{1,6}$/.test(raw.trim())) return 1;
  const page = Number(raw.trim());
  return page >= 1 ? Math.min(page, max) : 1;
}
