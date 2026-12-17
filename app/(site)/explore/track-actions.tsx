"use client";
import { Toggle } from "@/app/ui/toggle";


import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useRef, useState } from "react";
import { morphSurface } from "@/app/ui/morph-surface";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { Disc3, Heart, Link2, ListEnd, ListMusic, ListPlus, MoreHorizontal, Pause, Play, UserRound } from "lucide-react";
import { usePlayerStore } from "@/lib/player/store";
import type { PlayerTrack } from "@/lib/player/types";
import { showToast } from "@/app/ui/toast-viewport";
import { useHydrated } from "@/app/ui/use-hydrated";
import { AddToPlaylistDialog } from "@/app/(site)/explore/add-to-playlist-dialog";
import { hasPermission } from "@/lib/auth/permissions";
import { useListenGate } from "@/app/player/listen-gate";

type TrackActionsProps = {
  track: PlayerTrack;
  /** Shows a labelled pill instead of the circular icon-only play control (used on track detail headers). */
  showLabel?: boolean;
  size?: "md" | "sm";
};

export function TrackActions({ track, showLabel = false, size = "md" }: TrackActionsProps) {
  const router = useRouter();
  const pathname = usePathname();
  const hydrated = useHydrated();
  const { data: authSession, status: sessionStatus } = useSession();
  const signedOut = sessionStatus === "unauthenticated";
  const sessionRole = authSession?.user?.role;
  // Staff accounts (moderators, administrators) have no personal library to save into.
  const libraryUnavailable = sessionStatus === "authenticated" && !(sessionRole && hasPermission(sessionRole, "library:manage-own"));
  const isCurrent = usePlayerStore((state) => state.queue[state.currentIndex]?.id === track.id);
  const playing = usePlayerStore((state) => state.playing);
  const playTrack = usePlayerStore((state) => state.playTrack);
  const setPlaying = usePlayerStore((state) => state.setPlaying);
  const addToQueue = usePlayerStore((state) => state.addToQueue);
  const addNext = usePlayerStore((state) => state.addNext);
  const guardListening = useListenGate();
  const [playlistOpen, setPlaylistOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuTriggerRef = useRef<HTMLButtonElement>(null);
  const menuPanelRef = useRef<HTMLDivElement>(null);
  const [saving, setSaving] = useState(false);
  const active = hydrated && isCurrent;
  const isPlaying = active && playing;
  const label = isPlaying ? `Pause ${track.title}` : active ? `Resume ${track.title}` : `Play ${track.title}`;

  function togglePlayback() {
    if (active) setPlaying(!playing);
    else guardListening(() => playTrack(track), { title: track.title });
  }

  function promptSignIn(message: string) {
    showToast(message, "info", {
      action: { label: "Sign in", onClick: () => router.push(`/login?callbackUrl=${encodeURIComponent(pathname || "/")}`) },
    });
  }

  async function saveTrack() {
    if (signedOut) {
      promptSignIn("Sign in to save tracks to your library.");
      return;
    }
    setSaving(true);
    try {
      const response = await fetch("/api/library/favorites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trackId: track.id }),
      });
      const result: { error?: string } = await response.json().catch(() => ({}));
      if (response.status === 401) {
        promptSignIn("Sign in to save tracks to your library.");
        return;
      }
      if (!response.ok) throw new Error(result.error ?? "Could not save this track.");
      showToast("Saved to your library", "success", { description: track.title });
    } catch (saveError) {
      showToast(saveError instanceof Error ? saveError.message : "Could not save this track.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function copyLink() {
    const url = `${window.location.origin}/tracks/${track.slug}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast("Link copied", "success", { description: url });
    } catch {
      showToast("Copying is unavailable in this browser.", "error", { description: url });
    }
  }

  return (
    <div className={`track-actions track-actions-${size}`}>
      <Toggle
        className={showLabel ? "track-play-pill" : "track-play-button"}
        type="button"
        aria-label={showLabel ? undefined : label}
        pressed={isPlaying}
        data-active={active ? "true" : undefined}
        onClick={togglePlayback}
      >
        {isPlaying ? <Pause size={showLabel ? 16 : 17} fill="currentColor" aria-hidden="true" /> : <Play className="track-play-icon" size={showLabel ? 16 : 17} fill="currentColor" aria-hidden="true" />}
        {showLabel ? <span>{isPlaying ? "Pause" : active ? "Resume" : "Play"}</span> : null}
      </Toggle>
      <DropdownMenu.Root modal={false} open={menuOpen} onOpenChange={(open) => {
        if (!open) morphSurface("track-menu", menuTriggerRef.current, menuPanelRef.current, true);
        setMenuOpen(open);
      }}>
        <DropdownMenu.Trigger asChild>
          <button ref={menuTriggerRef} className="ui-icon-btn track-more-button" type="button" aria-label={`More options for ${track.title}`}>
            <MoreHorizontal size={18} aria-hidden="true" />
          </button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content ref={menuPanelRef} {...{ onPlaced: () => morphSurface("track-menu", menuTriggerRef.current, menuPanelRef.current) }} className="ui-menu track-menu" align="end" sideOffset={8} collisionPadding={12}>
            <DropdownMenu.Label className="ui-menu-label track-menu-heading">
              <strong>{track.title}</strong>
              <span>{track.primaryArtist.name}</span>
            </DropdownMenu.Label>
            <DropdownMenu.Item className="ui-menu-item" onSelect={togglePlayback}>
              {isPlaying ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
              {isPlaying ? "Pause" : active ? "Resume" : "Play now"}
            </DropdownMenu.Item>
            <DropdownMenu.Item className="ui-menu-item" onSelect={() => guardListening(() => { addNext(track); showToast("Plays next", "success", { description: track.title }); }, { title: track.title })}>
              <ListEnd size={16} aria-hidden="true" /> Play next
            </DropdownMenu.Item>
            <DropdownMenu.Item className="ui-menu-item" onSelect={() => guardListening(() => { addToQueue(track); showToast("Added to your queue", "success", { description: track.title }); }, { title: track.title })}>
              <ListPlus size={16} aria-hidden="true" /> Add to queue
            </DropdownMenu.Item>
            {libraryUnavailable ? null : (
              <>
                <DropdownMenu.Separator className="ui-menu-separator" />
                <DropdownMenu.Item className="ui-menu-item" disabled={saving} onSelect={() => void saveTrack()}>
                  <Heart size={16} aria-hidden="true" /> {saving ? "Saving…" : "Save to library"}
                </DropdownMenu.Item>
                <DropdownMenu.Item className="ui-menu-item" onSelect={() => {
                  if (signedOut) promptSignIn("Sign in to add tracks to a playlist.");
                  else window.setTimeout(() => setPlaylistOpen(true), 0);
                }}>
                  <ListMusic size={16} aria-hidden="true" /> Add to playlist…
                </DropdownMenu.Item>
              </>
            )}
            <DropdownMenu.Separator className="ui-menu-separator" />
            <DropdownMenu.Item className="ui-menu-item" asChild>
              <Link href={`/tracks/${track.slug}`}><Disc3 size={16} aria-hidden="true" /> Go to track</Link>
            </DropdownMenu.Item>
            {track.primaryArtist.slug ? (
              <DropdownMenu.Item className="ui-menu-item" asChild>
                <Link href={`/artists/${track.primaryArtist.slug}`}><UserRound size={16} aria-hidden="true" /> Go to artist</Link>
              </DropdownMenu.Item>
            ) : null}
            <DropdownMenu.Item className="ui-menu-item" onSelect={() => void copyLink()}>
              <Link2 size={16} aria-hidden="true" /> Copy link
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
      <AddToPlaylistDialog track={track} open={playlistOpen} onOpenChange={setPlaylistOpen} onSignInRequired={() => promptSignIn("Sign in to add tracks to a playlist.")} />
    </div>
  );
}
