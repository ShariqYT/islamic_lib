import type { CSSProperties } from "react";
import takbirImage from "../assets/prayer-guide/takbir.webp";
import foldedImage from "../assets/prayer-guide/qiyam-retry.png";
import uprightImage from "../assets/prayer-guide/itidal.webp";
import rukuImage from "../assets/prayer-guide/ruku.webp";
import sujudImage from "../assets/prayer-guide/sujud.webp";
import sittingImage from "../assets/prayer-guide/jalsa.webp";
import fingerUpImage from "../assets/prayer-guide/finger-down.png";
import fingerDownImage from "../assets/prayer-guide/finger-touch.png";
import salamRightImage from "../assets/prayer-guide/salam_right.webp";
import salamLeftImage from "../assets/prayer-guide/salam_left.webp";
import { getOfflineHisnChapter } from "../services/hisnOffline";
import { completedDhikr, nextDhikr } from "../lib/dhikrCycle";
import { daylightProgress, prayerSkyPhase } from "../services/prayer-sky";
import { AnimatedNumber } from '../components/AnimatedNumber';
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bell,
  BellRing,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Compass,
  Copy,
  HandHeart,
  Minus,
  MoonStar,
  MapPin,
  Settings2,
  Clock3,
  ChevronDown,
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
import { dailyDua, duas, type Dua } from "../data/duas";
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
  type PrayerStep,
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
      <div className="online-tabs worship-tabs" role="tablist" aria-label="Worship sections">
        {tabs.map(([id, label]) => (
          <button key={id} id={`worship-tab-${id}`} role="tab" aria-selected={tab === id} aria-controls="worship-panel" tabIndex={tab === id ? 0 : -1} className={`online-tab ${tab === id ? "active" : ""}`} onClick={() => setTab(id)} onKeyDown={(event) => {
            if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
            event.preventDefault();
            const index = tabs.findIndex(([value]) => value === id);
            const nextIndex = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : (index + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
            const nextId = tabs[nextIndex]![0]; setTab(nextId); document.getElementById(`worship-tab-${nextId}`)?.focus();
          }}>
            {label}
          </button>
        ))}
      </div>
      <div id="worship-panel" className="worship-content" role="tabpanel" aria-labelledby={`worship-tab-${tab}`}>
      {tab === "prayer" && <PrayerTimesTab />}
      {tab === "qibla" && <QiblaTab />}
      {tab === "calendar" && <CalendarTab />}
      {tab === "hisn" && <HisnTab />}
      {tab === "duas" && <DuasTab />}
      {tab === "guide" && <GuideTab />}
      {tab === "dhikr" && <DhikrTab />}
      {tab === "reminders" && <RemindersTab />}
      </div>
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
  const locationRequest = useRef(0);
  useEffect(() => () => { locationRequest.current++; }, []);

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
    const request = ++locationRequest.current;
    setGeoError("");
    if (!("geolocation" in navigator)) {
      setGeoError("Location services are not available here.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (request !== locationRequest.current) return;
        const { latitude, longitude } = pos.coords;
        setGeoError("");
        const initialLabel = nearestKnownPlaceLabel(latitude, longitude);
        setCustom({ latitude, longitude, label: initialLabel });
        void (async () => {
          const resolvedLabel = await resolvePlaceLabelFromCoords(latitude, longitude);
          if (request !== locationRequest.current) return;
          setCustom({ latitude, longitude, label: resolvedLabel || initialLabel });
          notify(`Location set to ${resolvedLabel || initialLabel}.`);
        })();
      },
      (error) => { if (request === locationRequest.current) setGeoError(error.code === error.PERMISSION_DENIED ? "Location permission was denied. Allow location in your system settings or choose a city below." : error.code === error.TIMEOUT ? "Location timed out. Try again or choose a city below." : "Location is unavailable. Try again or choose a city below."); },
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
    locationRequest.current++;
    setGeoError("");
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
  const [settingsOpen, setSettingsOpen] = useState(false);
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(t);
  }, []);

  const schedule = useMemo(
    () => computePrayerTimes({ latitude: place.latitude, longitude: place.longitude, method, madhab, date: now, timeZone: place.timeZone }),
    [place, method, madhab, now],
  );
  const next = nextPrayer({ latitude: place.latitude, longitude: place.longitude, method, madhab, timeZone: place.timeZone }, now);
  const current = currentPrayerName(schedule, now);
  const hijri = formatHijri(toHijri(now, place.timeZone));
  const sky = prayerSkyPhase(now, schedule, place.timeZone);
  const progress = daylightProgress(now, schedule, place.timeZone);
  const sunStyle = progress === null ? undefined : { "--sun-x": `${82 - progress * 64}%`, "--sun-y": `${90 - Math.sin(progress * Math.PI) * 62}px` } as CSSProperties;
  const skyLabel = { sunrise: "Sunrise", day: "Daytime", sunset: "Sunset", night: "Night", midnight: "Midnight" }[sky];
  const clock = (date: Date) => Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit", timeZone: place.timeZone }).format(date) : "Unavailable";

  const dateKey = (date: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: place.timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
  const nextDay = next && dateKey(next.at) !== dateKey(now) ? "Tomorrow" : "Today";
  const localDate = new Intl.DateTimeFormat(undefined, { timeZone: place.timeZone, weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(now);

  return (
    <section className="prayer-dashboard" aria-label="Prayer times">
      <div className="prayer-location-bar">
        <div className="prayer-location-title"><span className="prayer-location-icon"><MapPin size={18}/></span><div><span>PRAYER LOCATION</span><strong>{place.label}</strong></div></div>
        <div className="prayer-location-controls">
          <Select ariaLabel="Prayer place" value={placeId} onValueChange={setPlaceId} options={placeOptions} />
          <Button variant="ghost" size="sm" onClick={useMyLocation}><Compass size={15} /> Use my location</Button>
        </div>
      </div>
      {geoError && <div className="prayer-location-notice" role="status"><span>{geoError}</span></div>}

      <div className={`prayer-next desktop-prayer-sky desktop-prayer-sky--${sky} prayer-feature`}>
        <div className="desktop-prayer-sky-image" aria-hidden="true">{progress !== null && <span className="desktop-prayer-sun" style={sunStyle}/>}</div>
        <div className="prayer-feature-top"><span className="prayer-feature-kicker"><span /> NEXT PRAYER</span><span className="prayer-sky-tag">{skyLabel} · {hijri}</span></div>
        <div className="prayer-feature-main">
          <div><h2>{next ? prayerLabels[next.name].label : "Unavailable"}</h2><p className="prayer-feature-time">{next ? `${nextDay} at ${clock(next.at)}` : "Prayer time unavailable"}</p></div>
          <div className="prayer-feature-countdown"><span>TIME REMAINING</span><strong className="prayer-countdown" aria-live="off">{next ? formatCountdown(next.at.getTime() - now.getTime()) : "—"}</strong></div>
        </div>
        <div className="prayer-feature-bottom"><span><MapPin size={14}/>{place.label}</span><span>{current ? `Current: ${prayerLabels[current].label}` : "Current prayer unavailable"}</span></div>
      </div>

      <div className="prayer-schedule-heading"><div><span className="eyebrow">YOUR DAILY SCHEDULE</span><h2>Today’s prayer times</h2><p>{localDate} · {hijri}</p></div><span className="prayer-zone"><Clock3 size={14}/>{place.timeZone.replace(/_/g, " ")}</span></div>
      <div className="prayer-grid" role="list" aria-label="Today's prayer times">
        {prayerNames.map((name) => {
          const at = schedule[name];
          const isNext = next?.name === name && next.at.getTime() === at.getTime();
          const isCurrent = current === name;
          return (
            <div key={name} role="listitem" className={`prayer-card ${isNext ? "next" : ""} ${isCurrent ? "current" : ""}`}>
              <div className="prayer-card-top"><span className="prayer-name">{prayerLabels[name].label}</span><span className="prayer-arabic" lang="ar" dir="rtl">{prayerLabels[name].arabic}</span></div>
              <span className="prayer-time">{clock(at)}</span>
              <span className={`prayer-card-status ${isNext ? "is-next" : ""}`}>{isNext ? "Next prayer" : isCurrent ? "Current" : name === "sunrise" ? "Sunrise" : "Prayer"}</span>
            </div>
          );
        })}
      </div>
      {prayerNames.some((name) => !Number.isFinite(schedule[name].getTime())) && <p className="form-error" role="status">Some prayer times cannot be calculated for this location and date. Consult your local mosque for guidance.</p>}

      <div className={`prayer-preferences ${settingsOpen ? "is-open" : ""}`}>
        <button type="button" className="prayer-preferences-toggle" aria-expanded={settingsOpen} aria-controls="prayer-preferences-panel" onClick={() => setSettingsOpen((open) => !open)}><span className="prayer-preferences-icon"><Settings2 size={18}/></span><span><b>Prayer settings</b><small>{prayerMethods.find((item) => item.id === method)?.label} · {madhab === "hanafi" ? "Hanafi Asr" : "Standard Asr"} · Alerts {prayerAlerts ? "on" : "off"}</small></span><ChevronDown size={18} className="prayer-preferences-chevron" /></button>
        <div id="prayer-preferences-panel" className="prayer-preferences-reveal" aria-hidden={!settingsOpen} inert={!settingsOpen}>
        <div className="prayer-preferences-clip"><div className="prayer-preferences-body">
          <label>Calculation method<Select ariaLabel="Prayer calculation method" value={method} onValueChange={setMethod} options={prayerMethods.map((m) => ({ value: m.id, label: m.label }))} /></label>
          <label>Asr calculation<Select ariaLabel="Asr calculation" value={madhab} onValueChange={(v) => setMadhab(v as AsrMadhab)} options={[{ value: "hanafi", label: "Hanafi (later Asr)" }, { value: "shafi", label: "Standard (Shafi'i / Maliki / Hanbali)" }]} /></label>
          <div className="prayer-alert-setting"><span><b>Prayer-time alerts</b><small>On this device while the app is open</small></span><Switch checked={prayerAlerts} onCheckedChange={setPrayerAlerts} aria-label="Prayer-time alerts on this device" /></div>
        </div></div>
        </div>
      </div>
      <p className="prayer-disclaimer">Times are calculated for your selected location. Please verify with your local mosque.</p>
    </section>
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
      // Relative orientation is not a compass: only use an absolute heading.
      const value = anyEvent.webkitCompassHeading ?? (event.absolute && event.alpha !== null ? 360 - event.alpha : null);
      if (typeof value === "number" && Number.isFinite(value)) setHeading(value);
    };
    const enable = async () => {
      if (typeof DeviceOrientationEvent === "undefined") { setCompassError("Live compass is unavailable on this device. Use the bearing from true north instead."); return; }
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
    <section className="qibla-dashboard" aria-label="Qibla direction">
      <div className="prayer-location-bar">
        <div className="prayer-location-title"><span className="prayer-location-icon"><MapPin size={18}/></span><div><span>ACTIVE LOCATION</span><strong>{place.label}</strong></div></div>
        <div className="prayer-location-controls"><Select ariaLabel="Qibla place" value={placeId} onValueChange={setPlaceId} options={placeOptions} /><Button variant="ghost" size="sm" onClick={useMyLocation}><Compass size={15} /> Use my location</Button></div>
      </div>
      {geoError && <div className="prayer-location-notice" role="status">{geoError}</div>}
      <div className="qibla-layout">
      <div className="qibla-compass qibla-compass-pro" aria-label={`Qibla is ${Math.round(bearing)} degrees ${point} from true north`}>
        <div className="qibla-compass-header"><span className="eyebrow">DIRECTION TO MAKKAH</span><span className="qibla-mode"><span />{heading === null ? "Manual orientation" : "Device heading"}</span></div>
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

        <div className="qibla-dial-caption"><b>{Math.round(bearing)}° {point}</b><span>clockwise from true north</span></div>
      </div>
      <div className="qibla-info">
        <span className="eyebrow">YOUR QIBLA BEARING</span>
        <div className="qibla-direction-line"><strong>{Math.round(bearing)}°</strong><span>{point}</span></div>
        <p className="qibla-description">From true north towards the Ka’bah in Makkah.</p>
        <div className="qibla-facts"><div><span>DISTANCE</span><strong>≈ {distanceKm.toLocaleString()} km</strong></div><div><span>COORDINATES</span><strong>{Math.abs(place.latitude).toFixed(2)}° {place.latitude < 0 ? "S" : "N"}, {Math.abs(place.longitude).toFixed(2)}° {place.longitude < 0 ? "W" : "E"}</strong><small>{custom && placeId === "custom" ? "Device location" : "Selected city"}</small></div></div>
        <div className="qibla-guidance">
          <div className="qibla-guidance-title"><Compass size={17}/><b>{heading === null ? "How to use this bearing" : "Using your device heading"}</b></div>
          {heading === null ? <p>This dial does not track your device. Use a compass to find true north, then face {Math.round(bearing)}° clockwise from north. If you know your current facing direction, set it below to orient the dial.</p> : <p>Device heading: {Math.round(heading)}°. Turn until the Ka’bah marker points to the top. Compass readings can be affected by magnetic interference and may differ from true north.</p>}
          {heading === null && <div className="qibla-manual-calibrate"><div className="qibla-manual-head"><label htmlFor="qibla-heading">Your facing direction</label><b>{Math.round(manualHeading)}°</b></div><input id="qibla-heading" type="range" min={0} max={359} step={1} value={manualHeading} onChange={(e) => setManualHeading(Number(e.target.value))} aria-label="Your facing direction in degrees from true north"/><div className="qibla-range-labels"><span>0° N</span><span>180° S</span><span>359°</span></div>{manualHeading !== 0 && <button type="button" className="qibla-reset" onClick={() => setManualHeading(0)}><RotateCcw size={13}/> Reset to north</button>}</div>}
          {compassError && <p className="qibla-compass-note">{compassError}</p>}
        </div>
      </div>
      </div>
    </section>
  );
}

function CalendarTab() {
  const [now, setNow] = useState(() => new Date());
  const [selected, setSelected] = useState(() => new Date());
  const monthRef = useRef<HTMLDivElement>(null);
  useEffect(() => { const timer = window.setInterval(() => setNow(new Date()), 60000); return () => window.clearInterval(timer); }, []);
  const todayHijri = toHijri(now);
  const selectedHijri = toHijri(selected);
  const season = currentSeason(todayHijri);
  const seasonLabel = season.kind === "ramadan" ? `Ramadan · day ${season.day}`
    : season.kind === "eid-al-fitr" ? `Eid al-Fitr · day ${season.day}`
    : season.kind === "eid-al-adha" ? `Days of Eid al-Adha · day ${season.day}`
    : season.kind === "dhul-hijjah" ? `Dhul-Hijjah · day ${season.day}` : "Umm al-Qura calendar";
  const year = selected.getFullYear();
  const month = selected.getMonth();
  const firstDay = new Date(year, month, 1, 12);
  const lastDay = new Date(year, month + 1, 0, 12);
  const sameDate = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  const civilDays = (a: Date, b: Date) => Math.round((Date.UTC(a.getFullYear(), a.getMonth(), a.getDate()) - Date.UTC(b.getFullYear(), b.getMonth(), b.getDate())) / 86400000);
  const monthCells = Array.from({ length: firstDay.getDay() + lastDay.getDate() }, (_, index) => {
    const day = index - firstDay.getDay() + 1;
    if (day < 1) return null;
    const date = new Date(year, month, day, 12);
    const hijri = toHijri(date);
    const events = islamicEvents.filter((event) => event.month === hijri.month && event.day === hijri.day);
    return { date, hijri, events };
  });
  const selectedEvents = islamicEvents.filter((event) => event.month === selectedHijri.month && event.day === selectedHijri.day);
  const upcoming = useMemo(() => upcomingIslamicEvents(now), [now.getFullYear(), now.getMonth(), now.getDate()]);
  const changeMonth = (offset: number) => setSelected(new Date(year, month + offset, 1, 12));
  const longDate = (date: Date) => date.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const monthTitle = firstDay.toLocaleDateString(undefined, { month: "long", year: "numeric" });

  return (
    <section className="calendar-dashboard" aria-label="Islamic calendar">
      <div className="calendar-today-card">
        <div className="calendar-today-icon"><MoonStar size={23}/></div>
        <div className="calendar-today-main"><span className="eyebrow">TODAY IN THE HIJRI CALENDAR</span><h2>{formatHijri(todayHijri)}</h2><p>{longDate(now)}</p></div>
        <div className="calendar-season"><span>CALENDAR</span><b>{seasonLabel}</b></div>
      </div>
      <div className="calendar-workspace">
        <div className="calendar-month-card" ref={monthRef}>
          <div className="calendar-month-header"><div><span className="eyebrow">EXPLORE DATES</span><h2 aria-live="polite">{monthTitle}</h2><p>{formatHijri(toHijri(firstDay))} – {formatHijri(toHijri(lastDay))}</p></div><div className="calendar-nav"><button type="button" aria-label="Previous month" onClick={() => changeMonth(-1)}><ChevronLeft size={18}/></button><button type="button" className="calendar-today-button" onClick={() => setSelected(new Date())}>Today</button><button type="button" aria-label="Next month" onClick={() => changeMonth(1)}><ChevronRight size={18}/></button></div></div>
          <div className="calendar-weekdays" aria-hidden="true">{["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => <span key={day}>{day}</span>)}</div>
          <div className="calendar-month-grid" role="group" aria-label={`${monthTitle} dates`}>
            {monthCells.map((cell, index) => cell ? <button type="button" key={cell.date.getDate()} className={`calendar-day ${sameDate(cell.date, now) ? "is-today" : ""} ${sameDate(cell.date, selected) ? "is-selected" : ""}`} aria-pressed={sameDate(cell.date, selected)} aria-label={`${longDate(cell.date)}, ${formatHijri(cell.hijri)}${cell.events.length ? `, ${cell.events.map((event) => event.title).join(", ")}` : ""}`} onClick={() => setSelected(cell.date)}><span>{cell.date.getDate()}</span><small>{cell.hijri.day}{cell.hijri.day === 1 ? ` ${formatHijri(cell.hijri).split(" ").slice(1, -2).join(" ")}` : ""}</small>{cell.events.length > 0 && <i aria-hidden="true" />}</button> : <span key={`blank-${index}`} className="calendar-day-blank" aria-hidden="true"/>)}
          </div>
          <div className="calendar-legend"><span><i className="calendar-legend-today"/>Today</span><span><i className="calendar-legend-event"/>Listed event</span></div>
        </div>
        <aside className="calendar-selected-card" aria-live="polite"><span className="eyebrow">SELECTED DATE</span><h3>{formatHijri(selectedHijri)}</h3><p className="calendar-selected-gregorian">{longDate(selected)}</p><div className="calendar-selected-events"><span className="calendar-selected-label">ON THIS DATE</span>{selectedEvents.length ? selectedEvents.map((event) => <div key={event.id} className="calendar-selected-event"><b>{event.title}</b><p>{event.detail}</p></div>) : <p>No listed events on this date.</p>}</div></aside>
      </div>
      <div className="calendar-events-heading"><div><span className="eyebrow">LOOKING AHEAD</span><h2>Upcoming dates</h2><p>Dates are estimates based on the Umm al-Qura calendar.</p></div></div>
      <div className="calendar-upcoming-list">{upcoming.map((event) => {
        const days = civilDays(event.date, now);
        return <button type="button" key={event.id} className="calendar-event-card" onClick={() => { setSelected(event.date); monthRef.current?.scrollIntoView?.({ behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); }}><span className="calendar-event-date"><b>{event.date.getDate()}</b><small>{event.date.toLocaleDateString(undefined, { month: "short" })}</small></span><span className="calendar-event-copy"><b>{event.title}</b><small>{formatHijri(toHijri(event.date))} · {event.detail}</small></span><span className="calendar-event-count">{days === 0 ? "Today" : `in ${days} ${days === 1 ? "day" : "days"}`}</span><ChevronRight size={16} className="calendar-event-arrow"/></button>;
      })}</div>
      <p className="calendar-disclaimer">Hijri dates follow the Umm al-Qura calendar and your device’s local date. Local moon sightings and observance may differ.</p>
    </section>
  );
}

function HisnTab() {
  const [chapterId, setChapterId] = useState<number | null>(null);
  const [entries, setEntries] = useState<HisnEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [onlineError, setOnlineError] = useState("");
  const [onlineLoading, setOnlineLoading] = useState(false);
  const [source, setSource] = useState<"offline" | "online">("offline");
  const [search, setSearch] = useState("");
  const [retry, setRetry] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const requestRef = useRef(0);
  const [playingIndex, setPlayingIndex] = useState<number | null>(null);

  useEffect(() => {
    if (chapterId === null) return;
    let cancelled = false;
    requestRef.current++;
    setLoading(true); setError(""); setOnlineError(""); setOnlineLoading(false); setEntries([]); setSource("offline");
    audioRef.current?.pause(); setPlayingIndex(null);
    void getOfflineHisnChapter(chapterId).then((data) => { if (!cancelled) setEntries(data); }).catch(() => { if (!cancelled) setError("The bundled chapter could not be opened. Try again."); }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; requestRef.current++; };
  }, [chapterId, retry]);
  useEffect(() => () => { audioRef.current?.pause(); }, []);

  const loadOnline = async () => {
    if (chapterId === null) return;
    const request = ++requestRef.current;
    setOnlineLoading(true); setOnlineError("");
    try {
      const data = await getHisnChapter(chapterId);
      if (!Array.isArray(data.entries) || !data.entries.length) throw new Error("Empty chapter");
      if (request === requestRef.current) { audioRef.current?.pause(); setPlayingIndex(null); setEntries(data.entries); setSource("online"); }
    } catch {
      if (request === requestRef.current) setOnlineError("The online version is unavailable. You can continue reading the offline edition.");
    } finally { if (request === requestRef.current) setOnlineLoading(false); }
  };
  const playEntry = (index: number, rawAudio?: string) => {
    const element = audioRef.current;
    const audio = safeHisnAudio(rawAudio);
    if (!element || !audio) return;
    if (playingIndex === index) { element.pause(); setPlayingIndex(null); return; }
    element.src = audio; setPlayingIndex(index);
    void element.play().catch(() => { setPlayingIndex(null); notify("Audio could not be played. Check your connection and retry."); });
  };

  if (chapterId !== null) {
    const chapter = hisnChapters.find((c) => c.id === chapterId);
    return (
      <section className="hisn-reader" aria-label="Hisn chapter">
        <audio ref={audioRef} preload="none" onEnded={() => setPlayingIndex(null)} />
        <div className="hisn-reader-nav"><Button variant="ghost" size="sm" onClick={() => { setChapterId(null); audioRef.current?.pause(); setPlayingIndex(null); }}><ChevronLeft size={15} /> All chapters</Button><span>CHAPTER {chapterId} OF {hisnChapters.length}</span></div>
        <div className="hisn-reader-hero"><span className="eyebrow">HISN AL-MUSLIM · CHAPTER {chapterId}</span><h2>{chapter?.title ?? `Chapter ${chapterId}`}</h2><p>{loading ? "Opening chapter…" : `${entries.length} ${entries.length === 1 ? "remembrance" : "remembrances"}`}</p></div>
        {loading ? <div className="hisn-reader-message" aria-busy="true">Opening the offline chapter…</div> : error ? <div className="hisn-reader-message" role="alert"><b>Chapter unavailable</b><p>{error}</p><Button onClick={() => setRetry((n) => n + 1)}>Try again</Button></div> : <>
          <div className="hisn-source-bar"><div><b>{source === "offline" ? "Offline edition" : "Online edition"}</b><span>{source === "offline" ? "Arabic and English · available without a connection" : "From the IslamicLib website · audio where available"}</span></div>{source === "offline" ? <Button variant="ghost" size="sm" disabled={onlineLoading} onClick={() => void loadOnline()}>{onlineLoading ? "Loading…" : "Load online version"}</Button> : <Button variant="ghost" size="sm" onClick={() => setRetry((n) => n + 1)}>Use offline edition</Button>}</div>
          {onlineError && <div className="hisn-online-error" role="status">{onlineError} <button type="button" onClick={() => void loadOnline()}>Try again</button></div>}
          <div className="hisn-list hisn-reader-list">{entries.map((entry, i) => {
            const audio = safeHisnAudio(entry.AUDIO);
            const translation = entry.TRANSLATED_TEXT || entry.LANGUAGE_ARABIC_TRANSLATED_TEXT || "";
            return <article key={`${entry.ID}-${i}`} className="hisn-entry"><div className="hisn-entry-head"><span className="verse-number">{i + 1}</span><b>Remembrance {i + 1}</b>{source === "online" && entry.REPEAT > 1 && <span className="hisn-repeat">Repeat {entry.REPEAT} times</span>}{audio && <HintTooltip label={playingIndex === i ? "Pause" : "Listen"} side="top"><button className="tool-btn" aria-label={`${playingIndex === i ? "Pause" : "Play"} audio for remembrance ${i + 1}`} onClick={() => playEntry(i, entry.AUDIO)}>{playingIndex === i ? <Pause size={14} /> : <Play size={14} fill="currentColor" />}</button></HintTooltip>}</div><p className="hisn-arabic" lang="ar" dir="rtl">{entry.ARABIC_TEXT}</p>{translation && <div className="hisn-translation-block"><span>TRANSLATION</span><p className="hisn-translation">{translation}</p></div>}</article>;
          })}</div>
          {source === "offline" && <p className="hisn-source-note">Offline text: Islamic Pro Azkar API, MIT-licensed. Repetition counts and audio are not included in this edition. Please consult a trusted source when studying.</p>}
        </>}
        <div className="hisn-chapter-pagination"><Button variant="ghost" size="sm" disabled={chapterId <= 1} onClick={() => setChapterId(chapterId - 1)}><ChevronLeft size={16}/> Previous chapter</Button><Button variant="ghost" size="sm" disabled={chapterId >= hisnChapters.length} onClick={() => setChapterId(chapterId + 1)}>Next chapter <ChevronRight size={16}/></Button></div>
      </section>
    );
  }
  const filtered = hisnChapters.filter((c) => !search.trim() || `${c.id} ${c.title}`.toLowerCase().includes(search.trim().toLowerCase()));
  return (
    <section className="hisn-browser" aria-label="Hisn al-Muslim chapters">
      <div className="hisn-browser-hero"><div className="hisn-book-icon"><BookOpen size={24}/></div><div><span className="eyebrow">FORTRESS OF THE MUSLIM</span><h2>Hisn al-Muslim</h2><p>Explore remembrances for everyday moments. Chapters are available offline.</p></div><span className="hisn-chapter-total">{hisnChapters.length}<small>chapters</small></span></div>
      <div className="hisn-browser-toolbar"><div><h3>Explore chapters</h3><p>{search.trim() ? `${filtered.length} ${filtered.length === 1 ? "result" : "results"}` : "Browse the collection or search by topic"}</p></div><div className="online-search hisn-search"><Search size={16}/><Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search chapters or number…" aria-label="Search Hisn al-Muslim chapters" className="h-9 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0" />{search && <button type="button" className="hisn-clear-search" onClick={() => setSearch("")}>Clear</button>}</div></div>
      <div className="hisn-grid hisn-chapter-grid">{filtered.map((c) => <button key={c.id} className="hisn-card" onClick={() => setChapterId(c.id)}><span className="hisn-chapter-number">{String(c.id).padStart(2, "0")}</span><span className="hisn-chapter-title">{c.title}</span><ChevronRight size={16} className="hisn-chapter-arrow"/></button>)}</div>
      {filtered.length === 0 && <div className="hisn-reader-message"><b>No chapters found</b><p>Try a different word or chapter number.</p><Button variant="ghost" size="sm" onClick={() => setSearch("")}>Clear search</Button></div>}
    </section>
  );
}

function DuasTab() {
  const [category, setCategory] = useState("");
  const [search, setSearch] = useState("");
  const [today, setToday] = useState(() => new Date());
  const openQuranReference = usePlayer((state) => state.openQuranReference);
  useEffect(() => { const timer = window.setInterval(() => setToday(new Date()), 60000); return () => window.clearInterval(timer); }, []);
  const categories = useMemo(() => [...new Set(duas.map((d) => d.category))], []);
  const daily = dailyDua(`${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`);
  const query = search.trim().toLowerCase();
  const filtered = duas.filter((d) => (!category || d.category === category) && (!query || `${d.title} ${d.category} ${d.arabic} ${d.meaning} ${d.transliteration} ${d.source}`.toLowerCase().includes(query)));
  const copyDua = async (dua: Dua) => {
    if (!navigator.clipboard?.writeText) { notify("Clipboard is unavailable on this device."); return; }
    try { await navigator.clipboard.writeText(`${dua.arabic}\n\n${dua.transliteration}\n\n${dua.meaning}\n\n${dua.source}${dua.note ? `\n${dua.note}` : ""}`); notify("Du'a copied with its source."); }
    catch { notify("Could not copy this du'a."); }
  };
  const openSource = (dua: Dua) => {
    const match = dua.source.match(/(\d+):(\d+)/);
    if (match) openQuranReference(Number(match[1]), Number(match[2]));
  };
  return (
    <section className="dua-dashboard" aria-label="Du'as">
      <div className="dua-daily">
        <div className="dua-daily-top"><span className="eyebrow"><HandHeart size={13} /> DU'A OF THE DAY</span><span>{daily.category}</span></div>
        <h2>{daily.title}</h2>
        <p className="dua-daily-arabic" lang="ar" dir="rtl">{daily.arabic}</p>
        <p className="dua-daily-meaning">{daily.meaning}</p>
        <div className="dua-daily-foot"><span>{daily.source}</span><div><button type="button" onClick={() => void copyDua(daily)}><Copy size={14}/> Copy</button><button type="button" onClick={() => openSource(daily)}><BookOpen size={14}/> Read reference</button></div></div>
        {daily.note && <p className="dua-daily-note">{daily.note}</p>}
      </div>
      <div className="dua-library-heading"><div><span className="eyebrow">REMEMBRANCE FOR EVERY DAY</span><h2>Explore du'as</h2><p>Browse by topic or search the collection.</p></div><span>{duas.length} du’as</span></div>
      <div className="dua-filters"><div className="online-search dua-search"><Search size={16}/><Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by word, topic or reference…" aria-label="Search du'as" className="h-9 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0"/>{search && <button type="button" className="dua-clear" onClick={() => setSearch("")}>Clear</button>}</div><div className="dua-category-list" role="group" aria-label="Filter du'as by category"><button type="button" className={!category ? "active" : ""} aria-pressed={!category} onClick={() => setCategory("")}>All</button>{categories.map((item) => <button key={item} type="button" className={category === item ? "active" : ""} aria-pressed={category === item} onClick={() => setCategory(item)}>{item}</button>)}</div></div>
      <div className="dua-results-heading" role="status">{filtered.length} {filtered.length === 1 ? "du’a" : "du’as"}{category ? ` in ${category}` : ""}{query ? ` matching “${search.trim()}”` : ""}</div>
      <div className="dua-list">{filtered.map((dua) => <article key={dua.id} className="dua-card"><header className="dua-card-header"><span className="dua-card-icon"><HandHeart size={16}/></span><div><h3>{dua.title}</h3><span>{dua.category}</span></div><button type="button" aria-label={`Copy ${dua.title}`} className="dua-copy" onClick={() => void copyDua(dua)}><Copy size={15}/><span>Copy</span></button></header><p className="dua-arabic" lang="ar" dir="rtl">{dua.arabic}</p><div className="dua-reading"><div><span>TRANSLITERATION</span><p className="dua-transliteration">{dua.transliteration}</p></div><div><span>MEANING / PARAPHRASE</span><p>{dua.meaning}</p></div></div><footer className="dua-card-footer"><div><span className="dua-reference">{dua.source}</span>{dua.note && <p>{dua.note}</p>}</div><button type="button" onClick={() => openSource(dua)}><BookOpen size={15}/> Read reference <ChevronRight size={14}/></button></footer></article>)}</div>
      {filtered.length === 0 && <div className="dua-empty"><Search size={20}/><b>No du'as found</b><p>Try another word, reference, or category.</p><Button variant="ghost" size="sm" onClick={() => { setSearch(""); setCategory(""); }}>Clear filters</Button></div>}
    </section>
  );
}

type GuidePosture = { image: string; label: string; alt: string; detail?: string };
const raised: GuidePosture = { image: takbirImage, label: "Raise hands", alt: "Standing and raising the hands for takbir" };
const folded: GuidePosture = { image: foldedImage, label: "Fold hands for recitation", alt: "Standing with folded hands for recitation", detail: "For men, place the right hand over the left below the navel." };
const sitting: GuidePosture = { image: sittingImage, label: "Sitting", alt: "Sitting upright with hands on the thighs", detail: "Feet are not clearly shown: in the commonly taught Hanafi male posture, sit on the left foot with the right foot upright." };
const guidePostures: Record<string, GuidePosture[]> = {
  "Niyyah & takbir": [raised, folded],
  "Thana / Sana": [folded],
  "Qiyam": [folded],
  "Al-Ikhlas (example)": [folded],
  "Qunut": [raised, { ...folded, label: "Fold hands and recite Qunut" }],
  "Ruku‘": [{ image: rukuImage, label: "Bow", alt: "Bowing with the back nearly level", detail: "Place the hands on the knees and align the head with the back; the hands are not clearly shown in this drawing." }],
  "I‘tidal": [{ image: uprightImage, label: "Standing after bowing", alt: "Standing upright with hands at the sides after bowing" }],
  "First sujud": [{ image: sujudImage, label: "First prostration", alt: "Prostrating with forehead, hands, knees and toes toward the ground", detail: "Keep the forehead and nose, palms, knees and toes on the ground as able. Both feet are not visible here." }],
  "Jalsah": [sitting],
  "Second sujud": [{ image: sujudImage, label: "Second prostration", alt: "Prostrating again after sitting", detail: "Keep the forehead and nose, palms, knees and toes on the ground as able. Both feet are not visible here." }],
  "Tashahhud": [
    { image: fingerUpImage, label: "La ilaha · raise", alt: "Right index finger raised during tashahhud", detail: "Raise the right index finger at la ilaha." },
    { image: fingerDownImage, label: "Illallah · lower", alt: "Right index fingertip lowered to touch the knee during tashahhud", detail: "Lower the finger at illallah. The illustration shows it touching the knee; teachers differ on how far to lower it. The thumb and middle-finger circle is not visible." },
  ],
  "Salawat": [sitting],
  "Dua before salam": [sitting],
  "Taslim": [
    { image: salamRightImage, label: "First: turn right", alt: "Seated worshipper turning his head to his right" },
    { image: salamLeftImage, label: "Then: turn left", alt: "Seated worshipper turning his head to his left" },
  ],
};

function GuideStepContent({ step, showIllustrations }: { step: PrayerStep; showIllustrations: boolean }) {
  const postures = guidePostures[step.name];
  return <div className={`guide-step-layout ${showIllustrations && postures ? "with-illustration" : ""}`}>
    {showIllustrations && postures && <div className="guide-postures">{postures.map((posture) => <figure className="guide-posture" key={posture.label}><img src={posture.image} alt={posture.alt} loading="lazy" decoding="async"/><figcaption><b>{posture.label}</b><span>{posture.detail ?? "Posture cue · see written guidance"}</span></figcaption></figure>)}</div>}
    <div className="guide-reading">
      {step.arabic && <p className="guide-reading-arabic" lang="ar" dir="rtl">{step.arabic}</p>}
      {step.transliteration && <div className="guide-reading-section"><span>TRANSLITERATION</span><p className="guide-reading-translit">{step.transliteration}</p></div>}
      {step.meaning && <div className="guide-reading-section"><span>MEANING</span><p>{step.meaning}</p></div>}
      <div className="guide-reading-instruction"><span>WHAT TO DO</span><p>{step.instruction}</p></div>
      {step.note && <p className="guide-reading-note">{step.note}</p>}
    </div>
  </div>;
}

function GuideTab() {
  const [selected, setSelected] = useState(prayerGuides[0]?.id ?? "");
  const [followingImam, setFollowingImam] = useState(false);
  const [unitIndex, setUnitIndex] = useState(0);
  const [stepIndex, setStepIndex] = useState(0);
  const [showAll, setShowAll] = useState(false);
  const [showIllustrations, setShowIllustrations] = useState(true);
  const guide = prayerGuides.find((g) => g.id === selected) ?? prayerGuides[0]!;
  const rakahs = useMemo(() => buildRakahs(guide, followingImam), [guide, followingImam]);
  const unit = rakahs[unitIndex] ?? rakahs[0]!;
  const step = unit.steps[stepIndex] ?? unit.steps[0]!;
  const totalSteps = rakahs.reduce((sum, rakah) => sum + rakah.steps.length, 0);
  const position = rakahs.slice(0, unitIndex).reduce((sum, rakah) => sum + rakah.steps.length, 0) + stepIndex + 1;
  const first = unitIndex === 0 && stepIndex === 0;
  const last = unitIndex === rakahs.length - 1 && stepIndex === unit.steps.length - 1;
  const resetPosition = () => { setUnitIndex(0); setStepIndex(0); };
  const goPrevious = () => {
    if (stepIndex > 0) setStepIndex(stepIndex - 1);
    else if (unitIndex > 0) { setUnitIndex(unitIndex - 1); setStepIndex(rakahs[unitIndex - 1]!.steps.length - 1); }
  };
  const goNext = () => {
    if (stepIndex < unit.steps.length - 1) setStepIndex(stepIndex + 1);
    else if (unitIndex < rakahs.length - 1) { setUnitIndex(unitIndex + 1); setStepIndex(0); }
  };
  return (
    <section className="guide-dashboard" aria-label="Prayer guide">
      <div className="guide-intro"><span className="guide-intro-icon"><BookOpen size={22}/></span><div><span className="eyebrow">LEARN AT YOUR PACE · HANAFI</span><h2>Step-by-step prayer guide</h2><p>Choose a prayer and follow each rak’ah at your own pace.</p></div></div>
      <div className="guide-controls"><label><span>CHOOSE A PRAYER</span><Select ariaLabel="Prayer guide" value={guide.id} onValueChange={(id) => { setSelected(id); resetPosition(); }} options={prayerGuides.map((g) => ({ value: g.id, label: `${g.prayer} ${g.label} — ${g.count} rak'ah` }))} /></label><div className="guide-follow"><div><b>Following an imam</b><small>{guide.congregationOnly ? "This prayer is congregational" : "Adjust the steps for congregational prayer"}</small></div><Switch checked={followingImam || guide.congregationOnly} disabled={guide.congregationOnly} onCheckedChange={(value) => { setFollowingImam(value); resetPosition(); }} aria-label="Following an imam" /></div></div>
      <div className="guide-overview"><div><span className="eyebrow">YOUR PRAYER</span><h2>{guide.prayer} {guide.label}</h2><p>{guide.kind} · {guide.count} {guide.count === 1 ? "rak’ah" : "rak’ahs"} · {guide.time}</p>{guide.note && <p className="guide-overview-note">{guide.note}</p>}</div><span className="guide-school">Hanafi</span></div>
      <div className="guide-illustration-notice"><span>Male posture illustrations are learning cues, not exact demonstrations; some foot and hand details are obscured. Follow the written guidance and consult a qualified teacher. <a href="https://github.com/BernardoDeveloper/salah-imagens" target="_blank" rel="noreferrer">Illustrations: BernardoDeveloper, CC0 (AI-generated; standing posture adapted)</a> · <a href="https://daruliftabirmingham.co.uk/method-of-hanafi-salah/" target="_blank" rel="noreferrer">Hanafi method</a>.</span><button type="button" onClick={() => setShowIllustrations((visible) => !visible)}>{showIllustrations ? "Hide illustrations" : "Show illustrations"}</button></div>
      <div className="guide-unit-heading"><div><span className="eyebrow">PRAYER SEQUENCE</span><h3>Choose a rak’ah</h3></div><button type="button" className="guide-view-toggle" onClick={() => setShowAll((old) => !old)}>{showAll ? "Show one step" : "Show all steps"}</button></div>
      {!showAll && <div className="guide-unit-tabs" role="group" aria-label="Choose rak’ah">{rakahs.map((rakah, index) => <button type="button" key={rakah.number} aria-pressed={unitIndex === index} onClick={() => { setUnitIndex(index); setStepIndex(0); }}><span>{rakah.number}</span><span>Rak’ah {rakah.number}<small>{rakah.steps.length} steps</small></span></button>)}</div>}
      {showAll ? <div className="guide-all-steps">{rakahs.map((rakah) => <section key={rakah.number} className="guide-all-unit"><div className="guide-all-unit-heading"><span>{rakah.number}</span><div><h3>{rakah.title}</h3><p>{rakah.summary}</p></div></div><ol>{rakah.steps.map((entry, index) => <li key={`${entry.name}-${index}`} className="guide-step-card"><header><span>{index + 1}</span><h3>{entry.title}</h3></header><GuideStepContent step={entry} showIllustrations={showIllustrations}/></li>)}</ol></section>)}</div> : <>
        <div className="guide-position"><div><span className="eyebrow">{unit.title.toUpperCase()}</span><h3>{unit.summary}</h3></div><span>Step {position} of {totalSteps}</span></div>
        <div className="guide-progress" role="progressbar" aria-label="Current guide position" aria-valuemin={1} aria-valuemax={totalSteps} aria-valuenow={position}><span style={{ width: `${position / totalSteps * 100}%` }}/></div>
        <article className="guide-step-card guide-current-step" aria-label={`${unit.title}, step ${stepIndex + 1}`}><header><span>{stepIndex + 1}</span><div><small>STEP {stepIndex + 1} OF {unit.steps.length}</small><h3>{step.title}</h3></div></header><GuideStepContent step={step} showIllustrations={showIllustrations}/></article>
        <div className="guide-step-nav"><Button variant="ghost" disabled={first} onClick={goPrevious}><ChevronLeft size={16}/> Previous step</Button><span aria-live="polite">{unit.title} · {stepIndex + 1} / {unit.steps.length}</span><Button disabled={last} onClick={goNext}>Next step <ChevronRight size={16}/></Button></div>
      </>}
      <p className="guide-disclaimer">Sources: {hanafiSources.map((src) => src.title).join(", ")}. For personal learning — always verify with a qualified teacher.</p>
    </section>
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
  const restart = usePlayer((s) => s.restartDhikr);
  const storedCompleted = usePlayer((s) => s.dhikrCompleted);
  const [confirmReset, setConfirmReset] = useState(false);
  const preset = dhikrPresets.find((p) => p.id === presetId) ?? dhikrPresets[0]!;
  const completed = completedDhikr({ presetId, target, counts, completed: storedCompleted }, dhikrPresets.map((p) => p.id));
  const allComplete = completed.length === dhikrPresets.length;
  const activeId = completed.includes(preset.id) && !allComplete ? nextDhikr(dhikrPresets.map((p) => p.id), completed, preset.id) : preset.id;
  const activePreset = dhikrPresets.find((p) => p.id === activeId) ?? preset;
  const count = Math.min(counts[activePreset.id] ?? 0, target);
  const progress = target > 0 ? Math.min(100, (count / target) * 100) : 0;
  const completedRounds = target > 0 ? Math.floor(count / target) : 0;

  useEffect(() => { if (activeId && activeId !== presetId) setPreset(activeId, target); }, [activeId, presetId, setPreset, target]);

  const tapPlus = () => {
    if (count >= target || allComplete) return;
    setConfirmReset(false);
    increment();
    if (navigator.vibrate) navigator.vibrate(12);
  };

  const tapMinus = () => {
    if (count <= 0) return;
    setConfirmReset(false);
    decrement();
    if (navigator.vibrate) navigator.vibrate(8);
  };

  const ringRadius = 92;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - progress / 100);

  return (
    <section className="dhikr-studio" aria-label="Dhikr counter">
      <header className="dhikr-intro">
        <div><span className="eyebrow">A MOMENT OF REMEMBRANCE</span><h2>Dhikr counter</h2><p>Choose a remembrance and count at your own pace.</p></div>
        <div className="dhikr-intro-progress" aria-label={`${completed.length} of ${dhikrPresets.length} remembrances complete`}>
          <span>YOUR ROUND</span><strong>{completed.length}<small> / {dhikrPresets.length}</small></strong><div className="dhikr-round-segments" aria-hidden="true">{dhikrPresets.map((p) => <i key={p.id} data-done={completed.includes(p.id) || undefined}/>)}</div>
        </div>
      </header>
      <div className="dhikr-workspace">
        <aside className="dhikr-studio-controls" aria-label="Remembrance selection">
          <div className="dhikr-list-heading"><div><span className="eyebrow">YOUR REMEMBRANCES</span><h3>Choose a dhikr</h3></div><span>{dhikrPresets.length} phrases</span></div>
          <div className="dhikr-preset-pills" role="group" aria-label="Dhikr phrases">
            {dhikrPresets.map((p, index) => {
              const done = completed.includes(p.id);
              const phraseCount = Math.min(counts[p.id] ?? 0, target);
              return <button key={p.id} type="button" aria-pressed={activePreset.id === p.id} className={`dhikr-preset-pill ${activePreset.id === p.id ? "active" : ""}`} disabled={done} onClick={() => { setConfirmReset(false); setPreset(p.id, target); }}>
                <span className="dhikr-preset-number">{done ? <ContextIcon size={15}/> : String(index + 1).padStart(2, "0")}</span>
                <span className="dhikr-preset-copy"><b>{p.transliteration}</b><small>{p.meaning}</small><span className="dhikr-preset-track" aria-hidden="true"><i style={{ width: `${done ? 100 : Math.min(100, phraseCount / target * 100)}%` }}/></span></span>
                <span className="dhikr-preset-count">{done ? "Done" : `${phraseCount} / ${target}`}</span>
              </button>;
            })}
          </div>
        </aside>
        <div className="dhikr-stage-card">
          <div className="dhikr-stage-heading"><div><span className="eyebrow">CURRENT REMEMBRANCE</span><p className="dhikr-cycle-status" role="status">{allComplete ? "All remembrances complete" : `${completed.length} of ${dhikrPresets.length} complete`}</p></div><span className="dhikr-saved-hint">Saved on this device</span></div>
          <div className="dhikr-target-row"><div><b>Set your target</b><span>Applies to each remembrance</span></div><div className="dhikr-target-switch" role="group" aria-label="Target count">
            {[33, 99, 100, 500, 1000].map((n) => <button key={n} type="button" aria-pressed={target === n} className={`dhikr-target-btn ${target === n ? "active" : ""}`} onClick={() => { setConfirmReset(false); setPreset(activePreset.id, n); }}>{n}×</button>)}
          </div></div>
        <div className="dhikr-phrase-box">
          <p className="dhikr-arabic" lang="ar" dir="rtl">{activePreset.arabic}</p>
          <h3 className="dhikr-translit">{activePreset.transliteration}</h3>
          <p className="dhikr-meaning">{activePreset.meaning}</p>
        </div>

        {/* Counter row with - button, central SVG ring orb, and + button */}
        <div className="dhikr-counter-row">
          <button
            type="button"
            className="dhikr-step-btn dhikr-step-minus"
            onClick={tapMinus}
            disabled={count <= 0 || allComplete}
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
            disabled={count >= target || allComplete}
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
              <span className="dhikr-orb-hint">{allComplete ? "COMPLETE" : "TAP TO COUNT"}</span>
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
            disabled={count >= target || allComplete}
            aria-label="Increase count by 1"
            title="Increase count (+1)"
          >
            <Plus size={24} strokeWidth={2.4} />
            <span>+1</span>
          </button>
        </div>

        {/* Progress Bar & Footer Actions */}
        <div className="dhikr-footer-bar">
          <div className="dhikr-progress" role="progressbar" aria-label="Current remembrance progress" aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100}>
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
              onClick={() => setConfirmReset(true)}
              disabled={count === 0 || allComplete}
            >
              <RotateCcw size={14} /> Reset counter
            </button>
          </div>
          {confirmReset && <div className="dhikr-confirm" role="group" aria-label="Confirm reset"><span>Reset this remembrance to zero?</span><Button variant="ghost" size="sm" onClick={() => setConfirmReset(false)}>Cancel</Button><Button size="sm" onClick={() => { reset(); setConfirmReset(false); }}>Reset</Button></div>}
          {allComplete && <Button onClick={() => { restart(); setConfirmReset(false); }}><RotateCcw size={14} /> Start a new round</Button>}
        </div>
        </div>
      </div>
    </section>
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
  const [days, setDays] = useState<number[]>([]);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formError, setFormError] = useState("");
  const titleInput = useRef<HTMLInputElement>(null);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 20000);
    return () => window.clearInterval(t);
  }, []);

  const sameSchedule = (r: LocalReminder, values: { title: string; time: string; days?: number[] }) =>
    r.title.trim().toLocaleLowerCase() === values.title.trim().toLocaleLowerCase() && r.time === values.time &&
    [...r.days].sort((a, b) => a - b).join(",") === [...(values.days ?? [])].sort((a, b) => a - b).join(",");
  const resetForm = () => { setTitle(""); setTime("06:00"); setKind("DHIKR"); setNote(""); setDays([]); setEditingId(null); setFormError(""); };
  const create = (values: { title: string; time: string; kind: string; note?: string; days?: number[] }, editId: string | null = null, fromPreset = false) => {
    if (reminders.some((r) => r.id !== editId && sameSchedule(r, values))) { setFormError("That reminder already exists with the same title, time and days."); notify("That reminder already exists."); return; }
    const fields = { title: values.title, time: values.time, days: values.days ?? [], kind: values.kind, note: values.note ?? "" };
    if (editId) updateReminder(editId, fields as Partial<LocalReminder>);
    else addReminder({ ...fields, enabled: true } as Omit<LocalReminder, "id">);
    if (!fromPreset) resetForm();
    notify(editId ? "Reminder updated." : "Reminder added.");
  };
  const schedule = reminders.map((reminder) => ({ reminder, due: reminderIsDue(reminder, now), next: nextReminderFire(reminder, now) }))
    .sort((a, b) => (a.due ? now.getTime() : a.next?.getTime() ?? Infinity) - (b.due ? now.getTime() : b.next?.getTime() ?? Infinity));
  const activeCount = reminders.filter((r) => r.enabled).length;
  const upcoming = schedule.find((entry) => entry.due || entry.next);
  const when = (date: Date) => `${date.toLocaleDateString([], { weekday: "short" })} ${formatClockTime(date)}`;

  return <section className="reminders-dashboard" aria-label="Device reminders">
    <header className="reminders-hero">
      <div><span className="eyebrow">DEVICE REMINDERS</span><h2>Make space for remembrance.</h2><p>Gentle reminders for the moments that matter to you.</p></div>
      <div className="reminders-overview"><span>NEXT REMINDER</span><strong>{upcoming ? upcoming.reminder.title : "Nothing scheduled"}</strong><small>{upcoming ? upcoming.due ? "Due now" : when(upcoming.next!) : "Add or enable a reminder to get started"}</small></div>
    </header>
    <div className="reminders-notice"><Bell size={16}/><span>Reminders notify on this device <b>while the app is open</b>. No account is needed; website reminders are managed separately in Account.</span></div>
    <div className="reminders-workspace">
      <div className="reminders-main">
        <section className="reminders-panel" aria-labelledby="reminders-list-title">
          <div className="reminders-panel-heading"><div><span className="eyebrow">YOUR SCHEDULE</span><h3 id="reminders-list-title">Reminders</h3><p>Ordered by the next scheduled time.</p></div><span className="reminders-count">{activeCount} active · {reminders.length} total</span></div>
          <div className="reminders-list">
            {schedule.map(({ reminder, due, next }) => <article key={reminder.id} className={`reminder-row ${due ? "due" : ""} ${!reminder.enabled ? "is-disabled" : ""}`}>
              <div className="reminder-row-icon">{reminder.enabled ? <BellRing size={17}/> : <Bell size={17}/>}</div>
              <div className="reminder-row-main"><div className="reminder-row-heading"><b>{reminder.title}</b><span className="reminder-next">{due ? "Due now" : next ? `Next ${when(next)}` : "Paused"}</span></div>
                <div className="reminder-row-meta"><span>{reminder.time}</span><span>{reminder.kind}</span><span>{reminder.days.length ? reminder.days.map((d) => ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d]).join(" · ") : "Every day"}</span></div>
                {reminder.note && <p>{reminder.note}</p>}
                <div className="reminder-actions"><Button variant="ghost" size="sm" onClick={() => { setEditingId(reminder.id); setTitle(reminder.title); setTime(reminder.time); setKind(reminder.kind); setNote(reminder.note || ""); setDays(reminder.days); setFormError(""); titleInput.current?.focus(); titleInput.current?.scrollIntoView?.({ behavior: "smooth", block: "center" }); }}>Edit</Button>
                  <Button variant="ghost" size="sm" onClick={() => updateReminder(reminder.id, { enabled: !reminder.enabled })}>{reminder.enabled ? "Disable" : "Enable"}</Button>
                  {deleteId === reminder.id ? <span className="reminder-delete-confirm" role="group" aria-label={`Delete ${reminder.title}?`}><span>Delete?</span><Button variant="ghost" size="sm" onClick={() => setDeleteId(null)}>Cancel</Button><Button variant="ghost" size="sm" onClick={() => { removeReminder(reminder.id); setDeleteId(null); if (editingId === reminder.id) resetForm(); }}>Confirm</Button></span> : <Button variant="ghost" size="sm" onClick={() => setDeleteId(reminder.id)}>Delete</Button>}
                </div>
              </div>
            </article>)}
            {reminders.length === 0 && <div className="reminders-empty"><Bell size={20}/><b>No reminders yet</b><p>Add your own or choose a suggested reminder below.</p></div>}
          </div>
        </section>
        <section className="reminders-panel" aria-labelledby="reminders-suggested-title">
          <div className="reminders-panel-heading"><div><span className="eyebrow">QUICK ADD</span><h3 id="reminders-suggested-title">Suggested reminders</h3><p>Add a ready-made reminder in one click.</p></div></div>
          <div className="reminder-presets">{reminderPresets.map((preset) => {
            const exists = reminders.some((r) => sameSchedule(r, preset));
            return <button key={`${preset.title}-${preset.time}`} type="button" className="reminder-preset" aria-label={`${exists ? "Already added" : "Add"} ${preset.title}`} disabled={exists} onClick={() => create(preset, null, true)}><span className="reminder-preset-icon"><Bell size={16}/></span><span><b>{preset.title}</b><small>{preset.time} · {preset.days.length ? preset.days.map((day) => ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][day]).join(" ") : "Every day"}</small><small>{preset.note}</small></span><span className="reminder-preset-action">{exists ? "Added" : "+ Add"}</span></button>;
          })}</div>
        </section>
      </div>
      <form className="reminder-form" onSubmit={(e) => { e.preventDefault(); if (!title.trim() || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return; create({ title: title.trim(), time, kind, note: note.trim() || undefined, days }, editingId); }}>
        <div className="reminder-form-heading"><span className="eyebrow">{editingId ? "UPDATE YOUR SCHEDULE" : "CREATE YOUR OWN"}</span><h3>{editingId ? "Edit reminder" : "New reminder"}</h3><p>{editingId ? "Make changes and save when ready." : "Choose what you’d like to remember and when."}</p></div>
        <label className="reminder-field"><span>Title</span><Input ref={titleInput} value={title} onChange={(e) => { setTitle(e.target.value); setFormError(""); }} placeholder="e.g. Morning adhkar" aria-label="Reminder title" required /></label>
        <div className="reminder-field-row"><label className="reminder-field"><span>Time</span><Input type="time" value={time} onChange={(e) => { setTime(e.target.value); setFormError(""); }} aria-label="Reminder time" required /></label><div className="reminder-field"><span>Category</span><Select ariaLabel="Reminder kind" value={kind} onValueChange={setKind} options={[{ value: "DHIKR", label: "Dhikr" }, { value: "QURAN", label: "Qur'an" }, { value: "DUA", label: "Du'a" }, { value: "NASHEED", label: "Nasheed" }, { value: "CUSTOM", label: "Custom" }]} /></div></div>
        <label className="reminder-field"><span>Note <small>Optional</small></span><Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a little context" aria-label="Reminder note" /></label>
        <fieldset className="reminder-days"><legend>Repeat <span>· {days.length ? "selected days" : "every day"}</span></legend>{["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day, index) => <button type="button" key={day} aria-pressed={days.includes(index)} onClick={() => { setFormError(""); setDays((old) => old.includes(index) ? old.filter((d) => d !== index) : [...old, index].sort((a, b) => a - b)); }}>{day}</button>)}<small>No days selected means every day.</small></fieldset>
        {formError && <p className="reminder-form-error" role="alert">{formError}</p>}
        <div className="reminder-form-actions"><Button type="submit">{editingId ? "Save reminder" : "Add reminder"}</Button>{editingId && <Button type="button" variant="ghost" onClick={resetForm}>Cancel edit</Button>}</div>
      </form>
    </div>
  </section>;
}
