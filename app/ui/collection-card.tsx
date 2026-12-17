import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowUpRight, Disc3, Globe2, Link2, ListMusic, Lock } from "lucide-react";
import { CatalogArtwork } from "@/app/catalog/catalog-artwork";
import { avatarToneFor, initialsFor } from "@/app/ui/initials";

/** A decorative fan of actual recording covers, never fabricated artwork. */
export function ArtworkStack({ urls, title, size = "md" }: { urls: (string | null | undefined)[]; title: string; size?: "md" | "lg" }) {
  const covers = [...new Set(urls.filter((url): url is string => Boolean(url)))].slice(0, 3);
  if (!covers.length) return null;
  return <span className={`artwork-stack artwork-stack-${size}`} aria-hidden="true" data-count={covers.length}>
    {covers.map((url, index) => <span className="artwork-stack-item" key={url} data-layer={index}><CatalogArtwork src={url} title={title} className="artwork-stack-image" /></span>)}
  </span>;
}

export type CollectionKind = "album" | "playlist" | "artist";

/**
 * Cover art for albums, playlists, and artists. Albums and playlists use a tinted tile with an icon (or the
 * first recording's artwork when one is available); artists use their initials.
 */
export function CollectionCover({ kind, title, size = "md", artworkUrl, artworkUrls }: { kind: CollectionKind; title: string; size?: "md" | "lg"; artworkUrl?: string | null; artworkUrls?: (string | null | undefined)[] }) {
  if (artworkUrls?.some(Boolean)) return <ArtworkStack urls={artworkUrls} title={title} size={size} />;
  if (kind === "artist") {
    return <span className={`ui-avatar collection-avatar collection-cover-${size}`} data-tone={avatarToneFor(title)} aria-hidden="true">{initialsFor(title)}</span>;
  }
  if (artworkUrl) return <CatalogArtwork src={artworkUrl} title={title} className={`collection-cover collection-cover-${size}`} />;
  const Icon = kind === "album" ? Disc3 : ListMusic;
  return (
    <span className={`collection-cover collection-cover-${size}`} data-kind={kind} data-tone={avatarToneFor(title)} aria-hidden="true">
      <Icon size={size === "lg" ? 46 : 24} strokeWidth={1.6} />
    </span>
  );
}

type CollectionCardProps = {
  href: string;
  title: string;
  kind: CollectionKind;
  /** Secondary line, for example the artist and release date. */
  subtitle?: ReactNode;
  /** Small supporting text, for example the number of recordings. */
  meta?: ReactNode;
  /** Optional badge shown before the meta text, for example playlist visibility. */
  badge?: ReactNode;
  /** Optional control (for example “Remove”) placed above the card-wide link. */
  action?: ReactNode;
  artworkUrl?: string | null;
  artworkUrls?: (string | null | undefined)[];
  headingLevel?: "h2" | "h3";
};

/** A card that links to an album, playlist, or artist. The whole card is clickable through the title link. */
export function CollectionCard({ href, title, kind, subtitle, meta, badge, action, artworkUrl, artworkUrls, headingLevel = "h3" }: CollectionCardProps) {
  const Heading = headingLevel;
  return (
    <article className="collection-card" data-kind={kind}>
      <CollectionCover kind={kind} title={title} artworkUrl={artworkUrl} artworkUrls={artworkUrls} />
      <div className="collection-card-copy">
        <Heading className="collection-card-title"><Link href={href}>{title}</Link></Heading>
        {subtitle ? <p className="collection-card-sub">{subtitle}</p> : null}
        {meta || badge ? <p className="collection-card-meta">{badge}{meta ? <span>{meta}</span> : null}</p> : null}
      </div>
      {action ? <div className="collection-card-action">{action}</div> : <ArrowUpRight className="collection-card-arrow" size={18} aria-hidden="true" />}
    </article>
  );
}

export function CollectionGrid({ children, label }: { children: ReactNode; label: string }) {
  return <ul className="collection-grid" aria-label={label}>{children}</ul>;
}

/** Section heading shared by the discovery and library pages. */
export function SectionHeader({ id, title, description, aside }: { id: string; title: string; description?: ReactNode; aside?: ReactNode }) {
  return (
    <header className="track-section-header">
      <div>
        <h2 id={id}>{title}</h2>
        {description ? <p>{description}</p> : null}
      </div>
      {aside}
    </header>
  );
}

export type CollectionStat = { label: string; value: ReactNode };

/** Hero card at the top of album, artist, and playlist pages. */
export function CollectionHero({ id, cover, badge, title, titleLang, byline, description, stats = [], actions, children }: {
  id: string;
  cover: ReactNode;
  badge?: ReactNode;
  title: string;
  /** BCP 47 tag of the title's language so script-specific fonts (for example Nastaliq for Urdu) apply. */
  titleLang?: string;
  byline?: ReactNode;
  description?: ReactNode;
  stats?: CollectionStat[];
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section className="collection-hero" aria-labelledby={id}>
      {cover}
      <div className="collection-hero-copy">
        {badge}
        <h1 id={id} lang={titleLang} dir="auto">{title}</h1>
        {byline ? <p className="collection-hero-byline">{byline}</p> : null}
        {description ? <p className="collection-hero-description">{description}</p> : null}
        {stats.length ? (
          <ul className="collection-hero-stats">
            {stats.map((stat) => <li key={stat.label}><strong>{stat.value}</strong><span>{stat.label}</span></li>)}
          </ul>
        ) : null}
        {actions ? <div className="collection-hero-actions">{actions}</div> : null}
        {children}
      </div>
    </section>
  );
}

export type PlaylistVisibility = "PUBLIC" | "UNLISTED" | "PRIVATE";

/** Visibility badge for playlists. The compact form drops the word “playlist” for use inside cards. */
export function PlaylistVisibilityBadge({ visibility, compact = false }: { visibility: PlaylistVisibility; compact?: boolean }) {
  const Icon = visibility === "PUBLIC" ? Globe2 : visibility === "UNLISTED" ? Link2 : Lock;
  const word = visibility === "PUBLIC" ? "Public" : visibility === "UNLISTED" ? "Unlisted" : "Private";
  return (
    <span className="ui-badge" data-tone={visibility === "PUBLIC" ? "success" : visibility === "UNLISTED" ? "info" : undefined}>
      <Icon size={compact ? 11 : 13} aria-hidden="true" /> {compact ? word : `${word} playlist`}
    </span>
  );
}
