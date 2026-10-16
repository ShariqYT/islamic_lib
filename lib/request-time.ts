/**
 * Timestamp for the current server request. Server components pass it to client components so the
 * first client render can reproduce server-rendered relative times exactly.
 */
export function requestTimestamp() {
  return Date.now();
}
