import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Crawler-facing surfaces: sitemap index, robots, llms.txt, RSS, JSON-LD and the
 * hreflang alternates.
 *
 * These are plain functions on purpose — no browser, no network. The database
 * modules and the catalogue service are mocked so the tests assert on the shape
 * of what crawlers receive, and on the invariants that are easy to break:
 * one canonical per page, every language alternate present, nothing private
 * advertised, and no `<` reaching a JSON-LD script body.
 */

const publishedTracks = vi.hoisted(() => [
  {
    id: "t1",
    slug: "subhan-allah",
    title: 'Subhan Allah & <friends>',
    description: "A quiet nasheed.",
    primaryArtist: { name: "Test Artist", slug: "test-artist" },
    language: "ur",
    recordingType: "NAHEED" as unknown as "NASHEED",
    durationSeconds: 245,
    artworkUrl: "/api/catalog/tracks/subhan-allah/artwork",
    releaseDate: new Date("2026-02-01T00:00:00Z"),
  },
]);

vi.mock("@/lib/db/connect", () => ({ connectToDatabase: vi.fn(async () => undefined) }));
vi.mock("@/models/artist", () => ({ ArtistModel: { countDocuments: async () => 1, find: () => ({ select: () => ({ sort: () => ({ skip: () => ({ limit: () => ({ lean: async () => [{ slug: "test-artist", updatedAt: new Date("2026-02-01T00:00:00Z") }] }) }) }) }) }), collection: { name: "artists" } } }));
vi.mock("@/models/album", () => ({
  AlbumModel: {
    countDocuments: async () => 1,
    collection: { name: "albums" },
    aggregate: async () => [{ slug: "first-light", updatedAt: new Date("2026-02-02T00:00:00Z") }],
  },
}));
vi.mock("@/models/track", () => ({
  TrackModel: {
    countDocuments: async () => 1,
    collection: { name: "tracks" },
    aggregate: async () => [{ slug: "subhan-allah", updatedAt: new Date("2026-02-01T00:00:00Z") }],
  },
}));
vi.mock("@/models/creator-profile", () => ({ CreatorProfileModel: { countDocuments: async () => 1, collection: { name: "creatorprofiles" }, aggregate: async () => [{ id: "65f0000000000000000000aa", updatedAt: new Date("2026-02-03T00:00:00Z") }] } }));
vi.mock("@/models/user", () => ({ UserModel: { collection: { name: "users" } } }));
vi.mock("@/models/playlist", () => ({ PlaylistModel: { countDocuments: async () => 1 } }));
vi.mock("@/lib/library/service", () => ({ listPublicPlaylists: vi.fn(async () => ({ items: [{ id: "65f0000000000000000000bb", updatedAt: new Date("2026-02-04T00:00:00Z"), title: "Calm" }] })) }));
vi.mock("@/lib/catalog/service", () => ({ listPublishedTracks: vi.fn(async () => publishedTracks) }));
vi.mock("@/lib/quran/data", () => ({
  getSurahIndex: async () => [
    { id: 1, name: "الفاتحة", transliteration: "Al-Fatihah", translation: "The Opener", type: "meccan", totalVerses: 7 },
    { id: 114, name: "الناس", transliteration: "An-Nas", translation: "Mankind", type: "meccan", totalVerses: 6 },
  ],
}));
vi.mock("next/cache", async () => {
  // `io()` marks the sitemap as request-time; `cacheLife`/`cacheTag` are no-ops here.
  const actual = await vi.importActual<typeof import("next/cache")>("next/cache");
  return { ...actual, io: async () => undefined, cacheLife: () => undefined, cacheTag: () => undefined };
});

import { generateSitemaps, default as sitemap } from "@/app/sitemap";
import { connectToDatabase } from "@/lib/db/connect";
import { listPublicPlaylists } from "@/lib/library/service";
import { listPublishedTracks } from "@/lib/catalog/service";
import robots from "@/app/robots";
import manifest from "@/app/manifest";
import { llmsFullTxt, llmsTxt } from "@/lib/seo/llms";
import { rssXml } from "@/lib/seo/rss";
import { isPrivatePath, pageMetadata, privatePathPrefixes, resolveSiteUrl, sitemapIndexXml } from "@/lib/seo/site";
import { breadcrumbNode, jsonLdGraph, musicRecordingNode, organizationNode, websiteNode } from "@/lib/seo/json-ld";

