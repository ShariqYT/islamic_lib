"use client";
import { Toggle } from "@/app/ui/toggle";


import { isDismissSwipe } from "@/lib/player/lyrics-scroll";
import { useEffect, useRef, type CSSProperties } from "react";
import { useI18n } from "@/app/ui/i18n";
import { fill } from "@/lib/i18n/fill";
import { Captions, ListMusic, Maximize2, SkipForward, X } from "lucide-react";
import { CatalogArtwork } from "@/app/catalog/catalog-artwork";
import { Equalizer, LikeButton, PlayToggle, ProgressBar, SleepTimerMenu, TransportControls, VolumeSlider } from "@/app/player/player-ui";
import { usePlayerUi } from "@/app/player/player-context";
import { EqualizerControl } from "@/app/player/equalizer-control";
import { languageTag } from "@/lib/i18n/language";

/** The persistent player bar. On phones it collapses to artwork, title, play and next. */
export function MiniPlayer({ hidden }: { hidden: boolean }) {
  const { current, playing, loading, buffering, error, retry, next, drawer, openDrawer, closeDrawer, openSheet, clearQueue, queue, currentIndex, artworkHue } = usePlayerUi();
  const upcoming = Math.max(0, queue.length - currentIndex - 1);
  const { t } = useI18n();
  const status = loading ? t.player.connecting : buffering ? t.player.buffering : playing ? t.player.playing : t.player.paused;
  const isPhone = () => window.matchMedia("(max-width: 1024px)").matches;
  const rootRef = useRef<HTMLDivElement>(null);
  const swipe = useRef<{ id: number; x: number; y: number } | null>(null);
  const suppressClickUntil = useRef(0);

  // Publish how much of the viewport bottom the bar covers so other floating UI (the Qur'an
  // recitation bar, for one) can sit above it, including when an error row makes it taller.
  useEffect(() => {
    const element = rootRef.current;
    if (!element) return;
    const root = document.documentElement;
    const update = () => {
      const bottom = Number.parseFloat(window.getComputedStyle(element).bottom) || 0;
      root.style.setProperty("--np-mini-clearance", `${Math.ceil(element.offsetHeight + bottom)}px`);
    };
    update();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
    observer?.observe(element);
    window.addEventListener("resize", update);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", update);
      root.style.removeProperty("--np-mini-clearance");
    };
  }, []);

  function togglePanel(panel: "queue" | "lyrics") {
    if (isPhone()) openSheet(panel);
    else if (drawer === panel) closeDrawer();
    else openDrawer(panel);
  }

  return (
    <div ref={rootRef} className="np-mini" style={{ "--np-hue": artworkHue } as CSSProperties}
      onPointerDown={(event) => {
        if (hidden || !isPhone() || event.pointerType !== "touch" || !event.isPrimary || (event.target as Element).closest('input, .ui-slider, [role="slider"]')) return;
        swipe.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
      }}
      onPointerMove={(event) => {
        const start = swipe.current;
        if (start?.id === event.pointerId && isDismissSwipe(event.clientX - start.x, event.clientY - start.y)) {
          event.currentTarget.setPointerCapture(event.pointerId);
          suppressClickUntil.current = Date.now() + 500;
        }
      }}
      onPointerUp={(event) => {
        const start = swipe.current; swipe.current = null;
        if (start?.id === event.pointerId && isDismissSwipe(event.clientX - start.x, event.clientY - start.y)) {
          suppressClickUntil.current = Date.now() + 500; clearQueue();
        }
      }}
      onPointerCancel={() => { swipe.current = null; }}
      onClickCapture={(event) => { if (Date.now() < suppressClickUntil.current) { event.preventDefault(); event.stopPropagation(); } }} role="region" aria-label={t.player.audioPlayer} inert={hidden} data-playing={playing ? "true" : undefined}>
      <ProgressBar variant="line" />
      <div className="np-mini-track">
        <button className="np-mini-art" type="button" aria-label={t.player.openNowPlaying} onClick={() => openSheet(null)}>
          <CatalogArtwork src={current.artworkUrl} title={current.title} className="np-mini-artwork" />
          <Equalizer playing={playing} />
        </button>
        <button className="np-mini-copy" type="button" onClick={() => openSheet(null)} aria-label={fill(t.player.openNowPlayingTitle, { title: current.title, artist: current.primaryArtist.name })}>
          <strong dir="auto" lang={languageTag(current.language)}>{current.title}</strong>
          <span>{current.primaryArtist.name}<small className="np-mini-status"> · {status}</small></span>
        </button>
        <LikeButton track={current} size={18} />
      </div>
      <div className="np-mini-center">
        <TransportControls size="md" />
        <ProgressBar variant="compact" />
      </div>
      <div className="np-mini-tools">
        <div className="np-mini-tool-group np-mini-panel-tools">
        <EqualizerControl />
        <Toggle className="np-icon-button" type="button" data-player-panel-trigger="lyrics" aria-label={t.player.lyrics} pressed={drawer === "lyrics"} data-active={drawer === "lyrics" ? "true" : undefined} onClick={() => togglePanel("lyrics")}><Captions size={18} aria-hidden="true" /></Toggle>
        <Toggle className="np-icon-button np-queue-button" type="button" data-player-panel-trigger="queue" aria-label={upcoming ? fill(t.player.upNextQueued, { count: upcoming }) : t.player.upNext} pressed={drawer === "queue"} data-active={drawer === "queue" ? "true" : undefined} onClick={() => togglePanel("queue")}>
          <ListMusic size={18} aria-hidden="true" />{upcoming ? <span className="np-badge" aria-hidden="true">{upcoming > 99 ? "99+" : upcoming}</span> : null}
        </Toggle>
        <SleepTimerMenu />
        </div>
        <VolumeSlider className="np-mini-volume" />
        <div className="np-mini-tool-group np-mini-window-tools">
        <button className="np-icon-button" type="button" aria-label={t.player.openNowPlaying} onClick={() => openSheet(null)}><Maximize2 size={16} aria-hidden="true" /></button>
        <button className="np-icon-button np-mini-dismiss" type="button" aria-label={t.player.clearAndClose} title={t.player.closePlayer} onClick={clearQueue}><X size={16} aria-hidden="true" /></button>
        </div>
      </div>
      <div className="np-mini-phone-actions">
        <button className="np-icon-button" type="button" aria-label={t.player.clearAndClose} onClick={clearQueue}><X size={17} aria-hidden="true" /></button>
        <PlayToggle size="sm" />
        <button className="np-icon-button" type="button" aria-label={t.player.nextTrack} onClick={next}><SkipForward size={19} fill="currentColor" aria-hidden="true" /></button>
      </div>
      {error ? <div className="np-mini-error" role="status"><span>{error}</span><button type="button" disabled={loading} onClick={retry}>{t.common.tryAgain}</button></div> : null}
    </div>
  );
}
