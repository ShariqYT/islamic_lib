"use client";

import Link from "next/link";
import { isLitePerformance } from "@/lib/perf/tier";
import { useI18n } from "@/app/ui/i18n";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { gsap } from "gsap";
import { Captions, ChevronDown, Info, ListMusic, LoaderCircle, X } from "lucide-react";
import { CatalogArtwork } from "@/app/catalog/catalog-artwork";
import { OfflineSaveControl } from "@/app/player/offline-save-control";
import { PlayerLyricsPanel } from "@/app/player/player-lyrics-panel";
import { UpNext } from "@/app/player/up-next";
import { formatTime, hueFor, usePlayerUi, type PlayerPanel } from "@/app/player/player-context";
import { lockBackground } from "@/lib/ui/inert-background";
import { CastButton, LikeButton, PlayerMoreMenu, ProgressBar, SleepTimerMenu, TransportControls, VolumeSlider } from "@/app/player/player-ui";
import { languageTag } from "@/lib/i18n/language";
import { dismissToasts } from "@/app/ui/toast-viewport";

const panels: Array<{ id: PlayerPanel; label: "lyrics" | "upNext" | "about"; icon: typeof Captions }> = [
  { id: "lyrics", label: "lyrics", icon: Captions },
  { id: "queue", label: "upNext", icon: ListMusic },
  { id: "about", label: "about", icon: Info },
];

/** Reduced motion, or a "lite" device (lib/perf/tier.ts) where the sheet simply appears to save frames and battery. */
function reducedMotion() {
  return typeof window !== "undefined" && (window.matchMedia("(prefers-reduced-motion: reduce)").matches || isLitePerformance());
}

/** Tabbed side panel shared by the now-playing sheet and the desktop drawer. */
function PlayerPanels({ panel, onPanel, onNavigate, onLyricsEmpty, idPrefix }: { panel: PlayerPanel; onPanel: (panel: PlayerPanel) => void; onNavigate?: () => void; onLyricsEmpty?: () => void; idPrefix: string }) {
  const { current, lyricsPosition, seek } = usePlayerUi();
  const { t } = useI18n();
  return (
    <div className="np-panels">
      <div className="np-tabs" role="tablist" aria-label={t.player.panels}>
        {panels.map(({ id, label, icon: Icon }) => (
          <button key={id} id={`${idPrefix}-tab-${id}`} className="np-tab" type="button" role="tab" aria-selected={panel === id} aria-controls={`${idPrefix}-panel`} tabIndex={panel === id ? 0 : -1} onClick={() => onPanel(id)}
            onKeyDown={(event) => {
              if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
              const index = panels.findIndex((item) => item.id === panel);
              const next = panels[(index + (event.key === "ArrowRight" ? 1 : panels.length - 1)) % panels.length];
              onPanel(next.id);
              document.getElementById(`${idPrefix}-tab-${next.id}`)?.focus();
            }}>
            <Icon size={15} aria-hidden="true" /> {t.player[label]}
          </button>
        ))}
      </div>
      <div id={`${idPrefix}-panel`} className="np-panel-body" role="tabpanel" aria-labelledby={`${idPrefix}-tab-${panel}`} data-panel={panel}>
        {panel === "lyrics" ? <PlayerLyricsPanel key={current.slug} slug={current.slug} variant="embedded" positionSeconds={lyricsPosition} onSeek={seek} onEmpty={onLyricsEmpty} /> : null}
        {panel === "queue" ? <UpNext onNavigate={onNavigate} /> : null}
        {panel === "about" ? <AboutPanel onNavigate={onNavigate} /> : null}
      </div>
    </div>
  );
}

function AboutPanel({ onNavigate }: { onNavigate?: () => void }) {
  const { current, duration, queue, currentIndex } = usePlayerUi();
  return (
    <div className="np-about">
      <dl className="np-about-grid">
        <div><dt>Recording</dt><dd dir="auto" lang={languageTag(current.language)}>{current.title}</dd></div>
        <div><dt>Artist</dt><dd>{current.primaryArtist.slug ? <Link href={`/artists/${current.primaryArtist.slug}`} onClick={onNavigate}>{current.primaryArtist.name}</Link> : current.primaryArtist.name}</dd></div>
        <div><dt>Language</dt><dd>{current.language}</dd></div>
        <div><dt>Length</dt><dd>{formatTime(duration || current.durationSeconds)}</dd></div>
        <div><dt>Queue position</dt><dd>{currentIndex + 1} of {queue.length}</dd></div>
        <div><dt>Offline</dt><dd>{current.offlineAllowed ? "Can be saved on this device" : "Streaming only"}</dd></div>
      </dl>
      <div className="np-about-actions">
        <OfflineSaveControl track={current} />
        <Link className="np-chip" href={`/tracks/${current.slug}`} onClick={onNavigate}>Open recording page <span aria-hidden="true">↗</span></Link>
        <Link className="np-chip" href="/offline" onClick={onNavigate}>Offline recordings <span aria-hidden="true">↗</span></Link>
      </div>
      <p className="np-shortcuts"><kbd>Space</kbd> play/pause · <kbd>M</kbd> mute · <kbd>←</kbd>/<kbd>→</kbd> seek 10s · <kbd>Alt</kbd>+<kbd>←</kbd>/<kbd>→</kbd> previous/next · <kbd>Esc</kbd> close</p>
    </div>
  );
}

