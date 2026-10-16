"use client";
import { Toggle, Switch } from "@/app/ui/toggle";


import Link from "next/link";
import { isLitePerformance } from "@/lib/perf/tier";
import { useI18n } from "@/app/ui/i18n";
import { fill } from "@/lib/i18n/fill";
import { useId, useLayoutEffect, useRef, useState, type DragEvent } from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { gsap } from "gsap";
import { Flip } from "gsap/Flip";
import {
  ArrowDown, ArrowUp, ChevronDown, Compass, Disc3, GripVertical, History, Infinity as InfinityIcon, ListEnd, ListMusic, MoreHorizontal, Play, Radio, Shuffle, Trash2, X,
} from "lucide-react";
import { CatalogArtwork } from "@/app/catalog/catalog-artwork";
import { confirmAction } from "@/app/ui/confirm-dialog";
import { Equalizer } from "@/app/player/player-ui";
import { formatTime, formatTotalDuration, usePlayerUi } from "@/app/player/player-context";
import type { PlayerTrack } from "@/lib/player/types";

gsap.registerPlugin(Flip);

type Row = { track: PlayerTrack; index: number };

/**
 * The queue, split into Now playing, Next up (drag to reorder) and Played earlier.
 * Reordering animates with GSAP Flip; every action is also reachable from the row menu and keyboard.
 */
