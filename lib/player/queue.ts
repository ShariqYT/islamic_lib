export function getNextQueueIndex(input: {
  length: number;
  currentIndex: number;
  shuffle: boolean;
  repeat: "off" | "all" | "one";
  random?: () => number;
}): number | undefined {
  if (input.length === 0) return undefined;
  if (input.repeat === "one") return input.currentIndex;
  if (input.shuffle && input.length > 1) {
    const random = Math.min(0.999_999, Math.max(0, (input.random ?? Math.random)()));
    const candidate = Math.floor(random * (input.length - 1));
    return candidate >= input.currentIndex ? candidate + 1 : candidate;
  }
  if (input.currentIndex + 1 < input.length) return input.currentIndex + 1;
  return input.repeat === "all" ? 0 : undefined;
}

export function getPreviousQueueIndex(input: {
  length: number;
  currentIndex: number;
  repeat: "off" | "all" | "one";
}): number | undefined {
  if (input.length === 0) return undefined;
  if (input.currentIndex > 0) return input.currentIndex - 1;
  return input.repeat === "all" ? input.length - 1 : undefined;
}

export function reorderItems<T>(items: readonly T[], from: number, to: number): T[] {
  if (from < 0 || from >= items.length || to < 0 || to >= items.length || from === to) return [...items];
  const result = [...items];
  const [item] = result.splice(from, 1);
  result.splice(to, 0, item);
  return result;
}
