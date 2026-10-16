# NasheedLibrary development status

Updated: 2026-10-15

## Implementation status

The requested application feature set is implemented, including the recent public/admin UI refresh and word-level player highlighting. Production launch is not fully verified yet: the external checks below still need to be completed. Lyrics without timestamps now receive duration-weighted line and word timing automatically; the upload preview also supports one-click manual line timing. Automatic pacing is an estimate from text and track length, not speech recognition or forced alignment. Translations are entered by uploaders rather than generated automatically.

## Delivered

- [x] Responsive branded interface, accessible navigation and forms, light/dark themes with synchronous saved-theme initialization before the page body renders, system-theme detection, reduced-motion styles, and mobile layouts.
- [x] Premium rounded glass styling across public and admin views, redesigned home and Explore pages, refreshed header/footer, centered icon controls, toast notifications, upload previews/progress, and paginated Explore loading.
- [x] Shared component system on Radix UI primitives (Select, Dialog, Alert Dialog, Dropdown Menu, Accordion, Progress, Tabs) with Sonner toasts. Native selects and browser `alert`/`confirm` dialogs were replaced everywhere, including the player's lyrics-language and sleep-timer menus; a unit test guards against regressions.
- [x] Listener UI pass: unified track cards with perfectly round play buttons and track menus on Explore, Trending, Search, Recommendations, History, and the library; a header profile menu with sign out; a centered forgot-password card; an upload form whose optional details are grouped in an accordion, with a smooth animated progress panel; and redesigned My submissions (status tabs and progress timeline), Notifications (day groups, unread filter, mark-all-read), Settings (sectioned forms), and Creators (searchable, sortable directory plus profile pages with play-all).
- [x] Administration UI pass: compact admin sign-in without listener links or social buttons; a role-scoped analytics dashboard (Recharts) with KPI deltas, activity and growth charts, catalog health, top recordings, a needs-attention queue, and recent audit activity; a permission-aware sidebar with live queue counts; and redesigned users (table, role dialog, row menus), submissions and rights queues, catalog (search, accordion editors, create dialogs), creators, playlists, audit trail (day-grouped timeline), moderation hub, email delivery, and system configuration pages.
- [x] Public home, Explore, search, release and trending shelves, artist/album/track pages, public playlist directory and pages, About, Privacy, Terms, and Copyright pages. Public catalog visibility is checked against related artists/albums.
- [x] Catalog filters and pagination for title/transliteration, artist, album, approved lyrics/translations, language, and dates; Arabic letter/diacritic normalization and a bounded fuzzy fallback over recent public tracks. Public playlists can be searched by title and description. Search history is opt-in, local to the device, and clearable.
- [x] Credentials authentication, registration, email verification, password recovery, rate limits, secure password hashing, session checks/revocation, account settings, and confirmed account deletion.
- [x] Server-enforced role/permission checks and same-origin validation for browser mutations. Response security headers, private-page `noindex`, sitemap and robots metadata, Sentry privacy scrubbing, and audit records are implemented.
- [x] User library for saved tracks and albums, followed artists, private/public/unlisted playlists, playlist editing and reordering, searchable listening history, and paginated collection pages.
- [x] Persistent player that stays mounted across route changes, with queue controls, a mini-player close action, seek, volume, shuffle/repeat, Media Session support, fresh authorized media URLs, sleep timer, playback history, cross-session queue/position synchronization for signed-in users, and animated expanded-player transitions.
- [x] Lyrics with automatic duration-weighted timing when no cues are supplied, plus preview controls to capture individual line starts manually. Word-by-word karaoke highlighting outlines upcoming words and glows the active word; explicit Enhanced LRC word cues (`<MM:SS.xx>`) remain supported. Automatic pacing is approximate because it does not recognize speech; uploader-provided timestamps give a closer match. Translation selection is uploader-provided.
- [x] Permission-gated offline listening: submitters can explicitly authorize device downloads, the server only issues offline URLs for eligible public tracks, and the PWA stores audio locally with per-track/library limits and an offline recordings page.
- [x] Private, explainable recommendations: recent qualifying listens, saved tracks, followed public artists, language preferences, and shared trends rank public tracks; played/saved picks are skipped and artist repetition is limited.
- [x] Public verified creator profiles: only verified profiles from active accounts appear in the directory; profiles list currently public recordings, use current catalog visibility checks, and return to review when verified details change.
- [x] Direct-to-private-R2 submission uploads for audio and optional artwork, metadata/rights declarations, server-side signature and duration verification, uploader status and withdrawal, and private moderator previews.
- [x] Submission review with approval, rejection and change requests, required notes, transactional publication, notifications, and audit events. Public media access is limited to published tracks whose linked catalog records remain public.
- [x] Admin refinement for assigned in-review submissions and published catalog tracks: correct title, artist/album links, language, description, credits, lyrics, translations, timestamps, and catalog visibility. Reviewers can stamp lyric lines from audio playback; unstamped lines retain the automatic timing path. Changes are audited. The uploader’s rights/offline declarations and original audio remain protected.
- [x] Copyright reports with optional private evidence, reviewer decisions, takedowns, claimant notices, and retryable email delivery.
- [x] Creator profile review, release views, and permitted play analytics; administration for catalog, users, playlists, submissions, moderation, rights reports, notifications, settings, and audit logs.
- [x] MongoDB-backed notification/email outboxes, bounded retries, and the protected daily maintenance route. Deployment and free-tier constraints are documented in [DEPLOYMENT.md](./DEPLOYMENT.md).
- [x] Unit and end-to-end coverage uses mocked/local workflows and does not send email, call the production maintenance route, promote an administrator, or upload real media.

