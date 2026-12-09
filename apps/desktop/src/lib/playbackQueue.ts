/** Start a fresh listening context, retaining its order and the chosen track. */
export function playbackQueue(id: string, context?: readonly string[]): string[] {
  if (!context?.includes(id)) return [id];
  return [...new Set(context)];
}
