import { connection } from "next/server";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { CollectionPagination } from "@/app/library/collection-pagination";
import { LibraryCollectionNavigation } from "@/app/library/collection-navigation";
import { SavedCatalogCollection } from "@/app/library/saved-catalog-collection";
import { listFollowedArtists, listSavedAlbums } from "@/lib/library/service";
import { libraryPageSchema } from "@/lib/validation/library";

type Entity = "albums" | "artists";
type SearchParams = Promise<{ page?: string | string[] }>;

export async function SavedCatalogPage({ entity, searchParams }: { entity: Entity; searchParams: SearchParams }) {
  const params = await searchParams;
  const rawPage = Array.isArray(params.page) ? params.page[0] : params.page;
  const parsedPage = libraryPageSchema.shape.page.safeParse(rawPage);
  const page = parsedPage.success ? parsedPage.data : 1;
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect(`/login?callbackUrl=%2Flibrary%2F${entity}`);

  const collection = entity === "albums"
    ? await listSavedAlbums(session.user.id, page, 24)
    : await listFollowedArtists(session.user.id, page, 24);
  if (page > Math.max(collection.pages, 1)) redirect(`/library/${entity}?page=${Math.max(collection.pages, 1)}`);

  const items = entity === "albums"
    ? collection.items.map((item: { album: { id: string; title: string; slug: string; artist: { name: string } } }) => ({
      id: item.album.id,
      title: item.album.title,
      href: `/albums/${item.album.slug}`,
      meta: item.album.artist.name,
    }))
    : collection.items.map((item: { artist: { id: string; name: string; slug: string } }) => ({
      id: item.artist.id,
      title: item.artist.name,
      href: `/artists/${item.artist.slug}`,
      meta: "Artist",
    }));

  return (
    <main className="subpage library-page page-width">
      <div className="section-kicker"><span>YOUR SPACE</span><span className="kicker-line" /> PRIVATE TO YOU</div>
      <div className="library-welcome">
        <p className="eyebrow"><span className="eyebrow-dot" /> Signed in as {session.user.email}</p>
        <h1>{entity === "albums" ? <>Albums you<br /><em>keep close.</em></> : <>Voices you<br /><em>follow.</em></>}</h1>
        <p className="subpage-lede">{entity === "albums" ? "Albums you save stay here, with links back to their published releases." : "Followed artists stay together here, with a direct path to their published catalog."}</p>
      </div>
      <LibraryCollectionNavigation current={entity} />
      <SavedCatalogCollection entity={entity} initialCount={collection.total} initialItems={items} />
      <CollectionPagination href={`/library/${entity}`} page={page} pages={collection.pages} label={entity === "albums" ? "Saved albums" : "Followed artists"} />
    </main>
  );
}
