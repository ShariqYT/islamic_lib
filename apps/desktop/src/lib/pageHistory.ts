/** In-app history for hardware back/forward buttons; bounded to avoid unbounded growth. */
export function createPageHistory<T>(initial: T, limit = 80) {
  let entries = [initial];
  let index = 0;
  return {
    record(value: T) {
      if (entries[index] === value) return;
      entries = [...entries.slice(0, index + 1), value].slice(-limit);
      index = entries.length - 1;
    },
    move(direction: -1 | 1): T | undefined {
      const next = index + direction;
      if (next < 0 || next >= entries.length) return undefined;
      index = next;
      return entries[index];
    },
  };
}
