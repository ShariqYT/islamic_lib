# Search and answer-engine discoverability

## Public surfaces

- `lib/seo/site.ts` defines the canonical origin, public routes, private route
  prefixes and shared metadata helpers. In production `AUTH_URL` takes priority
  over `NEXT_PUBLIC_SITE_URL`, then the Vercel production hostname/fallback. The
  configured origin should be the intended public canonical domain.
- `app/robots.ts` advertises `/sitemap.xml` and applies the existing bot policy.
  `/api/` remains blocked, with a narrow exception for public published track
  artwork at `/api/catalog/tracks/*/artwork`. The matching header exception in
  `next.config.ts` removes the general API `noindex` rule for this route only;
  the artwork handler still validates publication and signs a short-lived R2 URL.
- `/sitemap.xml` is an index; the children include public pages, prayer-guide
  details, surahs, artists, albums, tracks, playlists and creators. Catalogue
  groups are split into 5,000-entry shards when needed. Public candidate counts
  are conservative upper bounds; filtering unpublished related records can make
  the last shard empty, but cannot omit eligible results. Index and child data
  are cached on demand with a five-minute expiry and stale revalidation. A database
  failure on a cache miss returns an error for the index and child ID validation,
  rather than an apparently complete but truncated index. Cached responses may
  still be served during an outage. Catalogue changes or takedowns may remain
  visible during stale revalidation; CDN caching can add delay. Do not treat this
  as an immediate removal mechanism.
- `lib/seo/json-ld.ts` supplies JSON-LD for public pages; `app/ui/json-ld.tsx`
  escapes markup. Never invent reviews, ratings, author credentials or FAQ
  answers. Google rich results have type-specific eligibility rules and are not
  guaranteed by JSON-LD. Google discontinued FAQ rich results in 2026.
- `/llms.txt`, `/llms-full.txt` and `/rss.xml` provide additional public
  discovery; AI services may ignore `llms.txt`. These endpoints have caches;
  they do not start background jobs.

## Privacy, crawl policy and cost

Robots rules are voluntary crawl guidance, not access control. Private account,
admin and API routes remain authenticated and `noindex`; robots blocking can
prevent a crawler from seeing `noindex`. Verify previously indexed URLs in
Search Console and use its removal tools where needed. Do not expose account
pages or tokens just to make their directives crawlable.

The bot policy is unchanged: GPTBot and other named AI crawlers are currently
allowed on public content. This includes crawlers associated with training. Get
an explicit owner decision before changing that policy.

Sitemap count and child caches are request-driven, not scheduled. On a cold
cache, database counts and aggregation queries still cost CPU and database work;
crawlers can cause requests while no human is browsing. Artwork redirects keep
the existing 30-second CDN policy; do not increase it without considering the
signed URL lifetime and takedowns. Next image optimization remains disabled.
Monitor Vercel function invocations/active CPU, cache behavior and bandwidth,
plus MongoDB query load, before and after rollout. Do not cache private data.

## Verification and rollout

Run `corepack pnpm exec vitest run tests/seo-discoverability.test.ts tests/sitemap-shards.test.ts tests/security-headers.test.ts tests/artwork-delivery.test.ts`,
`corepack pnpm exec tsc --noEmit`, and `corepack pnpm build`. Tests mock the
database; test real public and private records against a staging database before
production, including over 5,000 candidates, page boundaries, moderation and
outages. Use the deployed origin and verify:

1. Fetch `/robots.txt`, `/sitemap.xml`, each advertised child and `/llms.txt`;
   verify status, XML, canonical URLs, cache headers and no private entries.
2. Check one published artwork URL can be crawled, while lyrics and other APIs
   still have `noindex` and are disallowed. Test missing/unpublished artwork.
3. Inspect actual rendered HTML and JSON-LD on home, track, artist, playlist,
   Qur'an and prayer-guide pages. Test canonical, Open Graph and missing routes.
4. In Google Search Console and Bing Webmaster Tools, verify the property, submit
   `/sitemap.xml`, inspect representative public/private URLs and monitor the
   indexing and crawl reports. Access to the owner's property is required.
5. Use Google's Rich Results Test for eligible structured data and PageSpeed
   Insights for field/lab performance. Schema.org validity is not the same as
   rich-result eligibility; neither guarantees rankings or AI citations.
6. Compare Vercel usage and error rates against a pre-rollout baseline. No
   dashboard results should be claimed without checking the deployed version.

References: [Google robots and noindex](https://developers.google.com/search/docs/crawling-indexing/robots-meta-tag),
[structured data guidance](https://developers.google.com/search/docs/appearance/structured-data/intro-structured-data),
[AI controls](https://developers.google.com/search/docs/fundamentals/gen-ai-controls).
