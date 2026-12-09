import { PageLoading } from "@/app/ui/page-loading";
import { connection } from "next/server";
import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { PlaylistEditor } from "@/app/(site)/library/playlists/[playlistId]/playlist-editor";
import { LibraryResourceError, getPlaylist } from "@/lib/library/service";
import { objectIdSchema } from "@/lib/validation/library";

export const metadata = { title: "Edit playlist", robots: { index: false, follow: false } };

type Props = { params: Promise<{ playlistId: string }> };

async function PlaylistContent({ params }: Props) {
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=%2Flibrary%2Fplaylists");
  const { playlistId } = await params;
  const id = objectIdSchema.safeParse(playlistId);
  if (!id.success) notFound();

  let playlist;
  try {
    playlist = await getPlaylist(session.user.id, id.data);
  } catch (error) {
    if (error instanceof LibraryResourceError && error.status === 404) notFound();
    throw error;
  }

  return (
    <main className="subpage page-width playlist-detail-page collection-page">
      <div className="section-kicker"><span>YOUR PLAYLIST</span><span className="kicker-line" /> YOUR LIBRARY</div>
      <Link className="ui-btn ui-btn-ghost ui-btn-sm collection-back" href="/library/playlists"><ArrowLeft size={15} aria-hidden="true" /> All playlists</Link>
      <PlaylistEditor initialPlaylist={playlist} />
    </main>
  );
}

function PlaylistLoading() {
  return <PageLoading variant="workspace" label="Preparing your workspace" />;
}

export const instant = false;

export default function PlaylistPage({ params }: Props) {
  return <Suspense fallback={<PlaylistLoading />}><PlaylistContent params={params} /></Suspense>;
}
