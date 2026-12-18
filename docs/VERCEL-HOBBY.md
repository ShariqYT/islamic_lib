# Vercel Hobby — cost & performance profile

These measures are in the repository; Vercel behavior and dashboard settings also affect the results. They target four important Hobby meters: **Fluid Active CPU**,
**Image Optimization (transformations + cache writes)**, **Fast Origin
Transfer**, and **CDN Requests**. Actual savings depend on traffic and cache hit rates; compare the Vercel dashboard before and after deployment.

---

## 1. `/app` page — a download page that never dead-ends

The page used to link to `/api/releases/download/...` for assets that did not
exist and to fall back to an anchor (`/app#app-steps-title`) when GitHub was
unreachable or the repo was private. That produced buttons which silently did
nothing.

Now (`app/(site)/app/page.tsx`, `lib/releases/download-availability.ts`):

* **MSI is the recommendation.** `RECOMMENDED_WINDOWS_FORMAT = "msi"` drives the
  primary button, the card label and the desktop update checker; the NSIS
  `.exe` is offered as “Also available”.
* **Only real assets are offered.** `lib/releases.ts` no longer synthesises a
  URL or file name for a missing asset — an absent asset is `null`.
* **Private repo / missing file / GitHub down ⇒ disabled button + reason.**
  `resolveDownload()` returns `{ enabled: false, reason }`; the page renders a
  disabled button plus an explanatory note, and the route answers
  `404/409/503` with a message instead of redirecting.
* **Same browser download.** `app/ui/download-button.tsx` asks
  `/api/releases/download/<platform>?format=json` whether the file exists, then
  triggers a single same-tab navigation (no `target="_blank"`, so no pop-up
  blocker kills it).
* **Not streamed through our origin.** The download route resolves the asset (and a
  short-lived signed URL when a token is configured) and redirects once; the
  browser saves the file without a second window.

## 2. Fluid Active CPU

| Before | After |
| --- | --- |
| `getLatestRelease()` called `api.github.com` on **every** `/app` render and every `/api/releases/latest` hit | `getLatestReleaseCached()` / `fetchGithubReleaseStateCached()` use `"use cache" + cacheLife("hours") + cacheTag("github-release")`; hourly lifetime, subject to per-instance cache eviction and revalidation |
| `/app` revalidated every **5 min** (build output showed `Revalidate 5m`) | **1 h** (`1h / 1d` in the build table) |
| Hisn al-Muslim proxy refetched upstream on every open, `no-store` | Upstream `revalidate: 86400`, response `s-maxage=86400, stale-while-revalidate=604800` |
| OG cards re-rendered (Satori + resvg WASM) per crawler hit | `Cache-Control: s-maxage=2592000, stale-while-revalidate=604800` set inside `ogCard()` |
| `/api/releases/latest` edge TTL 60 s | 3600 s with 24 h stale-while-revalidate |
| Function ceiling unbounded | `vercel.json` → API routes `maxDuration: 10`, pages and OG `15` |
| Two regions possible | `regions: ["bom1"]` — one region, next to the database, so Mongo round-trips do not cross an ocean |

## 3. Image Optimization — switched off

`next.config.ts` → `images: { unoptimized: true }`.

Every `<Image>` in the app already passed `unoptimized`; the config now makes it
global. No transformations are billed and **no optimizer cache writes** are
created. Artwork is served at its original uploaded size, not resized by Vercel. Large uploaded covers can still use significant browser bandwidth and R2 egress; choose suitably sized images before upload.

## 4. Fast Origin Transfer

* Static assets (`/_next/static`, `/brand`, `/releases`) get long-lived CDN
  cache headers in `vercel.json`, so repeat visits are served from the edge and
  do not stream from the function origin.
* Audio and artwork are **presigned R2 URLs**, not proxied through Vercel; the
  only bytes that cross the function boundary are JSON.
* Downloads redirect to the asset instead of streaming the installer through a
  function.
* Generated OG images and Hisn JSON use month/day edge lifetimes. Other dynamic responses still use functions.
* Static word-by-word Qur’an JSON and prayer illustrations have bounded browser and CDN caching. Changes to these files may take up to a day or a week respectively to reach all caches.

## 5. Lower repeated application work

* Public home/admin aggregate statistics are cached for five minutes per warm
  function instance; the UI identifies them as potentially a few minutes old.
  Missing database results still show as unavailable, not fabricated totals.
  This is not a shared durable cache, so cold starts and multiple instances may
  each recompute. No authenticated data is placed in this cache.
* Cross-device player state polls once per minute while visible rather than
  twice, and still refreshes when the window regains focus. Sync across two
  active devices may take up to a minute; listening history and qualifying-play
  tracking retain their existing intervals.
* Catalog track cards no longer prefetch each visible track, artist and album.
  This can reduce speculative function work and transferred RSC payloads, at
  the cost of slightly slower first navigation to those links.
* Brand PNGs are compressed losslessly. On-the-fly image optimization remains
  disabled; artwork redirects, signed media and rights checks remain uncached.

## 6. CDN Requests

* `optimizePackageImports: ["lucide-react"]` keeps icon barrels tree-shaken, so
  each route fetches only the chunks it renders.
* `cacheComponents` + `partialPrefetching` stay enabled: eligible HTML shells can be cached and prefetched links reuse the same payload.
* Selected public catalog lists use `s-maxage=60` and `stale-while-revalidate=300`; private or permission-sensitive endpoints remain uncached.

## 7. Scheduled work is disabled

`vercel.json` declares no Vercel cron jobs. The download-count and maintenance
routes are not invoked automatically; queued cleanup and retry work remains
pending until an operator invokes the appropriate protected route manually.
Do not configure an external scheduler if the deployment must have no scheduled
background work. Vercel may keep a function instance warm briefly after a
request, but with no incoming requests or configured schedules the application
does not intentionally execute work.
* **Per-page dynamic streaming** — eligible pages use partial prerender (`◐`): the shell is cached, but auth-dependent and other dynamic fragments still execute per request. `next build` shows them in the route table so the
  count of dynamic pages stays visible.
* **Cloudflare** — nothing in the app requires Cloudflare; all caching above is
  standard `Cache-Control`/`s-maxage`, which any CDN in front of Vercel will
  honour. If Cloudflare sits in front, keep its cache level at *Standard* and do
  not enable “Cache Everything”, or authenticated pages would be shared.

## 8. Verifying after a deploy

```bash
# check the release response cache policy (cache misses may still invoke the function)
curl -sI https://islamiclib.vercel.app/api/releases/latest | grep -i cache-control
# should be a redirect (302) to a real asset, or a 404/409/503 with JSON
curl -s "https://islamiclib.vercel.app/api/releases/download/windows-msi?format=json"
# should be immutable/long-lived
curl -sI https://islamiclib.vercel.app/brand/islamiclib-opengraph.png | grep -i cache-control
```
