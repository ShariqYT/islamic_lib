# Mobile player and optional AI translations

## Mobile fixes
- Lyrics following computes a container-relative target using bounding rectangles and current scrollTop. It no longer assumes offsetTop belongs to the lyrics scroller. Scrolling by touch/wheel/keyboard pauses following for four seconds. Outer sheet/page scroll anchoring is disabled locally.
- Fullscreen playback uses the dynamic viewport height, safe-area padding and a scrollable layout. Artwork cannot shrink/stretch out of its square box. Long titles wrap. Lyrics retain their own scroller; small screens can scroll to transport/tabs.
- The mobile mini player accepts deliberate downward touch swipes (56px minimum, primarily vertical) to stop playback and clear/close the queue, matching its existing Close action. It ignores sliders, taps, horizontal/upward movements and pointer cancellation. An explicit mobile Close button remains available.
- Profile menus are capped by both Radix's available height and the dynamic viewport, with internal touch scrolling. Mobile navigation reserves clearance above the docked player.
- GSAP layout refresh is deferred while the fullscreen player locks the document, as it already is for Radix scroll locks.

## AI translation setup
Set **server-side** `XAI_API_KEY` and `XAI_TRANSLATION_MODEL` using your deployment's secret/environment settings. Choose a chat model available to your xAI account that supports JSON-object responses. Do not place credentials in client code, public environment variables, or Git. Existing transcription settings are separate (Groq speech-to-text is not xAI/Grok translation).

The implementation calls the fixed endpoint `https://api.x.ai/v1/chat/completions`. This sandbox cannot reach that host and no provider credentials have been configured here. Live generation is therefore **not verified/enabled**; provider and browser success paths are tested with mocks. Missing configuration and provider errors leave original content unchanged and show a clear message.

Available targets: Hindi, English, Urdu, Arabic, Roman Urdu, Roman Hindi and Bengali. Roman targets render the requested language in Latin script; they are not separate languages.

### Lyrics
Open Lyrics → More languages → choose target → Generate with Grok. Only server-fetched **published lyrics** are sent. Source lines remain immutable; generated strings are held in memory for this player session, aligned to existing line timestamps, and marked AI/unreviewed. Translated word pacing is an estimate rather than original word timestamps. Show original/cancel is always available. Existing supplied translations remain available.

### Interface
The language menu retains the existing English, Urdu and Arabic interfaces. Its additional **AI interface preview** generates translations of the existing English dictionary for client controls during this visit. On phones the control is in the navigation menu's language section.

**Scope limitation:** This is not a full additional server-rendered locale. Server-rendered text, hardcoded labels, metadata, Qur’an text and religious source passages are not translated or DOM-scraped. The preview does not change routes, replace source material, or save unreviewed dictionaries globally. Choosing an existing interface language or Show original resets the preview. Full Hindi/Roman server localization still needs complete reviewed dictionaries and locale routing.

### Protections and operational limits
- Authenticated account permission and same-origin enforcement through the existing guard.
- Persistent per-user quota: 60 bounded batches/hour; operators should also configure xAI spending limits. This is not a global billing cap.
- Fixed source selectors only; no arbitrary prompt/text/URL submission. Body limited to 2KB, source to 100KB; batches capped at 40 lines / roughly 6KB (individual long passages bounded separately).
- Source-revision hashes prevent stale/mixed translations across requests.
- Provider timeout and bounded response size; exact line count and placeholder preservation required.
- No HTML execution, no source edits, no automatic translation on page load, no provider credentials/errors echoed to clients.
- Requests are canceled on unmount, cancel or target changes. Generated output is explicitly unreviewed and should not be treated as authoritative religious guidance.
