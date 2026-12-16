# Performance & Resource Efficiency

The active Android app is in `apps/mobile`. Its public catalog cache deduplicates requests and bounds storage; artwork loading is lazy and limited, and the visualizer pauses in power-saving mode or when hidden. Device profiling is required to measure CPU, memory, battery and frame pacing. See `apps/mobile/docs/android-release-1.3.0-checklist.md`.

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
that reduces animations and visualizer activity. Verify actual resource use on device.
