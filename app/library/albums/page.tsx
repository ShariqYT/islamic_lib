import { Suspense } from "react";
import { SavedCatalogPage } from "@/app/library/saved-catalog-page";

export const metadata = { title: "Saved albums", robots: { index: false, follow: false } };

export default function SavedAlbumsPage({ searchParams }: { searchParams: Promise<{ page?: string | string[] }> }) {
  return <Suspense fallback={<main className="subpage library-page page-width" aria-busy="true"><p className="subpage-lede">Loading your saved albums…</p></main>}><SavedCatalogPage entity="albums" searchParams={searchParams} /></Suspense>;
}
