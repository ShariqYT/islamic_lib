import { connection } from "next/server";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { CollectionPagination } from "@/app/library/collection-pagination";
import { CreatePlaylistForm } from "@/app/library/create-playlist-form";
import { LibraryCollectionNavigation } from "@/app/library/collection-navigation";
import { listPlaylists } from "@/lib/library/service";
import { libraryPageSchema } from "@/lib/validation/library";

export const metadata = { title: "Your playlists", robots: { index: false, follow: false } };

async function LibraryPlaylistsContent({ searchParams }: { searchParams: Promise<{ page?: string | string[] }> }) {
  const params = await searchParams;
  const rawPage = Array.isArray(params.page) ? params.page[0] : params.page;
  const parsedPage = libraryPageSchema.shape.page.safeParse(rawPage);
  const page = parsedPage.success ? parsedPage.data : 1;
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=%2Flibrary%2Fplaylists");
  const playlists = await listPlaylists(session.user.id, page, 24);
  if (page > Math.max(playlists.pages, 1)) redirect(`/library/playlists?page=${Math.max(playlists.pages, 1)}`);

  return (
    <main className="subpage library-page page-width">
      <div className="section-kicker"><span>YOUR SPACE</span><span className="kicker-line" /> PRIVATE TO YOU</div>
      <div className="library-welcome">
        <p className="eyebrow"><span className="eyebrow-dot" /> Signed in as {session.user.email}</p>
        <h1>Your playlists<br /><em>your own order.</em></h1>
        <p className="subpage-lede">Create private playlists or share a public or unlisted mix. You can change visibility and reorder tracks from each playlist page.</p>
      </div>
      <LibraryCollectionNavigation current="playlists" />
      <section className="library-section" aria-labelledby="playlists-heading">
        <div className="library-section-heading"><div><p className="eyebrow">MADE BY YOU</p><h2 id="playlists-heading">Your playlists</h2></div><span>{playlists.total} {playlists.total === 1 ? "playlist" : "playlists"}</span></div>
        <CreatePlaylistForm />
        {playlists.items.length ? (
          <ul className="playlist-list">
            {playlists.items.map((playlist) => (
              <li key={playlist.id}><span className="playlist-symbol" aria-hidden="true">▤</span><Link className="track-title" href={`/library/playlists/${playlist.id}`}>{playlist.title}</Link><span className="track-meta">{playlist.trackCount} tracks · {playlist.visibility.toLowerCase()}</span></li>
            ))}
          </ul>
        ) : <p className="library-empty">Your playlists are private by default. Create one above to get started.</p>}
        <CollectionPagination href="/library/playlists" page={page} pages={playlists.pages} label="Playlists" />
      </section>
    </main>
  );
}

export const instant = false;

export default function LibraryPlaylistsPage({ searchParams }: { searchParams: Promise<{ page?: string | string[] }> }) {
  return <Suspense fallback={<main className="subpage library-page page-width" aria-busy="true"><p className="subpage-lede">Loading your playlists…</p></main>}><LibraryPlaylistsContent searchParams={searchParams} /></Suspense>;
}
