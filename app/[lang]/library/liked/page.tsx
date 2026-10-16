import { PageLoading } from "@/app/ui/page-loading";
import { connection } from "next/server";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Compass, Heart } from "lucide-react";
import { auth } from "@/auth";
import { CollectionPagination } from "@/app/[lang]/library/collection-pagination";
import { SavedTrackList } from "@/app/[lang]/library/saved-track-list";
import { PlayAllButton } from "@/app/ui/collection-actions";
import { SectionHeader } from "@/app/ui/collection-card";
import { listFavoriteTracks } from "@/lib/library/service";
import { libraryPageSchema } from "@/lib/validation/library";
import type { PlayerTrack } from "@/lib/player/types";

export const metadata = { title: "Liked tracks", robots: { index: false, follow: false } };

async function LikedTracksContent({ searchParams }: { searchParams: Promise<{ page?: string | string[] }> }) {
  const params = await searchParams;
  const rawPage = Array.isArray(params.page) ? params.page[0] : params.page;
  const parsedPage = libraryPageSchema.shape.page.safeParse(rawPage);
  const page = parsedPage.success ? parsedPage.data : 1;
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=%2Flibrary%2Fliked");
  const tracks = await listFavoriteTracks(session.user.id, page, 24);
  if (page > Math.max(tracks.pages, 1)) redirect(`/library/liked?page=${Math.max(tracks.pages, 1)}`);

  return (
    <main className="subpage library-page page-width">
      <div className="section-kicker"><span>YOUR SPACE</span><span className="kicker-line" /> PRIVATE TO YOU</div>
      <div className="library-welcome">
        <p className="eyebrow"><span className="eyebrow-dot" /> Your library</p>
        <h1>Tracks that<br /><em>stay with you.</em></h1>
        <p className="subpage-lede">Your liked tracks are private to your account. Play one now or add it to the queue for later.</p>
        <div className="library-actions">
          <PlayAllButton tracks={tracks.items.map((item: { track: PlayerTrack }) => item.track)} context="Your liked tracks" />
          <Link className="ui-btn ui-btn-secondary ui-btn-lg" href="/explore"><Compass size={16} aria-hidden="true" /> Explore the collection</Link>
        </div>
      </div>
      <section className="track-section" aria-labelledby="liked-tracks-heading">
        <SectionHeader id="liked-tracks-heading" title="Liked tracks" description="Newest first. Unlike a track to remove it from this list." aside={<span className="ui-badge library-section-count">{tracks.total} liked</span>} />
        {tracks.items.length ? <SavedTrackList key={page} initialTracks={tracks.items} offset={(page - 1) * 24} /> : (
          <div className="ui-empty library-empty-card">
            <span className="ui-empty-icon"><Heart size={24} aria-hidden="true" /></span>
            <h3>Nothing liked yet.</h3>
            <p>Choose “Save to library” from any track’s menu and it will be kept here.</p>
            <Link className="ui-btn" href="/explore">Find something to love</Link>
          </div>
        )}
        <CollectionPagination href="/library/liked" page={page} pages={tracks.pages} label="Liked tracks" />
      </section>
    </main>
  );
}

export const instant = false;

export default function LikedTracksPage({ searchParams }: { searchParams: Promise<{ page?: string | string[] }> }) {
  return <Suspense fallback={<PageLoading variant="workspace" label="Preparing your collection" />}><LikedTracksContent searchParams={searchParams} /></Suspense>;
}
