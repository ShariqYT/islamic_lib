package app.islamiclib.player

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL

/**
 * Qur'an reader backend: the 114-surah index ships inside the APK
 * (`assets/quran-surahs.json`), verse text streams from the same
 * `quran-json` CDN package the desktop app and website use and is cached
 * on disk, and recitation audio comes from the islamic.network CDN.
 */

data class SurahSummary(
    val id: Int, val name: String, val transliteration: String,
    val translation: String, val type: String, val totalVerses: Int,
)

data class QuranVerse(
    val number: Int, val text: String, val transliteration: String, val translation: String,
)

data class Surah(
    val summary: SurahSummary, val verses: List<QuranVerse>,
)

data class Reciter(val id: String, val name: String, val bitrate: Int)

data class TranslationLanguage(val code: String, val label: String, val nativeLabel: String, val rtl: Boolean)

object QuranService {
    private const val QURAN_CDN = "https://cdn.jsdelivr.net/npm/quran-json@3.1.2/dist/chapters"
    private const val AUDIO_CDN = "https://cdn.islamic.network/quran/audio"

    val translations = listOf(
        TranslationLanguage("en", "English", "English", false),
        TranslationLanguage("ur", "Urdu", "اردو", true),
        TranslationLanguage("bn", "Bengali", "বাংলা", false),
        TranslationLanguage("id", "Indonesian", "Bahasa Indonesia", false),
        TranslationLanguage("tr", "Turkish", "Türkçe", false),
        TranslationLanguage("fr", "French", "Français", false),
        TranslationLanguage("es", "Spanish", "Español", false),
        TranslationLanguage("ru", "Russian", "Русский", false),
        TranslationLanguage("sv", "Swedish", "Svenska", false),
        TranslationLanguage("zh", "Chinese", "中文", false),
    )
    const val DEFAULT_TRANSLATION = "en"

    val reciters = listOf(
        Reciter("ar.alafasy", "Mishary Rashid Alafasy", 128),
        Reciter("ar.husary", "Mahmoud Khalil Al-Husary", 128),
        Reciter("ar.abdurrahmaansudais", "Abdurrahman As-Sudais", 192),
        Reciter("ar.abdullahbasfar", "Abdullah Basfar", 192),
        Reciter("ar.hudhaify", "Ali Al-Hudhaify", 128),
    )
    const val DEFAULT_RECITER = "ar.alafasy"

    const val BASMALAH = "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ"

    fun showsBasmalah(surahId: Int) = surahId != 1 && surahId != 9

    @Volatile private var surahCache: List<SurahSummary>? = null
    private val chapterCache = mutableMapOf<String, Surah>()

    fun surahs(context: Context): List<SurahSummary> {
        surahCache?.let { return it }
        val list = context.assets.open("quran-surahs.json").bufferedReader().use { reader ->
            val arr = JSONArray(reader.readText())
            (0 until arr.length()).map { i ->
                val o = arr.getJSONObject(i)
                SurahSummary(
                    id = o.getInt("id"),
                    name = o.getString("name"),
                    transliteration = o.optString("transliteration"),
                    translation = o.optString("translation"),
                    type = o.optString("type"),
                    totalVerses = o.getInt("totalVerses"),
                )
            }
        }
        surahCache = list
        return list
    }

    fun globalVerseNumber(surahs: List<SurahSummary>, surahId: Int, verse: Int): Int {
        var offset = 0
        for (s in surahs) {
            if (s.id >= surahId) break
            offset += s.totalVerses
        }
        return offset + verse
    }

    fun recitationUrl(surahs: List<SurahSummary>, surahId: Int, verse: Int, reciterId: String = DEFAULT_RECITER): String {
        val reciter = reciters.firstOrNull { it.id == reciterId } ?: reciters.first()
        val n = globalVerseNumber(surahs, surahId, verse)
        return "$AUDIO_CDN/${reciter.bitrate}/${reciter.id}/$n.mp3"
    }

    /** verse-by-verse audio URL for sequential playback of a whole surah. */
    fun surahVerseAudio(context: Context, surahId: Int, reciterId: String = DEFAULT_RECITER): List<Pair<Int, String>> {
        val index = surahs(context)
        val surah = index.firstOrNull { it.id == surahId } ?: return emptyList()
        return (1..surah.totalVerses).map { verse -> verse to recitationUrl(index, surahId, verse, reciterId) }
    }

    /**
     * Loads one surah. Text is fetched from the CDN once and cached on
     * disk; subsequent opens are instant and work offline.
     */
    fun chapter(context: Context, surahId: Int, translation: String = DEFAULT_TRANSLATION): Surah {
        val key = "$surahId-$translation"
        chapterCache[key]?.let { return it }
        val cached = File(context.filesDir, "quran-cache/$key.json")
        val raw = if (cached.exists()) {
            cached.readText(Charsets.UTF_8)
        } else {
            val url = URL("$QURAN_CDN/$translation/$surahId.json")
            val text = (url.openConnection() as HttpURLConnection).run {
                connectTimeout = 20_000
                readTimeout = 30_000
                setRequestProperty("User-Agent", "IslamicLibAndroid/0.4 (Android; IslamicLib Player)")
                inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }.also { disconnect() }
            }
            runCatching {
                cached.parentFile?.mkdirs()
                cached.writeText(text, Charsets.UTF_8)
            }
            text
        }
        val obj = JSONObject(raw)
        val summary = SurahSummary(
            id = obj.getInt("id"),
            name = obj.getString("name"),
            transliteration = obj.optString("transliteration"),
            translation = obj.optString("translation"),
            type = obj.optString("type"),
            totalVerses = obj.optInt("total_verses", obj.optJSONArray("verses")?.length() ?: 0),
        )
        val versesArray = obj.getJSONArray("verses")
        val verses = (0 until versesArray.length()).map { i ->
            val v = versesArray.getJSONObject(i)
            QuranVerse(
                number = v.getInt("id"),
                text = v.getString("text"),
                transliteration = v.optString("transliteration"),
                translation = v.optString("translation"),
            )
        }
        val surah = Surah(summary, verses)
        chapterCache[key] = surah
        return surah
    }

    /** Surah of the day — deterministic by day of year (mirrors desktop). */
    fun verseOfTheDayRef(dayOfYear: Int): Pair<Int, Int> {
        val raw = VERSE_OF_THE_DAY[dayOfYear % VERSE_OF_THE_DAY.size]
        val parts = raw.split(":")
        return parts[0].toInt() to parts[1].toInt()
    }

    /** Du'a of the day — index into the bundled du'as list. */
    fun dailyDuaIndex(dayOfYear: Int): Int = dayOfYear % 30

    // Same 50 verse references the desktop rotates through.
    private val VERSE_OF_THE_DAY = listOf(
        "2:152", "2:153", "2:186", "2:255", "2:286", "3:139", "3:200", "9:51",
        "13:28", "14:7", "16:97", "16:128", "18:46", "24:35", "25:63", "29:69",
        "33:41", "39:53", "40:60", "49:10", "49:13", "50:16", "55:13", "65:3",
        "93:3", "93:5", "94:5", "94:6", "112:1", "2:45", "6:162", "7:56",
        "10:62", "20:46", "41:34", "64:11", "67:2", "17:82", "30:21", "31:18",
        "42:43", "47:7", "51:56", "87:14", "3:134", "2:269", "11:115", "22:77",
        "99:7", "66:8",
    )
}
