"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { CatalogArtwork } from "@/app/catalog/catalog-artwork";
import { TrackActions } from "@/app/(site)/explore/track-actions";
import { usePlayerStore } from "@/lib/player/store";
import { languageTag } from "@/lib/i18n/language";
import type { PlayerTrack } from "@/lib/player/types";
import { useHydrated } from "@/app/ui/use-hydrated";
import { useI18n } from "@/app/ui/i18n";

export type TrackCardTrack = PlayerTrack & {
  albumTitle?: string | null;
  albumSlug?: string | null;
  album?: { title: string; slug: string } | null;
  releaseDate?: string | Date | null;
};

export type TrackCardProps = {
  track: TrackCardTrack;
  /** 1-based position shown in the leading column. */
  position?: number;
  positionLabel?: string;
  /** Extra chips shown after the language chip. */
  tags?: string[];
  /** A highlighted line under the title, for example a recommendation reason. */
  note?: ReactNode;
  /** Right-aligned supporting information, for example play counts or played dates. */
  meta?: ReactNode;
  /** Additional sub-line content after the artist and album. */
  detail?: ReactNode;
  highlight?: boolean;
  showLanguage?: boolean;
  headingLevel?: "h2" | "h3";
};

export function formatTrackDuration(seconds: number) {
  const safe = Math.max(0, Math.round(seconds || 0));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, "0")}`;
}

export function TrackCard({ track, position, positionLabel, tags = [], note, meta, detail, highlight = false, showLanguage = true, headingLevel = "h3" }: TrackCardProps) {
  const hydrated = useHydrated();
  const { t } = useI18n();
  const isCurrent = usePlayerStore((state) => state.queue[state.currentIndex]?.id === track.id);
  const playing = usePlayerStore((state) => state.playing);
  const current = hydrated && isCurrent;
  const albumTitle = track.album?.title ?? track.albumTitle ?? undefined;
  const albumSlug = track.album?.slug ?? track.albumSlug ?? undefined;
  const Heading = headingLevel;

  return (
    <article
      className="tc"
      data-current={current ? "true" : undefined}
      data-playing={current && playing ? "true" : undefined}
      data-highlight={highlight ? "true" : undefined}
      data-indexed={position !== undefined ? "true" : undefined}
    >
      {position !== undefined ? (
        <span className="tc-index" aria-label={positionLabel ?? `Track ${position}`}>
          <span className="tc-index-number" aria-hidden="true">{String(position).padStart(2, "0")}</span>
          <span className="tc-eq" aria-hidden="true"><i /><i /><i /></span>
        </span>
      ) : null}
      <Link prefetch={false} className="tc-art-link" href={`/tracks/${track.slug}`} tabIndex={-1} aria-hidden="true">
        <CatalogArtwork src={track.artworkUrl} title={track.title} className="tc-art" />
      </Link>
      <div className="tc-main">
        <Heading className="tc-title" lang={languageTag(track.language)}><Link prefetch={false} href={`/tracks/${track.slug}`} dir="auto">{track.title}</Link></Heading>
        <p className="tc-sub">
          {track.primaryArtist.slug ? <Link prefetch={false} href={`/artists/${track.primaryArtist.slug}`}>{track.primaryArtist.name}</Link> : <span>{track.primaryArtist.name}</span>}
          {albumTitle ? <>{" "}<span aria-hidden="true">·</span>{" "}{albumSlug ? <Link prefetch={false} href={`/albums/${albumSlug}`}>{albumTitle}</Link> : <span>{albumTitle}</span>}</> : null}
          {detail ? <>{" "}<span aria-hidden="true">·</span>{" "}{detail}</> : null}
        </p>
        {note ? <p className="tc-note">{note}</p> : null}
        {(showLanguage || tags.length > 0 || track.recordingType === "NAAT") ? (
          <div className="tc-tags">
            {showLanguage ? <span className="ui-chip">{track.language}</span> : null}
            {track.recordingType === "NAAT" ? <span className="ui-chip" data-recording-type="NAAT">{t.search.naat}</span> : null}
            {tags.map((tag) => <span className="ui-chip" key={tag}>{tag}</span>)}
          </div>
        ) : null}
      </div>
      {meta ? <div className="tc-meta">{meta}</div> : null}
      <span className="tc-duration" aria-label={`Duration ${formatTrackDuration(track.durationSeconds)}`}>{formatTrackDuration(track.durationSeconds)}</span>
      <TrackActions track={track} />
    </article>
  );
}

export function TrackList({ children, label, layout = "list" }: { children: ReactNode; label: string; layout?: "list" | "grid" }) {
  return <ol className={`track-list${layout === "grid" ? " track-list-grid" : ""}`} aria-label={label}>{children}</ol>;
}
