# Indigo + Mint frontend redesign — review status

This branch is a **work in progress**, not a declaration that every screen or device has been verified.

## Included

- Responsive discovery homepage, shared header/footer, light/dark styles, rounded glass UI.
- Indigo + Mint logo, light/dark wordmarks, SVG and multi-size ICO favicon, 512px/192px PNG icons, Apple touch icon, maskable PWA icon, and Open Graph/Twitter artwork.
- Shared layout-aware loading skeletons across 32 page components, root loading fallback, route recovery boundary, and a new 404 screen.
- Listener, creator, and admin workspace navigation and responsive layouts. Existing server authorization remains unchanged; navigation does not grant permissions.
- Three-step upload presentation: details, audio/artwork, review/permissions. Includes file dropzones, review summary, client validity checks, size feedback, existing progress/retry behavior.
- Expanded split-layout player, queue artwork, mute control, playback-state labels, modal focus/scroll management, keyboard controls, and lyric-load recovery.
- Previously requested removal of temporary preview pages and palette selector. No test accounts, auth bypass, or mock backend introduced.

## Checks on this snapshot

- Next route type generation: passed.
- TypeScript `tsc --noEmit`: passed.
- ESLint covering app and added tests/scripts: passed.
- Unit tests: **123 passed in 31 files**.
- `git diff --check`: passed.
- Latest Playwright suite against the development preview: **10 passed, 1 failed**. The private collection unauthenticated-navigation test failed waiting for the sign-in heading after reaching the login URL. An isolated run passed after correcting a workspace Suspense fallback that duplicated its children. The full-suite failure still needs investigation; it is not treated as resolved.

## Still required before ready for merge

- Complete screen-by-screen review of populated listener, creator, and permission-restricted admin screens.
- Exercise the new upload wizard: next/back, invalid fields, file replacement/drop, review, upload progress, retry, and completion, on mobile and desktop.
- Verify player modal focus, queue, lyrics, buffering/error recovery, and actual audio across desktop and mobile browsers.
- Resolve the full-suite sign-in timing/rendering failure and obtain a clean browser run.
- Validate 320px through large desktop layouts, touch targets, keyboard navigation, zoom, Safari/iOS, and reduced motion.
- Run a production build with deployment configuration.
- Authenticated end-to-end checks need a configured auth secret, test database/accounts, and audio storage. The current preview lacks these; no backend configuration was silently recreated.

Backend services, API handlers, database models, authentication implementation, and access checks were not modified. The earlier public-page consistency audit documents earlier testing, not approval of this newer in-progress work.
