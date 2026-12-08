import { defaultLocale, type Locale } from "@/lib/i18n/locales";
import { absoluteUrl, resolveSiteUrl } from "@/lib/seo/site";

/**
 * Structured data (schema.org / JSON-LD).
 *
 * Only assert what the page actually shows. Every builder here takes the same
 * record the page rendered, so a track that is not published can never leak into
 * a rich result, and nothing is invented (no ratings, no invented prices, no
 * fake `aggregateRating`).
 *
 * Render with `<JsonLd data={…} />` — see `app/ui/json-ld.tsx`.
 */
export type JsonLdNode = Record<string, unknown>;

const ORGANIZATION_ID = `${resolveSiteUrl()}/#organization`;
const WEBSITE_ID = `${resolveSiteUrl()}/#website`;

export const SITE_NAME = "IslamicLib";
export const SITE_TAGLINE = "Discover devotional recordings";
export const SITE_DESCRIPTION =
  "Discover reviewed Islamic devotional recordings, lyrics, artists, releases, and playlists, read the Qur'an with translations, and keep a calm daily worship routine.";

/** Owner, publisher and app entity. Declared once on every page via `@id` links. */
export function organizationNode(): JsonLdNode {
  const base = resolveSiteUrl();
  return {
    "@type": "Organization",
    "@id": ORGANIZATION_ID,
    name: SITE_NAME,
    url: `${base}/`,
    logo: {
      "@type": "ImageObject",
      url: `${base}/brand/icon-512.png`,
      width: 512,
      height: 512,
    },
    founder: { "@type": "Person", name: "Mohammad Shariq", url: "https://shariqmohammad.vercel.app" },
    sameAs: ["https://github.com/ShariqYT/islamic_lib"],
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer support",
      url: `${base}/feedback`,
      availableLanguage: ["English", "Urdu", "Arabic", "Hindi", "Bengali"],
    },
  };
}

export function websiteNode(locale: Locale = defaultLocale): JsonLdNode {
  return {
    "@type": "WebSite",
    "@id": WEBSITE_ID,
    name: SITE_NAME,
    alternateName: "Islamic Lib",
    url: `${resolveSiteUrl()}/`,
    description: SITE_DESCRIPTION,
    inLanguage: locale,
    publisher: { "@id": ORGANIZATION_ID },
    // Site search is a real, working surface, so it is worth advertising.
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${absoluteUrl("/search")}?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
}

export function webApplicationNode(): JsonLdNode {
  const base = resolveSiteUrl();
  return {
    "@type": "WebApplication",
    "@id": `${base}/app#application`,
    name: `${SITE_NAME} for Windows and Android`,
    applicationCategory: "MultimediaApplication",
    operatingSystem: "Windows 10, Windows 11, Android 8.0+",
    url: absoluteUrl("/app"),
    downloadUrl: absoluteUrl("/app"),
    installUrl: absoluteUrl("/app"),
    description:
      "The IslamicLib desktop and Android apps: offline listening, a 5-band equalizer, live visualizer, the full Qur'an reader and daily worship tools.",
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    publisher: { "@id": ORGANIZATION_ID },
    softwareVersion: process.env.NEXT_PUBLIC_APP_VERSION?.trim() || undefined,
  };
}

type Breadcrumb = { name: string; path: string };

export function breadcrumbNode(trail: Breadcrumb[]): JsonLdNode {
  return {
    "@type": "BreadcrumbList",
    itemListElement: trail.map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: crumb.name,
      item: absoluteUrl(crumb.path),
    })),
  };
}

type TrackRecord = {
  title: string;
  slug: string;
  description?: string | null;
  artistName: string;
  artistSlug?: string | null;
  albumTitle?: string | null;
  albumSlug?: string | null;
  durationSeconds?: number | null;
  language?: string | null;
  releaseDate?: Date | string | null;
  artworkUrl?: string | null;
  lyrics?: string | null;
};

const toIso = (value: Date | string | null | undefined) =>
  value ? new Date(value).toISOString().slice(0, 10) : undefined;

