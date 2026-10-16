import type { CreatorProfileInput } from "@/lib/validation/creator";
import { sameSupport, type CreatorSupport } from "@/lib/creator/support";

export interface ExistingCreatorProfileDetails {
  status: "PENDING" | "VERIFIED" | "SUSPENDED";
  displayName: string;
  biography?: string;
  websiteUrl?: string;
  socialLinks?: string[];
  support?: CreatorSupport | null;
}

export function verifiedProfileNeedsReview(current: ExistingCreatorProfileDetails | null, next: CreatorProfileInput): boolean {
  if (current?.status !== "VERIFIED") return false;
  return current.displayName !== next.displayName
    || (current.biography ?? "") !== (next.biography ?? "")
    || (current.websiteUrl ?? "") !== (next.websiteUrl ?? "")
    || (current.socialLinks ?? []).join("\n") !== next.socialLinks.join("\n")
    // Donation links send money elsewhere, so any change is checked again before it is public.
    || !sameSupport(current.support, next.support ?? null);
}
