import { quranReciters } from "@/lib/quran/reciters";
import { quranTranslationLanguages } from "@/lib/quran/meta";

/** Credits required by the text's licence (CC BY-SA 4.0) and owed to the recitation source. */
export function QuranAttribution() {
  return (
    <aside className="quran-attribution" aria-label="Sources">
      <p>
        Arabic text: Uthmani script from <a href="https://quranenc.com/en/home" target="_blank" rel="noopener noreferrer">The Noble Qur&apos;an Encyclopedia</a>.
        Transliteration: <a href="https://tanzil.net/trans/en.transliteration" target="_blank" rel="noopener noreferrer">Tanzil.net</a>.
        Compiled by Risan Bagja Pradana in <a href="https://github.com/risan/quran-json" target="_blank" rel="noopener noreferrer">quran-json</a> (<a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a>).
        Recorded recitations by {quranReciters.map((reciter) => reciter.name).join(", ")} via the <a href="https://alquran.cloud/cdn" target="_blank" rel="noopener noreferrer">Islamic Network CDN</a>.
      </p>
      <p>Translations: {quranTranslationLanguages.map((language) => `${language.label} — ${language.translator}`).join(" · ")}.</p>
      <p>
        Word-by-word meanings: <a href="https://quran.com" target="_blank" rel="noopener noreferrer">Quran.com</a> word data.
        Tafsir: the open <a href="https://github.com/spa5k/tafsir_api" target="_blank" rel="noopener noreferrer">Tafsir API</a> (texts from Quran.com, QUL and altafsir.com).
        Page and juz divisions: <a href="https://github.com/quran-center/quran-meta" target="_blank" rel="noopener noreferrer">quran-meta</a>.
      </p>
    </aside>
  );
}
