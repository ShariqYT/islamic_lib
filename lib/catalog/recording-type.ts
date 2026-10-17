/** Broad content labels for devotional recordings in the public catalog. */
export const recordingTypeValues = ["NASHEED", "NAAT"] as const;
export type RecordingType = (typeof recordingTypeValues)[number];

export const recordingTypeDetails: Record<RecordingType, { label: string; param: string }> = {
  NASHEED: { label: "Nasheed", param: "nasheed" },
  NAAT: { label: "Naat", param: "naat" },
};

export function isRecordingType(value: unknown): value is RecordingType {
  return typeof value === "string" && (recordingTypeValues as readonly string[]).includes(value);
}

/** Maps the friendly Explore URL value (`?type=naat`) to a stored recording type. */
export function recordingTypeFromParam(value?: string | null): RecordingType | undefined {
  if (!value) return undefined;
  const lower = value.toLowerCase();
  return recordingTypeValues.find((type) => recordingTypeDetails[type].param === lower || type.toLowerCase() === lower);
}
