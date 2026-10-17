# Shared Radix UI controls

Radix Primitives supply accessible interactions; IslamicLib's existing CSS variables supply their appearance. This migration does **not** install Radix Themes or replace the visual design.

## Coverage

- Checkbox: prayer preparation, Khatam progress, search history, upload declarations, copyright confirmation, admin catalog permissions and submission review.
- Radio Group: performance options, Khatam duration, dhikr selection, memorisation repeat counts and admin account roles.
- Toggle: pressed-state controls across Prayer/Dua, Qur'an, reminders, theme/language preferences, player actions and admin filters.
- Switch: autoplay, email preferences, reminders, background notifications and memorisation visibility.
- Collapsible: Prayer FAQs/recitations, Hisn chapters, Google translation panels, advanced search, prayer-time settings, Khatam schedule and the mobile navigation disclosure.
- Slider: player seek and volume.
- Tabs: player side panels, replacing the hand-written arrow-key implementation.
- Dialog: expanded player and first-visit performance chooser. Existing Radix dialogs, alert dialogs, dropdowns, selects and rak‘ah accordions remain in use.

## Integration contracts

Shared wrappers live in `app/ui/{checkbox,disclosure,radio-group,slider,toggle}.tsx`. Preserve accessible names (`label`, `aria-label` or `aria-labelledby`) at call sites. Radio groups have group-level value handlers and Radix roving keyboard focus. Existing controlled toggle/switch click handlers remain the source of application state; Radix receives that state through `pressed` / `checked`.

Interactive wrappers are disabled until hydrated, preventing early clicks on streamed server HTML from appearing to work but losing the interaction. `useHydrated` uses a consistent server snapshot.

Checkboxes forward `name`, `required`, `disabled`, checked/defaultChecked and form props to Radix. Its native input participates in validation and FormData. `.ui-checkbox` remains the legacy **label/layout** class; `.ui-check-control` styles the actual checkbox button, avoiding the previous class collision.

Disclosure content is force-mounted where the old native details element retained its children. Closed content is hidden via `[data-state="closed"]`; search fields keep their values and remain part of form submission when collapsed. Hisn chapter fetches still run only for the active chapter. Search uses `defaultOpen` and a query key, not a controlled `open` prop with no change handler.

GSAP observes Radix `data-state` changes and ignores surfaces with no layout box. Existing reveal animations and reduced-motion/performance safeguards are preserved. Do not split Arabic text or tween Radix accordion measured heights.

The expanded player uses Radix focus trapping, background accessibility hiding and nested Escape handling. It stays mounted for the GSAP exit animation. The opener is captured **before** the mini player becomes inert, then focus is restored after dismissal. Slider tracks are excluded from mini-player dismissal gestures.

## Deliberate native elements

Headings, paragraphs, images, links, ordinary action/submit buttons, text/email/password/date/time/file inputs, textareas, forms, tables, and native audio controls remain semantic HTML. Radix Primitives do not provide replacements for all these elements; unnecessary wrappers would not improve accessibility or styling. Existing theme classes continue to style them. This is a site-wide interactive-control migration, not a claim that every DOM node is a Radix component.

## Verification

- `tests/radix-migration.test.ts` traverses TSX syntax trees and rejects reintroduced native checkbox/radio/range/select/details/dialog widgets and hand-written ARIA widget roles.
- `e2e/radix-controls.spec.ts` covers required checkbox validation/FormData/reset, retained search values, keyboard radios/toggles and the first-visit dialog.
- Player browser coverage includes keyboard sliders/tabs, Escape/focus return, short-screen layouts, lyrics scrolling, translation controls and real touch-swipe dismissal.
- Worship browser coverage exercises dynamic chapter content, prayer selection, preparation checkboxes, expanded sections, reciters and playback with mocked media.

Authenticated admin workflows are migrated and type/lint checked, but this pass does not claim live end-to-end testing of every admin operation. No backend authorization or database behavior was changed for this UI migration.
