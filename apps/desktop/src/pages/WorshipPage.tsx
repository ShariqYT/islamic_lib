import type { CSSProperties } from "react";
import { daylightProgress, prayerSkyPhase } from "../services/prayer-sky";
import { AnimatedNumber } from '../components/AnimatedNumber';
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bell,
  BellRing,
  BookOpen,
  CalendarDays,
  ChevronLeft,
  Compass,
  HandHeart,
  Minus,
  MoonStar,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Search,
  CheckCircle2 as ContextIcon,
} from "lucide-react";
import { usePlayer } from "../stores/player";
import { Select } from "../components/ui/select";
import { Switch } from "../components/ui/switch";
import { HintTooltip } from "../components/ui/tooltip";
import type { LocalReminder } from "../types";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { notify, getHisnChapter, safeHisnAudio, type HisnEntry } from "../services/api";
import { dailyDua, duas } from "../data/duas";
import { hisnChapters } from "../data/hisnIndex";
import {
  buildRakahs,
  computePrayerTimes,
  compassPoint,
  currentPrayerName,
  currentSeason,
  dhikrPresets,
  distanceToKaabaKm,
  formatClockTime,
  formatCountdown,
  formatHijri,
  hanafiSources,
  isPrayerMethod,
  islamicEvents,
  nearestKnownPlaceLabel,
  nextPrayer,
  nextReminderFire,
  prayerGuides,
  prayerLabels,
  prayerMethods,
  prayerNames,
  prayerPlaces,
  qiblaDirection,
  reminderIsDue,
  reminderPresets,
  resolvePlaceLabelFromCoords,
  toHijri,
  upcomingIslamicEvents,
  type AsrMadhab,
  type PrayerMethodId,
  type PrayerPlace,
} from "../services/worship";

type TabId = "prayer" | "qibla" | "calendar" | "hisn" | "duas" | "guide" | "dhikr" | "reminders";

