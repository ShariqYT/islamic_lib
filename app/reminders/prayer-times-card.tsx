"use client";

import { useState } from "react";
import { Bell, BellOff, Compass, LoaderCircle, LocateFixed, MapPin, RotateCcw } from "lucide-react";
import {
  alertablePrayers, computePrayerTimes, nextPrayer, prayerLabels, prayerMethods, prayerNames, prayerPlaces, qiblaDirection,
  type AsrMadhab, type PrayerMethodId, type PrayerName,
} from "@/lib/prayer/times";
import { describeCountdown } from "@/lib/reminders/schedule";
import { SelectField } from "@/app/ui/select";
import { useHydrated } from "@/app/ui/use-hydrated";
import { useNow } from "@/app/ui/use-now";
import { showToast } from "@/app/ui/toast-viewport";
import { alertOffsets, usePrayerSettings, type PrayerSettings } from "@/app/reminders/prayer-settings";
import { requestAlertPermission, useAlertPermission } from "@/app/reminders/reminder-alerts";

/** A sensible calculation method for the browser's time zone, used after "Use my location". */
function methodForTimeZone(timeZone: string): { method: PrayerMethodId; madhab: AsrMadhab } {
  if (/^Asia\/(Kolkata|Calcutta|Karachi|Dhaka|Kathmandu|Colombo|Kabul)$/.test(timeZone)) return { method: "Karachi", madhab: "hanafi" };
  if (/^Asia\/(Riyadh|Aden|Bahrain)$/.test(timeZone)) return { method: "UmmAlQura", madhab: "shafi" };
  if (timeZone === "Asia/Dubai" || timeZone === "Asia/Muscat") return { method: "Dubai", madhab: "shafi" };
  if (timeZone === "Asia/Qatar") return { method: "Qatar", madhab: "shafi" };
  if (timeZone === "Asia/Kuwait") return { method: "Kuwait", madhab: "shafi" };
  if (timeZone === "Europe/Istanbul") return { method: "Turkey", madhab: "hanafi" };
  if (timeZone === "Africa/Cairo") return { method: "Egyptian", madhab: "shafi" };
  if (timeZone === "Asia/Tehran") return { method: "Tehran", madhab: "shafi" };
  if (/^Asia\/(Kuala_Lumpur|Jakarta|Singapore|Makassar|Jayapura|Brunei|Pontianak)$/.test(timeZone)) return { method: "Singapore", madhab: "shafi" };
  if (timeZone.startsWith("America/")) return { method: "NorthAmerica", madhab: "shafi" };
  if (timeZone === "Europe/London" || timeZone === "Europe/Dublin") return { method: "MoonsightingCommittee", madhab: "shafi" };
  return { method: "MuslimWorldLeague", madhab: "shafi" };
}

const compassPoints = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];

