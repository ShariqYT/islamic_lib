"use client";

import { ArrowUpRight as UiArrowUpRight } from "lucide-react";

import { Toggle } from "@/app/ui/toggle";
import { morphSurface } from "@/app/ui/morph-surface";


import Link from "next/link";
import * as Tabs from "@radix-ui/react-tabs";
import * as Dialog from "@radix-ui/react-dialog";
import { isLitePerformance } from "@/lib/perf/tier";
import { useI18n } from "@/app/ui/i18n";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { gsap } from "gsap";
import { Captions, ChevronDown, Info, ListMusic, LoaderCircle, X } from "lucide-react";
import { CatalogArtwork } from "@/app/catalog/catalog-artwork";
import { EqualizerControl } from "@/app/player/equalizer-control";
import { OfflineSaveControl } from "@/app/player/offline-save-control";
import { PlayerLyricsPanel } from "@/app/player/player-lyrics-panel";
import { UpNext } from "@/app/player/up-next";
import { formatTime, usePlayerUi, type PlayerPanel } from "@/app/player/player-context";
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
    <Tabs.Root className="np-panels" id={idPrefix} value={panel} onValueChange={(value) => onPanel(value as PlayerPanel)}>
      <Tabs.List className="np-tabs" aria-label={t.player.panels}>
        {panels.map(({ id, label, icon: Icon }) => (
          <Tabs.Trigger key={id} value={id} className="np-tab">
            <Icon size={15} aria-hidden="true" /> {t.player[label]}
          </Tabs.Trigger>
        ))}
      </Tabs.List>
      <Tabs.Content value={panel} className="np-panel-body" data-panel={panel}>
        {panel === "lyrics" ? <PlayerLyricsPanel key={current.slug} slug={current.slug} variant="embedded" positionSeconds={lyricsPosition} onSeek={seek} onEmpty={onLyricsEmpty} /> : null}
        {panel === "queue" ? <UpNext onNavigate={onNavigate} /> : null}
        {panel === "about" ? <AboutPanel onNavigate={onNavigate} /> : null}
      </Tabs.Content>
    </Tabs.Root>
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
        <Link className="np-chip" href={`/tracks/${current.slug}`} onClick={onNavigate}>Open recording page <UiArrowUpRight size={15} aria-hidden="true" /></Link>
        <Link className="np-chip" href="/offline" onClick={onNavigate}>Offline recordings <UiArrowUpRight size={15} aria-hidden="true" /></Link>
      </div>
      <p className="np-shortcuts"><kbd>Space</kbd> play/pause · <kbd>M</kbd> mute · <kbd>Left Arrow</kbd>/<kbd>Right Arrow</kbd> seek 10s · <kbd>Alt</kbd>+<kbd>Left Arrow</kbd>/<kbd>Right Arrow</kbd> previous/next · <kbd>Esc</kbd> close</p>
    </div>
  );
}

/**
 * Full-screen "now playing" sheet: artwork-tinted backdrop, large artwork that breathes with playback,
 * transport controls and a Lyrics / Up next / About panel. On phones the panel replaces the artwork,
 * and the sheet can be swiped down to close.
 */
