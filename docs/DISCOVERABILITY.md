# Discoverability: metadata, sitemaps, robots, RSS and llms.txt

Everything a crawler or an answer engine reads is generated from code in this
repository — there are no hand-maintained XML files to drift out of sync.

## Where each surface lives

| Surface | File | Cached |
| --- | --- | --- |
| Page metadata (title, description, canonical, hreflang, Open Graph, Twitter) | `lib/seo/site.ts` (`pageMetadata`, `languageAlternates`) and `app/[lang]/layout.tsx` | static |
| Structured data (JSON-LD) | `lib/seo/json-ld.ts` + `app/ui/json-ld.tsx` | static |
| Sitemaps | `app/sitemap.ts` (`generateSitemaps`) | request-time (`io()`) |
| Sitemap index | `app/sitemap-index.xml/route.ts` + rewrite in `next.config.ts` | 1 h |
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

Next.js generates the child files for a `generateSitemaps` route but **not** an
index, and a Route Handler cannot live at `/sitemap.xml` because that collides with
the `sitemap.ts` metadata route (`Conflicting route and metadata at /sitemap.xml`).
So:

- the index is served at `/sitemap-index.xml` (`app/sitemap-index.xml/route.ts`);
- `next.config.ts` rewrites `/sitemap.xml` → `/sitemap-index.xml`.

That gives Search Console and Bing the single conventional URL they expect, while
the file itself is always a valid `<sitemapindex>`. `robots.txt` also advertises
`/sitemap.xml`. A user only ever submits one address; both consoles then read the
index and discover the seven children.

Each child is generated per request on purpose (`io()`): the catalogue queries are
Mongo aggregations over tens of thousands of rows, and prerendering them at build
time is both slow and immediately stale. Response caching is the platform's job,
not an `export const revalidate` (unsupported with `cacheComponents`).

A briefly unavailable database yields an **empty group with HTTP 200**, never a
5xx — Search Console reports a 5xx as *"Couldn't fetch"* and can drop the whole
file, whereas an empty list simply re-crawls next time.

`lastmod` for static pages and the Qur'an is derived from the release version, not
the request time. A `lastmod` that moves on every crawl teaches Google to ignore
the field.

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

## Search Console / Bing Webmaster setup

Verification is supported three ways, so any of them works:

1. **HTML file (Google, already in the repo).** `public/google9a656a2d77e60f48.html`
   is served at the site root.
2. **Meta tag.** Set `GOOGLE_SITE_VERIFICATION` / `BING_SITE_VERIFICATION` /
   `YANDEX_VERIFICATION` and redeploy. The tag is rendered on every page.
   ⚠️ These are read at **build time** (like every `metadata` export), so set the
   variable in Vercel *before* the deployment you verify against — adding it to a
   running deployment does nothing until the next build.
3. **DNS record.** No code involved.

Then:

- Set `NEXT_PUBLIC_SITE_URL` (or `AUTH_URL`) to the production origin before you
  submit anything: every canonical, alternate and sitemap URL is derived from it,
  and `localhost:3000` in a submitted sitemap is rejected.
- Submit **one** sitemap URL: `https://<origin>/sitemap.xml`. Both consoles read
  the index and discover the seven children.
- Bing: "Submit URL" / IndexNow is not wired up; the sitemap is the supported path.

### What both consoles check, and where this app satisfies it

| Requirement | Where |
| --- | --- |
| `robots.txt` reachable and not blocking the sitemap | `app/robots.ts` |
| Sitemap is valid XML, ≤ 50k URLs / file | `app/sitemap.ts` (7 groups) |
| Every sitemap URL returns 200, canonical and indexable | detail pages + `publicPaths` |
| No `noindex` on an advertised URL | `tests/seo-discoverability.test.ts` |
| Self-referencing canonical per language | `languageAlternates(path, locale)` |
| Reciprocal `hreflang` set on every alternate | `pageMetadata` + proxy `?lang=` |
| Structured data parses (no invented fields) | `lib/seo/json-ld.ts` |
| Private paths `noindex` *and* disallowed | `privatePathPrefixes` → robots, headers, proxy |

The last row matters: blocking a URL *without* a `noindex` produces
"Indexed, though blocked by robots.txt" in Search Console. `next.config.ts` sends
`X-Robots-Tag: noindex, nofollow` for the public private paths, and `proxy.ts`
mirrors it for the localized paths it rewrites to internally (`/ur/library`),
which the Next.js header rule never sees. A test asserts the header list matches
`privatePathPrefixes`.