export function UpNext({ onNavigate }: { onNavigate?: () => void }) {
  const { queue, currentIndex, playing, shuffle, position, playIndex, removeIndex, moveItem, playNext, clearQueue, toggleShuffle, autoplay, setAutoplay } = usePlayerUi();
  const listRef = useRef<HTMLDivElement>(null);
  const autoplayLabelId = useId();
  const { t } = useI18n();
  const pl = t.player;
  const flipState = useRef<Flip.FlipState | null>(null);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dropTarget, setDropTarget] = useState<{ index: number; after: boolean } | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);

  const current = queue[currentIndex];
  const upcoming: Row[] = queue.map((track, index) => ({ track, index })).filter((row) => row.index > currentIndex);
  const played: Row[] = queue.map((track, index) => ({ track, index })).filter((row) => row.index < currentIndex);
  const remainingSeconds = upcoming.reduce((total, row) => total + (row.track.durationSeconds || 0), Math.max(0, (current?.durationSeconds ?? 0) - position));
  const order = queue.map((track) => track.id).join("|");

  useLayoutEffect(() => {
    const state = flipState.current;
    flipState.current = null;
    if (!state || !listRef.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches || isLitePerformance()) return;
    Flip.from(state, { duration: 0.42, ease: "power3.out", absolute: false, nested: true, prune: true, onEnter: (elements) => gsap.fromTo(elements, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.3 }) });
  }, [order, currentIndex]);

  function capture() {
    if (listRef.current) flipState.current = Flip.getState(listRef.current.querySelectorAll("[data-flip-id]"));
  }
  // Each queue change records the rows' positions first so GSAP Flip can animate them into place.
  function move(from: number, to: number) { capture(); moveItem(from, to); }
  function remove(index: number) { capture(); removeIndex(index); }
  function queueNext(index: number) { capture(); playNext(index); }
  function play(index: number) { capture(); playIndex(index); }

  function onDragStart(event: DragEvent<HTMLLIElement>, index: number) {
    setDragFrom(index);
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", String(index));
  }
  function onDragOver(event: DragEvent<HTMLLIElement>, index: number) {
    if (dragFrom === null) return;
    event.preventDefault();
    const rect = event.currentTarget.getBoundingClientRect();
    const after = event.clientY > rect.top + rect.height / 2;
    if (dropTarget?.index !== index || dropTarget.after !== after) setDropTarget({ index, after });
  }
  function onDrop(event: DragEvent<HTMLLIElement>) {
    event.preventDefault();
    if (dragFrom !== null && dropTarget) {
      let to = dropTarget.index + (dropTarget.after ? 1 : 0);
      if (dragFrom < to) to -= 1;
      to = Math.max(currentIndex + 1, Math.min(queue.length - 1, to));
      if (to !== dragFrom) move(dragFrom, to);
    }
    setDragFrom(null);
    setDropTarget(null);
  }

  async function clearAll() {
    if (!await confirmAction({ title: "Clear your queue?", description: "Everything in Up next is removed and playback stops. Your library and playlists are not affected.", confirmLabel: "Clear queue", tone: "danger" })) return;
    clearQueue();
  }

  if (!current) return null;

  return (
    <div className="np-queue" ref={listRef}>
      <section className="np-queue-section" aria-labelledby="np-queue-now">
        <h3 id="np-queue-now" className="np-queue-heading">{pl.nowPlaying}</h3>
        <div className="np-queue-current" data-flip-id={`track-${current.id}-${currentIndex}`}>
          <span className="np-queue-art">
            <CatalogArtwork src={current.artworkUrl} title={current.title} className="np-queue-artwork" />
            <Equalizer playing={playing} />
          </span>
          <span className="np-queue-copy">
            <strong dir="auto">{current.title}</strong>
            <small>{current.primaryArtist.name}</small>
          </span>
          <span className="np-queue-duration">{formatTime(current.durationSeconds)}</span>
        </div>
      </section>

      <section className="np-queue-section" aria-labelledby="np-queue-next">
        <div className="np-queue-toolbar">
          <div>
            <h3 id="np-queue-next" className="np-queue-heading">{pl.nextUp}</h3>
            <p className="np-queue-meta">{upcoming.length ? fill(pl.queueMeta, { count: upcoming.length, time: formatTotalDuration(remainingSeconds) }) : pl.nothingQueued}</p>
          </div>
          <div className="np-queue-actions">
            <Toggle className="np-chip" type="button" pressed={shuffle} data-active={shuffle ? "true" : undefined} onClick={toggleShuffle}><Shuffle size={14} aria-hidden="true" /> {pl.shuffle}</Toggle>
            {queue.length > 1 ? <button className="np-chip" type="button" onClick={() => void clearAll()}><Trash2 size={14} aria-hidden="true" /> {pl.clear}</button> : null}
          </div>
        </div>
        {shuffle && upcoming.length > 1 ? <p className="np-queue-note"><Shuffle size={13} aria-hidden="true" /> {pl.shuffleNote}</p> : null}
        {upcoming.length ? (
          <ol className="np-queue-list" aria-label={pl.nextUp} onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setDropTarget(null); }}>
            {upcoming.map(({ track, index }, position) => (
              <QueueRow
                key={`${track.id}-${index}`}
                track={track}
                index={index}
                position={position + 1}
                isFirst={index === currentIndex + 1}
                isLast={index === queue.length - 1}
                dragging={dragFrom === index}
                drop={dropTarget?.index === index ? (dropTarget.after ? "after" : "before") : undefined}
                onPlay={() => play(index)}
                onRemove={() => remove(index)}
                onMoveUp={() => move(index, index - 1)}
                onMoveDown={() => move(index, index + 1)}
                onPlayNext={index === currentIndex + 1 ? undefined : () => queueNext(index)}
                onNavigate={onNavigate}
                onDragStart={(event) => onDragStart(event, index)}
                onDragOver={(event) => onDragOver(event, index)}
                onDrop={onDrop}
                onDragEnd={() => { setDragFrom(null); setDropTarget(null); }}
              />
            ))}
          </ol>
        ) : (
          <div className="np-queue-empty">
            <span aria-hidden="true"><ListMusic size={22} /></span>
            <p>{pl.emptyQueue}</p>
            <div className="np-queue-empty-links">
              <Link className="np-chip" href="/explore" onClick={onNavigate}><Compass size={14} aria-hidden="true" /> {pl.findSomething}</Link>
              <Link className="np-chip" href="/stations" onClick={onNavigate}><Radio size={14} aria-hidden="true" /> {pl.startStation}</Link>
            </div>
          </div>
        )}
        <div className="np-autoplay">
          <span className="np-autoplay-icon" aria-hidden="true"><InfinityIcon size={16} /></span>
          <span className="np-autoplay-copy" id={autoplayLabelId}><strong>{pl.autoplay}</strong><small>{autoplay ? pl.autoplayOn : pl.autoplayOff}</small></span>
          <Switch className="ui-switch" type="button"  checked={autoplay} aria-labelledby={autoplayLabelId} onClick={() => setAutoplay(!autoplay)}>
            <span className="ui-switch-thumb" />
          </Switch>
        </div>
      </section>

      {played.length ? (
        <section className="np-queue-section np-queue-history" aria-labelledby="np-queue-played">
          <button className="np-queue-history-toggle" type="button" aria-expanded={historyOpen} onClick={() => setHistoryOpen(!historyOpen)}>
            <History size={15} aria-hidden="true" />
            <span id="np-queue-played">{pl.playedEarlier} · {played.length}</span>
            <ChevronDown size={16} aria-hidden="true" />
          </button>
          {historyOpen ? (
            <ol className="np-queue-list np-queue-list-played" aria-label={pl.playedEarlier}>
              {played.map(({ track, index }) => (
                <li key={`${track.id}-${index}`} className="np-queue-row" data-flip-id={`track-${track.id}-${index}`}>
                  <button className="np-queue-main" type="button" onClick={() => play(index)} aria-label={`Play ${track.title} again`}>
                    <span className="np-queue-art"><CatalogArtwork src={track.artworkUrl} title={track.title} className="np-queue-artwork" /><span className="np-queue-play-overlay"><Play size={14} fill="currentColor" aria-hidden="true" /></span></span>
                    <span className="np-queue-copy"><strong dir="auto">{track.title}</strong><small>{track.primaryArtist.name}</small></span>
                  </button>
                  <span className="np-queue-duration">{formatTime(track.durationSeconds)}</span>
                  <button className="np-icon-button np-queue-remove" type="button" aria-label={`Remove ${track.title} from the queue`} onClick={() => remove(index)}><X size={15} aria-hidden="true" /></button>
                </li>
              ))}
            </ol>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}

function QueueRow(props: {
  track: PlayerTrack;
  index: number;
  position: number;
  isFirst: boolean;
  isLast: boolean;
  dragging: boolean;
  drop?: "before" | "after";
  onPlay: () => void;
  onRemove: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onPlayNext?: () => void;
  onNavigate?: () => void;
  onDragStart: (event: DragEvent<HTMLLIElement>) => void;
  onDragOver: (event: DragEvent<HTMLLIElement>) => void;
  onDrop: (event: DragEvent<HTMLLIElement>) => void;
  onDragEnd: () => void;
}) {
  const { track } = props;
  return (
    <li
      className="np-queue-row"
      data-flip-id={`track-${track.id}-${props.index}`}
      data-dragging={props.dragging ? "true" : undefined}
      data-drop={props.drop}
      draggable
      onDragStart={props.onDragStart}
      onDragOver={props.onDragOver}
      onDrop={props.onDrop}
      onDragEnd={props.onDragEnd}
    >
      <span className="np-queue-grip" aria-hidden="true" title="Drag to reorder"><GripVertical size={16} /></span>
      <button className="np-queue-main" type="button" onClick={props.onPlay} aria-label={`Play ${track.title} now`}>
        <span className="np-queue-art">
          <CatalogArtwork src={track.artworkUrl} title={track.title} className="np-queue-artwork" />
          <span className="np-queue-play-overlay"><Play size={14} fill="currentColor" aria-hidden="true" /></span>
        </span>
        <span className="np-queue-copy"><strong dir="auto">{track.title}</strong><small>{track.primaryArtist.name}</small></span>
      </button>
      <span className="np-queue-duration">{formatTime(track.durationSeconds)}</span>
      <DropdownMenu.Root modal={false}>
        <DropdownMenu.Trigger asChild>
          <button className="np-icon-button np-queue-more" type="button" aria-label={`Options for ${track.title}, position ${props.position} in Up next`}><MoreHorizontal size={17} aria-hidden="true" /></button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content className="ui-menu np-menu" align="end" sideOffset={6} collisionPadding={12}>
            <DropdownMenu.Label className="ui-menu-label track-menu-heading"><strong>{track.title}</strong><span>{track.primaryArtist.name}</span></DropdownMenu.Label>
            <DropdownMenu.Item className="ui-menu-item" onSelect={props.onPlay}><Play size={16} aria-hidden="true" /> Play now</DropdownMenu.Item>
            {props.onPlayNext ? <DropdownMenu.Item className="ui-menu-item" onSelect={props.onPlayNext}><ListEnd size={16} aria-hidden="true" /> Play next</DropdownMenu.Item> : null}
            <DropdownMenu.Item className="ui-menu-item" disabled={props.isFirst} onSelect={props.onMoveUp}><ArrowUp size={16} aria-hidden="true" /> Move up</DropdownMenu.Item>
            <DropdownMenu.Item className="ui-menu-item" disabled={props.isLast} onSelect={props.onMoveDown}><ArrowDown size={16} aria-hidden="true" /> Move down</DropdownMenu.Item>
            <DropdownMenu.Separator className="ui-menu-separator" />
            <DropdownMenu.Item className="ui-menu-item" asChild><Link href={`/tracks/${track.slug}`} onClick={props.onNavigate}><Disc3 size={16} aria-hidden="true" /> Go to recording</Link></DropdownMenu.Item>
            <DropdownMenu.Item className="ui-menu-item ui-menu-item-danger" onSelect={props.onRemove}><Trash2 size={16} aria-hidden="true" /> Remove from queue</DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </li>
  );
}
