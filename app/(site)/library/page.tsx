import { PageLoading } from "@/app/ui/page-loading";
import { connection } from "next/server";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ArrowRight, ClipboardCheck, Compass, Heart, ListMusic as ContextIcon, Users } from "lucide-react";
import { auth } from "@/auth";
import { CreatePlaylistForm } from "@/app/(site)/library/create-playlist-form";
import { followedArtistItems, savedAlbumItems } from "@/app/(site)/library/collection-items";
import { OwnPlaylistGrid } from "@/app/(site)/library/playlist-collection";
import { SavedTrackList } from "@/app/(site)/library/saved-track-list";
import { SavedCatalogCollection } from "@/app/(site)/library/saved-catalog-collection";
import { SectionHeader } from "@/app/ui/collection-card";
import { listFavoriteTracks, listFollowedArtists, listPlaylists, listSavedAlbums } from "@/lib/library/service";
import { hasPermission } from "@/lib/auth/permissions";

export const metadata = { title: "Your library", robots: { index: false, follow: false } };

async function LibraryContent() {
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const [playlists, favorites, savedAlbums, followedArtists] = await Promise.all([
    listPlaylists(session.user.id, 1, 6),
    listFavoriteTracks(session.user.id, 1, 5),
    listSavedAlbums(session.user.id, 1, 6),
    listFollowedArtists(session.user.id, 1, 6),
  ]);
  const firstName = session.user.name?.trim().split(/\s+/u)[0];

  return (
    <main className="subpage library-page page-width">
      <div className="section-kicker"><span>YOUR SPACE</span><span className="kicker-line" /> PRIVATE TO YOU</div>
      <div className="library-welcome">
        <p className="eyebrow"><span className="eyebrow-dot" /> {firstName ? `Welcome back, ${firstName}` : "Welcome back"}</p>
        <h1>Your library<br /><em>in one place.</em></h1>
        <p className="subpage-lede">Liked tracks, playlists, saved albums, and the artists you follow, all kept private to your account.</p>
        <div className="library-actions">
          <Link className="ui-btn ui-btn-lg" href="/explore"><Compass size={16} aria-hidden="true" /> Explore the collection</Link>
          <Link className="ui-btn ui-btn-secondary ui-btn-lg" href="/recommendations"><ContextIcon size={16} aria-hidden="true" /> Picked for you</Link>
          {hasPermission(session.user.role, "submission:review") && <Link className="ui-btn ui-btn-secondary ui-btn-lg" href="/admin/submissions"><ClipboardCheck size={16} aria-hidden="true" /> Review submissions</Link>}
          {hasPermission(session.user.role, "users:manage") && <Link className="ui-btn ui-btn-secondary ui-btn-lg" href="/admin/users"><Users size={16} aria-hidden="true" /> Manage users</Link>}
        </div>
      </div>
      <section className="track-section" aria-labelledby="saved-tracks-heading">
        <SectionHeader id="saved-tracks-heading" title="Liked tracks" description="Your most recently liked recordings." aside={<span className="ui-badge library-section-count">{favorites.total} liked</span>} />
        {favorites.items.length ? <SavedTrackList initialTracks={favorites.items} /> : (
          <div className="ui-empty library-empty-card">
            <span className="ui-empty-icon"><Heart size={24} aria-hidden="true" /></span>
            <h3>Nothing liked yet.</h3>
            <p>Choose “Save to library” from any track’s menu and it will be kept here.</p>
            <Link className="ui-btn" href="/explore">Find something to love</Link>
          </div>
        )}
        {favorites.total > favorites.items.length && <Link className="library-view-all" href="/library/liked">View all {favorites.total} liked tracks <ArrowRight size={15} aria-hidden="true" /></Link>}
      </section>
      <section className="track-section" aria-labelledby="playlists-heading">
        <SectionHeader id="playlists-heading" title="Your playlists" description="Arrange recordings in your own order and share them if you like." aside={<span className="ui-badge library-section-count">{playlists.total} {playlists.total === 1 ? "playlist" : "playlists"}</span>} />
        <CreatePlaylistForm />
        <OwnPlaylistGrid playlists={playlists.items} />
        {playlists.total > playlists.items.length && <Link className="library-view-all" href="/library/playlists">View all {playlists.total} playlists <ArrowRight size={15} aria-hidden="true" /></Link>}
      </section>
      <SavedCatalogCollection entity="albums" initialCount={savedAlbums.total} viewAllHref="/library/albums" initialItems={savedAlbumItems(savedAlbums.items)} />
      <SavedCatalogCollection entity="artists" initialCount={followedArtists.total} viewAllHref="/library/artists" initialItems={followedArtistItems(followedArtists.items)} />
    </main>
  );
}

function LibraryLoading() {
  return <PageLoading variant="workspace" label="Preparing your workspace" />;
}

export const instant = false;

export default function LibraryPage() {
  return (
    <Suspense fallback={<LibraryLoading />}>
      <LibraryContent />
    </Suspense>
  );
}