/** A single recording. `MusicRecording` is the accurate type for a nasheed. */
export function musicRecordingNode(track: TrackRecord, locale: Locale = defaultLocale): JsonLdNode {
  const url = absoluteUrl(`/tracks/${encodeURIComponent(track.slug)}`);
  const byArtist = track.artistSlug
    ? { "@type": "MusicGroup", name: track.artistName, url: absoluteUrl(`/artists/${encodeURIComponent(track.artistSlug)}`) }
    : { "@type": "Person", name: track.artistName };
  return {
    "@type": "MusicRecording",
    "@id": `${url}#recording`,
    name: track.title,
    url,
    description: track.description?.slice(0, 300) || undefined,
    inLanguage: track.language || undefined,
    duration: track.durationSeconds ? `PT${Math.round(track.durationSeconds)}S` : undefined,
    datePublished: toIso(track.releaseDate),
    byArtist,
    ...(track.albumTitle
      ? {
          inAlbum: {
            "@type": "MusicAlbum",
            name: track.albumTitle,
            ...(track.albumSlug ? { url: absoluteUrl(`/albums/${encodeURIComponent(track.albumSlug)}`) } : {}),
          },
        }
      : {}),
    // Same-origin artwork route that 302s to the private object store.
    image: track.artworkUrl ? absoluteUrl(track.artworkUrl) : undefined,
    // Lyrics are the reason people land on a track page; Google reads them from
    // `recordingOf` rather than inventing a CreativeWork of our own.
    ...(track.lyrics
      ? { recordingOf: { "@type": "CreativeWork", name: track.title, inLanguage: track.language || undefined, text: track.lyrics.slice(0, 5_000) } }
      : {}),
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    isAccessibleForFree: true,
    publisher: { "@id": ORGANIZATION_ID },
    inLanguageOfPage: locale,
  };
}

type AlbumRecord = {
  title: string;
  slug: string;
  artistName: string;
  description?: string | null;
  releaseDate?: Date | string | null;
  tracks?: Array<{ title: string; slug: string; durationSeconds?: number | null }>;
  artworkUrl?: string | null;
};

export function musicAlbumNode(album: AlbumRecord): JsonLdNode {
  const url = absoluteUrl(`/albums/${encodeURIComponent(album.slug)}`);
  const tracks = album.tracks ?? [];
  return {
    "@type": "MusicAlbum",
    "@id": `${url}#album`,
    name: album.title,
    url,
    description: album.description?.slice(0, 300) || undefined,
    datePublished: toIso(album.releaseDate),
    byArtist: { "@type": "MusicGroup", name: album.artistName },
    image: album.artworkUrl ? absoluteUrl(album.artworkUrl) : undefined,
    numTracks: tracks.length || undefined,
    track: tracks.slice(0, 100).map((track) => ({
      "@type": "MusicRecording",
      name: track.title,
      url: absoluteUrl(`/tracks/${encodeURIComponent(track.slug)}`),
      duration: track.durationSeconds ? `PT${Math.round(track.durationSeconds)}S` : undefined,
    })),
    publisher: { "@id": ORGANIZATION_ID },
  };
}

type PlaylistRecord = {
  title: string;
  id: string;
  description?: string | null;
  tracks?: Array<{ title: string; slug: string }>;
};

export function musicPlaylistNode(playlist: PlaylistRecord): JsonLdNode {
  const url = absoluteUrl(`/playlists/${encodeURIComponent(playlist.id)}`);
  const tracks = playlist.tracks ?? [];
  return {
    "@type": "MusicPlaylist",
    "@id": `${url}#playlist`,
    name: playlist.title,
    url,
    description: playlist.description?.slice(0, 300) || undefined,
    numTracks: tracks.length || undefined,
    track: tracks.slice(0, 100).map((track) => ({
      "@type": "MusicRecording",
      name: track.title,
      url: absoluteUrl(`/tracks/${encodeURIComponent(track.slug)}`),
    })),
    publisher: { "@id": ORGANIZATION_ID },
  };
}

export function collectionPageNode(input: { name: string; path: string; description: string }): JsonLdNode {
  return {
    "@type": "CollectionPage",
    "@id": `${absoluteUrl(input.path)}#page`,
    name: input.name,
    url: absoluteUrl(input.path),
    description: input.description,
    isPartOf: { "@id": WEBSITE_ID },
    publisher: { "@id": ORGANIZATION_ID },
  };
}

export function quranChapterNode(surah: { id: number; transliteration: string; translation: string; totalVerses: number }): JsonLdNode {
  const url = absoluteUrl(`/quran/${surah.id}`);
  return {
    "@type": "Book",
    "@id": `${url}#surah`,
    name: `Surah ${surah.transliteration} (${surah.translation})`,
    url,
    bookEdition: "The Noble Qur'an",
    inLanguage: "ar",
    numberOfPages: surah.totalVerses,
    isPartOf: { "@type": "Book", name: "The Noble Qur'an", numberOfPages: 114 },
    publisher: { "@id": ORGANIZATION_ID },
  };
}

/**
 * Wrap one or more nodes in a single `@graph`. Pages render exactly one
 * `<script type="application/ld+json">` so the graph stays deduplicated and each
 * node can be referenced by `@id`.
 */
export function jsonLdGraph(nodes: Array<JsonLdNode | null | undefined>): JsonLdNode {
  const graph = nodes.filter((node): node is JsonLdNode => Boolean(node?.name || node?.["@type"]));
  return { "@context": "https://schema.org", "@graph": graph };
}
