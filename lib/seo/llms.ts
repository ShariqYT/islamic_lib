import { listPublishedTracks } from "@/lib/catalog/service";
import { getSurahIndex } from "@/lib/quran/data";
import { absoluteUrl, publicPaths, resolveSiteUrl, sitemapUrls } from "@/lib/seo/site";
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/seo/json-ld";

/**
 * llms.txt (https://llmstxt.org) — a short, plain-markdown map of the site for
 * language models: what the project is, which URLs are worth reading, and what
 * must never be crawled (accounts, admin, single-use tokens).
 *
 * `llms-full.txt` adds the catalogue itself (published recordings with their
 * canonical URLs and the 114 surah pages) so an answer engine can cite a track
 * without crawling JSON endpoints.
 */

export const LLM_CACHE_SECONDS = 60 * 60 * 6;

const LINK_GROUPS: Array<{ title: string; items: Array<{ path: string; note: string }> }> = [
  {
    title: "Listen",
    items: [
      { path: "/explore", note: "Browse every published recording by language, mood and recording type (nasheed or naat)." },
      { path: "/playlists", note: "Public, hand-curated playlists." },
      { path: "/stations", note: "Mood stations: continuous listening built around a feeling or moment." },
      { path: "/trending", note: "What the community is listening to now." },
      { path: "/new-releases", note: "The most recently published recordings, grouped by release." },
      { path: "/search", note: "Search the catalogue. `?q=` is accepted, for example `/search?q=naat`." },
    ],
  },
  {
    title: "Read and worship",
    items: [
      { path: "/quran", note: "The Noble Qur'an: 114 surahs in Arabic with transliteration and ten translations." },
      { path: "/quran/1", note: "A surah reader, for example Surah Al-Fatihah. `/quran/<1-114>` and `/quran/<surah>/<verse>` are stable." },
      { path: "/dua", note: "Qur'anic supplications with Arabic, transliteration, meaning and reference." },
      { path: "/prayer-guide", note: "A practical prayer guide, including the Hanafi variant." },
      { path: "/reminders", note: "Prayer times, qibla direction and adhkar reminders; location stays on the visitor's device." },
      { path: "/ramadan", note: "Seasonal Ramadan planning: fasting, khatam and nightly worship." },
    ],
  },
  {
    title: "About the project",
    items: [
      { path: "/", note: "Home page." },
      { path: "/app", note: "Download IslamicLib for Windows (MSI, recommended, or the NSIS setup) and Android (APK)." },
      { path: "/about", note: "What IslamicLib is and how the catalogue is reviewed." },
      { path: "/creators", note: "Verified creators and the Sadaqah support programme." },
      { path: "/feedback", note: "Report a problem or send feedback." },
      { path: "/copyright", note: "Copyright policy and the takedown process." },
      { path: "/privacy", note: "Privacy policy." },
      { path: "/terms", note: "Terms of use." },
    ],
  },
];

export function llmsTxt(): string {
  const base = resolveSiteUrl();
  const lines: string[] = [];

  lines.push(`# ${SITE_NAME}`, "");
  lines.push(
    `> ${SITE_NAME} is a calm, vocal-first Islamic listening and worship app for the web, Windows and Android.`,
    `> ${SITE_DESCRIPTION}`,
    "",
  );

  lines.push("## Key facts", "");
  lines.push(`- Canonical origin: ${base}`);
  lines.push(`- Interface languages: English, Hindi, Bengali, Urdu, Arabic, Indonesian, Turkish, French, Spanish and Simplified Chinese. Add \`?lang=<code>\` to any URL (for example \`/quran?lang=ur\`) — one canonical URL per path, language chosen by query parameter.`);
  lines.push("- Content is reviewed before publication; drafts and unpublished recordings are never listed.");
  lines.push("- The Qur'an text (Uthmani script, transliteration and translations) is bundled, not scraped at request time. Attribution: QuranEnc and Tanzil — see /quran for the per-translation credits.");
  lines.push(`- Interfaces in every language: ${base.replace(/^https?:\/\//, "")}, plus the Windows and Android installers described at /app.`);
  lines.push("");

  for (const group of LINK_GROUPS) {
    lines.push(`## ${group.title}`, "");
    for (const item of group.items) lines.push(`- [${item.path}](${absoluteUrl(item.path)}): ${item.note}`);
    lines.push("");
  }

  lines.push("## Machine-readable", "");
  lines.push(`- Sitemaps: one per content group, each with \`hreflang\` alternates — ${sitemapUrls(base).join(", ")}`);
  lines.push(`- [RSS](${base}/rss.xml): the newest published recordings.`);
  lines.push(`- [Full catalogue](${base}/llms-full.txt): every published recording and surah with its canonical URL.`);
  lines.push(`- [Robots](${base}/robots.txt)`);
  lines.push("");

  lines.push("## Do not crawl", "");
  lines.push("Account, admin, creator studio, library, notification, upload and password-reset paths are private, are marked `noindex` and are disallowed in robots.txt. Sign-in links and verification tokens are single-use and must not be fetched.");
  lines.push("");

  return lines.join("\n");
}

export async function llmsFullTxt(): Promise<string> {
  const [tracks, surahs] = await Promise.all([
    listPublishedTracks(2_000).catch(() => []),
    getSurahIndex().catch(() => []),
  ]);

  const lines: string[] = [llmsTxt(), "## Published recordings", ""];
  if (tracks.length === 0) {
    lines.push("_The catalogue could not be read while generating this file; use /explore instead._", "");
  } else {
    for (const track of tracks) {
      const path = `/tracks/${encodeURIComponent(track.slug)}`;
      const meta = [track.primaryArtist?.name, track.language, track.recordingType].filter(Boolean).join(" · ");
      lines.push(`- [${track.title}](${absoluteUrl(path)}): ${meta}`);
    }
    lines.push("");
  }

  lines.push("## Surahs", "");
  for (const surah of surahs) lines.push(`- [Surah ${surah.transliteration} (${surah.translation})](${absoluteUrl(`/quran/${surah.id}`)}): ${surah.totalVerses} verses, ${surah.type}`);
  lines.push("");

  lines.push("## Other public paths", "");
  for (const path of publicPaths) lines.push(`- ${absoluteUrl(path)}`);
  lines.push("");

  return lines.join("\n");
}
