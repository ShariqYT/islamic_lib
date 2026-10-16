import { recitationUrl } from "@/lib/quran/meta";
import { defaultQuranReciter, quranReciter, type QuranReciterId } from "@/lib/quran/reciters";
import type { Rakah } from "./prayer-guides";
export type PrayerClip = { url: string; label: string; source: string; note?: string };

/** Source entry IDs, not synthesized or repackaged phrase files. Hisn names no individual reciter. */
const hisn: Record<string, number[]> = {
  "Thana / Sana": [28], "Ruku‘": [33], "I‘tidal": [38, 39], "Follower praise": [39],
  "First sujud": [41], "Second sujud": [41], Jalsah: [48], Tashahhud: [52], Salawat: [53],
};
export function prayerClips(name?: string, key?: string, reciterId: QuranReciterId = defaultQuranReciter): PrayerClip[] {
  const reciter = quranReciter(reciterId);
  const source = `AlQuran Cloud · ${reciter.name}`;
  if (key === "final-dua") return [{ url: recitationUrl(2, 201, reciter.id), label: "Qur’an 2:201 · complete verse", source, note: "Includes introductory words before the displayed supplication." }];
  if (name === "Qiyam" || name === "Al-Ikhlas") {
    const surah = name === "Qiyam" ? 1 : 112;
    return Array.from({ length: surah === 1 ? 7 : 4 }, (_, i) => ({
      url: recitationUrl(surah, i + 1, reciter.id), label: `${surah === 1 ? "Al-Fatihah" : "Al-Ikhlas"} · verse ${i + 1}`, source,
    }));
  }
  return (hisn[name || ""] || []).map((id) => ({
    url: `https://www.hisnmuslim.com/audio/ar/${id}.mp3`, label: `${name} · Hisn ${id}`, source: "HisnMuslim.com · source recording (reciter not credited)",
    note: id === 39 ? "This recording continues the praise with ‘hamdan kathiran tayyiban mubarakan fih’." : "The source recording may include repetitions; it is played once, not artificially looped.",
  }));
}
export type TourStep = { id: string; rakah: number; title: string; instruction: string; clips: PrayerClip[]; silent: boolean };
export function prayerTour(rakahs: Rakah[], guideId = "", reciter: QuranReciterId = defaultQuranReciter): TourStep[] {
  return rakahs.flatMap((rakah) => rakah.steps.map((step) => ({
    id: `${guideId ? `${guideId}-` : ""}${rakah.number}-${step.key}`, rakah: rakah.number, title: step.title, instruction: step.instruction,
    clips: prayerClips(step.audioName, step.key, reciter), silent: !step.arabic,
  })));
}
