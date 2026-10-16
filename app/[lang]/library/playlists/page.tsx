import { PageLoading } from "@/app/ui/page-loading";
import { connection } from "next/server";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { CollectionPagination } from "@/app/[lang]/library/collection-pagination";
import { CreatePlaylistForm } from "@/app/[lang]/library/create-playlist-form";
import { OwnPlaylistGrid } from "@/app/[lang]/library/playlist-collection";
import { SectionHeader } from "@/app/ui/collection-card";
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
        <p className="eyebrow"><span className="eyebrow-dot" /> Your library</p>
        <h1>Your playlists<br /><em>your own order.</em></h1>
        <p className="subpage-lede">Create private playlists or share a public or unlisted mix. You can change visibility and reorder tracks from each playlist page.</p>
      </div>
      <section className="track-section" aria-labelledby="playlists-heading">
        <SectionHeader id="playlists-heading" title="Made by you" description="Open a playlist to rename it, reorder it, or change who can see it." aside={<span className="ui-badge library-section-count">{playlists.total} {playlists.total === 1 ? "playlist" : "playlists"}</span>} />
        <CreatePlaylistForm />
        <OwnPlaylistGrid playlists={playlists.items} />
        <CollectionPagination href="/library/playlists" page={page} pages={playlists.pages} label="Playlists" />
      </section>
    </main>
  );
}

export const instant = false;

export default function LibraryPlaylistsPage({ searchParams }: { searchParams: Promise<{ page?: string | string[] }> }) {
  return <Suspense fallback={<PageLoading variant="workspace" label="Preparing your collection" />}><LibraryPlaylistsContent searchParams={searchParams} /></Suspense>;
}
