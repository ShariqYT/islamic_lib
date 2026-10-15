# Frontend consistency audit

## Selected palette

Indigo + Mint: primary `#5360A8`, accent `#BEEBD7`, light background `#F5F7FC`, text `#23283D`. Dark mode uses `#10141F` with a lighter indigo accent. Browser regressions assert the actual rendered header controls, sign-in button, mint CTA, and background in both themes.

## Scope and limits

- Inventoried all 57 page routes. This is a shared-theme consistency pass, not a claim that every page received a new layout.
- Refreshed legacy decorative green colors at their source in globals.css, including dark-mode/hover states. Intentional mint accents and semantic success/error colors remain.
- Standardized shared form controls, cards, focus states, account/admin surfaces, player surfaces, and legal pages. Updated browser theme colors, app icons, and the standalone error screen.
- Removed the temporary preview directory, demo data, preview stylesheet, and footer link. /preview, /preview/user, and /preview/admin return 404.
- Backend authentication, permissions, models, services, and API handlers are unchanged.

## Verification

- 119 unit tests passed; TypeScript and targeted ESLint passed.
- 11 Chromium end-to-end tests passed, including public navigation, light/dark sign-in control colors, theme persistence, mobile overflow, preview removal, and private-route access checks.
- Browser-inspected 19 public/auth routes at desktop/mobile sizes and in light/dark modes. The mobile homepage orbit overflow found during this audit was fixed and covered by an end-to-end test.
- HTTP-smoke-checked 51 static routes; all ended at HTTP 200, including redirects to sign-in. A redirect does not verify the protected page behind it.
- Six record-dependent routes were source-reviewed only: no populated database or authenticated users were available. Signed-in admin/listener/creator screens and populated catalog/player states still require a real test database for visual and functional verification.

## Route inventory

