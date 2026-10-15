import { connection } from "next/server";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { CollectionPagination } from "@/app/library/collection-pagination";
import { LibraryCollectionNavigation } from "@/app/library/collection-navigation";
import { SavedTrackList } from "@/app/library/saved-track-list";
import { listFavoriteTracks } from "@/lib/library/service";
import { libraryPageSchema } from "@/lib/validation/library";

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
        <p className="eyebrow"><span className="eyebrow-dot" /> Signed in as {session.user.email}</p>
        <h1>Tracks that<br /><em>stay with you.</em></h1>
        <p className="subpage-lede">Your liked tracks are private to your account. Play one now or add it to the queue for later.</p>
        <div className="library-actions"><Link className="button button-dark" href="/explore">Explore the collection <span aria-hidden="true">→</span></Link></div>
      </div>
      <LibraryCollectionNavigation current="liked" />
      <section className="library-section" aria-labelledby="liked-tracks-heading">
        <div className="library-section-heading"><div><p className="eyebrow">YOUR COLLECTION</p><h2 id="liked-tracks-heading">Liked tracks</h2></div><span>{tracks.total} saved</span></div>
        {tracks.items.length ? <SavedTrackList initialTracks={tracks.items} /> : <p className="library-empty">Like published tracks from Explore or their detail pages and they will appear here.</p>}
        <CollectionPagination href="/library/liked" page={page} pages={tracks.pages} label="Liked tracks" />
      </section>
    </main>
  );
}

export const instant = false;

export default function LikedTracksPage({ searchParams }: { searchParams: Promise<{ page?: string | string[] }> }) {
  return <Suspense fallback={<main className="subpage library-page page-width" aria-busy="true"><p className="subpage-lede">Loading your liked tracks…</p></main>}><LikedTracksContent searchParams={searchParams} /></Suspense>;
}