export function PrayerTimesCard() {
  const hydrated = useHydrated();
  const now = useNow(0);
  const { settings, save, update, clear } = usePrayerSettings();
  const permission = useAlertPermission();
  const [locating, setLocating] = useState(false);

  function useMyLocation() {
    if (!("geolocation" in navigator)) {
      showToast("Location isn't available in this browser", "error", { description: "Choose a city instead." });
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition((position) => {
      const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      // Three decimals (about 100 m) is plenty for prayer times and keeps the stored location coarse.
      const round = (value: number) => Math.round(value * 1000) / 1000;
      save({ place: { label: "Your location", latitude: round(position.coords.latitude), longitude: round(position.coords.longitude), timeZone, source: "device" }, ...methodForTimeZone(timeZone), alerts: settings?.alerts ?? {}, alertOffset: settings?.alertOffset ?? 0 });
      setLocating(false);
    }, (error) => {
      setLocating(false);
      showToast(error.code === error.PERMISSION_DENIED ? "Location permission was declined" : "Couldn't find your location", "error", { description: "Choose the nearest city instead." });
    }, { enableHighAccuracy: false, timeout: 15_000, maximumAge: 6 * 60 * 60_000 });
  }

  function choosePlace(id: string) {
    const place = prayerPlaces.find((item) => item.id === id);
    if (!place) return;
    save({ place: { label: place.label, latitude: place.latitude, longitude: place.longitude, timeZone: place.timeZone, source: "preset", id: place.id }, method: place.method, madhab: place.madhab, alerts: settings?.alerts ?? {}, alertOffset: settings?.alertOffset ?? 0 });
  }

  async function toggleAlert(name: (typeof alertablePrayers)[number], current: PrayerSettings) {
    const enabled = !current.alerts[name];
    update({ alerts: { ...current.alerts, [name]: enabled } });
    if (enabled && permission === "default") {
      const result = await requestAlertPermission();
      if (result === "denied") showToast("Notifications are blocked", "warning", { description: "Alerts will still appear here while NasheedLibrary is open." });
    }
    showToast(enabled ? `${prayerLabels[name].label} alert on` : `${prayerLabels[name].label} alert off`, "success", { description: enabled ? "It rings while NasheedLibrary is open in a tab." : undefined });
  }

  if (!hydrated) return <div className="prayer-card prayer-card-skeleton" aria-hidden="true" />;

  if (!settings) {
    return (
      <div className="prayer-card prayer-setup">
        <span className="prayer-setup-icon" aria-hidden="true"><Compass size={22} /></span>
        <h3>See today&apos;s prayer times</h3>
        <p>Times are worked out on this device from your location — it never leaves your browser.</p>
        <button className="ui-btn" type="button" onClick={useMyLocation} disabled={locating}>
          {locating ? <LoaderCircle className="ui-spinner" size={16} aria-hidden="true" /> : <LocateFixed size={16} aria-hidden="true" />} Use my location
        </button>
        <div className="prayer-setup-or"><span>or choose a city</span></div>
        <SelectField id="prayer-city" aria-label="Choose a city" placeholder="Choose a city" value="" onValueChange={choosePlace} options={[{ value: "", label: "Choose a city", disabled: true }, ...prayerPlaces.map((place) => ({ value: place.id, label: place.label }))]} />
      </div>
    );
  }

  const location = { latitude: settings.place.latitude, longitude: settings.place.longitude, method: settings.method, madhab: settings.madhab };
  const current = new Date(now);
  const schedule = computePrayerTimes({ ...location, date: new Date(current.getFullYear(), current.getMonth(), current.getDate(), 12) });
  const upcoming = nextPrayer(location, current);
  const formatter = new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit", timeZone: settings.place.timeZone });
  const qibla = qiblaDirection(settings.place.latitude, settings.place.longitude);

  return (
    <div className="prayer-card">
      <div className="prayer-card-head">
        <span className="prayer-place"><MapPin size={14} aria-hidden="true" /> {settings.place.label}</span>
        <button className="ui-btn ui-btn-ghost ui-btn-sm" type="button" onClick={clear}><RotateCcw size={13} aria-hidden="true" /> Change</button>
      </div>
      {upcoming ? (
        <div className="prayer-next" aria-live="polite">
          <small>Next prayer</small>
          <strong>{prayerLabels[upcoming.name].label} <span className="quran-text" lang="ar">{prayerLabels[upcoming.name].arabic}</span></strong>
          <span>{formatter.format(upcoming.at)} · {describeCountdown(upcoming.at, current)}</span>
        </div>
      ) : null}
      <ul className="prayer-list">
        {prayerNames.map((name: PrayerName) => {
          const alertable = (alertablePrayers as readonly string[]).includes(name);
          const on = alertable && settings.alerts[name as (typeof alertablePrayers)[number]] === true;
          const passed = schedule[name].getTime() < current.getTime();
          return (
            <li key={name} data-next={upcoming?.name === name && upcoming.at.getTime() === schedule[name].getTime() ? "true" : undefined} data-passed={passed ? "true" : undefined}>
              <span className="prayer-name">{prayerLabels[name].label}<small className="quran-text" lang="ar">{prayerLabels[name].arabic}</small></span>
              <time dateTime={schedule[name].toISOString()}>{formatter.format(schedule[name])}</time>
              {alertable ? (
                <button className="ui-icon-btn" type="button" aria-pressed={on} onClick={() => void toggleAlert(name as (typeof alertablePrayers)[number], settings)} aria-label={`${on ? "Turn off" : "Turn on"} the ${prayerLabels[name].label} alert`} title={on ? "Alert on" : "Alert off"}>
                  {on ? <Bell size={15} aria-hidden="true" /> : <BellOff size={15} aria-hidden="true" />}
                </button>
              ) : <span className="prayer-list-spacer" aria-hidden="true" />}
            </li>
          );
        })}
      </ul>
      <details className="prayer-settings">
        <summary>Calculation and alerts</summary>
        <div className="prayer-settings-grid">
          <div className="ui-field">
            <label className="ui-label" htmlFor="prayer-method"><span>Calculation method</span></label>
            <SelectField id="prayer-method" size="sm" value={settings.method} onValueChange={(value) => update({ method: value as PrayerMethodId })} options={prayerMethods.map((method) => ({ value: method.id, label: method.label }))} />
          </div>
          <div className="ui-field">
            <label className="ui-label" htmlFor="prayer-madhab"><span>Asr time</span></label>
            <SelectField id="prayer-madhab" size="sm" value={settings.madhab} onValueChange={(value) => update({ madhab: value as AsrMadhab })} options={[{ value: "shafi", label: "Standard (Shafi'i, Maliki, Hanbali)" }, { value: "hanafi", label: "Hanafi" }]} />
          </div>
          <div className="ui-field">
            <label className="ui-label" htmlFor="prayer-offset"><span>Alert</span></label>
            <SelectField id="prayer-offset" size="sm" value={String(settings.alertOffset)} onValueChange={(value) => update({ alertOffset: Number(value) })} options={alertOffsets.map((minutes) => ({ value: String(minutes), label: minutes ? `${minutes} minutes before` : "At the prayer time" }))} />
          </div>
        </div>
      </details>
      <p className="prayer-qibla">
        <span className="prayer-qibla-dial" aria-hidden="true"><span style={{ transform: `rotate(${qibla}deg)` }} /></span>
        Qibla: {Math.round(qibla)}° {compassPoints[Math.round(qibla / 45) % 8]} from true north
      </p>
    </div>
  );
}
