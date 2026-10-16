"use client";

import type { PlayerTrack } from "@/lib/player/types";
import { CopyLinkButton, PlayAllButton } from "@/app/ui/collection-actions";

export function CreatorActions({ name, tracks }: { name: string; tracks: PlayerTrack[] }) {
  return (
    <div className="creator-hero-actions">
      <PlayAllButton tracks={tracks} context={`by ${name}`} />
      <CopyLinkButton label="Copy profile link" copiedMessage="Profile link copied" />
    </div>
  );
}
