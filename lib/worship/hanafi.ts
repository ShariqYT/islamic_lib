export type PrayerUnit = { count: number; kind: "Fard" | "Wajib" | "Sunnah Mu’akkadah" | "Sunnah Ghayr Mu’akkadah" | "Nafl"; note?: string };
const confirmed = (count: number): PrayerUnit => ({ count, kind: "Sunnah Mu’akkadah" });
const optional = (count: number): PrayerUnit => ({ count, kind: "Nafl" });
const fard = (count: number): PrayerUnit => ({ count, kind: "Fard" });
const unconfirmed = (count: number): PrayerUnit => ({ count, kind: "Sunnah Ghayr Mu’akkadah" });
export const hanafiPrayers: readonly { name: string; time: string; units: readonly PrayerUnit[]; note: string }[] = [
  { name: "Fajr", time: "True dawn to sunrise", units: [confirmed(2), fard(2)], note: "The two Sunnah units precede the obligatory prayer. Do not delay Fajr until sunrise." },
  { name: "Dhuhr", time: "After solar noon to Asr", units: [confirmed(4), fard(4), confirmed(2), optional(2)], note: "The final two Nafl units are optional. Four confirmed Sunnah before Dhuhr are commonly offered with one final salam." },
  { name: "Asr", time: "Afternoon to sunset", units: [unconfirmed(4), fard(4)], note: "The first four are non-emphasized Sunnah, not Fard. Use a local Hanafi timetable for the beginning of Asr; avoid delaying it until the sun yellows." },
  { name: "Maghrib", time: "After sunset to Isha", units: [fard(3), confirmed(2), optional(2)], note: "Offer the Fard promptly after sunset. The last two units shown are optional." },
  { name: "Isha", time: "After twilight to true dawn", units: [unconfirmed(4), fard(4), confirmed(2), optional(2), { count: 3, kind: "Wajib" } as PrayerUnit, optional(2)], note: "Witr is Wajib in Hanafi fiqh, distinct from Fard. Optional units are not a fixed obligation. Witr may be delayed until after Tahajjud if you expect to wake up." },
  { name: "Jumu’ah", time: "Friday · after solar noon", units: [confirmed(4), fard(2), confirmed(4), { ...confirmed(2), note: "Emphasized according to some Hanafi scholars." }, optional(2)], note: "The two Fard units follow the khutbah in congregation and replace Dhuhr for those validly attending. Jumu’ah is obligatory for eligible resident adult men, with exemptions. Those not attending pray Dhuhr. Listen attentively when the khutbah begins." },
] as const;
export const voluntaryPrayers = [
  { name: "Tahajjud", units: "2 or more · commonly 8", time: "After Isha, before Fajr; last third of the night is especially virtuous", note: "Pray in pairs, with salam after each two. Commonly offered after waking from sleep; night prayer before sleeping is also rewarded. Eight is a recommended practice, not a required minimum or fixed limit. If confident of waking, leave Witr until last; if already prayed, do not repeat Witr." },
  { name: "Ishraq", units: "2–4", time: "After the sunrise prohibition has ended", note: "Often estimated around 15–20 minutes after sunrise, but use a reliable local timetable rather than a universal minute offset. Ishraq is an early form of Duha." },
  { name: "Duha / Chasht", units: "2–8", time: "Forenoon, before the pre-Dhuhr zenith prohibition", note: "Offer voluntary units during the permitted morning window. Counts beyond this range are discussed by jurists; eight is not an absolute limit." },
  { name: "Awwabin", units: "Commonly 6", time: "Between Maghrib and Isha", note: "A common Hanafi practice. The two post-Maghrib Sunnah may be counted within the six according to scholarly guidance; do not present six additional units as compulsory. Reports about specific rewards differ in strength." },
  { name: "Tahiyyat al-Masjid", units: "2", time: "On entering the mosque, when voluntary prayer is permitted", note: "Offer before sitting when appropriate. In Hanafi practice, do not start it during the Friday khutbah, when the congregational prayer is beginning, or during prohibited times. Another prayer can fulfill the greeting." },
] as const;
export const hanafiSources = [
  { title: "Daily Sunnah units — Mathabah / Shaykh Yusuf Badat", href: "https://islamqa.org/hanafi/mathabah/177793/specific-number-of-prayer-units-attached-with-far%E1%B8%8D-prayers/" },
  { title: "Jumu’ah — SeekersGuidance / Mawlana Ilyas Patel", href: "https://seekersguidance.org/answers/hanafi-fiqh/how-does-one-perform-the-jumua-prayer/" },
  { title: "Tahajjud — Darul Ifta Birmingham", href: "https://islamqa.org/hanafi/daruliftaa-birmingham/19759/how-many-rakats-in-tahajud-salah/" },
];
