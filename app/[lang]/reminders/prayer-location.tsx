"use client";

import { useState, type ReactNode } from "react";
import { useI18n } from "@/app/ui/i18n";
import { Compass, LoaderCircle, LocateFixed } from "lucide-react";
import { prayerPlaces, type AsrMadhab, type PrayerMethodId } from "@/lib/prayer/times";
import { SelectField } from "@/app/ui/select";
import { showToast } from "@/app/ui/toast-viewport";
import { usePrayerSettings } from "@/app/[lang]/reminders/prayer-settings";

/** A sensible calculation method for the browser's time zone, used after "Use my location". */
export function methodForTimeZone(timeZone: string): { method: PrayerMethodId; madhab: AsrMadhab } {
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

/** "Use my location" and "choose a city" — shared by prayer times, the Qibla compass and Ramadan mode. */
export function usePrayerLocationActions() {
  const { settings, save } = usePrayerSettings();
  const [locating, setLocating] = useState(false);

  function locate() {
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

  return { locating, locate, choosePlace };
}

export function PrayerLocationSetup({ id, title, description, icon }: { id: string; title: string; description: string; icon?: ReactNode }) {
  const { locating, locate, choosePlace } = usePrayerLocationActions();
  const { t } = useI18n();
  return (
    <div className="prayer-card prayer-setup">
      <span className="prayer-setup-icon" aria-hidden="true">{icon ?? <Compass size={22} />}</span>
      <h3>{title}</h3>
      <p>{description}</p>
      <button className="ui-btn" type="button" onClick={locate} disabled={locating}>
        {locating ? <LoaderCircle className="ui-spinner" size={16} aria-hidden="true" /> : <LocateFixed size={16} aria-hidden="true" />} {t.reminders.useLocation}
      </button>
      <div className="prayer-setup-or"><span>{t.reminders.chooseCity}</span></div>
      <SelectField id={id} aria-label={t.reminders.chooseCityLabel} placeholder={t.reminders.chooseCityLabel} value="" onValueChange={choosePlace} options={[{ value: "", label: t.reminders.chooseCityLabel, disabled: true }, ...prayerPlaces.map((place) => ({ value: place.id, label: place.label }))]} />
    </div>
  );
}
