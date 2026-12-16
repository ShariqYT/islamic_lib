import { hanafiPrayers, voluntaryPrayers, type PrayerUnit } from "./hanafi";
import { prayerSteps } from "./prayer";

export type PrayerGuideDefinition = {
  id: string; prayer: string; prayerSlug: string; block: string; label: string;
  count: number; kind: PrayerUnit["kind"]; time: string; note: string;
  pairs: boolean; congregationOnly: boolean;
};
const dailySlugs = ["fajr", "dhuhr", "asr", "maghrib", "isha", "jumuah"];
const voluntarySlugs = ["tahajjud", "ishraq", "duha", "awwabin", "tahiyyat-al-masjid"];
const voluntaryCounts = [[2, 4, 6, 8], [2, 4], [2, 4, 6, 8], [6], [2]];
export const prayerGuides: PrayerGuideDefinition[] = [
  ...hanafiPrayers.flatMap((prayer, prayerIndex) => prayer.units.map((unit, index) => {
    const block = unit.kind === "Fard" ? "fard" : unit.kind === "Wajib" ? "witr" : `${unit.kind === "Nafl" ? "nafl" : "sunnah"}-${index + 1}`;
    const label = unit.kind === "Wajib" ? "Witr · Wajib" : unit.kind;
    return { id: `${dailySlugs[prayerIndex]}-${block}`, prayer: prayer.name, prayerSlug: dailySlugs[prayerIndex], block, label,
      count: unit.count, kind: unit.kind, time: prayer.time, note: `${unit.count} ${unit.kind === "Fard" ? "obligatory" : unit.kind === "Wajib" ? "Wajib Witr" : unit.kind === "Nafl" ? "optional Nafl" : unit.kind === "Sunnah Mu’akkadah" ? "emphasized Sunnah" : "non-emphasized Sunnah"} units of ${prayer.name}. This guide covers only this block, not the whole daily routine. ${prayer.name === "Jumu’ah" && unit.kind === "Fard" ? "Offer in congregation after the khutbah; a valid Jumu’ah replaces Dhuhr. Those not attending pray Dhuhr." : unit.kind === "Wajib" ? "Three connected units, with Qunut before bowing in the third and one final salam." : ""}${unit.note ? ` ${unit.note}` : ""}`,
      pairs: false, congregationOnly: prayer.name === "Jumu’ah" && unit.kind === "Fard" };
  })),
  ...voluntaryPrayers.flatMap((prayer, i) => voluntaryCounts[i].map((count) => ({
    id: `${voluntarySlugs[i]}-${count}-rakahs`, prayer: prayer.name, prayerSlug: voluntarySlugs[i], block: `${count}-rakahs`, label: "Nafl · in pairs",
    count, kind: "Nafl" as const, time: prayer.time, note: prayer.note, pairs: true, congregationOnly: false,
  }))),
];
export const guideHref = (guide: PrayerGuideDefinition) => `/prayer-guide/${guide.prayerSlug}/${guide.block}`;
export function findPrayerGuide(prayer: string, block: string) {
  return prayerGuides.find((guide) => guide.prayerSlug === prayer && guide.block === block);
}
export type RakahStep = { key: string; title: string; name: string; pose: string; arabic: string; transliteration: string; meaning: string; instruction: string; note: string; audioName?: string };
export type Rakah = { number: number; title: string; summary: string; ending: "continue" | "tashahhud" | "salam"; steps: RakahStep[] };
function step(name: string, override: Partial<RakahStep> = {}): RakahStep {
  const original = prayerSteps.find((value) => value.name === name);
  if (!original) throw new Error(`Unknown prayer step: ${name}`);
  return { ...original, key: name, audioName: name, ...override };
}
export const qunut: RakahStep = {
  key: "qunut", title: "Extra takbir & Qunut", name: "Qunut", pose: "stand",
  arabic: "اللَّهُمَّ إِنَّا نَسْتَعِينُكَ وَنَسْتَغْفِرُكَ وَنُؤْمِنُ بِكَ وَنَتَوَكَّلُ عَلَيْكَ وَنُثْنِي عَلَيْكَ الْخَيْرَ وَنَشْكُرُكَ وَلَا نَكْفُرُكَ وَنَخْلَعُ وَنَتْرُكُ مَنْ يَفْجُرُكَ. اللَّهُمَّ إِيَّاكَ نَعْبُدُ وَلَكَ نُصَلِّي وَنَسْجُدُ وَإِلَيْكَ نَسْعَى وَنَحْفِدُ وَنَرْجُو رَحْمَتَكَ وَنَخْشَى عَذَابَكَ إِنَّ عَذَابَكَ بِالْكُفَّارِ مُلْحِقٌ",
  transliteration: "Allahumma inna nasta‘inuka wa nastaghfiruka wa nu’minu bika wa natawakkalu ‘alayka wa nuthni ‘alaykal-khayra wa nashkuruka wa la nakfuruka wa nakhla‘u wa natruku man yafjuruk. Allahumma iyyaka na‘budu wa laka nusalli wa nasjudu wa ilayka nas‘a wa nahfidu wa narju rahmataka wa nakhsha ‘adhabaka inna ‘adhabaka bil-kuffari mulhiq.",
  meaning: "O Allah, we seek Your help and forgiveness, believe in You, rely upon You, praise and thank You, and do not deny You. We renounce those who disobey You. You alone we worship; to You we pray and prostrate. We strive toward You, hope for Your mercy and fear Your punishment. Your punishment surely overtakes the disbelievers.",
  instruction: "In the third rak‘ah of Hanafi Witr, after Al-Fatihah and another surah, say an extra Allahu akbar, raise the hands, then fold them again. Recite Qunut while standing, before bowing.",
  note: "Witr has three connected units and one final salam. This is a commonly taught Hanafi Qunut; learn pronunciation from a qualified teacher.",
};
const shortSurah: RakahStep = {
  key: "surah", title: "An additional surah", name: "Al-Ikhlas (example)", pose: "stand",
  arabic: "قُلْ هُوَ اللَّهُ أَحَدٌ ۝ اللَّهُ الصَّمَدُ ۝ لَمْ يَلِدْ وَلَمْ يُولَدْ ۝ وَلَمْ يَكُنْ لَهُ كُفُوًا أَحَدٌ",
  transliteration: "Qul huwallahu ahad. Allahus-samad. Lam yalid wa lam yulad. Wa lam yakun lahu kufuwan ahad.",
  meaning: "Say: He is Allah, One. Allah, the Eternal Refuge. He neither begets nor is born, and none is comparable to Him.",
  instruction: "Follow Al-Fatihah with a surah or sufficient verses that you know. Al-Ikhlas is shown as a learning example, not a fixed choice for this prayer. Learn the normal order of recitation with a teacher.", note: "Qur’an 112:1–4. This additional recitation is for someone praying alone or leading, not a follower in Hanafi practice.", audioName: "Al-Ikhlas",
};
const finalDua: RakahStep = {
  key: "final-dua", title: "Supplicate before salam", name: "Dua before salam", pose: "sit",
  arabic: "رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ",
  transliteration: "Rabbana atina fid-dunya hasanatan wa fil-akhirati hasanatan wa qina ‘adhaban-nar.",
  meaning: "Our Lord, grant us good in this world and good in the Hereafter, and protect us from the punishment of the Fire.",
  instruction: "After blessings upon the Prophet, make a transmitted supplication before ending. This Qur’anic dua is one suitable example.", note: "Qur’an 2:201. Other transmitted supplications may also be used.",
};
/** A complete explicit sequence for EACH unit, not one generic unit repeated in the UI. */
export function buildRakahs(guide: PrayerGuideDefinition, followingImam = false): Rakah[] {
  const follower = followingImam || guide.congregationOnly;
  return Array.from({ length: guide.count }, (_, i): Rakah => {
    const number = i + 1;
    const inPair = guide.pairs ? i % 2 + 1 : number;
    const opening = inPair === 1;
    const final = guide.pairs ? inPair === 2 : number === guide.count;
    const middle = !final && inPair === 2;
    const extraSurah = guide.kind !== "Fard" || number <= 2;
    const renewedThana = !guide.pairs && guide.kind === "Sunnah Ghayr Mu’akkadah" && number === 3;
    const steps: RakahStep[] = [];
    if (opening) steps.push(step("Niyyah & takbir", { instruction: `Intend ${guide.prayer} ${guide.label} in your heart${guide.pairs ? ` for this pair of two units` : ""}. Face the qibla and say the opening takbir, Allahu akbar. Raise the hands, then fold them for standing.`, note: "Raise the hands for the opening takbir, then fold them. Follow your teacher for posture details." }));
    if ((opening || renewedThana) && !follower) steps.push(step("Thana / Sana", { instruction: `${renewedThana ? "At the start of the third unit of this four-unit non-emphasized Sunnah, recite Thana again." : "After the opening takbir, recite the opening praise quietly."} Then seek refuge before recitation.`, note: "Seek refuge: A‘udhu billahi minash-shaytanir-rajim. Say Bismillah before Al-Fatihah." }));
    steps.push(step("Qiyam", follower ? {
      title: "Stand and follow the imam", arabic: "", transliteration: "", meaning: "", audioName: undefined,
      instruction: "Stand quietly and follow the imam. In Hanafi practice, a follower does not recite Al-Fatihah or an additional surah, in either audible or silent prayers. Do not precede the imam in movements.",
      note: "For joining late, opening praise and missed units, consult your teacher. This guide assumes joining from the start.",
    } : {
      instruction: `${opening || renewedThana ? "After the opening praise" : "Rise with Allahu akbar and stand upright"}, recite Bismillah and Al-Fatihah. Say Amin quietly. ${extraSurah ? "Then add a surah or verses you know, as shown in the next step." : "In this later Fard unit, recite Al-Fatihah without an additional surah, then bow."}`,
      note: guide.kind === "Fard" ? "This view describes individual recitation. Use “Following an imam” when praying in congregation." : "In Sunnah, Nafl and Witr, Al-Fatihah and an additional surah are recited in every unit.",
    }));
    if (!follower && extraSurah) steps.push({ ...shortSurah });
    if (guide.kind === "Wajib" && number === 3) steps.push({ ...qunut });
    steps.push(step("Ruku‘"), step("I‘tidal", { audioName: follower ? "Follower praise" : "I‘tidal", instruction: follower ? "Rise when the imam rises. Stand fully upright and say Rabbana wa lakal-hamd. Pause before following him into prostration." : "Rise fully, saying Sami‘allahu liman hamidah. When praying alone, also say Rabbana wa lakal-hamd. Pause upright.", note: "Hands rest at the sides while upright after ruku‘." }), step("First sujud"), step("Jalsah"), step("Second sujud", { instruction: "Say Allahu akbar and perform the second prostration, becoming still and reciting the glorification. After this, follow the next instruction for this particular unit.", note: "Each unit contains two prostrations, separated by a calm sitting." }));
    if (middle || final) steps.push(step("Tashahhud", { instruction: `After the second prostration, sit and recite the tashahhud. ${final ? "This is the final sitting of this prayer or pair. Continue with blessings and dua." : guide.kind === "Sunnah Ghayr Mu’akkadah" ? "In this non-emphasized four-unit Sunnah, also recite blessings and dua before rising for the third unit." : "This is the middle sitting: recite tashahhud only, then rise for the next unit. Do not end with salam."}`, note: "At the first ash-hadu, prepare the right hand: fold the little and ring fingers and join the thumb and middle finger. Raise the right index finger at la ilaha and lower it at illallah. Follow your teacher for details; recognized practices vary." }));
    if (final || (middle && guide.kind === "Sunnah Ghayr Mu’akkadah")) steps.push(step("Salawat", { instruction: "While seated, recite blessings upon the Prophet after tashahhud." }), { ...finalDua });
    if (final) steps.push(step("Taslim", { instruction: `Turn the head to the right and then the left, saying As-salamu ‘alaykum wa rahmatullah each time. ${guide.pairs && number < guide.count ? "This ends this pair. Begin the next pair with a fresh intention and opening takbir." : "This completes this prayer block."} ${follower ? "Follow the imam; do not end before him." : ""}` }));
    return { number, title: `Rak‘ah ${number}`, ending: final ? "salam" : middle ? "tashahhud" : "continue", steps,
      summary: final ? guide.pairs && number < guide.count ? "Complete this pair with salam, then begin the next pair." : "Final sitting, blessings, dua and salam." : middle ? "Middle sitting and tashahhud; continue without salam." : "Complete both prostrations, then rise for the next unit." };
  });
}