- [x] Sign-in required to listen (dialog for signed-out visitors, `401` from media routes), mobile header order fixed (brand left, search/theme/account and menu right), and multilingual typography: Inter for Latin, Noto Naskh Arabic, Noto Nastaliq Urdu, Noto Sans Bengali and Devanagari, and Amiri Quran for Qur'an text.
- [x] Admin control over every submission detail, including clearing optional fields and replacing or removing artwork/audio; rejecting a submission or deleting a track purges its R2 audio and artwork.
- [x] Optional automatic lyrics through an OpenAI-compatible speech-to-text API (`TRANSCRIPTION_API_KEY`), on demand for reviewers and in the background for new submissions without lyrics; drafts are reviewed before publication.
- [x] Redesigned now-playing sheet (artwork, synced lyrics, queue drawer) and Up next queue (drag to reorder, play next, remove, clear).
- [x] Link-based pagination on every growing list, and a `/search` browse landing (shortcuts, trending, languages, creators).
- [x] Qur'an section (`/quran`, `/quran/[surah]`) with ten translations, recitation, bookmarks and continue reading; `/reminders` with daily verse and du'a, device-side prayer times, dhikr counter, personal reminders and `.ics` export.
- [x] Scroll choreography with GSAP ScrollTrigger and SplitText across listener pages; skipped for reduced motion and in the admin area.

## Verification (2026-10-16)

- After the Qur'an, reminders, pagination, player, admin media and motion work: `pnpm exec eslint app lib tests` passed, `pnpm exec tsc --noEmit` passed, `pnpm test` passed (184 tests across 40 files), and `pnpm build` completed. Every listener, creator and admin page was reviewed against the production build in light and dark themes and at 390 px; a computed-style audit found no headings left on the legacy regular weight and no horizontal overflow. R2, SMTP and the transcription API were not configured in the sandbox, so playback of uploaded audio, uploads, emails and automatic lyrics still need checking with real credentials.

## Verification (2026-10-15)

