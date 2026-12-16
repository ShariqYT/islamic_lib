export type DhikrCycle = { presetId: string; target: number; counts: Record<string, number>; completed: string[] };

export function completedDhikr(state: DhikrCycle, ids: string[]): string[] {
  return ids.filter((id) => state.completed.includes(id) || (state.counts[id] ?? 0) >= state.target);
}
export function nextDhikr(ids: string[], completed: string[], current: string): string | undefined {
  const start = Math.max(0, ids.indexOf(current));
  for (let i = 1; i <= ids.length; i++) {
    const id = ids[(start + i) % ids.length]!;
    if (!completed.includes(id)) return id;
  }
}
export function countDhikr(state: DhikrCycle, ids: string[]): DhikrCycle {
  const completed = completedDhikr(state, ids);
  if (completed.includes(state.presetId)) return state;
  const count = Math.min(state.target, Math.max(0, state.counts[state.presetId] ?? 0) + 1);
  const counts = { ...state.counts, [state.presetId]: count };
  if (count < state.target) return { ...state, counts, completed };
  const done = [...completed, state.presetId];
  return { ...state, counts, completed: done, presetId: nextDhikr(ids, done, state.presetId) ?? state.presetId };
}
export function changeDhikrTarget(state: DhikrCycle, ids: string[], target: number): DhikrCycle {
  const completed = completedDhikr({ ...state, target }, ids);
  return { ...state, target, completed, presetId: completed.includes(state.presetId) ? nextDhikr(ids, completed, state.presetId) ?? state.presetId : state.presetId };
}
