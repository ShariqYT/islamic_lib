# Worship guide: content and external providers

## Scope

- Hanafi Sunni introduction with common daily routines, Jumu’ah, Witr and voluntary prayers.
- Optional totals must not be labelled obligatory totals. Jumu’ah obligations and exemptions are not identical for every person.
- 40 locally available Qur’anic selections: supplications and related affirmations. This is **not** an exhaustive catalogue of every possible supplication in the Qur’an.
- Complete 132-chapter **index** from the English HisnMuslim.com public API. Chapter bodies are fetched on demand; they are not bundled or available offline. Source wording, translations and entry numbers are preserved. The source does not provide detailed hadith grading/reference fields through this API; the UI does not invent them.

## Sources

Hanafi references are linked in `lib/worship/hanafi.ts`. Reviewed pages:
- https://seekersguidance.org/answers/hanafi-fiqh/how-does-one-perform-the-jumua-prayer/
- https://islamqa.org/hanafi/mathabah/177793/specific-number-of-prayer-units-attached-with-far%E1%B8%8D-prayers/
- https://islamqa.org/hanafi/daruliftaa-birmingham/19759/how-many-rakats-in-tahajud-salah/

Hisn index: https://www.hisnmuslim.com/api/en/husn_en.json
Chapter example: https://www.hisnmuslim.com/api/en/17.json
Only chapter IDs and short titles are bundled. Text is retrieved through a fixed-origin, bounded and validated server endpoint. No remote HTML is rendered. Chapter and audio failures have visible recovery paths.

Additional Qur’anic Arabic and transliteration use the existing `quran-json` installation's Arabic chapter files (not its English translation files). New English text is an explanatory paraphrase of the supplication, not a copied translation of the whole verse. Each card links to its full verse context. This follows the repository’s existing Qur’an data conventions; it does not establish additional redistribution rights for third-party translations.

## Audio

No generated voice, voice cloning or speech-synthesis fallback is used. The previous Learn Salah phrase collection has been **removed**, including its bundled MP3s and manifest: its individual voice provenance was not established, and the user reported pronunciation problems.

### Named Qur’an reciters

Al-Fatihah, Al-Ikhlas and the final Qur’anic dua use the same `recitationUrl` helper and Islamic Network CDN as the Qur’an reader. `lib/quran/reciters.ts` is an allowlist of published Arabic verse-by-verse editions:

| Reciter | Edition | Published bitrate |
| --- | --- | --- |
| Mishary Rashid Alafasy (default) | ar.alafasy | 128 kbps |
| Mahmoud Khalil Al-Husary | ar.husary | 128 kbps |
| Abdurrahman As-Sudais | ar.abdurrahmaansudais | 192 kbps |
| Abdullah Basfar | ar.abdullahbasfar | 192 kbps |
| Ali Al-Hudhaify | ar.hudhaify | 128 kbps |

Identifiers and primary audio URL bitrates were checked against:
- https://api.alquran.cloud/v1/edition?format=audio&language=ar&type=versebyverse
- https://api.alquran.cloud/v1/ayah/1/editions/ar.alafasy,ar.husary,ar.abdurrahmaansudais,ar.abdullahbasfar,ar.hudhaify

Do not hardcode 128 kbps for all editions: Sudais and Basfar publish 192 kbps primary URLs. URLs remain fixed-origin; arbitrary saved reciter IDs fall back to Alafasy. The Radix reciter selector is shared between the prayer guide and Qur’an reader. The selection persists on this device, with an in-memory fallback if storage is blocked. Selection alone never loads or starts audio. Changing reciter stops existing playback and requires another Play click; it never silently changes voice mid-recording. Quran continuous reading and memorisation use the selected edition too.

### Non-Qur’anic prayer phrases

Thana, bowing, rising, prostration, sitting, tashahhud and salawat stream the existing HisnMuslim recordings: entry IDs 28, 33, 38/39, 41, 48, 52 and 53 respectively. Source mappings are documented by the provider's chapter APIs (16–20, 22 and 23). These are **separately credited source recordings**, not recordings by the selected Quran reciter; the Hisn API does not identify the individual speaker. No additional named voices for these phrases are claimed. The source files play once rather than looping potentially already-repeated phrases.

Hisn 39 includes the extended praise “hamdan kathiran tayyiban mubarakan fih”; the active clip discloses this. The final dua uses the **complete Qur’an 2:201** recording, with introductory words before the displayed supplication, also disclosed in the step/player. Recordings are streamed on user action, not downloaded or mirrored.

### Tour and coverage limits

A single audio element advances the queue on `ended`, not on a timer. Recorded steps also have independent play buttons. Pause/resume, previous/next, restart, stop and retry remain available. The current rak‘ah opens and its step is highlighted without moving keyboard focus.

**Opening takbir, closing taslim and the exact Hanafi Qunut do not have an established matching recording supplied.** They are explicit reading checkpoints, not silent skips or mismatched substitutes. Consequently, starting the tour opens the opening-takbir reading checkpoint; the learner chooses Next to begin the first available recording. The final taslim checkpoint has a Finish control. Silent follower steps likewise wait for the learner; no Quran recitation is played behind the imam in this mode. A complete, individually verified human-voiced phrase collection is still needed to remove these gaps.

Playback failures/timeouts pause with retry/next controls. Changing prayer mode or reciter, or navigating away (including React Activity hiding the page), stops and resets playback. Closing an accordion alone does not stop the tour. These recordings are for learning outside Salah, not a live prayer timer.

Browser tests use an explicitly silent WAV transport fixture for external requests. They verify URL selection, player sequencing, failure handling and persistence—not the pronunciation or live availability of external recordings. Provider metadata was inspected separately; human review of complete recordings is still recommended.

## Images and motion

Four AI-generated illustrations, converted to small WebP assets. Male-posture examples are illustrative, not scholarly-reviewed anatomical instructions. Written guidance takes precedence. The standing illustration is a qiyam example, not a demonstration of every hand position in the prayer. Shared worship CSS loads once from the root locale layout, after the shared theme layers, rather than separately from route pages. This keeps stylesheet ordering stable across direct loads and client navigation. GSAP defers layout refresh while Radix locks document scrolling, preventing an open selector from jumping outside the viewport. Worship headings use GSAP reveal rather than SplitText so React-owned text and accordion content are not split or masked. The pages opt into the existing site-wide GSAP engine through `data-motion` attributes; reduced-motion and the site’s lightweight performance mode are respected.

## Deployment checks

- Server outbound HTTPS to `www.hisnmuslim.com` is required for live chapters. This coding sandbox does not allow outbound requests to that host; failure handling is intentional, not proof of provider downtime.
- Browsers need HTTPS access to `www.hisnmuslim.com` and `cdn.islamic.network` for recordings.
- Have a qualified Hanafi teacher review the teaching text, images and recording matches before presenting this as an authoritative curriculum.

## Dedicated rak‘ah guides

`lib/worship/prayer-guides.ts` defines 34 shareable guides for the daily/Friday prayer blocks and selected voluntary routines. Each has an explicit sequence per unit, including opening takbir, additional recitation, middle sitting, final sitting, and (for Witr) Qunut. Voluntary routines are represented as independent pairs. Follower mode suppresses Qur’anic recitation instructions in line with the described Hanafi method; Jumu’ah Fard is congregation-only. The guide assumes joining at the start, not a latecomer’s catch-up sequence.

Examples: `/prayer-guide/asr/fard`, `/prayer-guide/maghrib/fard`, `/prayer-guide/isha/witr`, `/prayer-guide/tahajjud/8-rakahs`.
