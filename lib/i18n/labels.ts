import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { Instrumentation, Mood } from "@/lib/catalog/sound";

export function instrumentationLabel(t: Dictionary, value: Instrumentation) {
  return { VOCALS_ONLY: t.sound.vocalsOnly, DAFF: t.sound.daff, INSTRUMENTS: t.sound.instruments }[value];
}

export function instrumentationHeading(t: Dictionary, value: Instrumentation) {
  return { VOCALS_ONLY: t.sound.vocalsHeading, DAFF: t.sound.daffHeading, INSTRUMENTS: t.sound.instrumentsHeading }[value];
}

export function moodTitle(t: Dictionary, mood: Mood) {
  return t.stations.moods[mood].title;
}
