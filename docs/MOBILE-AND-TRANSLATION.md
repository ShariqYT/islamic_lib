# Mobile player and optional Google translations

## Mobile fixes
- Lyrics following computes a container-relative target using bounding rectangles and current scrollTop. It no longer assumes offsetTop belongs to the lyrics scroller. Scrolling by touch/wheel/keyboard pauses following for four seconds. Outer sheet/page scroll anchoring is disabled locally.
- Fullscreen playback uses the dynamic viewport height, safe-area padding and a scrollable layout. Artwork cannot shrink/stretch out of its square box. Long titles wrap. Lyrics retain their own scroller; small screens can scroll to transport/tabs.
- The mobile mini player accepts deliberate downward touch swipes (56px minimum, primarily vertical) to stop playback and clear/close the queue, matching its existing Close action. It ignores sliders, taps, horizontal/upward movements and pointer cancellation. An explicit mobile Close button remains available.
- Profile menus are capped by both Radix's available height and the dynamic viewport, with internal touch scrolling. Mobile navigation reserves clearance above the docked player.
- GSAP layout refresh is deferred while the fullscreen player locks the document, as it already is for Radix scroll locks.

## Google Cloud Translation setup
Set the **server-only** `GOOGLE_TRANSLATE_API_KEY` in your deployment's secret/environment settings. Enable Google Cloud Translation API (Basic/v2) in that Google Cloud project and restrict the API key to Cloud Translation. Do not use a `NEXT_PUBLIC_` variable, place the key in client code, or commit it to Git. Existing speech-to-text settings are separate and are not used for translation.

The integration uses Google's `language/translate/v2` endpoint. The application does not contain a Google credential, so live provider calls are not enabled or verified in this workspace; provider tests use mocked responses. Until the server key is configured, the route returns a clear configuration message and the original content remains available.

**Free-tier warning:** Google Cloud's free allowance is quota-limited, may vary by account and current pricing, and can be exhausted. Depending on project billing settings, use beyond the allowance may incur charges. Before enabling the key, set the strictest hard project-level Cloud Translation quota Google currently exposes (character/request limits and periods can vary) and billing alerts or budget controls. A budget alert alone may not stop usage. The app's per-user rate limit is not a global character/billing cap.

Available targets: Hindi, Bengali, Urdu, Arabic, Indonesian, Turkish, French, Spanish, Simplified Chinese and English. Each request is explicitly user-initiated. The app sends only the selected batch of dictionary or published-lyrics text, never the entire page or arbitrary text.

### Lyrics
Open a recording's Lyrics panel → More languages → choose a target → **Translate with Google**. Only server-fetched **published lyrics** are sent. For Arabic lyrics, the source language is sent as `ar`; if the catalog language is unknown, Google detects the source. This translates existing lyric text—it does not transcribe or translate the audio itself, so published source lyrics must exist. The audio and original lyrics remain unchanged. Generated lines use the original line timings (not word-level translation timings) and are explicitly marked unreviewed. Existing supplied translations remain available. The browser may reuse a successful translation for the same source revision and target for up to 90 days; that cache stays on the listener's device.

### Interface
The additional Google interface preview translates the existing English interface dictionary for client controls during the visit. The 10 existing locale dictionaries and their review labels are retained. On phones the control is in the navigation menu's language section.

**Scope limitation:** This is not a complete server-rendered locale or automatic whole-page translation. Some hardcoded/server-rendered copy, metadata and page-specific content may remain in English. Qur'an text and religious source passages are not sent through the interface preview. The preview does not change routes or save generated dictionaries globally. Choosing an existing interface language or Show original resets the preview. Complete localization still requires covering every page string and reviewing the resulting translations.

### Protections and operational limits
- Authenticated account permission and same-origin enforcement through the existing guard.
- Per-user limit: 30 bounded batches/hour by default; set `GOOGLE_TRANSLATE_BATCHES_PER_HOUR` from 1 to 60. This is only an app throttle. Operators must also configure provider-side quotas; the application has no global monthly character cap.
- Fixed source selectors only; no arbitrary prompt/text/URL submission. Request body limited to 2KB, source to 100KB; batches capped at 40 lines / roughly 6KB (individual long passages bounded separately).
- Source-revision hashes prevent stale/mixed translations across requests.
- Provider timeout and bounded response size; exact line count and placeholder preservation required. Google API errors are not returned verbatim.
- No HTML execution, no source edits, no automatic translation on page load, no provider credentials exposed to clients.
- Requests are canceled on unmount, cancel or target changes. Generated output is machine-translated and unreviewed; do not treat it as authoritative religious guidance.
