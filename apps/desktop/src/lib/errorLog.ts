/**
 * Rolling in-memory log of recent runtime errors — attached to problem
 * reports so a "the app broke" message arrives with the details that
 * actually caused it. Never persisted, never leaves the device except
 * as part of an explicit user-submitted report.
 */
type LoggedError = { at: number; message: string; source?: string };

const MAX = 8;
const recent: LoggedError[] = [];
let installed = false;

function push(message: string, source?: string) {
  recent.push({ at: Date.now(), message: String(message).slice(0, 240), source });
  if (recent.length > MAX) recent.shift();
}

export function installErrorLog() {
  if (installed || typeof window === "undefined") return;
  installed = true;
  window.addEventListener("error", (event) => {
    push(
      event.message || "Unknown script error",
      event.filename ? `${event.filename.split("/").pop()}:${event.lineno ?? "?"}` : "window",
    );
  });
  window.addEventListener("unhandledrejection", (event) => {
    const reason = (event as PromiseRejectionEvent).reason as unknown;
    push(
      reason instanceof Error ? reason.message : String(reason ?? "Unhandled promise rejection"),
      "promise",
    );
  });
}

export function getRecentErrors(): readonly LoggedError[] {
  return recent;
}

export function formatRecentErrors(): string {
  if (!recent.length) return "none captured";
  return recent
    .map((e) => `· ${new Date(e.at).toLocaleTimeString()} ${e.source ? `[${e.source}] ` : ""}${e.message}`)
    .join("\n");
}
