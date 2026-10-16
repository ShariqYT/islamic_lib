/** Published Arabic verse-by-verse editions, checked against AlQuran Cloud's edition/ayah API.
 * Bitrates are edition-specific: do not assume every reciter has 128 kbps files.
 */
export const quranReciters = [
  { id: "ar.alafasy", name: "Mishary Rashid Alafasy", bitrate: 128 },
  { id: "ar.husary", name: "Mahmoud Khalil Al-Husary", bitrate: 128 },
  { id: "ar.abdurrahmaansudais", name: "Abdurrahman As-Sudais", bitrate: 192 },
  { id: "ar.abdullahbasfar", name: "Abdullah Basfar", bitrate: 192 },
  { id: "ar.hudhaify", name: "Ali Al-Hudhaify", bitrate: 128 },
] as const;
export type QuranReciterId = (typeof quranReciters)[number]["id"];
export const defaultQuranReciter: QuranReciterId = "ar.alafasy";
export function isQuranReciter(value: unknown): value is QuranReciterId {
  return typeof value === "string" && quranReciters.some((reciter) => reciter.id === value);
}
export function quranReciter(value: unknown) {
  return quranReciters.find((reciter) => reciter.id === value) ?? quranReciters[0];
}
