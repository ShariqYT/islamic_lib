"use client";
import { Toggle } from "@/app/ui/toggle";

import { Disclosure, DisclosureTrigger, DisclosureContent } from "@/app/ui/disclosure";


import { Bell, BellOff, MapPin, RotateCcw } from "lucide-react";
import { useI18n } from "@/app/ui/i18n";
import {
  alertablePrayers, computePrayerTimes, nextPrayer, prayerLabels, prayerMethods, prayerNames, qiblaDirection,
  type AsrMadhab, type PrayerMethodId, type PrayerName,
} from "@/lib/prayer/times";
import { describeCountdown } from "@/lib/reminders/schedule";
import { SelectField } from "@/app/ui/select";
import { useHydrated } from "@/app/ui/use-hydrated";
import { useNow } from "@/app/ui/use-now";
import { showToast } from "@/app/ui/toast-viewport";
import { alertOffsets, usePrayerSettings, type PrayerSettings } from "@/app/[lang]/reminders/prayer-settings";
import { PrayerLocationSetup } from "@/app/[lang]/reminders/prayer-location";
import { requestAlertPermission, useAlertPermission } from "@/app/[lang]/reminders/reminder-alerts";

const compassPoints = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];

export function PrayerTimesCard() {
  const hydrated = useHydrated();
  const { t } = useI18n();
  const now = useNow(0);
  const { settings, update, clear } = usePrayerSettings();
  const permission = useAlertPermission();

  async function toggleAlert(name: (typeof alertablePrayers)[number], current: PrayerSettings) {
    const enabled = !current.alerts[name];
    update({ alerts: { ...current.alerts, [name]: enabled } });
    if (enabled && permission === "default") {
      const result = await requestAlertPermission();
      if (result === "denied") showToast("Notifications are blocked", "warning", { description: "Alerts will still appear here while IslamicLib is open." });
    }
    showToast(enabled ? `${prayerLabels[name].label} alert on` : `${prayerLabels[name].label} alert off`, "success", { description: enabled ? "It rings while IslamicLib is open in a tab." : undefined });
  }

  if (!hydrated) return <div className="prayer-card prayer-card-skeleton" aria-hidden="true" />;

  if (!settings) {
    return <PrayerLocationSetup id="prayer-city" title={t.reminders.prayerSetupTitle} description={t.reminders.prayerSetupBody} />;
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
        <button className="ui-btn ui-btn-ghost ui-btn-sm" type="button" onClick={clear}><RotateCcw size={13} aria-hidden="true" /> {t.reminders.change}</button>
      </div>
      {upcoming ? (
        <div className="prayer-next" aria-live="polite">
          <small>{t.reminders.nextPrayer}</small>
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
                <Toggle className="ui-icon-btn" type="button" pressed={on} onClick={() => void toggleAlert(name as (typeof alertablePrayers)[number], settings)} aria-label={`${on ? "Turn off" : "Turn on"} the ${prayerLabels[name].label} alert`} title={on ? "Alert on" : "Alert off"}>
                  {on ? <Bell size={15} aria-hidden="true" /> : <BellOff size={15} aria-hidden="true" />}
                </Toggle>
              ) : <span className="prayer-list-spacer" aria-hidden="true" />}
            </li>
          );
        })}
      </ul>
      <Disclosure className="prayer-settings">
        <DisclosureTrigger>{t.reminders.calculation}</DisclosureTrigger><DisclosureContent forceMount>
        <div className="prayer-settings-grid">
          <div className="ui-field">
            <label className="ui-label" htmlFor="prayer-method"><span>Calculation method</span></label>
            <SelectField id="prayer-method" size="sm" value={settings.method} onValueChange={(value) => update({ method: value as PrayerMethodId })} options={prayerMethods.map((method) => ({ value: method.id, label: method.label }))} />
          </div>
          <div className="ui-field">
            <label className="ui-label" htmlFor="prayer-madhab"><span>Asr time</span></label>
            <SelectField id="prayer-madhab" size="sm" value={settings.madhab} onValueChange={(value) => update({ madhab: value as AsrMadhab })} options={[{ value: "hanafi", label: "Hanafi (default)" }, { value: "shafi", label: "Shafi'i, Maliki & Hanbali (earlier)" }]} />
          </div>
          <div className="ui-field">
            <label className="ui-label" htmlFor="prayer-offset"><span>Alert</span></label>
            <SelectField id="prayer-offset" size="sm" value={String(settings.alertOffset)} onValueChange={(value) => update({ alertOffset: Number(value) })} options={alertOffsets.map((minutes) => ({ value: String(minutes), label: minutes ? `${minutes} minutes before` : "At the prayer time" }))} />
          </div>
        </div>
      </DisclosureContent></Disclosure>
      <p className="prayer-qibla">
        <span className="prayer-qibla-dial" aria-hidden="true"><span style={{ transform: `rotate(${qibla}deg)` }} /></span>
        Qibla: {Math.round(qibla)}° {compassPoints[Math.round(qibla / 45) % 8]} from true north
      </p>
    </div>
  );
}
