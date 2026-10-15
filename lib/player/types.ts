export interface PlayerTrack {
  id: string;
  slug: string;
  title: string;
  primaryArtist: { name: string; slug: string };
  language: string;
  durationSeconds: number;
  artworkUrl?: string | null;
  offlineAllowed?: boolean;
}

export type RepeatMode = "off" | "all" | "one";