- After the follow-up polish pass (balanced KPI band with bar sparklines for daily counts, aligned moderation hub, roomier playlist moderation table, wider small-laptop admin sidebar, album/artist save controls, and signed-out/staff-aware library requests that no longer produce 401/403 console errors): `pnpm lint` passed, `pnpm exec tsc --noEmit` passed, `pnpm test` passed (136 tests across 33 files), `pnpm build` completed, and `pnpm test:e2e` passed all 11 browser workflows against the production build, using the same sandbox database and demo seed.
- After the listener and administration UI redesign: `pnpm lint` passed, `pnpm exec tsc --noEmit` passed, `pnpm test` passed (134 tests across 33 files), `pnpm build` completed, and `pnpm test:e2e` passed all 11 browser workflows against the production build. The checks ran in a sandbox against a local MongoDB-compatible test database with seeded demo data and no SMTP or R2 credentials. Every redesigned screen was also reviewed in light and dark themes and at a 390 px mobile width.
- `pnpm lint` and `pnpm exec tsc --noEmit` passed after the admin refinement and editor-layout changes.
- The automated suites and production build were not rerun for this increment. A local Next development server was already serving port 3000, and the previous build attempt had stopped on the generated `.next` directory permission error noted below.
- `pnpm lint` and `pnpm exec tsc --noEmit` passed after the lyric auto-timing and manual line-capture changes.
- The most recent `pnpm build` attempt did not complete after the root-layout edit: Next.js returned `EPERM` while creating generated `.next` directories (including `server/app/api/submissions/[submissionId]`). The build was not rerun for the lyric timing changes.
- The most recent recorded `pnpm test` passed — 114 tests across 28 files; `pnpm test:e2e` passed — 7 browser workflows. These suites were not rerun for the player-close, theme-startup, or lyric timing changes.
- The most recent recorded `pnpm audit --prod` passed with no known vulnerabilities; it was not rerun for these changes.

## External verification still required

- Send a real registration/verification email, password-reset email, submission notice, and rights-report notice using the configured SMTP account. Earlier read-only SMTP authentication succeeded; no message was sent during this task.
- Complete a real private R2 audio/artwork upload, moderator review, approved playback, and browser byte-range seek using the production bucket. No production media was uploaded during this task.
- Configure the production R2 CORS rule to allow direct audio downloads from the exact site origin and expose `Content-Length`, `Content-Range`, `Accept-Ranges`, and `ETag`. Offline listening also needs at least one approved recording with explicit offline permission.
- Invoke the maintenance route in the deployment using its configured bearer secret, then confirm the deployed schedule and outbox processing.
- `SENTRY_DSN` is not configured. Sentry SDK setup and event scrubbing are implemented, but event ingestion cannot be checked until a DSN is supplied.
- Confirm deployment plan eligibility, quotas, billing alerts, and retained-media costs before launch.
- Review key routes visually on real mobile, tablet, and low-end devices; responsive styles and reduced-motion behavior are implemented, but device-by-device visual sign-off is still needed.

## Scope and implementation notes

- Search uses MongoDB queries and a bounded fallback; it is not semantic search and does not require Atlas Search.
- Recommendations use bounded, transparent ranking signals rather than semantic or AI-generated matching. Personal signals stay scoped to the signed-in user; shared trend counts are aggregated. Monetization remains deferred. Offline copies are local browser files without DRM; eligibility is controlled by the submitter's explicit permission and device storage limits.
- Styling uses the project’s custom CSS design system (`app/styles/` layers on top of the legacy global styles) with Radix UI primitives for selects, dialogs, menus, accordions, tabs, and progress bars, plus server-side Zod validation. Radix is used directly with custom CSS rather than through shadcn/ui-generated components. Sonner renders toasts and Recharts draws the administration charts (rendered after hydration with fixed-height skeletons). Lucide React supplies the icon set. GSAP animates the expanded-player transition and, through ScrollTrigger and SplitText in `app/ui/motion/motion-engine.tsx`, the scroll reveals on listener pages; the theme toggle uses the browser View Transition API with a Web Animations fallback, and smaller interactions use CSS. Tailwind CSS is installed, while Motion and React Hook Form are not part of the implementation. TanStack Query is not used because current server and local-state flows do not need it.
