import type { RecordingType } from "@/lib/catalog/recording-type";

export interface PlayerTrack {
  id: string;
  slug: string;
  title: string;
  primaryArtist: { name: string; slug: string };
  language: string;
  recordingType?: RecordingType;
  durationSeconds: number;
  artworkUrl?: string | null;
  offlineAllowed?: boolean;
}

export type RepeatMode = "off" | "all" | "one";