/**
 * Full-screen "now playing" sheet: artwork-tinted backdrop, large artwork that breathes with playback,
 * transport controls and a Lyrics / Up next / About panel. On phones the panel replaces the artwork,
 * and the sheet can be swiped down to close.
 */
export function NowPlayingSheet({ open, panel, onPanel, onClose, onClosed }: {
  open: boolean;
  panel: PlayerPanel | null;
  onPanel: (panel: PlayerPanel | null) => void;
  onClose: () => void;
  onClosed: () => void;
}) {
  const { current, playing, loading, buffering, error, retry } = usePlayerUi();
  const { t } = useI18n();
  const sheetRef = useRef<HTMLElement>(null);
  const artRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ startY: number; dy: number } | null>(null);
  const [desktopPanel, setDesktopPanel] = useState<PlayerPanel>("lyrics");
  const panelChosen = useRef(panel !== null);
  const activeDesktopPanel = panel ?? desktopPanel;
  const hue = hueFor(current.title);
  const statusLabel = loading ? t.player.connecting : buffering ? t.player.buffering : playing ? t.player.nowPlaying : t.player.paused;

  // Entrance / exit choreography.
  useLayoutEffect(() => {
    const sheet = sheetRef.current;
    if (!sheet) return;
    // Guard so the unmount callback only fires once even if the animation is interrupted.
    const closedRef = { done: false };
    const finishClose = () => {
      if (closedRef.done) return;
      closedRef.done = true;
      onClosed();
    };
    if (reducedMotion()) {
      gsap.set(sheet, { clearProps: "all" });
      if (!open) finishClose();
      return;
    }
    const context = gsap.context(() => {
      if (open) {
        const timeline = gsap.timeline({ defaults: { ease: "expo.out" } });
        timeline.fromTo(sheet, { yPercent: 6, autoAlpha: 0, scale: 0.985 }, { yPercent: 0, autoAlpha: 1, scale: 1, duration: 0.7 })
          .fromTo(".np-stage-art", { scale: 0.9, autoAlpha: 0, y: 24 }, { scale: 1, autoAlpha: 1, y: 0, duration: 0.9 }, 0.08)
          .fromTo(".np-reveal", { y: 18, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.7, stagger: 0.05 }, 0.18)
          .fromTo(".np-panels", { x: 30, autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: 0.8 }, 0.22);
      } else {
        gsap.to(sheet, { yPercent: 8, autoAlpha: 0, duration: 0.38, ease: "power3.in", onComplete: finishClose });
        // Fallback in case the tween is killed/throttled and never completes.
        window.setTimeout(finishClose, 450);
      }
    }, sheet);
    return () => {
      context.revert();
      // If the sheet is closing and the animation was interrupted, still unmount.
      if (!open) finishClose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only replay when the sheet opens or closes
  }, [open]);

  // Artwork breathes: full size while playing, gently recessed while paused (Apple Music-style).
  useEffect(() => {
    const art = artRef.current;
    if (!art || reducedMotion()) return;
    gsap.to(art, { scale: playing ? 1 : 0.9, duration: 0.7, ease: playing ? "back.out(1.6)" : "power3.out" });
  }, [playing]);

  // Focus trap, scroll lock, inert background, Escape to close.
  useEffect(() => {
    if (!open || !sheetRef.current) return;
    const sheet = sheetRef.current;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    const background = Array.from(document.querySelectorAll<HTMLElement>("body > .site-header, #main-content, body > .site-footer, body > .np-mini"));
    // Claim only what is interactive right now: the mini bar's `inert` belongs to React (its `hidden`
    // prop), which applies it in this same commit. Writing a value read back from it would leave the
    // bar inert for good after collapsing — see lib/ui/inert-background.ts.
    const releaseBackground = lockBackground(background);
    document.body.style.overflow = "hidden";
    dismissToasts();
    sheet.querySelector<HTMLButtonElement>(".np-close")?.focus({ preventScroll: true });
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
        return;
      }
      if (event.key !== "Tab") return;
      const controls = Array.from(sheet.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input:not(:disabled), [tabindex="0"]')).filter((node) => node.getClientRects().length);
      const first = controls[0], last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }
    sheet.addEventListener("keydown", onKeyDown);
    return () => {
      sheet.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      releaseBackground();
      previouslyFocused?.focus?.({ preventScroll: true });
    };
  }, [open, onClose]);

  // Swipe down on the grabber to dismiss (phones).
  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.pointerType === "mouse") return;
    drag.current = { startY: event.clientY, dy: 0 };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (!drag.current || !sheetRef.current) return;
    drag.current.dy = Math.max(0, event.clientY - drag.current.startY);
    gsap.set(sheetRef.current, { y: drag.current.dy, opacity: 1 - Math.min(0.35, drag.current.dy / 900) });
  }
  function onPointerUp() {
    if (!drag.current || !sheetRef.current) return;
    const { dy } = drag.current;
    drag.current = null;
    if (dy > 110) onClose();
    else gsap.to(sheetRef.current, { y: 0, opacity: 1, duration: 0.35, ease: "power3.out" });
  }

  const mobileView = panel ?? "art";

  return (
    <section
      ref={sheetRef}
      className="np-sheet"
      role="dialog"
      aria-modal="true"
      aria-label={`Now playing: ${current.title}`}
      data-view={mobileView}
      style={{ "--np-hue": hue } as CSSProperties}
    >
      <div className="np-backdrop" aria-hidden="true">
        {current.artworkUrl ? <CatalogArtwork src={current.artworkUrl} title={current.title} className="np-backdrop-art" /> : null}
        <span className="np-backdrop-glow np-backdrop-glow-a" />
        <span className="np-backdrop-glow np-backdrop-glow-b" />
      </div>

      <div className="np-grabber" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} aria-hidden="true"><span /></div>

      <header className="np-topbar">
        <button className="np-icon-button np-close" type="button" aria-label={t.player.closeNowPlaying} onClick={onClose}><ChevronDown size={24} aria-hidden="true" /></button>
        <div className="np-topbar-copy">
          <span className="np-eyebrow">{(loading || buffering) ? <LoaderCircle className="is-spinning" size={12} aria-hidden="true" /> : <span className="np-live-dot" data-playing={playing ? "true" : undefined} />} {statusLabel}</span>
          <strong dir="auto">{current.primaryArtist.name}</strong>
        </div>
        <PlayerMoreMenu track={current} onNavigate={onClose} onShowQueue={() => { onPanel("queue"); setDesktopPanel("queue"); }} />
      </header>

      <div className="np-layout">
        <div className="np-stage">
          <div className="np-stage-art" ref={artRef}>
            <CatalogArtwork src={current.artworkUrl} title={current.title} className="np-art" />
          </div>
          <div className="np-compact-header" aria-hidden={mobileView === "art"}>
            <CatalogArtwork src={current.artworkUrl} title={current.title} className="np-compact-art" />
            <span><strong dir="auto">{current.title}</strong><small>{current.primaryArtist.name}</small></span>
          </div>
          <div className="np-meta np-reveal">
            <div className="np-title-block">
              <h2 dir="auto" lang={languageTag(current.language)}>{current.title}</h2>
              <p>{current.primaryArtist.slug ? <Link href={`/artists/${current.primaryArtist.slug}`} onClick={onClose}>{current.primaryArtist.name}</Link> : current.primaryArtist.name}<span aria-hidden="true"> · </span>{current.language}</p>
            </div>
            <LikeButton track={current} size={22} />
          </div>
          <div className="np-reveal"><ProgressBar variant="full" /></div>
          <div className="np-reveal"><TransportControls size="lg" /></div>
          <div className="np-utilities np-reveal">
            <VolumeSlider className="np-volume-wide" />
            <CastButton />
            <SleepTimerMenu />
          </div>
          {error ? <div className="np-error np-reveal" role="status"><span>{error}</span><button type="button" disabled={loading} onClick={retry}>{t.common.tryAgain}</button></div> : null}
          <nav className="np-mobile-tabs np-reveal" aria-label={t.player.views}>
            {panels.map(({ id, label, icon: Icon }) => (
              <button key={id} type="button" aria-pressed={panel === id} onClick={() => onPanel(panel === id ? null : id)}><Icon size={18} aria-hidden="true" /><span>{t.player[label]}</span></button>
            ))}
          </nav>
        </div>
        <aside className="np-side" aria-label={t.player.side}>
          <PlayerPanels
            idPrefix="np-sheet"
            panel={activeDesktopPanel}
            onPanel={(next) => { panelChosen.current = true; setDesktopPanel(next); onPanel(next); }}
            onNavigate={onClose}
            onLyricsEmpty={() => {
              // Without lyrics, open on the queue unless the listener picked the lyrics tab themselves.
              if (!panelChosen.current && window.matchMedia("(min-width: 761px)").matches) setDesktopPanel("queue");
            }}
          />
        </aside>
      </div>
    </section>
  );
}

/** Desktop side drawer for lyrics and the queue while browsing (the mini player stays usable). */
export function PlayerDrawer({ panel, onPanel, onClose }: { panel: PlayerPanel; onPanel: (panel: PlayerPanel) => void; onClose: () => void }) {
  const drawerRef = useRef<HTMLElement>(null);
  const { t } = useI18n();

  useLayoutEffect(() => {
    if (!drawerRef.current || reducedMotion()) return;
    const tween = gsap.fromTo(drawerRef.current, { x: 40, autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: 0.55, ease: "expo.out" });
    return () => { tween.kill(); };
  }, []);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <aside ref={drawerRef} className="np-drawer" aria-label={t.player.panel}>
      <button className="np-icon-button np-drawer-close" type="button" aria-label={t.player.closePanel} onClick={onClose}><X size={18} aria-hidden="true" /></button>
      <PlayerPanels idPrefix="np-drawer" panel={panel} onPanel={onPanel} />
    </aside>
  );
}
