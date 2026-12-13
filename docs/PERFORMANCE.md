# Performance & Resource Efficiency

> Historical React Native analysis: the Android sections below describe the retired `apps/mobile-rn` project, not the active Tauri Android app. Do not use its Expo build commands for the active app; see `apps/mobile/README.md`.

Measured behaviour and the design rules that keep IslamicLib light on CPU, RAM,
GPU, battery and disk for both the Windows Desktop build (`apps/desktop`) and
the Android build (`apps/mobile-rn`). Android observations are historical and should not be assumed to apply to the active Tauri code.

---

## 1. Android (`apps/mobile-rn`)

### Playback position is not React state
The playhead used to live in the player context, so every status update
re-rendered **all 12 `usePlayer()` consumers** (Home, Browse, Qur’an, Worship,
Library, Settings, MiniPlayer, Now Playing, Car Mode, command palette…) even
though only the seek bars actually display it.

* `src/player/playbackClock.ts` is a tiny external store read with
  `useSyncExternalStore`.
* Only the MiniPlayer, Now Playing and Car Mode subscribe; the rest of the tree
  re-renders on track/state changes alone.
* Status callbacks are coalesced to ~10 Hz in `PlayerContext.writePosition`
  (display precision is a pixel, not a millisecond).
* Elapsed-time labels quantise to whole seconds, so the text node repaints at
  1 Hz while the bar stays smooth.

**Effect:** removes ~4 context-wide re-renders per second across 12 screens.

### Visualizer is frame-budgeted and parks itself
`src/components/AudioVisualizer.tsx`

| Mode | Frame interval | Notes |
| --- | --- | --- |
| Balanced | 33 ms (~30 fps) | smooth at phone size |
| Battery Saver | 100 ms (10 fps) | half the energy of balanced |
| Paused + envelope settled | **stopped** | loop exits, zero cost |
| App backgrounded (`AppState`) | **stopped** | resumes on foreground |

Bars are memoized (`SpectrumBar`, `MirrorBar`), so a tick that rounds to the
same pixel height does not rebuild 28 gradient subtrees. Accent palettes are
memoized instead of being rebuilt each frame.

### Blur is disabled in Battery Saver
`expo-blur` on Android uses `dimezisBlurView`, an offscreen capture per blurred
frame — the single most expensive surface treatment. `Surface.tsx` (prismatic
and blur materials) and the command-palette backdrop fall back to a solid tint
when `powerMode === 'power-saver'`. The ambient backdrop
(`App.tsx → AmbientScene`) is memoized and skipped entirely in saver mode,
removing 12 full-screen alpha layers of overdraw.

### Session persistence
The session autosave previously depended on the position state, so its 800 ms
debounce was re-armed ~4×/second and never fired during continuous playback.
Now it writes on structural changes (debounced) **and checkpoints every 5 s
while playing** — fewer `AsyncStorage` writes on flash storage, and a resume
point no older than 5 seconds.

### Lists are virtualized
Qur’an (114 surahs) and Hisn al-Muslim (132 chapters) `FlatList`s use
`initialNumToRender={12}`, `maxToRenderPerBatch={12}`, `windowSize={9}` and
`removeClippedSubviews`, keeping mounted rows (and memory) proportional to the
viewport instead of the dataset.

### Smaller weight
* Every screen imports `Ionicons` from `@expo/vector-icons/Ionicons` instead of
  the package barrel, so the build no longer pulls the 15 other icon families
  (~6 MB of TTF assets / module graph) into the bundle.
* The queue uses `react-native-draggable-flatlist` (virtualized) rather than a
  plain `ScrollView` of draggable rows, so reorder gestures stay cheap with
  long queues.

### App shell
* Audio uses `expo-audio` with `doNotMix` + lock-screen activity: background
  playback without a polling wakelock.
* `blockedPermissions` in `app.json` drops storage/media-location permissions
  the app never needs.
* Sleep timer counts down with a single 1 s interval, and only while armed.

---

## 2. Windows Desktop (`apps/desktop`)

* **Playhead loop** (`src/lib/liveProgress.ts`): rAF is capped at 30 Hz and
  **parks** when playback is paused or the window is hidden; a store
  subscription repaints once on pause/seek/track change so the bar never
  freezes. Styles are mutated directly (no React re-render per frame).
* **Visualizer** (`src/components/AudioVisualizer.tsx`): canvas renderer with
  an explicit fps cap, monitor-refresh detection, `document.hidden` pauses and
  a settle-exit when paused.
* **Particles** (`src/components/Particles.tsx`): sprite-blit canvas, honours
  `prefers-reduced-motion`, pauses when hidden, redraws only on resize.
* **Power Saving Mode** (`:root[data-power="power-saver"]` in `styles.css`)
  disables animations, transitions, `backdrop-filter`, shadows and hides
  visualizer/halo/ambient layers.
* **Timers are scoped**: prayer/reminder checks run at 20 s only while alerts
  are enabled, notification polling at 5 min only while signed in, the ticker
  interval only runs in the browser preview (native builds drive progress from
  the audio clock).
* **Build**: Vite splits `react`, `radix` and `motion` into their own chunks and
  minifies with oxc; the Tauri release profile uses `lto`, `codegen-units = 1`,
  `opt-level = "s"`, `panic = "abort"` and `strip`.
* **Disk**: local playback streams from the app's loopback media server, so no
  duplicate copies of user libraries are written.

---

## 3. Quick check

```bash
# Android
cd apps/mobile && npm ci && npm run build && npx vitest run

# Desktop
cd apps/desktop && npx tsc --noEmit && npx vite build
```

Battery Saver (Settings → Appearance → Power Mode) is the user-facing switch
that applies every mobile saving above at once.
