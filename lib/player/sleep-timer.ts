export const sleepTimerModes = ["off", "15", "30", "45", "60", "end"] as const;
export type SleepTimerMode = (typeof sleepTimerModes)[number];

export function getSleepTimerDeadline(mode: SleepTimerMode, nowMs: number): number | null {
  if (mode === "off" || mode === "end") return null;
  return nowMs + Number(mode) * 60_000;
}

export function isSleepTimerExpired(deadline: number | null, nowMs: number) {
  return deadline !== null && nowMs >= deadline;
}
