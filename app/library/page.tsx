import { connection } from "next/server";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { logoutAction } from "@/app/library/actions";
import { CreatePlaylistForm } from "@/app/library/create-playlist-form";
import { SavedTrackList } from "@/app/library/saved-track-list";
import { SavedCatalogCollection } from "@/app/library/saved-catalog-collection";
import { LibraryCollectionNavigation } from "@/app/library/collection-navigation";
import { listFavoriteTracks, listFollowedArtists, listPlaylists, listSavedAlbums } from "@/lib/library/service";
import { hasPermission } from "@/lib/auth/permissions";

export const metadata = { title: "Your library", robots: { index: false, follow: false } };

async function LibraryContent() {
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const [playlists, favorites, savedAlbums, followedArtists] = await Promise.all([
    listPlaylists(session.user.id, 1, 8),
    listFavoriteTracks(session.user.id, 1, 12),
    listSavedAlbums(session.user.id, 1, 12),
    listFollowedArtists(session.user.id, 1, 12),
  ]);

  return (
    <main className="subpage library-page page-width">
      <div className="section-kicker"><span>YOUR SPACE</span><span className="kicker-line" /> PRIVATE TO YOU</div>
      <div className="library-welcome">
        <p className="eyebrow"><span className="eyebrow-dot" /> Signed in as {session.user.email}</p>
        <h1>Your library<br /><em>in one place.</em></h1>
        <p className="subpage-lede">Your private collection is ready. Create playlists and keep your saved tracks close as the catalog grows.</p>
        <div className="library-actions">
          <Link className="button button-dark" href="/explore">Explore the collection <span aria-hidden="true">→</span></Link>
          <Link className="button button-outline" href="/history">Listening history <span aria-hidden="true">↗</span></Link>
          <Link className="button button-outline" href="/notifications">Notifications <span aria-hidden="true">↗</span></Link>
          <Link className="button button-outline" href="/settings">Account settings <span aria-hidden="true">↗</span></Link>
          <Link className="button button-outline" href="/upload">Submit a nasheed <span aria-hidden="true">↗</span></Link>
          {hasPermission(session.user.role, "submission:review") && <Link className="button button-outline" href="/admin/submissions">Review submissions <span aria-hidden="true">↗</span></Link>}
          {hasPermission(session.user.role, "users:manage") && <Link className="button button-outline" href="/admin/users">Manage users <span aria-hidden="true">↗</span></Link>}
        </div>
      </div>
      <LibraryCollectionNavigation current="overview" />
      <section className="library-section" aria-labelledby="saved-tracks-heading">
        <div className="library-section-heading"><div><p className="eyebrow">YOUR COLLECTION</p><h2 id="saved-tracks-heading">Saved tracks</h2></div><span>{favorites.total} saved</span></div>
        {favorites.items.length ? <SavedTrackList initialTracks={favorites.items} /> : <p className="library-empty">Saved tracks will appear here when the public catalog is available.</p>}
        {favorites.total > favorites.items.length && <Link className="library-collection-more" href="/library/liked">View all liked tracks <span aria-hidden="true">→</span></Link>}
      </section>
      <SavedCatalogCollection entity="albums" initialCount={savedAlbums.total} viewAllHref="/library/albums" initialItems={savedAlbums.items.map((item: { album: { id: string; title: string; slug: string; artist: { name: string } } }) => ({ id: item.album.id, title: item.album.title, href: `/albums/${item.album.slug}`, meta: item.album.artist.name }))} />
      <SavedCatalogCollection entity="artists" initialCount={followedArtists.total} viewAllHref="/library/artists" initialItems={followedArtists.items.map((item: { artist: { id: string; name: string; slug: string } }) => ({ id: item.artist.id, title: item.artist.name, href: `/artists/${item.artist.slug}`, meta: "Artist" }))} />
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
        {playlists.total > playlists.items.length && <Link className="library-collection-more" href="/library/playlists">View all playlists <span aria-hidden="true">→</span></Link>}
      </section>
      <form action={logoutAction} className="library-signout"><button className="text-link dark-link logout-button" type="submit">Sign out <span aria-hidden="true">↗</span></button></form>
    </main>
  );
}

function LibraryLoading() {
  return (
    <main className="subpage library-page page-width" aria-busy="true">
      <div className="section-kicker"><span>YOUR SPACE</span><span className="kicker-line" /> PRIVATE TO YOU</div>
      <div className="library-welcome">
        <p className="eyebrow"><span className="eyebrow-dot" /> Checking your session</p>
        <h1>Your library<br /><em>starts here.</em></h1>
        <p className="subpage-lede">Loading your private space…</p>
      </div>
    </main>
  );
}

export const instant = false;

export default function LibraryPage() {
  return (
    <Suspense fallback={<LibraryLoading />}>
      <LibraryContent />
    </Suspense>
  );
}
