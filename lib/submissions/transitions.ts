import type { UserRole } from "@/models/user";
import type { SubmissionStatus } from "@/models/submission";
import { hasPermission } from "@/lib/auth/permissions";

export type TransitionFailure = "FORBIDDEN" | "INVALID_TRANSITION" | "REVIEW_NOTE_REQUIRED";

export type TransitionResult =
  | { ok: true; status: SubmissionStatus; reviewNote?: string }
  | { ok: false; reason: TransitionFailure };

export function canUploaderCancelSubmission(status: SubmissionStatus) {
  return status === "DRAFT" || status === "UPLOADING" || status === "PENDING";
}

const uploaderTransitions: Partial<Record<SubmissionStatus, readonly SubmissionStatus[]>> = {
  DRAFT: ["UPLOADING"],
  UPLOADING: ["DRAFT", "PENDING"],
  CHANGES_REQUESTED: ["UPLOADING"],
};

const reviewerTransitions: Partial<Record<SubmissionStatus, readonly SubmissionStatus[]>> = {
  PENDING: ["IN_REVIEW"],
  IN_REVIEW: ["APPROVED", "REJECTED", "CHANGES_REQUESTED"],
  APPROVED: ["TAKEN_DOWN"],
};

const noteRequiredStatuses: readonly SubmissionStatus[] = ["REJECTED", "CHANGES_REQUESTED", "TAKEN_DOWN"];

export function transitionSubmission(input: {
  from: SubmissionStatus;
  to: SubmissionStatus;
  actorRole: UserRole;
  isUploader: boolean;
  reviewNote?: string;
}): TransitionResult {
  const { from, to, actorRole, isUploader } = input;
  const note = input.reviewNote?.trim();
  const isUploaderTransition = uploaderTransitions[from]?.includes(to) ?? false;
  const isReviewerTransition = reviewerTransitions[from]?.includes(to) ?? false;

  if (!isUploaderTransition && !isReviewerTransition) {
    return { ok: false, reason: "INVALID_TRANSITION" };
  }

  if (isUploaderTransition && (!isUploader || !["USER", "CREATOR"].includes(actorRole))) {
    return { ok: false, reason: "FORBIDDEN" };
  }

  if (isReviewerTransition) {
    const permission = to === "TAKEN_DOWN" ? "copyright:review" : "submission:review";
    if (!hasPermission(actorRole, permission)) return { ok: false, reason: "FORBIDDEN" };
  }

  if (noteRequiredStatuses.includes(to) && (!note || note.length < 10)) {
    return { ok: false, reason: "REVIEW_NOTE_REQUIRED" };
  }

  return { ok: true, status: to, ...(note ? { reviewNote: note } : {}) };
}
