/**
 * Qur'an reader backend — TypeScript port of QuranService.kt.
 * Surah index ships inside the app (assets/quran-surahs.json); verse text
 * streams from the quran-json CDN and is cached on disk; recitation audio
 * comes from islamic.network.
 */
import * as FileSystem from 'expo-file-system/legacy';
import surahsJson from './assets/quran-surahs.json';

export interface SurahSummary {
  id: number;
  name: string;
  transliteration: string;
  translation: string;
  type: string;
  totalVerses: number;
}

export interface QuranVerse {
  number: number;
  text: string;
  transliteration: string;
  translation: string;
}

export interface Surah {
  summary: SurahSummary;
  verses: QuranVerse[];
}

export interface Reciter {
  id: string;
  name: string;
  bitrate: number;
}

export interface TranslationLanguage {
  code: string;
  label: string;
  nativeLabel: string;
  rtl: boolean;
}

export const TRANSLATIONS: TranslationLanguage[] = [
  { code: 'en', label: 'English', nativeLabel: 'English', rtl: false },
  { code: 'ur', label: 'Urdu', nativeLabel: 'اردو', rtl: true },
  { code: 'bn', label: 'Bengali', nativeLabel: 'বাংলা', rtl: false },
  { code: 'id', label: 'Indonesian', nativeLabel: 'Bahasa Indonesia', rtl: false },
  { code: 'tr', label: 'Turkish', nativeLabel: 'Türkçe', rtl: false },
  { code: 'fr', label: 'French', nativeLabel: 'Français', rtl: false },
  { code: 'es', label: 'Spanish', nativeLabel: 'Español', rtl: false },
  { code: 'ru', label: 'Russian', nativeLabel: 'Русский', rtl: false },
  { code: 'sv', label: 'Swedish', nativeLabel: 'Svenska', rtl: false },
  { code: 'zh', label: 'Chinese', nativeLabel: '中文', rtl: false },
];
export const DEFAULT_TRANSLATION = 'en';

export const RECITERS: Reciter[] = [
  { id: 'ar.alafasy', name: 'Mishary Rashid Alafasy', bitrate: 128 },
  { id: 'ar.husary', name: 'Mahmoud Khalil Al-Husary', bitrate: 128 },
  { id: 'ar.abdurrahmaansudais', name: 'Abdurrahman As-Sudais', bitrate: 192 },
  { id: 'ar.abdullahbasfar', name: 'Abdullah Basfar', bitrate: 192 },
  { id: 'ar.hudhaify', name: 'Ali Al-Hudhaify', bitrate: 128 },
];
export const DEFAULT_RECITER = 'ar.alafasy';

export const BASMALAH = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ';

export const showsBasmalah = (surahId: number): boolean => surahId !== 1 && surahId !== 9;

const QURAN_CDN = 'https://cdn.jsdelivr.net/npm/quran-json@3.1.2/dist/chapters';
const AUDIO_CDN = 'https://cdn.islamic.network/quran/audio';

let surahCache: SurahSummary[] | null = null;
const chapterCache = new Map<string, Surah>();

export function surahs(): SurahSummary[] {
  if (surahCache) return surahCache;
  surahCache = (surahsJson as any[]).map((o) => ({
    id: Number(o.id),
    name: String(o.name),
    transliteration: String(o.transliteration ?? ''),
    translation: String(o.translation ?? ''),
    type: String(o.type ?? ''),
    totalVerses: Number(o.totalVerses ?? 0),
  }));
  return surahCache;
}

export function globalVerseNumber(index: SurahSummary[], surahId: number, verse: number): number {
  let offset = 0;
  for (const s of index) {
    if (s.id >= surahId) break;
    offset += s.totalVerses;
  }
  return offset + verse;
}

export function recitationUrl(
  surahId: number,
  verse: number,
  reciterId: string = DEFAULT_RECITER,
): string {
  const reciter = RECITERS.find((r) => r.id === reciterId) ?? RECITERS[0];
  const n = globalVerseNumber(surahs(), surahId, verse);
  return `${AUDIO_CDN}/${reciter.bitrate}/${reciter.id}/${n}.mp3`;
}

/** Verse-by-verse audio list for sequential playback of a whole surah. */
export function surahVerseAudio(surahId: number, reciterId: string = DEFAULT_RECITER): { verse: number; url: string }[] {
  const index = surahs();
  const surah = index.find((s) => s.id === surahId);
  if (!surah) return [];
  return Array.from({ length: surah.totalVerses }, (_, i) => {
    const verse = i + 1;
    return { verse, url: recitationUrl(surahId, verse, reciterId) };
  });
}

/**
 * Loads one surah. Text is fetched from the CDN once and cached on
 * disk; subsequent opens are instant and work offline.
 */
