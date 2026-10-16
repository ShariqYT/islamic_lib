import { createAudioDownloadUrl, readPrivateObjectContentType } from "@/lib/storage/r2";
import { getDownloadableTrackBySlug } from "@/lib/catalog/service";
import { AccessDeniedError, requirePermission } from "@/lib/auth/require-permission";

type RouteContext = { params: Promise<{ slug: string }> };
const noStore = { "Cache-Control": "private, no-store" };

const extensions: Record<string, string> = { "audio/mpeg": "mp3", "audio/mp4": "m4a", "audio/aac": "aac", "audio/flac": "flac", "audio/ogg": "ogg", "audio/wav": "wav", "audio/webm": "webm" };

/** Saves the audio file to the listener's device — only for signed-in listeners and only when the uploader allowed it. */
export async function GET(request: Request, context: RouteContext) {
  // `?format=json` lets the page fetch the signed link first, so failures become a message instead of a raw error page.
  const wantsJson = new URL(request.url).searchParams.get("format") === "json";
  try {
    await requirePermission("account:manage-own", request);
    const { slug } = await context.params;
    const track = await getDownloadableTrackBySlug(slug);
    if (!track) return Response.json({ error: "Downloads are not available for this recording." }, { status: 404, headers: noStore });
    const contentType = (await readPrivateObjectContentType(track.mediaObjectKey))?.split(";")[0]?.trim() ?? "";
    const extension = extensions[contentType] ?? "mp3";
    const name = `${[track.title, track.artist].filter(Boolean).join(" - ")}.${extension}`.replace(/[\\/:*?"<>|]+/g, " ").slice(0, 150);
    const url = await createAudioDownloadUrl(track.mediaObjectKey, name);
    if (wantsJson) return Response.json({ url, filename: name }, { headers: noStore });
    return Response.redirect(url, 302);
  } catch (error) {
    if (error instanceof AccessDeniedError && wantsJson) return Response.json({ error: "Sign in to download." }, { status: 401, headers: noStore });
    if (error instanceof AccessDeniedError) return Response.redirect(new URL(`/login?callbackUrl=${encodeURIComponent(new URL(request.url).pathname.replace(/\/download$/, "").replace("/api/catalog", ""))}`, request.url), 303);
    return Response.json({ error: "Downloads are temporarily unavailable." }, { status: 503, headers: noStore });
  }
}