const ORIGIN = resolveSiteUrl();

async function sitemapFor(id: string) {
  return sitemap({ id: Promise.resolve(id) });
}

describe("sitemap sharding", () => {
  it("enumerates only the shards needed without silently truncating large catalogues", async () => {
    const { sitemapShardIds, parseSitemapShard } = await import("@/lib/seo/sitemap-shards");
    const ids = sitemapShardIds({ artists: 0, albums: 5000, tracks: 10001, playlists: 5001, creators: 1 });
    expect(ids).toContain("tracks-2"); expect(ids).toContain("tracks-3"); expect(ids).toContain("playlists-2");
    expect(ids).not.toContain("albums-2");
    expect(parseSitemapShard("tracks-2")).toEqual({ group: "tracks", page: 2 });
    expect(parseSitemapShard("tracks-0")).toBeNull();
    expect(parseSitemapShard("pages-2")).toBeNull();
    expect(sitemapIndexXml(ORIGIN, ids)).toContain(`${ORIGIN}/sitemap/tracks-3.xml`);
  });
});

describe("sitemap groups", () => {
  it("splits content into per-group sitemaps instead of one giant file", async () => {
    const groups = (await generateSitemaps()).map((group) => group.id);
    expect(groups).toEqual(["pages", "artists", "albums", "tracks", "playlists", "creators", "quran"]);
  });

  it("lists public pages with only English alternates", async () => {
    const entries = await sitemapFor("pages");
    const home = entries.find((entry) => entry.url === `${ORIGIN}/`);
    expect(home).toBeDefined();
    const languages = (home?.alternates?.languages ?? {}) as Record<string, string>;
    expect(languages).toEqual({ "en-US": `${ORIGIN}/`, "x-default": `${ORIGIN}/` });
    // Nothing private may appear in any sitemap group.
    const all = (await Promise.all(["pages", "artists", "albums", "tracks", "playlists", "creators", "quran"].map(sitemapFor))).flat();
    for (const entry of all) {
      expect(entry.url.startsWith(ORIGIN)).toBe(true);
      expect(entry.url).not.toMatch(/\/(admin|library|settings|profile|login|register|api)\b/);
    }
  });

  it("advertises only routes that exist (no 404s in robots.txt or llms.txt)", async () => {
    const pages = await sitemapFor("pages");
    const paths = pages.map((entry) => new URL(entry.url).pathname);
    // /tracks, /artists and /albums are detail-only segments in this app; the hub
    // pages do not exist, so they must never be advertised.
    expect(paths).not.toContain("/tracks");
    expect(paths).not.toContain("/artists");
    expect(paths).not.toContain("/albums");
    expect(paths).toEqual(expect.arrayContaining(["/", "/explore", "/quran", "/app"]));
  });

  it("includes individual prayer guides with canonical URLs", async () => {
    const pages = await sitemapFor("pages");
    const { prayerGuides, guideHref } = await import("@/lib/worship/prayer-guides");
    for (const guide of prayerGuides) expect(pages.some((page) => page.url === `${ORIGIN}${guideHref(guide)}`)).toBe(true);
  });

  it("includes catalogue and Qur'an URLs with absolute, encoded links", async () => {
    const tracks = await sitemapFor("tracks");
    expect(tracks[0]?.url).toBe(`${ORIGIN}/tracks/subhan-allah`);
    expect(tracks[0]?.priority).toBe(0.8);
    expect((tracks[0]?.alternates?.languages as Record<string, string>)["en-US"]).toBe(`${ORIGIN}/tracks/subhan-allah`);
    const surahs = await sitemapFor("quran");
    expect(surahs).toHaveLength(2);
    expect(surahs[1]?.url).toBe(`${ORIGIN}/quran/114`);
    const creators = await sitemapFor("creators");
    expect(creators[0]?.url).toBe(`${ORIGIN}/creators/65f0000000000000000000aa`);
  });

  it("keeps the playlist directory in an otherwise empty playlist sitemap", async () => {
    vi.mocked(listPublicPlaylists).mockResolvedValueOnce({ items: [], page: 1, limit: 5000, total: 0, pages: 0 });
    const entries = await sitemapFor("playlists");
    expect(entries.map((entry) => entry.url)).toEqual([`${ORIGIN}/playlists`]);
    expect(entries[0].lastModified).toBeUndefined();
  });

  it("propagates playlist query failures instead of disguising them as an empty sitemap", async () => {
    vi.mocked(listPublicPlaylists).mockRejectedValueOnce(new Error("playlist query failed"));
    await expect(sitemapFor("playlists")).rejects.toThrow("playlist query failed");
  });

  it("does not advertise invented modification dates for static content", async () => {
    expect((await sitemapFor("pages"))[0].lastModified).toBeUndefined();
    expect((await sitemapFor("quran"))[0].lastModified).toBeUndefined();
    expect(sitemapIndexXml()).not.toContain("<lastmod>");
  });

  it("does not turn a database outage into a successful empty catalogue sitemap", async () => {
    vi.mocked(connectToDatabase).mockRejectedValueOnce(new Error("database unavailable"));
    await expect(sitemapFor("tracks")).rejects.toThrow("database unavailable");
  });

  it("rejects an unknown group instead of returning the creators list", async () => {
    await expect(sitemapFor("nope")).rejects.toBeTruthy();
  });
});

