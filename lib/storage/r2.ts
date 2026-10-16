import "server-only";
import {
  DeleteObjectCommand,
  CopyObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { Readable } from "node:stream";
import { getR2Environment } from "@/lib/config/r2";
import { readValidatedAudioDuration } from "@/lib/storage/audio-duration";

type R2ClientCache = { client: S3Client | null; fingerprint: string | null };
const globalR2 = globalThis as typeof globalThis & { r2ClientCache?: R2ClientCache };
const cache = globalR2.r2ClientCache ??= { client: null, fingerprint: null };

function getClient() {
  const config = getR2Environment();
  const fingerprint = `${config.accountId}:${config.endpoint}:${config.bucketName}:${config.accessKeyId}`;
  if (!cache.client || cache.fingerprint !== fingerprint) {
    cache.client?.destroy();
    cache.client = new S3Client({
      region: "auto",
      endpoint: config.endpoint,
      credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey },
    });
    cache.fingerprint = fingerprint;
  }
  return { client: cache.client, bucket: config.bucketName };
}

export async function createPrivateAudioUploadUrl(input: {
  key: string;
  contentType: string;
  contentLength: number;
}) {
  const { client, bucket } = getClient();
  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: input.key,
    ContentType: input.contentType,
    ContentLength: input.contentLength,
  });
  return getSignedUrl(client, command, { expiresIn: 600 });
}

export async function createPrivateEvidenceUploadUrl(input: {
  key: string;
  contentType: string;
  contentLength: number;
}) {
  return createPrivateAudioUploadUrl(input);
}

export async function createPrivateAudioReadUrl(key: string, expiresIn = 60) {
  const { client, bucket } = getClient();
  return getSignedUrl(client, new GetObjectCommand({ Bucket: bucket, Key: key }), { expiresIn });
}

/** The stored content type of an object (for example "audio/mpeg"), or null when it cannot be read. */
export async function readPrivateObjectContentType(key: string) {
  const { client, bucket } = getClient();
  const head = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key })).catch(() => null);
  return head?.ContentType ?? null;
}

/** A short-lived link that makes the browser save the audio as a file named `filename`. */
export async function createAudioDownloadUrl(key: string, filename: string, expiresIn = 300) {
  const { client, bucket } = getClient();
  const ascii = filename.replace(/[^\x20-\x7E]/g, "").replace(/["\\]/g, "").trim() || "audio";
  const disposition = `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(filename)}`;
  return getSignedUrl(client, new GetObjectCommand({ Bucket: bucket, Key: key, ResponseContentDisposition: disposition }), { expiresIn });
}

export async function createPrivateEvidenceReadUrl(key: string, expiresIn = 60) {
  const { client, bucket } = getClient();
  return getSignedUrl(client, new GetObjectCommand({ Bucket: bucket, Key: key, ResponseContentDisposition: "attachment" }), { expiresIn });
}

export async function copyPrivateAudioObject(sourceKey: string, destinationKey: string) {
  const { client, bucket } = getClient();
  const encodedSource = sourceKey.split("/").map(encodeURIComponent).join("/");
  await client.send(new CopyObjectCommand({
    Bucket: bucket,
    Key: destinationKey,
    CopySource: `/${encodeURIComponent(bucket)}/${encodedSource}`,
  }));
}

export async function deletePrivateAudioObject(key: string) {
  const { client, bucket } = getClient();
  await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
}

/** Reads a private object into memory, refusing objects larger than `maxBytes`. */
export async function readPrivateObjectBytes(key: string, maxBytes: number) {
  const { client, bucket } = getClient();
  const head = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
  const size = head.ContentLength ?? 0;
  if (size > maxBytes) return { tooLarge: true as const, size, contentType: head.ContentType ?? "application/octet-stream" };
  const response = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
  if (!response.Body) throw new Error("Stored object could not be read.");
  return { tooLarge: false as const, size, contentType: head.ContentType ?? "application/octet-stream", bytes: await response.Body.transformToByteArray() };
}

export async function copyPrivateEvidenceObject(sourceKey: string, destinationKey: string) {
  return copyPrivateAudioObject(sourceKey, destinationKey);
}

export async function deletePrivateEvidenceObject(key: string) {
  return deletePrivateAudioObject(key);
}

export class UploadedAudioIntegrityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UploadedAudioIntegrityError";
  }
}

export class UploadedEvidenceIntegrityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UploadedEvidenceIntegrityError";
  }
}

export class UploadedArtworkIntegrityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UploadedArtworkIntegrityError";
  }
}

export async function verifyPrivateArtworkUpload(input: {
  key: string;
  contentType: string;
  contentLength: number;
  signatureCheck: (bytes: Uint8Array) => boolean;
}) {
  const { client, bucket } = getClient();
  const head = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: input.key }));
  if (head.ContentLength !== input.contentLength || head.ContentType !== input.contentType) {
    await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: input.key })).catch(() => undefined);
    throw new UploadedArtworkIntegrityError("Uploaded artwork metadata does not match the submission.");
  }
  const response = await client.send(new GetObjectCommand({ Bucket: bucket, Key: input.key, Range: "bytes=0-31" }));
  if (!response.Body) throw new UploadedArtworkIntegrityError("Uploaded artwork could not be read.");
  const signature = await response.Body.transformToByteArray();
  if (!input.signatureCheck(signature)) {
    await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: input.key })).catch(() => undefined);
    throw new UploadedArtworkIntegrityError("The uploaded artwork does not match a supported image format.");
  }
}

export async function verifyPrivateEvidenceUpload(input: {
  key: string;
  contentType: string;
  contentLength: number;
  signatureCheck: (bytes: Uint8Array) => boolean;
}) {
  const { client, bucket } = getClient();
  const head = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: input.key }));
  if (head.ContentLength !== input.contentLength || head.ContentType !== input.contentType) {
    await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: input.key })).catch(() => undefined);
    throw new UploadedEvidenceIntegrityError("Uploaded evidence metadata does not match the report.");
  }
  const response = await client.send(new GetObjectCommand({ Bucket: bucket, Key: input.key, Range: "bytes=0-31" }));
  if (!response.Body) throw new UploadedEvidenceIntegrityError("Uploaded evidence could not be read.");
  const signature = await response.Body.transformToByteArray();
  if (!input.signatureCheck(signature)) {
    await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: input.key })).catch(() => undefined);
    throw new UploadedEvidenceIntegrityError("The uploaded evidence does not match a supported file format.");
  }
}

export async function verifyPrivateAudioUpload(input: {
  key: string;
  contentType: string;
  contentLength: number;
  signatureCheck: (bytes: Uint8Array) => boolean;
}): Promise<number> {
  const { client, bucket } = getClient();
  const head = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: input.key }));
  if (head.ContentLength !== input.contentLength || head.ContentType !== input.contentType) {
    throw new UploadedAudioIntegrityError("Uploaded file metadata does not match the submission.");
  }

  const response = await client.send(new GetObjectCommand({ Bucket: bucket, Key: input.key, Range: "bytes=0-31" }));
  if (!response.Body) throw new UploadedAudioIntegrityError("Uploaded audio could not be read.");
  const signature = await response.Body.transformToByteArray();
  if (!input.signatureCheck(signature)) {
    await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: input.key })).catch(() => undefined);
    throw new UploadedAudioIntegrityError("The uploaded file does not match a supported audio format.");
  }

  const audio = await client.send(new GetObjectCommand({ Bucket: bucket, Key: input.key }));
  if (!audio.Body) throw new UploadedAudioIntegrityError("Uploaded audio could not be read.");
  const stream = Readable.fromWeb(
    audio.Body.transformToWebStream() as unknown as import("node:stream/web").ReadableStream<Uint8Array>,
  );
  try {
    return await readValidatedAudioDuration({
      stream,
      contentType: input.contentType,
      contentLength: input.contentLength,
    });
  } catch {
    stream.destroy();
    await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: input.key })).catch(() => undefined);
    throw new UploadedAudioIntegrityError("The uploaded file is not valid audio or its duration is outside the allowed range.");
  }
}