| Route | Verification |
| --- | --- |
| `/` | HTTP 200; shared CSS/source audit. Protected/data-dependent contents may still require configuration. |
| `/about` | HTTP 200; shared CSS/source audit. Protected/data-dependent contents may still require configuration. |
| `/admin` | HTTP 200 after redirect to `/admin/login?callbackUrl=%2Fadmin`; protected contents not visually verified. |
| `/admin/albums` | HTTP 200 after redirect to `/admin/catalog?entity=albums`; protected contents not visually verified. |
| `/admin/artists` | HTTP 200 after redirect to `/admin/catalog?entity=artists`; protected contents not visually verified. |
| `/admin/audit-logs` | HTTP 200 after redirect to `/admin/login?callbackUrl=%2Fadmin%2Faudit-logs`; protected contents not visually verified. |
| `/admin/catalog` | HTTP 200; shared CSS/source audit. Protected/data-dependent contents may still require configuration. |
| `/admin/copyright` | HTTP 200; shared CSS/source audit. Protected/data-dependent contents may still require configuration. |
| `/admin/creators` | HTTP 200 after redirect to `/admin/login?callbackUrl=%2Fadmin%2Fcreators`; protected contents not visually verified. |
| `/admin/login` | HTTP 200; shared CSS/source audit. Protected/data-dependent contents may still require configuration. |
| `/admin/moderation` | HTTP 200 after redirect to `/admin/login?callbackUrl=%2Fadmin%2Fmoderation`; protected contents not visually verified. |
| `/admin/notifications` | HTTP 200 after redirect to `/admin/login?callbackUrl=%2Fadmin%2Fnotifications`; protected contents not visually verified. |
| `/admin/playlists` | HTTP 200 after redirect to `/admin/login?callbackUrl=%2Fadmin%2Fplaylists`; protected contents not visually verified. |
| `/admin/reports` | HTTP 200 after redirect to `/admin/copyright`; protected contents not visually verified. |
| `/admin/settings` | HTTP 200 after redirect to `/admin/login?callbackUrl=%2Fadmin%2Fsettings`; protected contents not visually verified. |
| `/admin/submissions` | HTTP 200; shared CSS/source audit. Protected/data-dependent contents may still require configuration. |
| `/admin/tracks` | HTTP 200 after redirect to `/admin/catalog?entity=tracks`; protected contents not visually verified. |
| `/admin/users` | HTTP 200; shared CSS/source audit. Protected/data-dependent contents may still require configuration. |
| `/albums/[slug]` | Shared CSS/source audit only; needs a real record. |
| `/artists/[slug]` | Shared CSS/source audit only; needs a real record. |
| `/copyright` | HTTP 200; shared CSS/source audit. Protected/data-dependent contents may still require configuration. |
| `/copyright/report` | HTTP 200; shared CSS/source audit. Protected/data-dependent contents may still require configuration. |
| `/creator` | HTTP 200 after redirect to `/login?callbackUrl=%2Fcreator`; protected contents not visually verified. |
| `/creator/analytics` | HTTP 200 after redirect to `/login?callbackUrl=%2Fcreator%2Fanalytics`; protected contents not visually verified. |
| `/creator/profile` | HTTP 200 after redirect to `/login?callbackUrl=%2Fcreator%2Fprofile`; protected contents not visually verified. |
| `/creator/releases` | HTTP 200 after redirect to `/login?callbackUrl=%2Fcreator%2Freleases`; protected contents not visually verified. |
| `/creators` | HTTP 200; shared CSS/source audit. Protected/data-dependent contents may still require configuration. |
| `/creators/[id]` | Shared CSS/source audit only; needs a real record. |
| `/explore` | HTTP 200; shared CSS/source audit. Protected/data-dependent contents may still require configuration. |
| `/forgot-password` | HTTP 200; shared CSS/source audit. Protected/data-dependent contents may still require configuration. |
| `/history` | HTTP 200; shared CSS/source audit. Protected/data-dependent contents may still require configuration. |
| `/library` | HTTP 200; shared CSS/source audit. Protected/data-dependent contents may still require configuration. |
| `/library/albums` | HTTP 200; shared CSS/source audit. Protected/data-dependent contents may still require configuration. |
| `/library/artists` | HTTP 200; shared CSS/source audit. Protected/data-dependent contents may still require configuration. |
| `/library/liked` | HTTP 200; shared CSS/source audit. Protected/data-dependent contents may still require configuration. |
| `/library/playlists` | HTTP 200; shared CSS/source audit. Protected/data-dependent contents may still require configuration. |
| `/library/playlists/[playlistId]` | Shared CSS/source audit only; needs a real record. |
| `/login` | HTTP 200; shared CSS/source audit. Protected/data-dependent contents may still require configuration. |
| `/my-submissions` | HTTP 200; shared CSS/source audit. Protected/data-dependent contents may still require configuration. |
| `/new-releases` | HTTP 200; shared CSS/source audit. Protected/data-dependent contents may still require configuration. |
| `/notifications` | HTTP 200; shared CSS/source audit. Protected/data-dependent contents may still require configuration. |
| `/offline` | HTTP 200; shared CSS/source audit. Protected/data-dependent contents may still require configuration. |
| `/playlists` | HTTP 200; shared CSS/source audit. Protected/data-dependent contents may still require configuration. |
| `/playlists/[playlistId]` | Shared CSS/source audit only; needs a real record. |
| `/privacy` | HTTP 200; shared CSS/source audit. Protected/data-dependent contents may still require configuration. |
| `/profile` | HTTP 200 after redirect to `/login`; protected contents not visually verified. |
| `/recommendations` | HTTP 200; shared CSS/source audit. Protected/data-dependent contents may still require configuration. |
| `/register` | HTTP 200; shared CSS/source audit. Protected/data-dependent contents may still require configuration. |
| `/reset-password` | HTTP 200; shared CSS/source audit. Protected/data-dependent contents may still require configuration. |
| `/search` | HTTP 200; shared CSS/source audit. Protected/data-dependent contents may still require configuration. |
| `/settings` | HTTP 200 after redirect to `/login`; protected contents not visually verified. |
| `/settings/verify-email` | HTTP 200; shared CSS/source audit. Protected/data-dependent contents may still require configuration. |
| `/terms` | HTTP 200; shared CSS/source audit. Protected/data-dependent contents may still require configuration. |
| `/tracks/[slug]` | Shared CSS/source audit only; needs a real record. |
| `/trending` | HTTP 200; shared CSS/source audit. Protected/data-dependent contents may still require configuration. |
| `/upload` | HTTP 200; shared CSS/source audit. Protected/data-dependent contents may still require configuration. |
| `/verify-email` | HTTP 200; shared CSS/source audit. Protected/data-dependent contents may still require configuration. |
