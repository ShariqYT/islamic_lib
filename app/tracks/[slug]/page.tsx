import { PageLoading } from "@/app/ui/page-loading";
import Link from "next/link";
import { cache, Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { io } from "next/cache";
import { Flag, Languages, Music2 } from "lucide-react";
import { TrackActions } from "@/app/explore/track-actions";
import { CatalogArtwork } from "@/app/catalog/catalog-artwork";
import { SyncedLyrics } from "@/app/tracks/synced-lyrics";
import { languageTag } from "@/lib/i18n/language";
import { formatDuration } from "@/app/catalog/catalog-track-list";
import { CollectionHero, SectionHeader } from "@/app/ui/collection-card";
import { TrackShareButton } from "@/app/tracks/track-share-button";
import { getPublishedTrackBySlug } from "@/lib/catalog/service";
import { getTrackCreatorSupport } from "@/lib/creator/service";
import { SadaqahJar } from "@/app/creators/sadaqah-jar";
import { SupportCreatorButton } from "@/app/creators/support-dialog";
import { TrackSoundTags } from "@/app/catalog/track-sound-tags";

const getTrack = cache((slug: string) => getPublishedTrackBySlug(slug));

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  await io();
  const track = await getTrack(slug);
  if (!track) return { title: "Track not found" };
  return {
    title: track.title,
    alternates: { canonical: `/tracks/${encodeURIComponent(track.slug)}` },
    description: track.description?.slice(0, 160) || `${track.title} by ${track.primaryArtist.name}. Listen to this reviewed ${track.language} nasheed.`,
    openGraph: {
      type: "website",
      siteName: "NasheedLibrary",
      title: `${track.title} | NasheedLibrary`,
      description: track.description?.slice(0, 160) || `A published recording by ${track.primaryArtist.name}.`,
    },
  };
}

async function TrackContent({ params }: Props) {
  const { slug } = await params;
  await io();
  const track = await getTrack(slug);
  if (!track) notFound();

  const lyrics = track.lyrics;
  const hasSyncedLyrics = Boolean(lyrics && lyrics.lines.length > 0);
  const creatorSupport = await getTrackCreatorSupport(track.id).catch(() => null);

  return (
    <main className="subpage page-width catalog-detail-page collection-page track-detail-page">
      <div className="section-kicker"><span>RECORDING</span><span className="kicker-line" /> APPROVED FOR LISTENING</div>
      <CollectionHero
        id="track-title"
        cover={<CatalogArtwork src={track.artworkUrl} title={track.title} className="collection-cover collection-cover-lg track-hero-art" />}
        badge={<span className="ui-badge"><Music2 size={13} aria-hidden="true" /> {track.language} nasheed</span>}
        title={track.title}
        titleLang={languageTag(track.language)}
        byline={<>
          {track.transliteration ? <span className="track-hero-transliteration" dir="auto">{track.transliteration}</span> : null}
          <span>by <Link href={`/artists/${track.primaryArtist.slug}`}>{track.primaryArtist.name}</Link>{track.album ? <> · from <Link href={`/albums/${track.album.slug}`}>{track.album.title}</Link></> : null}</span>
        </>}
        description={track.description || undefined}
        stats={[
          { label: "Length", value: formatDuration(track.durationSeconds) },
          { label: "Released", value: track.releaseDate ? new Date(track.releaseDate).toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }) : "—" },
          { label: "Language", value: track.language },
          ...(lyrics ? [{ label: "Lyrics", value: hasSyncedLyrics ? "Synced" : "Included" }] : []),
        ]}
        actions={<>
          <TrackActions track={track} showLabel />
          {creatorSupport ? <SupportCreatorButton name={creatorSupport.displayName}><SadaqahJar name={creatorSupport.displayName} support={creatorSupport.support} headingId="track-support-title" /></SupportCreatorButton> : null}
          <TrackShareButton track={{ slug: track.slug, title: track.title, transliteration: track.transliteration ?? "", artist: track.primaryArtist.name, language: track.language, firstLine: track.lyrics?.lines?.[0] ? { text: track.lyrics.lines[0].text, translation: track.lyrics.lines[0].translation } : null }} />
        </>}
      >
        <TrackSoundTags instrumentation={track.instrumentation} moods={track.moods} />
        {track.credits ? <p className="track-hero-credits"><strong>Credits</strong> {track.credits}</p> : null}
        <Link className="track-hero-report" href={`/copyright/report?track=${encodeURIComponent(track.id)}`}><Flag size={13} aria-hidden="true" /> Report a rights concern with this recording</Link>
      </CollectionHero>
      {lyrics ? (
        <section className="track-section lyrics-section" aria-labelledby="lyrics-title">
          <SectionHeader
            id="lyrics-title"
            title="Words"
            description={hasSyncedLyrics ? "Lines follow the recording as it plays. Select a line to jump to it." : "The words of this nasheed, with a translation where one is available."}
            aside={<span className="ui-badge library-section-count"><Languages size={12} aria-hidden="true" /> {lyrics.language}{lyrics.translationLanguage ? ` · ${lyrics.translationLanguage}` : ""}</span>}
          />
          <div className="ui-card lyrics-card">
            {!hasSyncedLyrics && (lyrics.unsyncedText || lyrics.unsyncedTranslation) ? (
              <div className="lyrics-columns">
                {lyrics.unsyncedText ? <div className="lyrics-column"><h3>Lyrics</h3><p className="lyrics-text script-text" dir="auto" lang={languageTag(lyrics.language)}>{lyrics.unsyncedText}</p></div> : null}
                {lyrics.unsyncedTranslation ? <div className="lyrics-column"><h3>Translation</h3><p className="lyrics-text script-text" dir="auto" lang={languageTag(lyrics.translationLanguage)}>{lyrics.unsyncedTranslation}</p></div> : null}
              </div>
            ) : null}
            {hasSyncedLyrics ? <SyncedLyrics track={track} lines={lyrics.lines} language={lyrics.language} translationLanguage={lyrics.translationLanguage} shareable /> : null}
          </div>
        </section>
      ) : null}
    </main>
  );
}

function TrackLoading() {
  return <PageLoading variant="catalog" label="Finding your next listen" />;
}

export default function TrackPage({ params }: Props) {
  return <Suspense fallback={<TrackLoading />}><TrackContent params={params} /></Suspense>;
}
