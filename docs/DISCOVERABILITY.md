# Discoverability: metadata, sitemaps, robots, RSS and llms.txt

Everything a crawler or an answer engine reads is generated from code in this
repository — there are no hand-maintained XML files to drift out of sync.

## Where each surface lives

| Surface | File | Cached |
| --- | --- | --- |
| Page metadata (title, description, canonical, hreflang, Open Graph, Twitter) | `lib/seo/site.ts` (`pageMetadata`, `languageAlternates`) and `app/[lang]/layout.tsx` | static |
| Structured data (JSON-LD) | `lib/seo/json-ld.ts` + `app/ui/json-ld.tsx` | static |
| Sitemaps | `app/sitemap.ts` (`generateSitemaps`) | request-time (`io()`) |
| robots.txt | `app/robots.ts` | static |
| RSS | `app/rss.xml/route.ts` → `lib/seo/rss.ts` | 1 h (`use cache`) |
| llms.txt | `app/llms.txt/route.ts` → `lib/seo/llms.ts` | 1 h (`use cache`) |
| llms-full.txt | `app/llms-full.txt/route.ts` → `lib/seo/llms.ts` | 1 h (`use cache`) |
| Web app manifest | `app/manifest.ts` | static |
| Language routing | `proxy.ts` (`?lang=` and the cookie) | — |

## One origin, one list

`resolveSiteUrl()` in `lib/seo/site.ts` is the only place the canonical origin is
decided: `NEXT_PUBLIC_SITE_URL`, then `AUTH_URL`, then `localhost:3000`. Every
crawler-facing surface imports it, so an sitemap entry, a `hreflang` link, an RSS
`<link>`, a JSON-LD `@id` and a `<link rel="canonical">` can never disagree.

The same file exports:

- `publicPaths` — the only paths advertised in `llms.txt` and the sitemap. It
  contains routes that actually exist (there is no `/tracks`, `/artists` or
  `/albums` hub page — those are detail-only segments).
- `privatePathPrefixes` — the only list of private prefixes. `robots.txt`
  (`Disallow`), `next.config.ts` (`X-Robots-Tag`) and per-page `noindex` all read
  it, so adding a private route is a one-line change.
- `sitemapGroups` — enumerated by both `app/sitemap.ts` and `robots.txt`.

## Sitemaps

`app/sitemap.ts` uses `generateSitemaps` to publish one sitemap per content group
at `/sitemap/<group>.xml`:

```
/sitemap/pages.xml      /sitemap/playlists.xml
/sitemap/artists.xml    /sitemap/creators.xml
/sitemap/albums.xml     /sitemap/quran.xml
/sitemap/tracks.xml
```

Each `<url>` carries `<xhtml:link rel="alternate" hreflang="…">` for all ten
interface languages plus `x-default`.

Two things worth knowing:

- **There is no `/sitemap.xml`.** Next.js generates the child files for a
  `generateSitemaps` route but not an index, and a Route Handler at
  `/sitemap.xml` collides with the `sitemap.ts` metadata route
  (`Conflicting route and metadata at /sitemap.xml`). `robots.txt` therefore
  lists every child sitemap on its own `Sitemap:` line, which Google reads the
  same way.
- The file is generated per request on purpose (`io()`): the catalogue queries are
  Mongo aggregations over tens of thousands of rows, and prerendering them at
  build time is both slow and immediately stale. Response caching is handled by
  the platform, not by an `export const revalidate` (unsupported with
  `cacheComponents`).

## Language alternates

The site serves one URL per language through the `nl-lang` cookie, so:

- the canonical URL is the **clean path** (`/explore`), never `/ur/explore`;
- each language is a real, crawlable alternate at `?lang=<code>`
  (`/explore?lang=ur`), which `proxy.ts` honours by rewrites and then strips from
  the URL the page sees. A crawler sends no cookies, so without this every
  alternate would silently render English;
- an unknown `?lang=` value is dropped with a redirect instead of rendering
  unlocalized content under an indexable URL.

## robots.txt

Three rule blocks:

1. `*` — allow everything, disallow every `privatePathPrefixes` entry.
2. AI crawlers (`GPTBot`, `OAI-SearchBot`, `ClaudeBot`, `PerplexityBot`,
   `Google-Extended`, …) — same allow/deny split, explicitly permitted to read
   `/llms.txt`, `/llms-full.txt` and `/rss.xml`.
3. `Googlebot`, `Bingbot` — same allow/deny split.

## llms.txt

`/llms.txt` follows <https://llmstxt.org>: what the project is, the canonical
origin, the language rule, then grouped links (Listen / Read and worship / About
the project), the machine-readable files, and an explicit "do not crawl" section
for account, admin, library and token paths.

`/llms-full.txt` appends the published catalogue (title, artist, language,
recording type, canonical URL) and all 114 surah URLs, so an answer engine can
cite a page without crawling the JSON API.

## Structured data

One `<script type="application/ld+json">` per page containing a single `@graph`:

- `Organization` + `WebSite` on every page (root layout), with `@id`s other nodes
  reference (`…/#organization`, `…/#website`).
- `MusicRecording` on a track page (with `recordingOf` lyrics when present),
  `MusicAlbum` on a release, `MusicPlaylist` on a playlist, `MusicGroup` on an
  artist, `Book` on a surah, `WebApplication` on `/app`, plus a `BreadcrumbList`.
- Content is escaped (`<` → `\u003c`) before it reaches the script body, so a
  database title containing `</script>` cannot inject markup.
- Nothing is invented: no `aggregateRating`, no fake offers, no unpublished
  records.

## Verification

```bash
npx vitest run tests/seo-discoverability.test.ts   # 17 assertions
npx next build && npx next start -p 3000

curl -s localhost:3000/robots.txt
curl -s localhost:3000/sitemap/pages.xml | head
curl -s localhost:3000/llms.txt | head -30
curl -s localhost:3000/rss.xml | head
curl -s localhost:3000/ | grep -o '<link rel="canonical"[^>]*>'
curl -s "localhost:3000/explore?lang=ur" | grep -o '<html lang="[a-z]*"'
```

The `next build` route table should show `○` (static) for `robots.txt`,
`llms.txt`, `llms-full.txt`, `rss.xml` and `manifest.webmanifest`, and `ƒ` for
`/sitemap/[__metadata_id__]`.

## Search Console setup

1. Set `NEXT_PUBLIC_SITE_URL` (or `AUTH_URL`) to the production origin.
2. Set `GOOGLE_SITE_VERIFICATION` / `BING_SITE_VERIFICATION` — the meta tag
   appears automatically on every page.
3. Submit each `/sitemap/<group>.xml` URL once (or submit `robots.txt`, which
   lists them all).
