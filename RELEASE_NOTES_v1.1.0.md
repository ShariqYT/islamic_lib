# IslamicLib v1.1.0 — Release Notes

A larger update that brings the Windows Desktop, Android and web apps back into
lockstep, with a performance and resource pass on both native apps, a security
hardening pass across the API and the desktop bridge, and cost controls for the
website's Vercel Hobby plan.

---

## Downloads

| Platform | File | Requirements |
| :--- | :--- | :--- |
| **Windows Desktop (recommended)** | `IslamicLib-Windows.msi` | Windows 10 / 11, 64-bit |
| **Windows Desktop (alternative)** | `IslamicLib-Windows-Setup.exe` | Windows 10 / 11, 64-bit (NSIS setup) |
| **Android** | `IslamicLib-Android-latest.apk` | Android 8.0+ (`arm64-v8a`, `armeabi-v7a`, `x86_64`) |
| **Web & PWA** | https://islamiclib.vercel.app | Chrome, Edge, Safari, Firefox |
| **Download centre** | https://islamiclib.vercel.app/app | Live release sync |

The MSI is now the recommended Windows package on the site and inside the
desktop update checker; the NSIS setup remains available as the alternative.

> Only the newest release carries installers. The v1.0 binaries are removed
> from that tag once these files are attached here — links to `v1.0.0` keep
> working for notes and source, but its `.msi` / `.exe` / `.apk` are gone.

---

## Android (`apps/mobile-rn`)

- **Showcase redesign** — all 15 product screens, with Apple-style rounded
  corners throughout (squircle artwork, rounded tab tiles, no sharp corners).
- **New-user flow** — Splash → Onboarding (top-left ✕, Sign-In benefits, inline
  login, Get Started) → Guided Tour, matching the desktop tour.
- **Mini-player seek bar** — a visible, draggable progress bar with elapsed and
  total time.
- **Dhikr Counter** — phrase pills now wrap instead of overflowing.
- **Cleaner chrome** — the top `ISLAMICLIB` bar is gone; all sparkle and hand
  icons were removed.
- **Bug reporting** — reachable from the Home header, Settings and the command
  palette, with automatic diagnostics and a pre-filled GitHub Issues link.
- **Parity features** — equalizer, visualizer modes, sound modes, queue
  snapshots, car mode, lyrics, offline downloads and worship tools.

## Windows Desktop (`apps/desktop`)

- Full enhancement set across player, library, worship and settings.
- Update checker recommends the MSI and only offers files that exist in the
  latest release.

## Performance & resources

**Android**
- The playback position no longer lives in React state: an external clock means
  twelve screens stop re-rendering four times a second, and only the seek bars
  subscribe.
- The visualizer is frame-budgeted (30 fps balanced / 10 fps in battery saver),
  stops itself when paused or backgrounded, and memoizes its bars.
- Battery Saver drops blur and ambient overdraw; session autosave checkpoints
  every five seconds instead of churning storage; long lists are virtualized.
- Smaller download: 2.6 MB → 2.2 MB bundle (649 → 517 KB gzipped).

**Windows Desktop**
- The progress loop is capped at 30 Hz and parks itself when playback is paused
  or the window is hidden, repainting once on seek or pause.

## Security

- Every state-changing API route now verifies the request origin (CSRF), and a
  test fails the build if a new route forgets it.
- Content-Security-Policy, cross-origin isolation, `nosniff`, HSTS and
  `noindex` on private surfaces.
- The desktop bridge only reaches the IslamicLib API and GitHub asset hosts,
  keeps session cookies scoped to the catalog host, restricts caller headers
  and confines media/download paths to their folders.

## Website

- `/app` recommends the MSI, verifies each download before navigating, opens it
  in the same browser, and disables a button with a visible reason when the
  file is missing or the repository is private.
- Vercel Hobby cost controls: release metadata and social cards are cached at
  the edge, image optimisation is off, functions are pinned to one region with
  bounded duration.

---

## Install / upgrade

1. **Windows** — run the MSI (recommended) or the setup `.exe`. Existing v1.0
   installations upgrade in place; settings, library and downloads are kept.
2. **Android** — install the APK over the existing app; your library, queue and
   preferences are kept.
3. **Web** — nothing to do; the site is always the current version.

Built by **Mohammad Shariq** — [shariqmohammad.vercel.app](https://shariqmohammad.vercel.app) ·
[@ShariqYT](https://github.com/ShariqYT)
