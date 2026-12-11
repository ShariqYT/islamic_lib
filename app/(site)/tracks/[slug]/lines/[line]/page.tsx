import Link from "next/link";
import { notFound } from "next/navigation";
import { cache, Suspense } from "react";
import type { Metadata } from "next";
import { io } from "next/cache";
import { ArrowLeft } from "lucide-react";
import { getPublishedTrackBySlug } from "@/lib/catalog/service";
import { CatalogArtwork } from "@/app/catalog/catalog-artwork";
import { languageTag } from "@/lib/i18n/language";
import { LineActions } from "@/app/(site)/tracks/[slug]/lines/[line]/line-actions";

type Props = { params: Promise<{ slug: string; line: string }> };
const getTrack = cache((slug: string) => getPublishedTrackBySlug(slug));

async function load(params: Props["params"]) {
  const { slug, line: rawLine } = await params;
  await io();
  const track = await getTrack(slug);
  const index = /^\d{1,4}$/.test(rawLine) ? Number(rawLine) : 0;
  const line = track?.lyrics?.lines?.[index - 1];
  return track && line ? { track, line, index } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await load(params);
  if (!found) return { title: "Lyric not found", robots: { index: false, follow: false } };
  const { track, line, index } = found;
  return {
    title: `“${line.translation || line.text}” — ${track.title}`.slice(0, 90),
    description: `A line from ${track.title} by ${track.primaryArtist.name}. Listen from this moment on IslamicLib.`,
    alternates: { canonical: `/tracks/${track.slug}/lines/${index}` },
  };
}

async function LineContent({ params }: Props) {
  const found = await load(params);
  if (!found) notFound();
  const { track, line, index } = found;
  const lang = languageTag(track.lyrics?.language ?? track.language);
  const translationLang = languageTag(track.lyrics?.translationLanguage);
  const minutes = Math.floor(line.startMs / 60_000);
  const seconds = String(Math.floor(line.startMs / 1_000) % 60).padStart(2, "0");
  return (
    <>
      <nav className="surah-crumbs verse-crumbs" aria-label="Breadcrumb">
        <Link href={`/tracks/${track.slug}`}><ArrowLeft size={14} aria-hidden="true" /> {track.title}</Link>
      </nav>
      <article className="verse-card lyric-card" aria-labelledby="lyric-title">
        <header className="lyric-card-track">
          <CatalogArtwork src={track.artworkUrl} title={track.title} className="lyric-card-art" />
          <div><p className="quran-kicker" id="lyric-title">Nasheed lyric · {minutes}:{seconds}</p><Link href={`/tracks/${track.slug}`}><strong dir="auto">{track.title}</strong></Link><span>{track.primaryArtist.name}</span></div>
        </header>
        <p className="lyric-card-line" dir="auto" lang={lang}>{line.text}</p>
        {line.translation ? <blockquote className="verse-card-translation"><p dir="auto" lang={translationLang}>{line.translation}</p>{track.lyrics?.translationLanguage ? <cite>{track.lyrics.translationLanguage} translation</cite> : null}</blockquote> : null}
        <LineActions
          track={{ id: track.id, slug: track.slug, title: track.title, primaryArtist: track.primaryArtist, language: track.language, durationSeconds: track.durationSeconds, artworkUrl: track.artworkUrl, offlineAllowed: track.offlineAllowed }}
          line={{ text: line.text, translation: line.translation }}
          index={index}
          language={track.lyrics?.language ?? track.language}
          translationLanguage={track.lyrics?.translationLanguage}
          startMs={line.startMs}
        />
      </article>
    </>
  );
}

export default function LyricLinePage({ params }: Props) {
  return (
    <main className="subpage page-width verse-page lyric-line-page">
      <Suspense fallback={<div className="verse-card verse-card-skeleton" aria-hidden="true" />}>
        <LineContent params={params} />
      </Suspense>
    </main>
  );
}
