"use client";

import { useCallback, useEffect, useState, type RefObject } from "react";

type RemoteState = "disconnected" | "connecting" | "connected";
type RemotePlayback = EventTarget & {
  state: RemoteState;
  watchAvailability: (callback: (available: boolean) => void) => Promise<number>;
  cancelWatchAvailability: (id?: number) => Promise<void>;
  prompt: () => Promise<void>;
};
type CastableAudio = HTMLAudioElement & {
  remote?: RemotePlayback;
  webkitShowPlaybackTargetPicker?: () => void;
  webkitCurrentPlaybackTargetIsWireless?: boolean;
};

export type RemotePlaybackState = {
  /** A Chromecast, AirPlay or other remote speaker is reachable from this browser. */
  available: boolean;
  state: RemoteState;
  kind: "cast" | "airplay" | null;
  prompt: () => Promise<void>;
};

/**
 * Casting through the browser's own media routing: the Remote Playback API (Chrome → Chromecast and other
 * cast receivers) or Safari's AirPlay picker. No SDK is loaded; the receiver streams the same short-lived
 * audio link the page already plays.
 */
export function useRemotePlayback(audioRef: RefObject<HTMLAudioElement | null>, audioKey = ""): RemotePlaybackState {
  const [available, setAvailable] = useState(false);
  const [state, setState] = useState<RemoteState>("disconnected");
  const [kind, setKind] = useState<RemotePlaybackState["kind"]>(null);

  useEffect(() => {
    const audio = audioRef.current as CastableAudio | null;
    if (!audio) return;
    let cancelled = false;
    let watchId: number | undefined;
    const cleanups: Array<() => void> = [];

    if (typeof audio.webkitShowPlaybackTargetPicker === "function" && "WebKitPlaybackTargetAvailabilityEvent" in window) {
      const onAvailability = (event: Event) => {
        setKind("airplay");
        setAvailable((event as Event & { availability?: string }).availability === "available");
      };
      const onWireless = () => setState(audio.webkitCurrentPlaybackTargetIsWireless ? "connected" : "disconnected");
      audio.addEventListener("webkitplaybacktargetavailabilitychanged", onAvailability);
      audio.addEventListener("webkitcurrentplaybacktargetiswirelesschanged", onWireless);
      cleanups.push(() => {
        audio.removeEventListener("webkitplaybacktargetavailabilitychanged", onAvailability);
        audio.removeEventListener("webkitcurrentplaybacktargetiswirelesschanged", onWireless);
      });
    } else if (audio.remote && typeof audio.remote.watchAvailability === "function") {
      const remote = audio.remote;
      remote.watchAvailability((isAvailable) => {
        if (cancelled) return;
        setKind("cast");
        setAvailable(isAvailable);
      }).then((id) => {
        if (cancelled) void remote.cancelWatchAvailability(id).catch(() => undefined);
        else watchId = id;
      }).catch(() => {
        // Some browsers cannot watch continuously (for example with data saver on) but still offer the picker.
        if (cancelled) return;
        setKind("cast");
        setAvailable(true);
      });
      const sync = () => setState(remote.state);
      for (const type of ["connecting", "connect", "disconnect"]) remote.addEventListener(type, sync);
      cleanups.push(() => { for (const type of ["connecting", "connect", "disconnect"]) remote.removeEventListener(type, sync); });
    }

    return () => {
      cancelled = true;
      if (watchId !== undefined) void audio.remote?.cancelWatchAvailability(watchId).catch(() => undefined);
      for (const cleanup of cleanups) cleanup();
    };
  }, [audioRef, audioKey]);

  const prompt = useCallback(async () => {
    const audio = audioRef.current as CastableAudio | null;
    if (!audio) throw new Error("Start a recording first.");
    if (typeof audio.webkitShowPlaybackTargetPicker === "function") {
      audio.webkitShowPlaybackTargetPicker();
      return;
    }
    if (!audio.remote) throw new Error("Casting is not supported in this browser.");
    await audio.remote.prompt();
  }, [audioRef]);

  return { available, state, kind, prompt };
}