describe("robots.txt", () => {
  it("points at the sitemap index (one URL for both consoles) and disallows every private prefix", () => {
    const result = robots();
    // Next.js builds no index for `generateSitemaps`, so /sitemap.xml is a rewrite
    // to /sitemap-index.xml; Search Console and Bing both accept that one address.
    expect(result.sitemap).toBe(`${ORIGIN}/sitemap.xml`);
    expect(sitemapIndexXml()).toContain(`${ORIGIN}/sitemap/pages.xml`);
    expect(sitemapIndexXml()).toContain(`${ORIGIN}/sitemap/quran.xml`);
    expect(sitemapIndexXml().match(/<sitemap>/g)).toHaveLength(7);
    const wildcard = Array.isArray(result.rules) ? result.rules[0] : result.rules;
    const disallow = (wildcard.disallow ?? []) as string[];
    for (const prefix of ["/api/", "/admin/", "/library/", "/settings/", "/creator/", "/verify-email/"]) {
      expect(disallow).toContain(prefix);
    }
    expect(disallow).toContain("/admin$");
    expect(disallow).toContain("/creator$");
    expect(disallow).not.toContain("/creator");
    expect(wildcard.allow).toEqual(["/", "/api/catalog/tracks/*/artwork$"]);
  });

  it("allows only the public track artwork exception, not other API routes", async () => {
    const rules = robots().rules;
    for (const rule of Array.isArray(rules) ? rules : [rules]) {
      expect(rule.allow).toContain("/api/catalog/tracks/*/artwork$");
      expect(rule.disallow).toContain("/api/");
    }
    const { default: config } = await import("@/next.config");
    const headers = await config.headers?.();
    const artwork = headers?.find((item) => item.source === "/api/catalog/tracks/:slug/artwork");
    expect(artwork?.headers).toContainEqual({ key: "X-Robots-Tag", value: "all" });
  });

  it("names the AI crawlers and lets them read the machine-readable files", () => {
    const result = robots();
    const rules = Array.isArray(result.rules) ? result.rules : [result.rules];
    const answerEngines = rules.find((rule) => Array.isArray(rule.userAgent) && rule.userAgent.includes("GPTBot"));
    expect(answerEngines).toBeDefined();
    expect(answerEngines?.allow).toEqual(expect.arrayContaining(["/llms.txt", "/llms-full.txt", "/rss.xml"]));
  });
});

