/** A direct upload may be withdrawn during review only by its uploader/reviewer. */
export function canCancelDirectReview(input: {
  enabled?: boolean;
  adminDirect?: boolean;
  status: string;
  reviewerId?: string | null;
  uploaderId: string;
}) {
  return input.enabled === true && input.adminDirect === true && input.status === "IN_REVIEW" && input.reviewerId === input.uploaderId;
}
