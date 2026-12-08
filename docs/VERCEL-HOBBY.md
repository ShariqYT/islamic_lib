# Vercel Hobby — cost & performance profile

Everything here is enforced by code in this repository, not by dashboard
settings. It targets the four Hobby meters that matter: **Fluid Active CPU**,
**Image Optimization (transformations + cache writes)**, **Fast Origin
Transfer**, and **CDN Requests**. All 344 unit tests and `next build` pass with
this configuration.

---

## 1. `/app` page — a download page that never dead-ends

The page used to link to `/api/releases/download/...` for assets that did not
exist and to fall back to an anchor (`/app#app-steps-title`) when GitHub was
unreachable or the repo was private. That produced buttons which silently did
nothing.

Now (`app/[lang]/app/page.tsx`, `lib/releases/download-availability.ts`):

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
* **Streamed through our origin.** The download route resolves the asset (and a
  short-lived signed URL when a token is configured) and redirects once; the
  browser saves the file without a second window.

## 2. Fluid Active CPU

| Before | After |
| --- | --- |
| `getLatestRelease()` called `api.github.com` on **every** `/app` render and every `/api/releases/latest` hit | `getLatestReleaseCached()` / `fetchGithubReleaseStateCached()` use `"use cache" + cacheLife("hours") + cacheTag("github-release")`; one invocation per hour covers all visitors |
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
created. Artwork is served at its source size (600×600 catalogue tiles, 96 px
avatars), which is what the layouts use anyway.

## 4. Fast Origin Transfer

* Static assets (`/_next/static`, `/brand`, `/releases`) get long-lived CDN
  cache headers in `vercel.json`, so repeat visits are served from the edge and
  do not stream from the function origin.
* Audio and artwork are **presigned R2 URLs**, not proxied through Vercel; the
  only bytes that cross the function boundary are JSON.
* Downloads redirect to the asset instead of streaming the installer through a
  function.
* OG images and Hisn JSON are the only image/text payloads still produced by a
  function, both now with month/day edge lifetimes.

## 5. CDN Requests

* `optimizePackageImports: ["lucide-react"]` keeps icon barrels tree-shaken, so
  each route fetches only the chunks it renders.
* `cacheComponents` + `partialPrefetching` stay enabled: HTML is edge-cached per
  locale and prefetched links reuse the same payload.
* `/api/catalog/*` responses keep `s-maxage` (60 s) + `stale-while-revalidate`
  (300 s), so browsing does not re-query MongoDB per keystroke.

## 6. Known limits on Hobby (documented, not hidden)

* **Cron frequency** — Hobby allows daily crons only. `vercel.json` therefore
  declares just the daily maintenance job. Reminder fan-out (`/api/cron/reminders`)
  must be triggered by an external scheduler on Hobby; it is *not* in the cron
  list, because a sub-daily expression fails the deploy on Hobby.
* **Per-page dynamic streaming** — the `[lang]` segment is delivered as partial
  prerender (`◐`): the shell is cached, but locale and auth-dependent fragments
  still execute per request. `next build` shows them in the route table so the
  count of dynamic pages stays visible.
* **Cloudflare** — nothing in the app requires Cloudflare; all caching above is
  standard `Cache-Control`/`s-maxage`, which any CDN in front of Vercel will
  honour. If Cloudflare sits in front, keep its cache level at *Standard* and do
  not enable “Cache Everything”, or authenticated pages would be shared.

## 7. Verifying after a deploy

```bash
# should be a single GitHub-backed render, then cache hits
curl -sI https://islamiclib.vercel.app/api/releases/latest | grep -i cache-control
# should be a redirect (302) to a real asset, or a 404/409/503 with JSON
curl -s "https://islamiclib.vercel.app/api/releases/download/windows-msi?format=json"
# should be immutable/long-lived
curl -sI https://islamiclib.vercel.app/brand/islamiclib-opengraph.png | grep -i cache-control
```
