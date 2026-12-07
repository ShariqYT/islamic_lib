import { useCallback, useEffect, useState } from "react";
import {
  Cast,
  Check,
  CloudDownload,
  CloudUpload,
  Headphones,
  Laptop,
  Radio,
  RefreshCw,
  Smartphone,
  Speaker,
  Watch,
  Car,
} from "lucide-react";
import { Modal } from "./ui/modal";
import { Button } from "./ui/button";
import {
  getLiveAudioElement,
  getPreferredSinkId,
  setAudioOutputDevice,
} from "../lib/liveProgress";
import { usePlayer } from "../stores/player";
import {
  apiTrackToTrack,
  getPlayerState,
  notify,
  savePlayerState,
} from "../services/api";
import { formatTime } from "../lib/format";
import type { Track } from "../types";

type AudioDeviceItem = {
  deviceId: string;
  label: string;
  kind: string;
};

export function ConnectDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [devices, setDevices] = useState<AudioDeviceItem[]>([]);
  const [activeSink, setActiveSink] = useState<string>(() => getPreferredSinkId());
  const [syncing, setSyncing] = useState<"push" | "pull" | null>(null);
  const [casting, setCasting] = useState(false);

  const signedInEmail = usePlayer((s) => s.signedInEmail);
  const currentId = usePlayer((s) => s.currentId);
  const elapsed = usePlayer((s) => s.elapsed);
  const playing = usePlayer((s) => s.playing);
  const lastSyncAt = usePlayer((s) => s.lastPlayerSyncAt);
  const allTracks = usePlayer((s) => s.tracks);
  const track = allTracks.find((t) => t.id === currentId) ?? null;

  const refreshDevices = useCallback(async () => {
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.enumerateDevices !== "function"
    ) {
      setDevices([{ deviceId: "", label: "System Default Output", kind: "default" }]);
      return;
    }
    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      const outputs = list
        .filter((d) => d.kind === "audiooutput")
        .map((d, idx) => ({
          deviceId: d.deviceId === "default" ? "" : d.deviceId,
          label:
            d.label?.trim() ||
            (d.deviceId === "default" || idx === 0
              ? "System Default Output (Speakers / Headphones)"
              : `Audio Output ${idx + 1}`),
          kind: d.label?.toLowerCase().includes("headphone") || d.label?.toLowerCase().includes("airpods") || d.label?.toLowerCase().includes("buds")
            ? "headphones"
            : "speaker",
        }));
      const dedup = new Map<string, AudioDeviceItem>();
      dedup.set("", {
        deviceId: "",
        label: "System Default Output (OS Audio Router)",
        kind: "default",
      });
      for (const item of outputs) {
        if (!dedup.has(item.deviceId)) dedup.set(item.deviceId, item);
      }
      setDevices(Array.from(dedup.values()));
    } catch {
      setDevices([{ deviceId: "", label: "System Default Output", kind: "default" }]);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    setActiveSink(getPreferredSinkId());
    void refreshDevices();
  }, [open, refreshDevices]);

  const handleSelectDevice = async (deviceId: string, label: string) => {
    const ok = await setAudioOutputDevice(deviceId);
    setActiveSink(deviceId);
    if (ok) {
      notify(`Audio output routed to ${label}.`);
    } else {
      notify(`Selected ${label} (system default router active).`);
    }
  };

  const handleWirelessCast = async () => {
    setCasting(true);
    try {
      const audio = getLiveAudioElement() as
        | (HTMLAudioElement & {
            remote?: { prompt?: () => Promise<void> };
            webkitShowPlaybackTargetPicker?: () => void;
          })
        | null;
      if (audio?.remote && typeof audio.remote.prompt === "function") {
        await audio.remote.prompt();
        notify("Wireless Cast / Remote Playback picker opened.");
      } else if (audio && typeof audio.webkitShowPlaybackTargetPicker === "function") {
        audio.webkitShowPlaybackTargetPicker();
        notify("AirPlay / Wireless output picker opened.");
      } else {
        notify(
          "Tip: Use Windows Cast (Win + K) or select your Bluetooth / HDMI / USB audio device above.",
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (msg.toLowerCase().includes("notfound")) {
        notify("No Chromecast or remote wireless speakers found on the local network.");
      } else {
        notify("Use Windows Cast (Win + K) or pick a connected output device above.");
      }
    } finally {
      setCasting(false);
    }
  };

  const handlePushToCloud = async () => {
    if (!signedInEmail) {
      notify("Sign in to your IslamicLib account to hand off playback across devices.");
      return;
    }
    const state = usePlayer.getState();
    const queuedTracks = state.queue
      .map((id) => state.tracks.find((t) => t.id === id))
      .filter((t): t is Track => Boolean(t && t.onlineId));
    const currentOnline = track?.onlineId ? [track] : [];
    const list = queuedTracks.length ? queuedTracks : currentOnline;
    if (!list.length) {
      notify("Play an online catalog recording to hand off to your phone, car or web player.");
      return;
    }
    setSyncing("push");
    try {
      const trackIds = list.map((t) => t.onlineId!);
      const currentIndex = track?.onlineId
        ? Math.max(0, trackIds.indexOf(track.onlineId))
        : 0;
      await savePlayerState({
        trackIds,
        currentIndex,
        positionSeconds: Math.min(Math.floor(state.elapsed), 7200),
        volume: state.volume / 100,
        shuffle: state.shuffle,
        repeat: state.repeatMode,
      });
      usePlayer.getState().setLastPlayerSyncAt(Date.now());
      notify(
        `Handed off "${track?.title ?? "queue"}" (${formatTime(state.elapsed)}) to IslamicLib Connect.`,
      );
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not sync playback state.");
    } finally {
      setSyncing(null);
    }
  };

  const handlePullFromCloud = async () => {
    if (!signedInEmail) {
      notify("Sign in to your IslamicLib account to pull playback from your phone or web.");
      return;
    }
    setSyncing("pull");
    try {
      const res = await getPlayerState();
      const tracks = (res.state?.queue ?? []).map(apiTrackToTrack);
      if (!tracks.length) {
        notify("No active cloud session found on your other devices yet.");
        return;
      }
      const idx = Math.min(
        Math.max(0, res.state?.currentIndex ?? 0),
        tracks.length - 1,
      );
      const targetTrack = tracks[idx]!;
      const pos = Math.max(0, Math.floor(res.state?.positionSeconds ?? 0));
      usePlayer.getState().addOnlineTracks(tracks);
      const orderedIds = tracks.map((t) => t.id);
      usePlayer.setState({
        positions: { ...usePlayer.getState().positions, [targetTrack.id]: pos },
      });
      usePlayer.getState().play(targetTrack.id);
      usePlayer.setState({
        queue: orderedIds,
        elapsed: pos,
        elapsedFloat: pos,
      });
      if (pos > 0) {
        window.setTimeout(() => {
          window.dispatchEvent(new CustomEvent("nasheed-seek", { detail: pos }));
        }, 250);
      }
      notify(`Resumed "${targetTrack.title}" at ${formatTime(pos)} from IslamicLib Connect.`);
      onClose();
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not fetch cloud session.");
    } finally {
      setSyncing(null);
    }
  };

  if (!open) return null;

  return (
    <Modal
      title="IslamicLib Connect & Audio Output"
      label="Connect, Cast and Audio Output Devices"
      icon={<Cast size={16} />}
      onClose={onClose}
      width={540}
    >
      <div className="connect-dialog">
        {/* 1. Active Output & Cast */}
        <div className="connect-section">
          <div className="connect-section-head">
            <span className="eyebrow">AUDIO OUTPUT &amp; WIRELESS CAST</span>
            <button
              className="connect-refresh-btn"
              onClick={() => void refreshDevices()}
              title="Refresh connected audio devices"
            >
              <RefreshCw size={12} /> Refresh
            </button>
          </div>
          <div className="connect-device-list">
            {devices.map((d) => {
              const selected = activeSink === d.deviceId;
              return (
                <button
                  key={d.deviceId || "default"}
                  className={`connect-device-row${selected ? " is-selected" : ""}`}
                  onClick={() => void handleSelectDevice(d.deviceId, d.label)}
                >
                  <span className="connect-device-icon">
                    {d.kind === "headphones" ? (
                      <Headphones size={16} />
                    ) : d.kind === "default" ? (
                      <Laptop size={16} />
                    ) : (
                      <Speaker size={16} />
                    )}
                  </span>
                  <span className="connect-device-meta">
                    <b>{d.label}</b>
                    <small>
                      {selected
                        ? playing
                          ? "Active output · Playing now"
                          : "Active output · Ready"
                        : "Click to route audio here"}
                    </small>
                  </span>
                  {selected && (
                    <span className="connect-device-check">
                      <Check size={14} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="connect-cast-bar">
            <div>
              <b>Chromecast, AirPlay &amp; Wireless Speakers</b>
              <small>Stream audio to smart speakers, TVs or wireless receivers on your network</small>
            </div>
            <Button
              size="sm"
              variant="ghost"
              disabled={casting}
              onClick={() => void handleWirelessCast()}
            >
              <Radio size={13} /> {casting ? "Scanning…" : "Cast Audio"}
            </Button>
          </div>
        </div>

        {/* 2. IslamicLib Connect (Cross-Device Handoff) */}
        <div className="connect-section">
          <div className="connect-section-head">
            <span className="eyebrow">ISLAMICLIB CONNECT · CROSS-DEVICE HANDOFF</span>
            {lastSyncAt ? (
              <small style={{ color: "var(--text-3)", fontSize: 11 }}>
                Synced {new Date(lastSyncAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
              </small>
            ) : null}
          </div>
          <p className="connect-copy">
            Seamlessly hand off your current recording, queue and exact playback timestamp ({formatTime(elapsed)}) between Windows Desktop, Android, Car Mode and the Web.
          </p>
          <div className="connect-actions-grid">
            <button
              className="connect-handoff-btn"
              disabled={syncing !== null}
              onClick={() => void handlePushToCloud()}
            >
              <CloudUpload size={18} />
              <div>
                <b>Send to Phone / Car / Web</b>
                <small>
                  {track
                    ? `Push "${track.title}" at ${formatTime(elapsed)}`
                    : "Push current queue to your account"}
                </small>
              </div>
            </button>
            <button
              className="connect-handoff-btn"
              disabled={syncing !== null}
              onClick={() => void handlePullFromCloud()}
            >
              <CloudDownload size={18} />
              <div>
                <b>Resume from Phone / Web</b>
                <small>Pull active track &amp; timestamp to this PC</small>
              </div>
            </button>
          </div>
        </div>

        {/* 3. Ecosystem Integrations Status */}
        <div className="connect-ecosystem-strip">
          <div className="connect-eco-badge">
            <Smartphone size={14} />
            <span>Android &amp; iOS Sync</span>
          </div>
          <div className="connect-eco-badge">
            <Car size={14} />
            <span>CarPlay &amp; Android Auto Media</span>
          </div>
          <div className="connect-eco-badge">
            <Watch size={14} />
            <span>WearOS &amp; System Media Keys</span>
          </div>
        </div>
      </div>
    </Modal>
  );
}
