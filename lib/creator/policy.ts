import type { CreatorProfileInput } from "@/lib/validation/creator";

export interface ExistingCreatorProfileDetails {
  status: "PENDING" | "VERIFIED" | "SUSPENDED";
  displayName: string;
  biography?: string;
  websiteUrl?: string;
  socialLinks?: string[];
}

export function verifiedProfileNeedsReview(current: ExistingCreatorProfileDetails | null, next: CreatorProfileInput): boolean {
  if (current?.status !== "VERIFIED") return false;
  return current.displayName !== next.displayName
    || (current.biography ?? "") !== (next.biography ?? "")
    || (current.websiteUrl ?? "") !== (next.websiteUrl ?? "")
    || (current.socialLinks ?? []).join("\n") !== next.socialLinks.join("\n");
}
