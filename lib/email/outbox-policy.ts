export const notificationEmailMaxAttempts = 5;
export const notificationEmailRetryDelaysMs = [60_000, 5 * 60_000, 15 * 60_000, 60 * 60_000] as const;

export function notificationEmailRetryDelay(attempt: number) {
  const index = Math.max(0, Math.floor(attempt) - 1);
  return notificationEmailRetryDelaysMs[Math.min(index, notificationEmailRetryDelaysMs.length - 1)];
}

export function safeEmailErrorCode(error: unknown) {
  if (typeof error === "object" && error !== null && "code" in error && typeof error.code === "string") {
    return error.code.replace(/[^A-Z0-9_-]/gi, "").slice(0, 80) || "DELIVERY_FAILED";
  }
  return "DELIVERY_FAILED";
}