export function NowPlayingSheet({ open, panel, onPanel, onClose, onClosed, onRestoreFocus }: {
  open: boolean;
  panel: PlayerPanel | null;
  onPanel: (panel: PlayerPanel | null) => void;
  onClose: () => void;
  onClosed: () => void;
  onRestoreFocus: () => void;
}) {
  const { current, playing, loading, buffering, error, retry, artworkHue } = usePlayerUi();
  const { t } = useI18n();
  const sheetRef = useRef<HTMLElement>(null);
  const artRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ startY: number; dy: number } | null>(null);
  const [desktopPanel, setDesktopPanel] = useState<PlayerPanel>("lyrics");
  const panelChosen = useRef(panel !== null);
  const activeDesktopPanel = panel ?? desktopPanel;
  const hue = artworkHue;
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

  // Artwork breathes: full size while playing, gently recessed while paused (streaming-player-style).
  useEffect(() => {
    const art = artRef.current;
    if (!art || reducedMotion()) return;
    gsap.to(art, { scale: playing ? 1 : 0.9, duration: 0.7, ease: playing ? "back.out(1.6)" : "power3.out" });
  }, [playing]);

  // Radix owns focus trapping, scroll locking and nested Escape handling.
  useEffect(() => {
    document.body.setAttribute("data-player-sheet-open", "");
    dismissToasts();
    return () => { document.body.removeAttribute("data-player-sheet-open"); };
  }, []);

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
    <Dialog.Root open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
    <Dialog.Content forceMount asChild aria-describedby={undefined}
      onOpenAutoFocus={(event) => { event.preventDefault(); sheetRef.current?.querySelector<HTMLButtonElement>(".np-close")?.focus({ preventScroll: true }); }}
      onCloseAutoFocus={(event) => { event.preventDefault(); onRestoreFocus(); }}>
    <section
      ref={sheetRef}
      className="np-sheet"
      aria-label={`Now playing: ${current.title}`}
      data-view={mobileView}
      style={{ "--np-hue": hue } as CSSProperties}
    >
      <div className="np-backdrop" aria-hidden="true">
        {current.artworkUrl ? <CatalogArtwork src={current.artworkUrl} title={current.title} className="np-backdrop-art" /> : null}
        <span className="np-backdrop-glow np-backdrop-glow-a" />
        <span className="np-backdrop-glow np-backdrop-glow-b" />
      </div>

      <div className="np-grabber" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={() => { drag.current = null; if (sheetRef.current) gsap.set(sheetRef.current, { y: 0, opacity: 1 }); }} aria-hidden="true"><span /></div>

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
              <Dialog.Title asChild><h2 dir="auto" lang={languageTag(current.language)}>{current.title}</h2></Dialog.Title>
              <p>{current.primaryArtist.slug ? <Link href={`/artists/${current.primaryArtist.slug}`} onClick={onClose}>{current.primaryArtist.name}</Link> : current.primaryArtist.name}<span aria-hidden="true"> · </span>{current.language}</p>
            </div>
            <LikeButton track={current} size={22} />
          </div>
          <div className="np-reveal"><ProgressBar variant="full" /></div>
          <div className="np-reveal"><TransportControls size="lg" /></div>
          <div className="np-utilities np-reveal">
            <VolumeSlider className="np-volume-wide" />
            <EqualizerControl />
            <CastButton />
            <SleepTimerMenu />
          </div>
          {error ? <div className="np-error np-reveal" role="status"><span>{error}</span><button type="button" disabled={loading} onClick={retry}>{t.common.tryAgain}</button></div> : null}
          <nav className="np-mobile-tabs np-reveal" aria-label={t.player.views}>
            {panels.map(({ id, label, icon: Icon }) => (
              <Toggle key={id} type="button" pressed={panel === id} onClick={() => onPanel(panel === id ? null : id)}><Icon size={18} aria-hidden="true" /><span>{t.player[label]}</span></Toggle>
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
              if (!panelChosen.current && window.matchMedia("(min-width: 1025px)").matches) setDesktopPanel("queue");
            }}
          />
        </aside>
      </div>
    </section>
    </Dialog.Content></Dialog.Root>
  );
}

/** Desktop side drawer for lyrics and the queue while browsing (the mini player stays usable). */
export function PlayerDrawer({ panel, closing, onPanel, onClose }: { panel: PlayerPanel; closing: boolean; onPanel: (panel: PlayerPanel) => void; onClose: () => void }) {
  const { artworkHue } = usePlayerUi();
  const drawerRef = useRef<HTMLElement>(null);
  const origin = useRef<HTMLElement | null>(null);
  const { t } = useI18n();

  useLayoutEffect(() => {
    origin.current = document.querySelector<HTMLElement>(`[data-player-panel-trigger="${panel}"]`);
    morphSurface("player-drawer", origin.current, drawerRef.current);
    // Capture the button that opened the drawer, even if its internal tab changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useLayoutEffect(() => {
    if (closing) {
      if (drawerRef.current?.contains(document.activeElement)) origin.current?.focus({ preventScroll: true });
      morphSurface("player-drawer", origin.current, drawerRef.current, true);
    } else if (drawerRef.current && origin.current) {
      morphSurface("player-drawer", origin.current, drawerRef.current);
    }
  }, [closing]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <aside ref={drawerRef} className="np-drawer" data-state={closing ? "closed" : "open"} inert={closing} style={{ "--np-hue": artworkHue } as CSSProperties} aria-label={t.player.panel}>
      <button className="np-icon-button np-drawer-close" type="button" aria-label={t.player.closePanel} onClick={onClose}><X size={18} aria-hidden="true" /></button>
      <PlayerPanels idPrefix="np-drawer" panel={panel} onPanel={onPanel} />
    </aside>
  );
}
