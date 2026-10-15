export function canStreamPublishedTrack(input: {
  trackStatus: string;
  artistStatus: string | null;
  albumRequired: boolean;
  albumStatus: string | null;
}) {
  return input.trackStatus === "PUBLISHED" && input.artistStatus === "PUBLISHED" &&
    (!input.albumRequired || input.albumStatus === "PUBLISHED");
}
