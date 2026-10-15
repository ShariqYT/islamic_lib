export type CopyrightReportStatus = "OPEN" | "IN_REVIEW" | "TAKEDOWN" | "REJECTED" | "RESOLVED";
export type CopyrightReportAction = "start" | "takedown" | "reject" | "resolve";

export type CopyrightTransitionResult =
  | { ok: true; status: CopyrightReportStatus; resolutionNote?: string }
  | { ok: false; reason: "INVALID_TRANSITION" | "NOTE_REQUIRED" | "TRACK_REQUIRED" };

export function transitionCopyrightReport(input: {
  from: CopyrightReportStatus;
  action: CopyrightReportAction;
  resolutionNote?: string;
  hasTrack: boolean;
}): CopyrightTransitionResult {
  if (input.from === "OPEN" && input.action === "start") {
    return { ok: true, status: "IN_REVIEW" };
  }
  if (input.from !== "IN_REVIEW" || input.action === "start") {
    return { ok: false, reason: "INVALID_TRANSITION" };
  }
  if (input.action === "takedown" && !input.hasTrack) {
    return { ok: false, reason: "TRACK_REQUIRED" };
  }
  const note = input.resolutionNote?.trim();
  if (!note || note.length < 10) {
    return { ok: false, reason: "NOTE_REQUIRED" };
  }
  return {
    ok: true,
    status: input.action === "takedown" ? "TAKEDOWN" : input.action === "reject" ? "REJECTED" : "RESOLVED",
    resolutionNote: note,
  };
}
