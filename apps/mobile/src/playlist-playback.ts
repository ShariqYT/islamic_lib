/** Preserve playlist order after the selected item, skipping recordings no longer on this device. */
export function playlistAfter<T extends { id: string }>(ids: string[], selectedIndex: number, available: T[]): T[] {
  const byId = new Map(available.map((item) => [item.id, item]));
  return ids.slice(selectedIndex + 1).flatMap((id) => { const item = byId.get(id); return item ? [item] : []; });
}
