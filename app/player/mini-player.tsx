"use client";

import { useEffect, useRef } from "react";
import { useI18n } from "@/app/ui/i18n";
import { fill } from "@/lib/i18n/fill";
import { Captions, ListMusic, Maximize2, SkipForward, X } from "lucide-react";
import { CatalogArtwork } from "@/app/catalog/catalog-artwork";
import { Equalizer, LikeButton, PlayToggle, ProgressBar, SleepTimerMenu, TransportControls, VolumeSlider } from "@/app/player/player-ui";
import { usePlayerUi } from "@/app/player/player-context";
import { languageTag } from "@/lib/i18n/language";

/** The persistent player bar. On phones it collapses to artwork, title, play and next. */
export function MiniPlayer({ hidden }: { hidden: boolean }) {
  const { current, playing, loading, buffering, error, retry, next, drawer, openDrawer, closeDrawer, openSheet, clearQueue, queue, currentIndex } = usePlayerUi();
  const upcoming = Math.max(0, queue.length - currentIndex - 1);
  const { t } = useI18n();
  const status = loading ? t.player.connecting : buffering ? t.player.buffering : playing ? t.player.playing : t.player.paused;
  const isPhone = () => window.matchMedia("(max-width: 760px)").matches;
  const rootRef = useRef<HTMLDivElement>(null);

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
    <div ref={rootRef} className="np-mini" role="region" aria-label={t.player.audioPlayer} inert={hidden} data-playing={playing ? "true" : undefined}>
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
        <button className="np-icon-button" type="button" aria-label={t.player.lyrics} aria-pressed={drawer === "lyrics"} data-active={drawer === "lyrics" ? "true" : undefined} onClick={() => togglePanel("lyrics")}><Captions size={18} aria-hidden="true" /></button>
        <button className="np-icon-button np-queue-button" type="button" aria-label={upcoming ? fill(t.player.upNextQueued, { count: upcoming }) : t.player.upNext} aria-pressed={drawer === "queue"} data-active={drawer === "queue" ? "true" : undefined} onClick={() => togglePanel("queue")}>
          <ListMusic size={18} aria-hidden="true" />{upcoming ? <span className="np-badge" aria-hidden="true">{upcoming > 99 ? "99+" : upcoming}</span> : null}
        </button>
        <SleepTimerMenu />
        <VolumeSlider className="np-mini-volume" />
        <button className="np-icon-button" type="button" aria-label={t.player.openNowPlaying} onClick={() => openSheet(null)}><Maximize2 size={16} aria-hidden="true" /></button>
        <button className="np-icon-button np-mini-dismiss" type="button" aria-label={t.player.clearAndClose} title={t.player.closePlayer} onClick={clearQueue}><X size={16} aria-hidden="true" /></button>
      </div>
      <div className="np-mini-phone-actions">
        <PlayToggle size="sm" />
        <button className="np-icon-button" type="button" aria-label={t.player.nextTrack} onClick={next}><SkipForward size={19} fill="currentColor" aria-hidden="true" /></button>
      </div>
      {error ? <div className="np-mini-error" role="status"><span>{error}</span><button type="button" disabled={loading} onClick={retry}>{t.common.tryAgain}</button></div> : null}
    </div>
  );
}
