import { PageLoading } from "@/app/ui/page-loading";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { DatabaseConfigurationError } from "@/lib/config/env";
import { getRecommendations } from "@/lib/recommendations/service";
import { CatalogArtwork } from "@/app/catalog/catalog-artwork";
import { TrackActions } from "@/app/explore/track-actions";

export const metadata = {
  title: "For you",
  description: "Discover published nasheeds picked from your library and listening history.",
  robots: { index: false, follow: false },
};

async function RecommendationsContent() {
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=%2Frecommendations");

  let recommendations: Awaited<ReturnType<typeof getRecommendations>> = [];
  let unconfigured = false;
  let unavailable = false;
  try {
    recommendations = await getRecommendations(session.user.id);
  } catch (error) {
    unconfigured = error instanceof DatabaseConfigurationError;
    unavailable = !unconfigured;
  }

  return (
    <main className="subpage page-width discovery-page">
      <div className="section-kicker"><span>DISCOVER</span><span className="kicker-line" /> SELECTED FOR YOU</div>
      <div className="subpage-heading">
        <p className="eyebrow"><span className="eyebrow-dot" /> Your listening, thoughtfully considered</p>
        <h1>A little closer<br /><em>to your taste.</em></h1>
        <p className="subpage-lede">Picks use your recent plays, saved tracks, followed artists, and shared listening trends. Your listening history stays private.</p>
      </div>
      {unavailable || unconfigured ? <section className="catalog-empty">
        <span className="empty-label">{unconfigured ? "CATALOG IN SETUP" : "A MOMENT, PLEASE"}</span>
        <h2>{unconfigured ? "Your picks are being connected." : "Recommendations are temporarily unavailable."}</h2>
        <p>{unconfigured ? "Your picks will appear when the catalog database is configured." : "Please try again in a little while."}</p>
      </section> : recommendations.length ? <section className="catalog-track-list" aria-label="Recommended recordings">
        {recommendations.map(({ track, reason }, index) => <article className="catalog-track" key={track.id}>
          <span className="catalog-track-index" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
          <CatalogArtwork src={track.artworkUrl} title={track.title} className="catalog-track-artwork" />
          <div className="catalog-track-info">
            <h2><Link href={`/tracks/${track.slug}`}>{track.title}</Link></h2>
            <p><Link href={`/artists/${track.primaryArtist.slug}`}>{track.primaryArtist.name}</Link> · {track.language}</p>
            <p className="track-meta">{reason}</p>
          </div>
          <span className="track-meta">{Math.floor(track.durationSeconds / 60)}:{String(track.durationSeconds % 60).padStart(2, "0")}</span>
          <TrackActions track={track} />
        </article>)}
      </section> : <section className="catalog-empty">
        <span className="empty-label">A NEW LISTENING PATH</span>
        <h2>Your next favorite<br />is waiting.</h2>
        <p>As you listen, save tracks, and follow artists, this page will find more recordings to explore. Recommendations refresh from the current public catalog.</p>
        <Link className="text-link dark-link" href="/explore">Explore published recordings <span aria-hidden="true">→</span></Link>
      </section>}
    </main>
  );
}

function Loading() {
  return <PageLoading variant="workspace" label="Preparing your workspace" />;
}

export const instant = false;

export default function RecommendationsPage() {
  return <Suspense fallback={<Loading />}><RecommendationsContent /></Suspense>;
}
