import { PageLoading } from "@/app/ui/page-loading";
import { Suspense } from "react";
import { SavedCatalogPage } from "@/app/[lang]/library/saved-catalog-page";

export const metadata = { title: "Followed artists", robots: { index: false, follow: false } };

export default function FollowedArtistsPage({ searchParams }: { searchParams: Promise<{ page?: string | string[] }> }) {
  return <Suspense fallback={<PageLoading variant="workspace" label="Preparing your collection" />}><SavedCatalogPage entity="artists" searchParams={searchParams} /></Suspense>;
}