export function WorshipPage() {
  const [tab, setTab] = useState<TabId>("prayer");
  const tabs: [TabId, string][] = [
    ["prayer", "Prayer times"],
    ["qibla", "Qibla"],
    ["calendar", "Calendar"],
    ["hisn", "Hisn al-Muslim"],
    ["duas", "Du'as"],
    ["guide", "Prayer guide"],
    ["dhikr", "Dhikr"],
    ["reminders", "Reminders"],
  ];
  return (
    <>
      <div className="page-head">
        <div>
          <span className="eyebrow">WORSHIP</span>
          <h1>Prayer, dhikr &amp; remembrance</h1>
          <p>Local prayer times with alerts, the Qibla direction, Hisn al-Muslim, du'as and a step-by-step Salah guide.</p>
        </div>
      </div>
      <div className="online-tabs" role="tablist" aria-label="Worship sections">
        {tabs.map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={`online-tab ${tab === id ? "active" : ""}`} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>
      {tab === "prayer" && <PrayerTimesTab />}
      {tab === "qibla" && <QiblaTab />}
      {tab === "calendar" && <CalendarTab />}
      {tab === "hisn" && <HisnTab />}
      {tab === "duas" && <DuasTab />}
      {tab === "guide" && <GuideTab />}
      {tab === "dhikr" && <DhikrTab />}
      {tab === "reminders" && <RemindersTab />}
    </>
  );
}

type ResolvedPlace = { id: string; label: string; latitude: number; longitude: number; timeZone: string; method: PrayerMethodId; madhab: AsrMadhab };

function useResolvedPlace() {
  const placeId = usePlayer((s) => s.prayerPlaceId);
  const setPlaceId = usePlayer((s) => s.setPrayerPlaceId);
  const custom = usePlayer((s) => s.prayerCustom);
  const setCustom = usePlayer((s) => s.setPrayerCustom);
  const [geoError, setGeoError] = useState("");

  // Repair any legacy persisted "My location" label by resolving real city/region.
  useEffect(() => {
    if (!custom) return;
    if (custom.label && custom.label !== "My location") return;
    const fallback = nearestKnownPlaceLabel(custom.latitude, custom.longitude);
    setCustom({ ...custom, label: fallback });
    let cancelled = false;
    void resolvePlaceLabelFromCoords(custom.latitude, custom.longitude).then((resolved) => {
      if (!cancelled && resolved && resolved !== "My location") {
        setCustom({ latitude: custom.latitude, longitude: custom.longitude, label: resolved });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [custom, setCustom]);

  const place: ResolvedPlace = useMemo(() => {
    if (custom) {
      const safeLabel =
        custom.label && custom.label !== "My location"
          ? custom.label
          : nearestKnownPlaceLabel(custom.latitude, custom.longitude);
      return {
        id: "custom",
        label: safeLabel,
        latitude: custom.latitude,
        longitude: custom.longitude,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        method: "MuslimWorldLeague",
        madhab: "hanafi",
      };
    }
    const preset: PrayerPlace | undefined = prayerPlaces.find((p) => p.id === placeId);
    return preset ?? prayerPlaces[0]!;
  }, [custom, placeId]);

  const useMyLocation = () => {
    if (!("geolocation" in navigator)) {
      setGeoError("Location services are not available here.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        setGeoError("");
        const initialLabel = nearestKnownPlaceLabel(latitude, longitude);
        setCustom({ latitude, longitude, label: initialLabel });
        void (async () => {
          const resolvedLabel = await resolvePlaceLabelFromCoords(latitude, longitude);
          setCustom({ latitude, longitude, label: resolvedLabel || initialLabel });
          notify(`Location set to ${resolvedLabel || initialLabel}.`);
        })();
      },
      () => setGeoError("Location permission was denied. Pick a preset place instead."),
      { timeout: 10000 },
    );
  };

  const handleSelectPlace = (id: string) => {
    if (id === "custom") {
      if (!custom) {
        useMyLocation();
      }
      return;
    }
    setPlaceId(id);
  };

  const placeOptions = useMemo(
    () => [
      ...prayerPlaces.map((p) => ({ value: p.id, label: p.label })),
      {
        value: "custom",
        label: custom
          ? custom.label && custom.label !== "My location"
            ? custom.label
            : nearestKnownPlaceLabel(custom.latitude, custom.longitude)
          : "Detect device location…",
      },
    ],
    [custom],
  );

  return {
    place,
    placeId: custom ? "custom" : place.id,
    setPlaceId: handleSelectPlace,
    placeOptions,
    custom,
    geoError,
    useMyLocation,
  };
}

function usePrayerSettings() {
  const storedMethod = usePlayer((s) => s.prayerMethod);
  const setMethod = usePlayer((s) => s.setPrayerMethod);
  const storedMadhab = usePlayer((s) => s.prayerMadhab);
  const setMadhab = usePlayer((s) => s.setPrayerMadhab);
  const method: PrayerMethodId = isPrayerMethod(storedMethod) ? storedMethod : "MuslimWorldLeague";
  const madhab: AsrMadhab = storedMadhab === "shafi" ? "shafi" : "hanafi";
  return { method, setMethod: (m: string) => setMethod(m), madhab, setMadhab: (m: AsrMadhab) => setMadhab(m) };
}

function PrayerTimesTab() {
  const { place, placeId, setPlaceId, placeOptions, geoError, useMyLocation } = useResolvedPlace();
  const { method, setMethod, madhab, setMadhab } = usePrayerSettings();
  const prayerAlerts = usePlayer((s) => s.prayerAlerts);
  const setPrayerAlerts = usePlayer((s) => s.setPrayerAlerts);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(t);
  }, []);

  const schedule = useMemo(
    () => computePrayerTimes({ latitude: place.latitude, longitude: place.longitude, method, madhab, date: now }),
    [place, method, madhab, now],
  );
  const next = nextPrayer({ latitude: place.latitude, longitude: place.longitude, method, madhab }, now);
  const current = currentPrayerName(schedule, now);
  const hijri = formatHijri(toHijri(now));
  const sky = prayerSkyPhase(now, schedule, place.timeZone);
  const progress = daylightProgress(now, schedule, place.timeZone);
  const sunStyle = progress === null ? undefined : { "--sun-x": `${82 - progress * 64}%`, "--sun-y": `${90 - Math.sin(progress * Math.PI) * 62}px` } as CSSProperties;
  const skyLabel = { sunrise: "Sunrise", day: "Daytime", sunset: "Sunset", night: "Night", midnight: "Midnight" }[sky];
  const clock = (date: Date) => new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit", timeZone: place.timeZone }).format(date);

  return (
    <>
      <div className="prayer-hero">
        <div className={`prayer-next desktop-prayer-sky desktop-prayer-sky--${sky}`}>
          <div className="desktop-prayer-sky-image" aria-hidden="true">{progress !== null && <span className="desktop-prayer-sun" style={sunStyle}/>}</div>
          <div className="desktop-prayer-sky-label"><span>THE SKY NOW</span><strong>{skyLabel}</strong></div>
          <div className="desktop-prayer-next-content"><span className="eyebrow">NEXT PRAYER · {place.label.toUpperCase()}</span>
          <h2>{next ? prayerLabels[next.name].label : "—"}</h2>
          <p className="prayer-countdown" aria-live="off">{next ? formatCountdown(next.at.getTime() - now.getTime()) : "—"}</p>
          <p className="online-count">
            {next ? `at ${clock(next.at)}` : ""} · now: {current ? prayerLabels[current].label : "—"} · {hijri}
          </p></div>
        </div>
        <div className="prayer-settings">
          <label>
            Place
            <Select ariaLabel="Prayer place" value={placeId} onValueChange={setPlaceId} options={placeOptions} />
          </label>
          <label>
            Calculation method
            <Select ariaLabel="Prayer calculation method" value={method} onValueChange={setMethod} options={prayerMethods.map((m) => ({ value: m.id, label: m.label }))} />
          </label>
          <label>
            Asr calculation
            <Select ariaLabel="Asr calculation" value={madhab} onValueChange={(v) => setMadhab(v as AsrMadhab)} options={[{ value: "hanafi", label: "Hanafi (later Asr)" }, { value: "shafi", label: "Standard (Shafi'i / Maliki / Hanbali)" }]} />
          </label>
          <div className="check-row">
            <Switch checked={prayerAlerts} onCheckedChange={setPrayerAlerts} aria-label="Prayer-time alerts on this device" />
            Prayer-time alerts on this device
          </div>
          <Button variant="ghost" size="sm" onClick={useMyLocation}><Compass size={14} /> Use my location</Button>
          {geoError && <p className="form-error">{geoError}</p>}
        </div>
      </div>

      <div className="prayer-grid" role="table" aria-label="Today's prayer times">
        {prayerNames.map((name) => {
          const at = schedule[name];
          const isNext = next?.name === name && next.at.getTime() === at.getTime();
          const isCurrent = current === name;
          return (
            <div key={name} role="row" data-sky={name === "fajr" || name === "sunrise" ? "sunrise" : name === "maghrib" ? "sunset" : name === "isha" ? "night" : "day"} className={`prayer-card ${isNext ? "next" : ""} ${isCurrent ? "current" : ""}`}>
              <span className="prayer-name">{prayerLabels[name].label} <span className="prayer-arabic" dir="rtl">{prayerLabels[name].arabic}</span></span>
              <span className="prayer-time">{clock(at)}</span>
              {isNext && <span className="meta-chip">Next</span>}
              {isCurrent && !isNext && <span className="meta-chip">Now</span>}
            </div>
          );
        })}
      </div>
      <p className="online-count">Calculated for {place.label} using {prayerMethods.find((item) => item.id === method)?.label}; Asr: {madhab === "hanafi" ? "Hanafi" : "Standard"}. Verify with your local mosque. Alerts work while the app is open.</p>
    </>
  );
}

function QiblaTab() {
  const { place, placeId, setPlaceId, placeOptions, custom, geoError, useMyLocation } = useResolvedPlace();
  const [heading, setHeading] = useState<number | null>(null);
  const [manualHeading, setManualHeading] = useState<number>(0);
  const [compassError, setCompassError] = useState("");

  useEffect(() => {
    const handler = (event: DeviceOrientationEvent) => {
      const anyEvent = event as DeviceOrientationEvent & { webkitCompassHeading?: number };
      const value = anyEvent.webkitCompassHeading ?? (event.alpha !== null ? 360 - event.alpha : null);
      if (typeof value === "number" && Number.isFinite(value)) setHeading(value);
    };
    const enable = async () => {
      const doe = DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> };
      if (typeof doe.requestPermission === "function") {
        try {
          const result = await doe.requestPermission();
          if (result !== "granted") {
            setCompassError("Compass permission was denied.");
            return;
          }
        } catch {
          setCompassError("Compass is unavailable on this device.");
          return;
        }
      }
      window.addEventListener("deviceorientation", handler);
    };
    void enable();
    return () => window.removeEventListener("deviceorientation", handler);
  }, []);

  const bearing = qiblaDirection(place.latitude, place.longitude);
  const point = compassPoint(bearing);
  const activeHeading = heading ?? manualHeading;
  const dialRotation = -activeHeading;
  const distanceKm = Math.round(distanceToKaabaKm(place.latitude, place.longitude));

  const ticks = useMemo(() => Array.from({ length: 72 }, (_, i) => i * 5), []);

  return (
    <div className="qibla-layout">
      <div className="qibla-compass qibla-compass-pro" aria-label={`Qibla is ${Math.round(bearing)} degrees ${point}`}>
        <div className="qibla-svg-stage">
          <svg
            viewBox="0 0 280 280"
            className="qibla-svg"
            style={{ transform: `rotate(${dialRotation}deg)` }}
            aria-hidden="true"
          >
            <defs>
              <radialGradient id="qibla-face-grad" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="var(--surface-2)" stopOpacity="0.95" />
                <stop offset="75%" stopColor="var(--bg-elev)" stopOpacity="0.98" />
                <stop offset="100%" stopColor="var(--surface-3)" stopOpacity="1" />
              </radialGradient>
              <linearGradient id="qibla-needle-accent" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--accent)" />
                <stop offset="100%" stopColor="color-mix(in srgb, var(--accent) 65%, #000)" />
              </linearGradient>
            </defs>

            {/* Outer bezel & inner rings */}
            <circle cx="140" cy="140" r="132" fill="url(#qibla-face-grad)" stroke="var(--line-strong)" strokeWidth="2" />
            <circle cx="140" cy="140" r="120" fill="none" stroke="var(--line)" strokeWidth="1" />
            <circle cx="140" cy="140" r="88" fill="none" stroke="var(--line)" strokeWidth="1" strokeDasharray="3 4" />

            {/* 5-degree precision ticks */}
            {ticks.map((deg) => {
              const isCardinal = deg % 90 === 0;
              const isMajor = deg % 30 === 0;
              const isMid = deg % 15 === 0;
              const innerR = isCardinal ? 114 : isMajor ? 116 : isMid ? 118 : 121;
              return (
                <line
                  key={deg}
                  x1="140"
                  y1={140 - 125}
                  x2="140"
                  y2={140 - innerR}
                  stroke={isCardinal ? "var(--accent)" : isMajor ? "var(--text-2)" : "var(--text-3)"}
                  strokeWidth={isCardinal ? 2.2 : isMajor ? 1.5 : 1}
                  strokeOpacity={isMajor ? 0.9 : 0.45}
                  transform={`rotate(${deg} 140 140)`}
                />
              );
            })}

            {/* Cardinal & Intercardinal labels cleanly outside needle sweep */}
            <text x="140" y="42" textAnchor="middle" className="qibla-svg-cardinal is-north">N</text>
            <text x="242" y="144" textAnchor="middle" className="qibla-svg-cardinal">E</text>
            <text x="140" y="246" textAnchor="middle" className="qibla-svg-cardinal">S</text>
            <text x="38" y="144" textAnchor="middle" className="qibla-svg-cardinal">W</text>

            <text x="208" y="74" textAnchor="middle" className="qibla-svg-inter">NE</text>
            <text x="208" y="214" textAnchor="middle" className="qibla-svg-inter">SE</text>
            <text x="72" y="214" textAnchor="middle" className="qibla-svg-inter">SW</text>
            <text x="72" y="74" textAnchor="middle" className="qibla-svg-inter">NW</text>

            {/* Qibla Bearing Needle Group */}
            <g transform={`rotate(${bearing} 140 140)`}>
              {/* Subtle bearing ray to bezel */}
              <line
                x1="140"
                y1="140"
                x2="140"
                y2="48"
                stroke="var(--accent)"
                strokeWidth="1.5"
                strokeDasharray="2 3"
                strokeOpacity="0.55"
              />
              {/* Counterweight tail */}
              <polygon
                points="140,186 135,140 145,140"
                fill="var(--text-3)"
                fillOpacity="0.42"
              />
              {/* Forward Qibla pointer */}
              <polygon
                points="140,66 133,140 147,140"
                fill="url(#qibla-needle-accent)"
              />
              {/* Ka'bah emblem at needle tip */}
              <g transform="translate(140, 56)">
                <circle r="10" fill="var(--bg-elev)" stroke="var(--accent)" strokeWidth="1.8" />
                <rect x="-4.5" y="-4.5" width="9" height="9" rx="1.5" fill="var(--accent)" />
                <line x1="-4.5" y1="-1.5" x2="4.5" y2="-1.5" stroke="var(--bg-elev)" strokeWidth="1.2" />
              </g>
            </g>

            {/* Center pivot jewel */}
            <circle cx="140" cy="140" r="8" fill="var(--bg-elev)" stroke="var(--accent)" strokeWidth="2.5" />
            <circle cx="140" cy="140" r="3" fill="var(--accent)" />
          </svg>
        </div>

        <div className="qibla-bearing-pill">
          <Compass size={14} />
          <b>{Math.round(bearing)}° {point}</b>
          <span>toward Makkah</span>
        </div>

        {heading === null ? (
          <div className="qibla-manual-calibrate">
            <div className="qibla-manual-head">
              <span>Rotate dial to match your room&apos;s North</span>
              <b>{Math.round(manualHeading)}°</b>
            </div>
            <input
              type="range"
              min={0}
              max={359}
              step={1}
              value={manualHeading}
              onChange={(e) => setManualHeading(Number(e.target.value))}
              aria-label="Rotate compass dial"
            />
          </div>
        ) : (
          <p className="online-count">
            Live device heading {Math.round(heading)}° — turn until the Ka&apos;bah emblem aligns with the top.
          </p>
        )}
        {compassError && <p className="form-error">{compassError}</p>}
      </div>
      <div className="qibla-info">
        <span className="eyebrow">ACTIVE LOCATION</span>
        <h2>{place.label}</h2>
        <p className="online-count">{place.latitude.toFixed(4)}°, {place.longitude.toFixed(4)}°{custom && placeId === "custom" ? " · device location" : ""}</p>
        <p className="qibla-big">{Math.round(bearing)}° {point}</p>
        <p className="online-count">from true north · ≈ {distanceKm.toLocaleString()} km to the Ka&apos;bah in Makkah</p>
        <label>
          Place
          <Select ariaLabel="Qibla place" value={placeId} onValueChange={setPlaceId} options={placeOptions} />
        </label>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Button variant="ghost" size="sm" onClick={useMyLocation}><Compass size={14} /> Use my location</Button>
          {manualHeading !== 0 && heading === null && (
            <Button variant="ghost" size="sm" onClick={() => setManualHeading(0)}>
              <RotateCcw size={13} /> Reset North (0°)
            </Button>
          )}
        </div>
        {geoError && <p className="form-error">{geoError}</p>}
      </div>
    </div>
  );
}

function CalendarTab() {
  const now = useMemo(() => new Date(), []);
  const hijri = toHijri(now);
  const season = currentSeason(hijri);
  const seasonLabel =
    season.kind === "ramadan" ? `Ramadan — day ${season.day}, ${season.daysLeft} days left`
    : season.kind === "eid-al-fitr" ? `Eid al-Fitr (day ${season.day})`
    : season.kind === "eid-al-adha" ? `Days of Eid al-Adha (day ${season.day})`
    : season.kind === "dhul-hijjah" ? `Dhul-Hijjah (day ${season.day})`
    : null;
  const upcoming = upcomingIslamicEvents(now);
  const monthNames = ["", "Muharram", "Safar", "Rabi' al-awwal", "Rabi' al-thani", "Jumada al-awwal", "Jumada al-thani", "Rajab", "Sha'ban", "Ramadan", "Shawwal", "Dhul-Qa'dah", "Dhul-Hijjah"];
  void islamicEvents;
  return (
    <>
      <div className="calendar-hero">
        <MoonStar size={26} />
        <div>
          <h2>{formatHijri(hijri)}</h2>
          <p className="online-count">{seasonLabel ?? "No special season"} · {now.toLocaleDateString([], { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p>
        </div>
      </div>
      <div className="events-list">
        {upcoming.map((event) => {
          const days = Math.ceil((new Date(event.date.getFullYear(), event.date.getMonth(), event.date.getDate()).getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 86400000);
          return (
            <div key={event.id} className="event-row">
              <CalendarDays size={16} />
              <span className="event-main">
                <b>{event.title}</b>
                <small>{monthNames[event.month] ?? ""} {event.day} · {event.detail}</small>
              </span>
              <span className="meta-chip">{days <= 0 ? "Today" : `in ${days}d`}</span>
            </div>
          );
        })}
      </div>
      <p className="online-count">Dates follow the Umm al-Qura Hijri calendar; local sighting may differ by a day.</p>
    </>
  );
}

function HisnTab() {
  const [chapterId, setChapterId] = useState<number | null>(null);
  const [entries, setEntries] = useState<HisnEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playingIndex, setPlayingIndex] = useState<number | null>(null);

  useEffect(() => {
    if (chapterId === null) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError("");
      try {
        const data = await getHisnChapter(chapterId);
        if (!cancelled) setEntries(data.entries ?? []);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Chapter could not be loaded.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [chapterId]);

  useEffect(() => () => { audioRef.current?.pause(); }, []);

  const playEntry = (index: number, rawAudio?: string) => {
    const element = audioRef.current;
    const audio = safeHisnAudio(rawAudio);
    if (!element) return;
    if (!audio) {
      notify("No audio is published for this remembrance yet.");
      return;
    }
    if (playingIndex === index) {
      element.pause();
      setPlayingIndex(null);
      return;
    }
    element.src = audio;
    setPlayingIndex(index);
    void element.play().catch(() => {
      setPlayingIndex(null);
      notify("Audio could not be played. Check your connection and retry.");
    });
  };

  if (chapterId !== null) {
    const chapter = hisnChapters.find((c) => c.id === chapterId);
    return (
      <>
        <audio ref={audioRef} preload="none" onEnded={() => setPlayingIndex(null)} />
        <Button variant="ghost" size="sm" onClick={() => { setChapterId(null); setEntries([]); audioRef.current?.pause(); setPlayingIndex(null); }}>
          <ChevronLeft size={15} /> All chapters
        </Button>
        {loading ? (
          <div className="loading-grid" aria-busy="true"><div className="skeleton-card" /></div>
        ) : error ? (
          <div className="empty-state"><h2>Chapter unavailable</h2><p>{error}</p></div>
        ) : (
          <>
            <div className="page-head" style={{ marginTop: 10 }}>
              <div>
                <span className="eyebrow">HISN AL-MUSLIM</span>
                <h1 style={{ textTransform: "capitalize" }}>{chapter?.title ?? `Chapter ${chapterId}`}</h1>
                <p>{entries.length} remembrances · chapter {chapterId}</p>
              </div>
            </div>
            <div className="hisn-list">
              {entries.map((entry, i) => {
                const audio = safeHisnAudio(entry.AUDIO);
                const translation = entry.TRANSLATED_TEXT || entry.LANGUAGE_ARABIC_TRANSLATED_TEXT || "";
                return (
                  <article key={entry.ID ?? i} className="hisn-entry">
                    <div className="hisn-entry-head">
                      <span className="verse-number">{i + 1}</span>
                      <b>Remembrance {i + 1}{entry.REPEAT > 1 ? ` · ×${entry.REPEAT}` : ""}</b>
                      {audio && (
                        <HintTooltip label={playingIndex === i ? "Stop" : "Listen"} side="top">
                          <button className="tool-btn" aria-label={`Play audio for remembrance ${i + 1}`} onClick={() => playEntry(i, entry.AUDIO)}>
                            {playingIndex === i ? <Pause size={14} /> : <Play size={14} fill="currentColor" />}
                          </button>
                        </HintTooltip>
                      )}
                    </div>
                    <p className="hisn-arabic" dir="rtl">{entry.ARABIC_TEXT}</p>
                    {translation && <p className="hisn-translation">{translation}</p>}
                  </article>
                );
              })}
              {entries.length === 0 && <p className="online-count">No entries in this chapter yet.</p>}
            </div>
          </>
        )}
      </>
    );
  }

  const filtered = hisnChapters.filter((c) => !search.trim() || `${c.id} ${c.title}`.toLowerCase().includes(search.trim().toLowerCase()));
  return (
    <>
      <div className="online-search">
        <Search size={16} />
        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search chapters…" aria-label="Search Hisn al-Muslim chapters" className="h-9 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0" />
      </div>
      <div className="hisn-grid">
        {filtered.map((c) => (
          <button key={c.id} className="hisn-card" onClick={() => setChapterId(c.id)}>
            <span className="verse-number">{c.id}</span>
            <span><b style={{ textTransform: "capitalize" }}>{c.title}</b></span>
          </button>
        ))}
        {filtered.length === 0 && <p className="online-count">No chapters match “{search}”.</p>}
      </div>
    </>
  );
}

function DuasTab() {
  const [category, setCategory] = useState("");
  const [search, setSearch] = useState("");
  const categories = useMemo(() => [...new Set(duas.map((d) => d.category))], []);
  const daily = dailyDua(new Date().toISOString().slice(0, 10));
  const filtered = duas.filter((d) =>
    (!category || d.category === category) &&
    (!search.trim() || `${d.title} ${d.arabic} ${d.meaning} ${d.transliteration}`.toLowerCase().includes(search.trim().toLowerCase())),
  );
  return (
    <>
      <div className="quran-daily-card" style={{ marginBottom: 16 }}>
        <span className="eyebrow"><HandHeart size={12} /> DU'A OF THE DAY</span>
        <h2 style={{ margin: "6px 0 4px" }}>{daily.title}</h2>
        <p className="quran-arabic-preview" dir="rtl">{daily.arabic}</p>
        <p className="quran-translation-preview">{daily.meaning}</p>
        <p className="online-count">{daily.source}{daily.note ? ` · ${daily.note}` : ""}</p>
      </div>
      <div className="filter-row">
        <div className="online-search" style={{ flex: "1 1 220px" }}>
          <Search size={16} />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search du'as…" aria-label="Search du'as" className="h-9 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0" />
        </div>
        <Select ariaLabel="Category" value={category || "all"} onValueChange={(v) => setCategory(v === "all" ? "" : v)} options={[{ value: "all", label: "All categories" }, ...categories.map((c) => ({ value: c, label: c }))]} />
      </div>
      <div className="hisn-list">
        {filtered.map((dua) => (
          <article key={dua.id} className="hisn-entry">
            <div className="hisn-entry-head">
              <HandHeart size={16} />
              <b>{dua.title}</b>
              <span className="meta-chip">{dua.category}</span>
            </div>
            <p className="hisn-arabic" dir="rtl">{dua.arabic}</p>
            <p className="hisn-translit">{dua.transliteration}</p>
            <p className="hisn-translation">{dua.meaning}</p>
            <p className="online-count">{dua.source}{dua.note ? ` · ${dua.note}` : ""}</p>
          </article>
        ))}
        {filtered.length === 0 && <p className="online-count">No du'as match.</p>}
      </div>
    </>
  );
}

function GuideTab() {
  const [selected, setSelected] = useState(prayerGuides[0]?.id ?? "");
  const [followingImam, setFollowingImam] = useState(false);
  const guide = prayerGuides.find((g) => g.id === selected) ?? prayerGuides[0]!;
  const rakahs = buildRakahs(guide, followingImam);
  return (
    <>
      <div className="filter-row">
        <Select ariaLabel="Prayer guide" value={guide.id} onValueChange={setSelected} options={prayerGuides.map((g) => ({ value: g.id, label: `${g.prayer} ${g.label} — ${g.count} rak'ah` }))} />
        <div className="check-row">
          <Switch checked={followingImam} onCheckedChange={setFollowingImam} aria-label="Following an imam" />
          Following an imam
        </div>
        <span className="meta-chip">Hanafi</span>
      </div>
      <div className="guide-hero">
        <BookOpen size={22} />
        <div>
          <h2>{guide.prayer} {guide.label}</h2>
          <p className="online-count">{guide.kind} · {guide.count} rak'ah · {guide.time} · {rakahs.length} units</p>
          {guide.note && <p className="online-count">{guide.note}</p>}
        </div>
      </div>
      {rakahs.map((rakah) => (
        <section key={rakah.number} className="guide-rakah">
          <h3>{rakah.title}</h3>
          {rakah.summary && <p className="online-count">{rakah.summary}</p>}
          <ol className="guide-steps">
            {rakah.steps.map((step, i) => (
              <li key={i} className="guide-step">
                <span className="verse-number">{i + 1}</span>
                <div>
                  <b>{step.title}</b>
                  {step.arabic && <p className="hisn-arabic" dir="rtl">{step.arabic}</p>}
                  {step.transliteration && <p className="hisn-translit">{step.transliteration}</p>}
                  {step.meaning && <p className="hisn-translation">{step.meaning}</p>}
                  <p className="hisn-translation">{step.instruction}</p>
                  {step.note && <p className="online-count">{step.note}</p>}
                </div>
              </li>
            ))}
          </ol>
        </section>
      ))}
      <p className="online-count">Sources: {hanafiSources.map((src) => src.title).join(", ")}. For personal learning — always verify with a qualified teacher.</p>
    </>
  );
}

function DhikrTab() {
  const presetId = usePlayer((s) => s.dhikrPresetId);
  const counts = usePlayer((s) => s.dhikrCounts);
  const target = usePlayer((s) => s.dhikrTarget);
  const setPreset = usePlayer((s) => s.setDhikrPreset);
  const increment = usePlayer((s) => s.incrementDhikr);
  const decrement = usePlayer((s) => s.decrementDhikr);
  const reset = usePlayer((s) => s.resetDhikr);
  const preset = dhikrPresets.find((p) => p.id === presetId) ?? dhikrPresets[0]!;
  const count = counts[preset.id] ?? 0;
  const progress = target > 0 ? Math.min(100, (count / target) * 100) : 0;
  const completedRounds = target > 0 ? Math.floor(count / target) : 0;

  const tapPlus = () => {
    increment();
    if (navigator.vibrate) navigator.vibrate(12);
  };

  const tapMinus = () => {
    if (count <= 0) return;
    decrement();
    if (navigator.vibrate) navigator.vibrate(8);
  };

  const ringRadius = 92;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - progress / 100);

  return (
    <div className="dhikr-studio">
      {/* Top preset pills & target selector */}
      <div className="dhikr-studio-controls">
        <div className="dhikr-preset-pills" role="tablist" aria-label="Dhikr phrases">
          {dhikrPresets.map((p) => (
            <button
              key={p.id}
              type="button"
              role="tab"
              aria-selected={preset.id === p.id}
              className={`dhikr-preset-pill ${preset.id === p.id ? "active" : ""}`}
              onClick={() => setPreset(p.id, p.target)}
            >
              <b>{p.transliteration}</b>
              <small>{counts[p.id] ?? 0}/{p.target}</small>
            </button>
          ))}
        </div>

        <div className="dhikr-target-switch" role="group" aria-label="Target count">
          <span>Target</span>
          {[33, 99, 100, 500, 1000].map((n) => (
            <button
              key={n}
              type="button"
              className={`dhikr-target-btn ${target === n ? "active" : ""}`}
              onClick={() => setPreset(preset.id, n)}
            >
              {n}×
            </button>
          ))}
        </div>
      </div>

      {/* Main Dhikr Card */}
      <div className="dhikr-stage-card">
        <div className="dhikr-phrase-box">
          <p className="dhikr-arabic" dir="rtl">{preset.arabic}</p>
          <h3 className="dhikr-translit">{preset.transliteration}</h3>
          <p className="dhikr-meaning">{preset.meaning}</p>
        </div>

        {/* Counter row with - button, central SVG ring orb, and + button */}
        <div className="dhikr-counter-row">
          <button
            type="button"
            className="dhikr-step-btn dhikr-step-minus"
            onClick={tapMinus}
            disabled={count <= 0}
            aria-label="Decrease count by 1"
            title="Decrease count (−1)"
          >
            <Minus size={24} strokeWidth={2.4} />
            <span>−1</span>
          </button>

          <button
            type="button"
            className={`dhikr-orb-wrap ${progress >= 100 ? "is-complete" : ""}`}
            onClick={tapPlus}
            aria-label={`Count dhikr, currently ${count} of ${target}`}
            title="Tap to count (+1)"
          >
            <svg viewBox="0 0 212 212" className="dhikr-orb-svg" aria-hidden="true">
              <circle
                cx="106"
                cy="106"
                r={ringRadius}
                fill="none"
                stroke="var(--surface-3)"
                strokeWidth="7"
              />
              <circle
                cx="106"
                cy="106"
                r={ringRadius}
                fill="none"
                stroke="var(--accent)"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                transform="rotate(-90 106 106)"
                className="dhikr-orb-ring-progress"
              />
            </svg>
            <div className="dhikr-orb-inner">
              <span className="dhikr-orb-hint">TAP TO COUNT</span>
              <span className="dhikr-count"><AnimatedNumber value={count}/></span>
              <span className="dhikr-of">of {target}</span>
              {completedRounds > 0 && (
                <span className="dhikr-round-badge">
                  <ContextIcon size={10} /> <AnimatedNumber value={completedRounds}/> {completedRounds === 1 ? "round" : "rounds"}
                </span>
              )}
            </div>
          </button>

          <button
            type="button"
            className="dhikr-step-btn dhikr-step-plus"
            onClick={tapPlus}
            aria-label="Increase count by 1"
            title="Increase count (+1)"
          >
            <Plus size={24} strokeWidth={2.4} />
            <span>+1</span>
          </button>
        </div>

        {/* Progress Bar & Footer Actions */}
        <div className="dhikr-footer-bar">
          <div className="dhikr-progress" role="progressbar" aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100}>
            <span style={{ width: `${progress}%` }} />
          </div>
          <div className="dhikr-footer-meta">
            <span className="dhikr-remaining-text">
              {progress >= 100
                ? "Alhamdulillah — target reached!"
                : `${Math.max(0, target - count)} remaining to reach ${target}`}
            </span>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => reset()}
              disabled={count === 0}
            >
              <RotateCcw size={14} /> Reset counter
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function RemindersTab() {
  const reminders = usePlayer((s) => s.localReminders);
  const addReminder = usePlayer((s) => s.addLocalReminder);
  const updateReminder = usePlayer((s) => s.updateLocalReminder);
  const removeReminder = usePlayer((s) => s.removeLocalReminder);
  const [title, setTitle] = useState("");
  const [time, setTime] = useState("06:00");
  const [kind, setKind] = useState<string>("DHIKR");
  const [note, setNote] = useState("");
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 20000);
    return () => window.clearInterval(t);
  }, []);

  const create = (values: { title: string; time: string; kind: string; note?: string; days?: number[] }) => {
    addReminder({
      title: values.title,
      time: values.time,
      days: values.days ?? [],
      kind: values.kind,
      note: values.note ?? "",
      enabled: true,
    } as Omit<LocalReminder, "id">);
    setTitle("");
    setNote("");
  };

  return (
    <>
      <div className="section-head" style={{ marginTop: 4 }}>
        <div>
          <span className="eyebrow">DEVICE REMINDERS</span>
          <h2>Morning &amp; evening adhkar</h2>
        </div>
      </div>
      <p className="online-count">These reminders fire on this device while the app is open (no account needed). Signed-in users can also use website reminders from the Account page.</p>
      <div className="reminder-presets">
        {reminderPresets.map((preset) => (
          <button key={`${preset.title}-${preset.time}`} className="reminder-preset" onClick={() => create({ title: preset.title, time: preset.time, kind: preset.kind, note: preset.note, days: preset.days })}>
            <Bell size={15} />
            <span><b>{preset.title}</b><small>{preset.time} · {preset.note}</small></span>
          </button>
        ))}
      </div>

      <form
        className="reminder-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim() || !/^\d{2}:\d{2}$/.test(time)) return;
          create({ title: title.trim(), time, kind, note: note.trim() || undefined });
        }}
      >
        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Reminder title (e.g. Morning adhkar)" aria-label="Reminder title" required />
        <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} aria-label="Reminder time" required />
        <Select ariaLabel="Reminder kind" value={kind} onValueChange={setKind} options={[{ value: "DHIKR", label: "Dhikr" }, { value: "QURAN", label: "Qur'an" }, { value: "DUA", label: "Du'a" }, { value: "NASHEED", label: "Nasheed" }, { value: "CUSTOM", label: "Custom" }]} />
        <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (optional)" aria-label="Reminder note" />
        <Button type="submit">Add reminder</Button>
      </form>

      <div className="hisn-list">
        {reminders.map((reminder) => {
          const due = reminderIsDue(reminder, now);
          const next = nextReminderFire(reminder, now);
          return (
            <div key={reminder.id} className={`reminder-row ${due ? "due" : ""}`}>
              {reminder.enabled ? <BellRing size={16} /> : <Bell size={16} />}
              <span className="event-main">
                <b>{reminder.title}</b>
                <small>
                  {reminder.time} · {reminder.kind}
                  {reminder.days.length ? ` · ${reminder.days.map((d) => ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"][d]).join(" ")}` : " · every day"}
                  {reminder.note ? ` · ${reminder.note}` : ""}
                </small>
              </span>
              <span className="meta-chip">{due ? "Now" : next ? `next ${next.toLocaleDateString([], { weekday: "short" })} ${formatClockTime(next)}` : "off"}</span>
              <Button variant="ghost" size="sm" onClick={() => updateReminder(reminder.id, { enabled: !reminder.enabled })}>{reminder.enabled ? "Disable" : "Enable"}</Button>
              <Button variant="ghost" size="sm" onClick={() => removeReminder(reminder.id)}>Delete</Button>
            </div>
          );
        })}
        {reminders.length === 0 && <p className="online-count">No reminders yet — add one above or use a preset.</p>}
      </div>
    </>
  );
}
