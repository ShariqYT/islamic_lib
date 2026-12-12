import { ArrowRight as UiArrowRight } from "lucide-react";
import { PageLoading } from "@/app/ui/page-loading";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { DatabaseConfigurationError } from "@/lib/config/env";
import { getRecommendations } from "@/lib/recommendations/service";
import { ListMusic as ContextIcon } from "lucide-react";
import { TrackCard, TrackList } from "@/app/ui/track-card";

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
        <p>{unconfigured ? "Please try again in a little while." : "Please try again in a little while."}</p>
      </section> : recommendations.length ? <section className="track-section" aria-labelledby="recommendations-title">
        <header className="track-section-header">
          <div><h2 id="recommendations-title">Picked for you</h2><p>Refreshed from the current public catalog</p></div>
          <span className="ui-badge" data-tone="primary"><ContextIcon size={13} aria-hidden="true" /> {recommendations.length} picks</span>
        </header>
        <TrackList label="Recommended recordings">
          {recommendations.map(({ track, reason }, index) => <li key={track.id}>
            <TrackCard track={track} position={index + 1} note={<><ContextIcon size={12} aria-hidden="true" /><span>{reason}</span></>} />
          </li>)}
        </TrackList>
      </section> : <section className="catalog-empty">
        <span className="empty-label">A NEW LISTENING PATH</span>
        <h2>Your next favorite<br />is waiting.</h2>
        <p>As you listen, save tracks, and follow artists, this page will find more recordings to explore. Recommendations refresh from the current public catalog.</p>
        <Link className="text-link dark-link" href="/explore">Explore published recordings <UiArrowRight size={16} aria-hidden="true" /></Link>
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