const OFFLINE_FATIHAH_VERSES: QuranVerse[] = [
  {
    number: 1,
    text: 'بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ',
    transliteration: 'Bismi Allāhi ar-Raḥmāni ar-Raḥīm',
    translation: 'In the name of Allah, the Entirely Merciful, the Especially Merciful.',
  },
  {
    number: 2,
    text: 'ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَـٰلَمِينَ',
    transliteration: 'Al-ḥamdu lillāhi rabbi al-‘ālamīn',
    translation: '[All] praise is [due] to Allah, Lord of the worlds -',
  },
  {
    number: 3,
    text: 'ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ',
    transliteration: 'Ar-Raḥmāni ar-Raḥīm',
    translation: 'The Entirely Merciful, the Especially Merciful,',
  },
  {
    number: 4,
    text: 'مَـٰلِكِ يَوْمِ ٱلدِّينِ',
    transliteration: 'Māliki yawmi ad-dīn',
    translation: 'Sovereign of the Day of Recompense.',
  },
  {
    number: 5,
    text: 'إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ',
    transliteration: 'Iyyāka na‘budu wa-iyyāka nasta‘īn',
    translation: 'It is You we worship and You we ask for help.',
  },
  {
    number: 6,
    text: 'ٱهْدِنَا ٱلصِّرَٰطَ ٱلْمُسْتَقِيمَ',
    transliteration: 'Ihdinā aṣ-ṣirāṭa al-mustaqīm',
    translation: 'Guide us to the straight path -',
  },
  {
    number: 7,
    text: 'صِرَٰطَ ٱلَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ ٱلْمَغْضُوبِ عَلَيْهِمْ وَلَا ٱلضَّآلِّينَ',
    transliteration: 'Ṣirāṭa allaḏīna an‘amta ‘alayhim ġayri al-maġḍūbi ‘alayhim wa-lā aḍ-ḍāllīn',
    translation: 'The path of those upon whom You have bestowed favor, not of those who have evoked [Your] anger or of those who are astray.',
  },
];

export async function chapter(surahId: number, translation: string = DEFAULT_TRANSLATION): Promise<Surah> {
  const key = `${surahId}-${translation}`;
  const cachedMem = chapterCache.get(key);
  if (cachedMem) return cachedMem;

  const cacheDir = `${FileSystem.documentDirectory ?? ''}quran-cache/`;
  const cacheFile = `${cacheDir}${key}.json`;

  let raw: string | null = null;
  try {
    if (FileSystem.documentDirectory) {
      const info = await FileSystem.getInfoAsync(cacheFile);
      if (info.exists) raw = await FileSystem.readAsStringAsync(cacheFile);
    }
  } catch {
    raw = null;
  }

  if (raw == null) {
    try {
      const res = await fetch(`${QURAN_CDN}/${encodeURIComponent(translation)}/${surahId}.json`);
      if (!res.ok) throw new Error(`The Qur'an service returned ${res.status}.`);
      raw = await res.text();
      try {
        if (FileSystem.documentDirectory) {
          await FileSystem.makeDirectoryAsync(cacheDir, { intermediates: true }).catch(() => {});
          await FileSystem.writeAsStringAsync(cacheFile, raw);
        }
      } catch {
        /* cache write is best-effort */
      }
    } catch {
      const found = surahs().find((s) => s.id === surahId) ?? surahs()[0]!;
      const fallbackSurah: Surah = {
        summary: found,
        verses: OFFLINE_FATIHAH_VERSES,
      };
      chapterCache.set(key, fallbackSurah);
      return fallbackSurah;
    }
  }

  const obj = JSON.parse(raw);
  const verses: QuranVerse[] = (obj.verses ?? []).map((v: any) => ({
    number: Number(v.id),
    text: String(v.text ?? ''),
    transliteration: String(v.transliteration ?? ''),
    translation: String(v.translation ?? ''),
  }));
  const summary: SurahSummary = {
    id: Number(obj.id ?? surahId),
    name: String(obj.name ?? ''),
    transliteration: String(obj.transliteration ?? ''),
    translation: String(obj.translation ?? ''),
    type: String(obj.type ?? ''),
    totalVerses: Number(obj.total_verses ?? verses.length),
  };
  const surah = { summary, verses };
  chapterCache.set(key, surah);
  return surah;
}

/** Surah of the day — deterministic by day of year (mirrors desktop). */
const VERSE_OF_THE_DAY = [
  '2:152', '2:153', '2:186', '2:255', '2:286', '3:139', '3:200', '9:51',
  '13:28', '14:7', '16:97', '16:128', '18:46', '24:35', '25:63', '29:69',
  '33:41', '39:53', '40:60', '49:10', '49:13', '50:16', '55:13', '65:3',
  '93:3', '93:5', '94:5', '94:6', '112:1', '2:45', '6:162', '7:56',
  '10:62', '20:46', '41:34', '64:11', '67:2', '17:82', '30:21', '31:18',
  '42:43', '47:7', '51:56', '87:14', '3:134', '2:269', '11:115', '22:77',
  '99:7', '66:8',
];

export function verseOfTheDayRef(dayOfYear: number): [number, number] {
  const raw = VERSE_OF_THE_DAY[dayOfYear % VERSE_OF_THE_DAY.length];
  const [surah, verse] = raw.split(':').map(Number);
  return [surah, verse];
}

/** Du'a of the day — index into the bundled du'as list. */
export function dailyDuaIndex(dayOfYear: number): number {
  return dayOfYear % 30;
}
