import { isTauri } from "@tauri-apps/api/core";
import type { Track } from "../types";

const PREVIEW_SAMPLE_TRACKS: Track[] = [
  {
    id: "preview-1",
    title: "04 Assubhu Bada",
    reciter: "Al-Mu'allim Ensemble",
    album: "Sacred Mornings",
    duration: 215,
    year: 2024,
    genre: "Nasheed",
    mood: "Calm",
    palette: "emerald",
    lyrics: [
      "As-subhu bada min tal'atihi",
      "Wal-laylu daja min wafrotihi",
      "Faqar-rusula fadlan wa 'ala",
      "Hada subulan bidalalatihi",
    ],
  },
  {
    id: "preview-2",
    title: "Ya Nabi Salam Alayka",
    reciter: "Maher & Voices",
    album: "Mawlid Reflections",
    duration: 268,
    year: 2024,
    genre: "Naat",
    mood: "Devotional",
    palette: "gold",
    lyrics: [
      "Ya Nabi salam 'alayka",
      "Ya Rasul salam 'alayka",
      "Ya Habib salam 'alayka",
      "Salawatullah 'alayka",
    ],
  },
  {
    id: "preview-3",
    title: "Tala' al-Badru 'Alayna",
    reciter: "Madinah Chorus",
    album: "Arrival in Madinah",
    duration: 194,
    year: 2023,
    genre: "Nasheed",
    mood: "Uplifting",
    palette: "indigo",
    lyrics: [
      "Tala' al-badru 'alayna",
      "Min thaniyyatil-wada'",
      "Wajabash-shukru 'alayna",
      "Ma da'a lillahi da'",
    ],
  },
  {
    id: "preview-4",
    title: "Hasbi Rabbi Jallallah",
    reciter: "Sami Al-Harbi",
    album: "Remembrance",
    duration: 242,
    year: 2023,
    genre: "Dhikr",
    mood: "Peaceful",
    palette: "teal",
    lyrics: [
      "Hasbi Rabbi Jallallah",
      "Ma fi qalbi ghayrullah",
      "Nur Muhammad sallallah",
      "La ilaha illallah",
    ],
  },
  {
    id: "preview-5",
    title: "Qamarun Sidnan-Nabi",
    reciter: "Mustafa Al-Azhari",
    album: "Light of Guidance",
    duration: 229,
    year: 2024,
    genre: "Nasheed",
    mood: "Reflective",
    palette: "rose",
    lyrics: [
      "Qamarun Qamarun",
      "Qamarun Sidnan-Nabi Qamarun",
      "Wa jamil wa jamil",
      "Wa jamil Sidnan-Nabi wa jamil",
    ],
  },
  {
    id: "preview-6",
    title: "Rahman Ya Rahman",
    reciter: "Mishary Al-Afasy",
    album: "Mercy & Light",
    duration: 256,
    year: 2022,
    genre: "Nasheed",
    mood: "Serene",
    palette: "amber",
    lyrics: [
      "Rahman ya Rahman",
      "Sa'idni ya Rahman",
      "Isyrah sadri Qur'an",
      "Imla' qalbi Qur'an",
    ],
  },
];

/**
 * In the native Windows desktop build (`isTauri() === true`), the local library
 * starts empty and is populated exclusively by scanning the user's folders/files.
 * In the browser Live Preview (`!isTauri()`), sample tracks are provided so the
 * full desktop UI can be previewed and tested interactively.
 */
export let tracks: Track[] = isTauri() ? [] : PREVIEW_SAMPLE_TRACKS;

export function replaceTracks(next: Track[]) {
  tracks = next;
}

export const formatTime = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