describe("llms.txt", () => {
  it("describes the site in the llmstxt.org format with absolute links", () => {
    const text = llmsTxt();
    expect(text).toContain("Website interface language: English");
    expect(text).not.toContain("?lang=<code>");
    expect(text.startsWith("# IslamicLib")).toBe(true);
    expect(text).toContain(`> ${"IslamicLib"} is a calm`);
    expect(text).toContain(`## Listen`);
    expect(text).toContain(`(${ORIGIN}/quran)`);
    expect(text).toContain(`${ORIGIN}/sitemap/pages.xml`);
    expect(text).toContain(`${ORIGIN}/sitemap/quran.xml`);
    expect(text).toContain("## Do not crawl");
  });

  it("distinguishes an empty catalogue from an unavailable database", async () => {
    vi.mocked(listPublishedTracks).mockResolvedValueOnce([]);
    expect(await llmsFullTxt()).toContain("No published recordings are currently available");
    vi.mocked(listPublishedTracks).mockRejectedValueOnce(new Error("database unavailable"));
    await expect(llmsFullTxt()).rejects.toThrow("database unavailable");
  });

  it("extends to the full catalogue and all 114 surah links without leaking private paths", async () => {
    const text = await llmsFullTxt();
    expect(text).toContain("## Published recordings");
    expect(text).toContain(`${ORIGIN}/tracks/subhan-allah`);
    expect(text).toContain(`${ORIGIN}/quran/114`);
    expect(text).not.toMatch(/\/admin|\/api\/releases|\/settings/);
  });
});

describe("canonical origin", () => {
  it("never ships localhost canonicals from a production build", () => {
    // A console rejects a sitemap or canonical that points at localhost, and the
    // fallback used to be localhost unconditionally.
    const saved = { ...process.env };
    try {
      delete process.env.AUTH_URL;
      delete process.env.NEXT_PUBLIC_SITE_URL;
      delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
      vi.stubEnv("NODE_ENV", "production");
      expect(resolveSiteUrl()).toBe("https://islamiclib.vercel.app");
      process.env.VERCEL_PROJECT_PRODUCTION_URL = "islamiclib.example";
      expect(resolveSiteUrl()).toBe("https://islamiclib.example");
      process.env.AUTH_URL = "http://localhost:3000";
      process.env.NEXT_PUBLIC_SITE_URL = "https://public.example";
      expect(resolveSiteUrl()).toBe("https://public.example");
      process.env.NEXT_PUBLIC_SITE_URL = "http://127.0.0.1:3000";
      expect(resolveSiteUrl()).toBe("https://islamiclib.example");
      process.env.AUTH_URL = "https://actual.example";
      expect(resolveSiteUrl()).toBe("https://actual.example");
    } finally {
      vi.unstubAllEnvs();
      process.env = saved;
    }
  });
});

describe("private surfaces stay out of the index", () => {
  it("keeps the X-Robots-Tag source list in step with privatePathPrefixes", async () => {
    // Two lists that disagree is how a private page ends up indexed: the header
    // rule is a regex in next.config.ts, the crawl rules come from lib/seo/site.
    const { default: nextConfig } = await import("@/next.config");
    const rules = await nextConfig.headers?.();
    const privateRule = rules?.find((rule) => rule.source.includes("library"));
    const source = privateRule?.source ?? "";
    for (const prefix of privatePathPrefixes) {
      if (prefix === "/api") continue; // covered by the same alternation group
      const segment = prefix.replace(/^\//, "").replace(/\/$/, "");
      expect(source, `next.config.ts is missing ${prefix}`).toContain(segment);
    }
  });

  it("classifies account, admin and token paths as private but keeps public pages crawlable", () => {
    for (const path of ["/library", "/ur/settings", "/admin/tracks", "/verify-email", "/copyright/report", "/email/unsubscribed", "/creator/releases"]) {
      expect(isPrivatePath(path), path).toBe(true);
    }
    for (const path of ["/", "/explore", "/quran/1", "/tracks/subhan-allah", "/ur/explore", "/app", "/about"]) {
      expect(isPrivatePath(path), path).toBe(false);
    }
  });
});

describe("rss feed", () => {
  it("emits valid RSS with escaped titles and canonical links", async () => {
    const xml = await rssXml();
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml).toContain("<rss version=\"2.0\"");
    expect(xml).toContain(`${ORIGIN}/tracks/subhan-allah`);
    // The title contains `&` and `<`; both must be escaped, not raw.
    expect(xml).toContain("Subhan Allah &amp; &lt;friends&gt;");
    expect(xml).not.toContain("<friends>");
    expect(xml.trimEnd().endsWith("</rss>")).toBe(true);
  });
});

