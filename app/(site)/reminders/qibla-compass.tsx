"use client";

import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/app/ui/i18n";
import { fill } from "@/lib/i18n/fill";
import { Compass, MapPin, Navigation, RotateCcw, Smartphone } from "lucide-react";
import { qiblaDirection } from "@/lib/prayer/times";
import { useHydrated } from "@/app/ui/use-hydrated";
import { usePrayerSettings } from "@/app/(site)/reminders/prayer-settings";
import { PrayerLocationSetup } from "@/app/(site)/reminders/prayer-location";
import { compassPoint, distanceToKaabaKm, headingFromOrientation, isFacing, shortestTurn } from "@/lib/prayer/qibla";

type OrientationEventWithCompass = DeviceOrientationEvent & { webkitCompassHeading?: number; webkitCompassAccuracy?: number };
type OrientationPermission = { requestPermission?: () => Promise<"granted" | "denied"> };
type SensorState = "unsupported" | "idle" | "waiting" | "live" | "denied";

/**
 * Qibla direction from the saved prayer location, with a live compass on phones (device orientation)
 * and a fixed bearing everywhere else. Nothing is sent anywhere — the maths runs on this device.
 */
export function QiblaCompass() {
  const hydrated = useHydrated();
  const { t } = useI18n();
  const r = t.reminders;
  const { settings, clear } = usePrayerSettings();
  const [sensor, setSensor] = useState<SensorState>("idle");
  const [heading, setHeading] = useState<number | null>(null);
  const facingRef = useRef(false);
  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => () => cleanupRef.current?.(), []);

  const bearing = settings ? qiblaDirection(settings.place.latitude, settings.place.longitude) : 0;
  const facing = heading !== null && isFacing(bearing, heading);

  useEffect(() => {
    if (facing && !facingRef.current && "vibrate" in navigator) navigator.vibrate?.(35);
    facingRef.current = facing;
  }, [facing]);

  async function startCompass() {
    if (typeof window === "undefined" || !("DeviceOrientationEvent" in window)) {
      setSensor("unsupported");
      return;
    }
    const permissionApi = window.DeviceOrientationEvent as unknown as OrientationPermission;
    if (typeof permissionApi.requestPermission === "function") {
      try {
        if (await permissionApi.requestPermission() !== "granted") {
          setSensor("denied");
          return;
        }
      } catch {
        setSensor("denied");
        return;
      }
    }
    cleanupRef.current?.();
    setSensor("waiting");
    const absoluteEvent = "ondeviceorientationabsolute" in window;
    const type = absoluteEvent ? "deviceorientationabsolute" : "deviceorientation";
    const onOrientation = (event: Event) => {
      const orientation = event as OrientationEventWithCompass;
      const next = headingFromOrientation({
        webkitCompassHeading: orientation.webkitCompassHeading,
        alpha: orientation.alpha,
        absolute: absoluteEvent || orientation.absolute === true,
        screenAngle: window.screen?.orientation?.angle ?? 0,
      });
      if (next === null) return;
      setHeading(next);
      setSensor("live");
    };
    window.addEventListener(type, onOrientation, true);
    cleanupRef.current = () => window.removeEventListener(type, onOrientation, true);
    // No readings within a few seconds usually means a laptop or a browser without a magnetometer.
    window.setTimeout(() => setSensor((current) => current === "waiting" ? "unsupported" : current), 4_000);
  }

  function stopCompass() {
    cleanupRef.current?.();
    cleanupRef.current = null;
    setHeading(null);
    setSensor("idle");
  }

  if (!hydrated) return <div className="prayer-card qibla-card prayer-card-skeleton" aria-hidden="true" />;
  if (!settings) {
    return <PrayerLocationSetup id="qibla-city" icon={<Compass size={22} />} title={r.qiblaSetupTitle} description={r.qiblaSetupBody} />;
  }

  const live = sensor === "live" && heading !== null;
  // The dial turns so its N matches true north; the needle points at the Kaaba relative to the phone's top.
  const dialRotation = live ? -heading : 0;
  const turn = live ? shortestTurn(heading, bearing) : 0;
  const distance = distanceToKaabaKm(settings.place.latitude, settings.place.longitude);

  return (
    <div className="prayer-card qibla-card" data-facing={facing ? "true" : undefined}>
      <div className="prayer-card-head">
        <span className="prayer-place"><MapPin size={14} aria-hidden="true" /> {settings.place.label}</span>
        <button className="ui-btn ui-btn-ghost ui-btn-sm" type="button" onClick={clear}><RotateCcw size={13} aria-hidden="true" /> {r.change}</button>
      </div>
      <div className="qibla-stage">
        <div className="qibla-dial" style={{ transform: `rotate(${dialRotation}deg)` }} aria-hidden="true">
          {["N", "E", "S", "W"].map((point, index) => <span key={point} className="qibla-cardinal" data-point={point} style={{ transform: `rotate(${index * 90}deg)` }}><b style={{ transform: `rotate(${-index * 90 - dialRotation}deg)` }}>{point}</b></span>)}
          {Array.from({ length: 72 }, (_, index) => <span key={index} className="qibla-tick" data-major={index % 6 === 0 ? "true" : undefined} style={{ transform: `rotate(${index * 5}deg)` }} />)}
          <span className="qibla-kaaba" style={{ transform: `rotate(${bearing}deg)` }}><span className="qibla-kaaba-icon" style={{ transform: `rotate(${-bearing - dialRotation}deg)` }}><KaabaIcon /></span></span>
          <span className="qibla-needle" style={{ transform: `rotate(${bearing}deg)` }}><span /></span>
        </div>
        <span className="qibla-device" aria-hidden="true"><Navigation size={18} fill="currentColor" /></span>
      </div>
      <div className="qibla-readout" aria-live="polite">
        <strong>{Math.round(bearing)}° <span>{compassPoint(bearing)}</span></strong>
        <small>
          {live
            ? facing ? r.facing : `Turn ${turn > 0 ? "right" : "left"} ${Math.abs(Math.round(turn))}°`
            : r.bearingNote}
        </small>
        <small className="qibla-distance">{fill(r.toMakkah, { km: Math.round(distance).toLocaleString("en") })}</small>
      </div>
      <div className="qibla-actions">
        {live || sensor === "waiting"
          ? <button className="ui-btn ui-btn-secondary ui-btn-sm" type="button" onClick={stopCompass}>{r.stopCompass}</button>
          : <button className="ui-btn ui-btn-sm" type="button" onClick={() => void startCompass()}><Smartphone size={15} aria-hidden="true" /> {r.useCompass}</button>}
      </div>
      {sensor === "unsupported" ? <p className="ui-hint qibla-note">This device has no compass sensor. Use the bearing above with a compass, or open this page on your phone.</p> : null}
      {sensor === "denied" ? <p className="ui-hint qibla-note">Motion access was declined. Allow it in your browser settings to use the live compass.</p> : null}
      {live ? <p className="ui-hint qibla-note">Hold your phone flat, away from metal and magnets. If the direction drifts, move the phone in a figure-eight to recalibrate.</p> : null}
    </div>
  );
}

function KaabaIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" focusable="false">
      <path d="M4 7.5 12 4l8 3.5v9L12 20l-8-3.5z" fill="#1d1f2b" />
      <path d="M4 7.5 12 11l8-3.5" fill="none" stroke="#3a3d52" strokeWidth=".8" />
      <path d="M12 11v9" stroke="#3a3d52" strokeWidth=".8" />
      <path d="M4 9.6 12 13.1l8-3.5v1.6l-8 3.5-8-3.5z" fill="#d6b25e" />
    </svg>
  );
}
