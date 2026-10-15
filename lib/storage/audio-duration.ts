import { parseStream } from "music-metadata";
import type { Readable } from "node:stream";

export class InvalidAudioMetadataError extends Error {
  constructor() {
    super("Audio could not be validated or does not have a supported duration.");
    this.name = "InvalidAudioMetadataError";
  }
}

export async function readValidatedAudioDuration(input: {
  stream: Readable;
  contentType: string;
  contentLength: number;
}) {
  try {
    const metadata = await parseStream(
      input.stream,
      { mimeType: input.contentType, size: input.contentLength },
      { duration: true, skipCovers: true },
    );
    const duration = metadata.format.duration;
    if (!duration || !Number.isFinite(duration) || duration <= 0 || duration > 7_200) {
      throw new InvalidAudioMetadataError();
    }
    return Math.ceil(duration);
  } catch {
    throw new InvalidAudioMetadataError();
  }
}