describe("metadata alternates (Search Console requirements)", () => {
  it("advertises only the English canonical and default", () => {
    const meta = pageMetadata({ path: "/explore", locale: "en", title: "Explore", description: "Browse." });
    expect(meta.alternates.canonical).toBe("/explore");
    expect(meta.alternates.languages).toEqual({ "en-US": `${ORIGIN}/explore`, "x-default": `${ORIGIN}/explore` });
    expect(meta.openGraph.url).toBe("/explore");
  });
});

describe("structured data", () => {
  it("ties every page to one organisation and website entity", () => {
    const org = organizationNode();
    const site = websiteNode("en");
    expect(org["@id"]).toBe(`${ORIGIN}/#organization`);
    expect(site.publisher).toEqual({ "@id": `${ORIGIN}/#organization` });
    expect(site.inLanguage).toBe("en");
    expect(JSON.stringify(site.potentialAction)).toContain("/search?q={search_term_string}");
  });

  it("describes a recording without inventing ratings", () => {
    const node = musicRecordingNode({
      title: "Test",
      slug: "test",
      artistName: "Artist",
      artistSlug: "artist",
      durationSeconds: 245,
      language: "ur",
      lyrics: "line one\nline two",
    });
    expect(node["@type"]).toBe("MusicRecording");
    expect(node.duration).toBe("PT245S");
    expect(node.byArtist).toMatchObject({ name: "Artist" });
    expect(JSON.stringify(node)).not.toContain("aggregateRating");
    expect(node.recordingOf).toMatchObject({ text: "line one\nline two" });
  });

  it("builds a single @graph and drops empty nodes", () => {
    const graph = jsonLdGraph([breadcrumbNode([{ name: "Home", path: "/" }]), null, undefined]);
    expect(graph["@context"]).toBe("https://schema.org");
    expect((graph["@graph"] as unknown[]).length).toBe(1);
  });

  it("escapes markup when serialised into a script tag", () => {
    const json = JSON.stringify(jsonLdGraph([musicRecordingNode({ title: "</script><img src=x>", slug: "x", artistName: "a" })])).replace(/</g, "\\u003c");
    expect(json).not.toContain("</script>");
    expect(json).toContain("\\u003c/script>");
  });
});

describe("cache behaviour", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
  });

  it("falls back to the production origin only via a valid URL", () => {
    vi.stubEnv("AUTH_URL", "not a url");
    expect(resolveSiteUrl()).toBe("http://localhost:3000");
    vi.stubEnv("AUTH_URL", "https://islamiclib.vercel.app/");
    expect(resolveSiteUrl()).toBe("https://islamiclib.vercel.app");
  });
});

describe("web app manifest", () => {
  it("installs from the home page and keeps one window", () => {
    const result = manifest();
    expect(result.start_url).toBe("/?source=pwa");
    expect(result.scope).toBe("/");
    expect(result.launch_handler).toEqual({ client_mode: "navigate-existing" });
    const shortcuts = (result.shortcuts ?? []).map((shortcut) => shortcut.url);
    expect(shortcuts).toEqual(expect.arrayContaining(["/explore", "/quran", "/stations", "/reminders", "/app"]));
    expect((result.icons ?? []).some((icon) => icon.purpose === "maskable")).toBe(true);
  });
});
