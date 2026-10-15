import { Suspense } from "react";
import { SavedCatalogPage } from "@/app/library/saved-catalog-page";

export const metadata = { title: "Followed artists", robots: { index: false, follow: false } };

export default function FollowedArtistsPage({ searchParams }: { searchParams: Promise<{ page?: string | string[] }> }) {
  return <Suspense fallback={<main className="subpage library-page page-width" aria-busy="true"><p className="subpage-lede">Loading the artists you follow…</p></main>}><SavedCatalogPage entity="artists" searchParams={searchParams} /></Suspense>;
}
