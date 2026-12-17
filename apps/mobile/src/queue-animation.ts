/** Keep a visual identity for each queued occurrence while its object moves. */
export function createQueueKeys<T extends object>() {
  const identities = new WeakMap<T, number>();
  let nextId = 0;
  return (items: T[]): string[] => {
    const occurrences = new Map<number, number>();
    return items.map((item) => {
      let id = identities.get(item);
      if (id === undefined) { id = nextId++; identities.set(item, id); }
      const occurrence = occurrences.get(id) ?? 0;
      occurrences.set(id, occurrence + 1);
      return `${id}-${occurrence}`;
    });
  };
}
