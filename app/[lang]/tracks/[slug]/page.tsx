import { PageLoading } from "@/app/ui/page-loading";
import { FeedbackButton } from "@/app/ui/feedback-dialog";
import { DownloadTrackButton } from "@/app/[lang]/tracks/download-button";
import { getDictionary } from "@/lib/i18n/server";
import { fill } from "@/lib/i18n/fill";
import Link from "next/link";
import { cache, Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { io } from "next/cache";
import { Flag, Languages, Music2, PencilLine } from "lucide-react";
import { TrackActions } from "@/app/[lang]/explore/track-actions";
import { CatalogArtwork } from "@/app/catalog/catalog-artwork";
import { SyncedLyrics } from "@/app/[lang]/tracks/synced-lyrics";
import { languageTag } from "@/lib/i18n/language";
import { formatDuration } from "@/app/catalog/catalog-track-list";
import { CollectionHero, SectionHeader } from "@/app/ui/collection-card";
import { TrackShareButton } from "@/app/[lang]/tracks/track-share-button";
import { getPublishedTrackBySlug } from "@/lib/catalog/service";
import { getTrackCreatorSupport } from "@/lib/creator/service";
import { SadaqahJar } from "@/app/[lang]/creators/sadaqah-jar";
import { SupportCreatorButton } from "@/app/[lang]/creators/support-dialog";
import { TrackSoundTags } from "@/app/catalog/track-sound-tags";
import { JsonLd } from "@/app/ui/json-ld";
import { pageMetadata } from "@/lib/seo/site";
import { isLocale } from "@/lib/i18n/locales";
import { breadcrumbNode, jsonLdGraph, musicRecordingNode } from "@/lib/seo/json-ld";

const getTrack = cache((slug: string) => getPublishedTrackBySlug(slug));

type Props = { params: Promise<{ lang: string; slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, slug } = await params;
  await io();
  const track = await getTrack(slug);
  if (!track) return { title: "Track not found", robots: { index: false, follow: false } };
  const path = `/tracks/${encodeURIComponent(track.slug)}`;
  const description = track.description?.slice(0, 160) || `${track.title} by ${track.primaryArtist.name}. Listen to this reviewed ${track.language} ${track.recordingType === "NAAT" ? "naat" : "nasheed"} on IslamicLib.`;
  return {
    ...pageMetadata({ path, title: track.title, description, locale: isLocale(lang) ? lang : undefined, image: null }),
    openGraph: {
      type: "music.song",
      siteName: "IslamicLib",
      title: `${track.title} | IslamicLib`,
      description,
      url: path,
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
  const t = await getDictionary();
  const x = t.track;
  const creatorSupport = await getTrackCreatorSupport(track.id).catch(() => null);

  return (
    <main className="subpage page-width catalog-detail-page collection-page track-detail-page">
      <JsonLd
        data={jsonLdGraph([
          musicRecordingNode({
            title: track.title,
            slug: track.slug,
            description: track.description ?? null,
            artistName: track.primaryArtist.name,
            artistSlug: track.primaryArtist.slug,
            albumTitle: null,
            durationSeconds: track.durationSeconds,
            language: track.language,
            releaseDate: null,
            artworkUrl: track.artworkUrl ?? null,
            lyrics: hasSyncedLyrics ? lyrics?.lines.map((line) => line.text).join("\n") ?? null : (lyrics?.unsyncedText ?? null),
          }),
          breadcrumbNode([
            { name: "Home", path: "/" },
            { name: "Explore", path: "/explore" },
            { name: track.title, path: `/tracks/${encodeURIComponent(track.slug)}` },
          ]),
        ])}
      />
      <div className="section-kicker"><span>{x.kicker}</span><span className="kicker-line" /> {x.kickerNote}</div>
      <CollectionHero
        id="track-title"
        cover={<CatalogArtwork src={track.artworkUrl} title={track.title} className="collection-cover collection-cover-lg track-hero-art" />}
        badge={<span className="ui-badge"><Music2 size={13} aria-hidden="true" /> {fill(track.recordingType === "NAAT" ? x.naat : x.nasheed, { language: track.language })}</span>}
        title={track.title}
        titleLang={languageTag(track.language)}
        byline={<>
          {track.transliteration ? <span className="track-hero-transliteration" dir="auto">{track.transliteration}</span> : null}
          <span>{x.byLabel} <Link href={`/artists/${track.primaryArtist.slug}`}>{track.primaryArtist.name}</Link>{track.album ? <> · {x.fromLabel} <Link href={`/albums/${track.album.slug}`}>{track.album.title}</Link></> : null}</span>
        </>}
        description={track.description || undefined}
        stats={[
          { label: x.length, value: formatDuration(track.durationSeconds) },
          { label: x.released, value: track.releaseDate ? new Date(track.releaseDate).toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }) : "—" },
          { label: x.language, value: track.language },
          ...(lyrics ? [{ label: x.lyrics, value: hasSyncedLyrics ? x.synced : x.included }] : []),
        ]}
        actions={<>
          <TrackActions track={track} showLabel />
          {creatorSupport ? <SupportCreatorButton name={creatorSupport.displayName}><SadaqahJar name={creatorSupport.displayName} support={creatorSupport.support} headingId="track-support-title" /></SupportCreatorButton> : null}
          {track.downloadAllowed ? <DownloadTrackButton slug={track.slug} title={track.title} /> : null}
          <TrackShareButton track={{ slug: track.slug, title: track.title, transliteration: track.transliteration ?? "", artist: track.primaryArtist.name, language: track.language, firstLine: track.lyrics?.lines?.[0] ? { text: track.lyrics.lines[0].text, translation: track.lyrics.lines[0].translation } : null }} />
        </>}
      >
        <TrackSoundTags instrumentation={track.instrumentation} moods={track.moods} />
        {track.credits ? <p className="track-hero-credits"><strong>{x.credits}</strong> {track.credits}</p> : null}
        <div className="track-hero-reports">
          <FeedbackButton variant="link" className="track-hero-report" target={{ type: "track", ref: track.slug, label: `${track.title} — ${track.primaryArtist.name}` }} label={t.feedback.suggest}><PencilLine size={13} aria-hidden="true" /> <span>{t.feedback.suggest}</span></FeedbackButton>
          <Link className="track-hero-report" href={`/copyright/report?track=${encodeURIComponent(track.id)}`}><Flag size={13} aria-hidden="true" /> {x.report}</Link>
        </div>
      </CollectionHero>
      {lyrics ? (
        <section className="track-section lyrics-section" aria-labelledby="lyrics-title">
          <SectionHeader
            id="lyrics-title"
            title={x.words}
            description={hasSyncedLyrics ? x.wordsSynced : x.wordsPlain}
            aside={<span className="ui-badge library-section-count"><Languages size={12} aria-hidden="true" /> {lyrics.language}{lyrics.translationLanguage ? ` · ${lyrics.translationLanguage}` : ""}</span>}
          />
          <div className="ui-card lyrics-card">
            {!hasSyncedLyrics && (lyrics.unsyncedText || lyrics.unsyncedTranslation) ? (
              <div className="lyrics-columns">
                {lyrics.unsyncedText ? <div className="lyrics-column"><h3>{x.lyrics}</h3><p className="lyrics-text script-text" dir="auto" lang={languageTag(lyrics.language)}>{lyrics.unsyncedText}</p></div> : null}
                {lyrics.unsyncedTranslation ? <div className="lyrics-column"><h3>{x.translation}</h3><p className="lyrics-text script-text" dir="auto" lang={languageTag(lyrics.translationLanguage)}>{lyrics.unsyncedTranslation}</p></div> : null}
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
