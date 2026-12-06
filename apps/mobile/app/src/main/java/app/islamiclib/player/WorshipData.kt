package app.islamiclib.player

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.util.Calendar

/**
 * Worship assets bundled in the APK (`duas.json`, `hisn-index.json`,
 * `prayer-guides.json` — generated from the website), the dhikr presets,
 * and local reminder storage + scheduling. Hisn chapter entries stream
 * from the website proxy (fixed, allowlisted upstream) exactly like the
 * desktop app.
 */

data class DuaItem(
    val id: String, val title: String, val category: String,
    val arabic: String, val transliteration: String, val meaning: String,
    val source: String,
)

data class HisnChapter(val id: Int, val title: String)

data class HisnEntry(
    val arabic: String, val transliteration: String, val translation: String,
    val audio: String?,
)

data class DhikrPreset(
    val id: String, val arabic: String, val transliteration: String,
    val meaning: String, val target: Int,
)

data class PrayerGuide(
    val id: String, val prayer: String, val label: String, val count: Int,
    val time: String, val note: String, val kind: String,
)

object WorshipData {
    @Volatile private var duas: List<DuaItem>? = null
    @Volatile private var hisnChapters: List<HisnChapter>? = null

    val dhikrPresets = listOf(
        DhikrPreset("subhanallah", "سُبْحَانَ ٱللَّهِ", "SubhanAllah", "Glory be to Allah", 33),
        DhikrPreset("alhamdulillah", "ٱلْحَمْدُ لِلَّهِ", "Alhamdulillah", "All praise is for Allah", 33),
        DhikrPreset("allahu-akbar", "ٱللَّهُ أَكْبَرُ", "Allahu Akbar", "Allah is the Greatest", 33),
        DhikrPreset("tahlil", "لَا إِلَٰهَ إِلَّا ٱللَّهُ", "La ilaha illallah", "There is no god but Allah", 100),
        DhikrPreset("istighfar", "أَسْتَغْفِرُ ٱللَّهَ", "Astaghfirullah", "I seek Allah's forgiveness", 100),
        DhikrPreset("salawat", "ٱللَّٰهُمَّ صَلِّ عَلَىٰ مُحَمَّدٍ", "Allahumma salli 'ala Muhammad", "O Allah, bless Muhammad ﷺ", 100),
        DhikrPreset("hasbunallah", "حَسْبُنَا ٱللَّهُ وَنِعْمَ ٱلْوَكِيلُ", "Hasbunallahu wa ni'mal wakeel", "Allah is sufficient for us, and He is the best Disposer of affairs", 100),
    )

    fun duas(context: Context): List<DuaItem> {
        duas?.let { return it }
        val list = context.assets.open("duas.json").bufferedReader().use { reader ->
            val arr = JSONArray(reader.readText())
            (0 until arr.length()).map { i ->
                val o = arr.getJSONObject(i)
                DuaItem(
                    id = o.optString("id"),
                    title = o.optString("title"),
                    category = o.optString("category"),
                    arabic = o.optString("arabic"),
                    transliteration = o.optString("transliteration"),
                    meaning = o.optString("meaning"),
                    source = o.optString("source"),
                )
            }
        }
        duas = list
        return list
    }

    /** Deterministic du'a for today (same 30-day rotation as the website). */
    fun dailyDua(context: Context): DuaItem {
        val list = duas(context)
        val day = Calendar.getInstance().get(Calendar.DAY_OF_YEAR)
        return list[day % list.size]
    }

    fun hisnChapters(context: Context): List<HisnChapter> {
        hisnChapters?.let { return it }
        val list = context.assets.open("hisn-index.json").bufferedReader().use { reader ->
            val arr = JSONArray(reader.readText())
            (0 until arr.length()).map { i ->
                val o = arr.getJSONObject(i)
                HisnChapter(id = o.getInt("id"), title = o.optString("title"))
            }
        }
        hisnChapters = list
        return list
    }

    /**
     * Hisn al-Muslim chapter entries via the website's fixed proxy
     * (server-side allowlisted upstream). Blocking — call off the main thread.
     */
    fun hisnChapterEntries(chapterId: Int): List<HisnEntry> {
        val (status, text) = ApiClient.rawRequest(
            "GET", "/api/worship/hisn/$chapterId", timeoutMs = 20_000,
        )
        if (status != 200) {
            throw ApiException(status, if (status == 502)
                "The external Hisn al-Muslim collection is temporarily unavailable."
            else "Could not load this chapter ($status).")
        }
        val entries = JSONObject(text).optJSONArray("entries") ?: return emptyList()
        return (0 until entries.length()).mapNotNull { i ->
            val o = entries.optJSONObject(i) ?: return@mapNotNull null
            HisnEntry(
                arabic = o.optString("ARABIC_TEXT"),
                transliteration = o.optString("TRANSLITERATION", o.optString("TRANSLIT")),
                translation = o.optString("TRANSLATION", o.optString("LANG_ID")),
                audio = o.optString("AUDIO").takeIf { it.isNotBlank() && it != "null" },
            )
        }
    }

    /** Only hisnmuslim.com audio URLs are ever played (fixed provider). */
    fun safeHisnAudio(url: String?): String? {
        if (url.isNullOrBlank()) return null
        val ok = url.startsWith("https://www.hisnmuslim.com/audio/ar/") ||
            url.startsWith("https://www.hisnmuslim.com/audio/")
        return if (ok) url else null
    }

    fun prayerGuides(context: Context): List<PrayerGuide> {
        return context.assets.open("prayer-guides.json").bufferedReader().use { reader ->
            val obj = JSONObject(reader.readText())
            val arr = obj.optJSONArray("prayerGuides") ?: JSONArray()
            (0 until arr.length()).map { i ->
                val g = arr.getJSONObject(i)
                PrayerGuide(
                    id = g.optString("id"),
                    prayer = g.optString("prayer"),
                    label = g.optString("label"),
                    count = g.optInt("count"),
                    time = g.optString("time"),
                    note = g.optString("note"),
                    kind = g.optString("kind"),
                )
            }
        }
    }

    /**
     * Base postures in the order the Hanafi guide performs them — the
     * website's `prayerSteps`. Each step carries pose, instruction and
     * (where present) the Arabic recitation with transliteration/meaning.
     */
    data class PrayerStep(
        val name: String, val title: String, val pose: String,
        val arabic: String, val transliteration: String, val meaning: String, val instruction: String,
    )

    fun prayerSteps(context: Context): List<PrayerStep> {
        return context.assets.open("prayer-guides.json").bufferedReader().use { reader ->
            val obj = JSONObject(reader.readText())
            val arr = obj.optJSONArray("prayerSteps") ?: JSONArray()
            (0 until arr.length()).map { i ->
                val s = arr.getJSONObject(i)
                PrayerStep(
                    name = s.optString("name"),
                    title = s.optString("title"),
                    pose = s.optString("pose"),
                    arabic = s.optString("arabic"),
                    transliteration = s.optString("transliteration"),
                    meaning = s.optString("meaning"),
                    instruction = s.optString("instruction"),
                )
            }
        }
    }

    /** One block of the guide, e.g. "Sunnah Mu’akkadah · 2 rakahs". */
    data class VoluntaryBlock(
        val name: String, val detail: String, val time: String, val note: String, val prayer: String,
    )

    fun hanafiPrayerBlocks(context: Context): List<VoluntaryBlock> {
        return context.assets.open("prayer-guides.json").bufferedReader().use { reader ->
            val obj = JSONObject(reader.readText())
            val arr = obj.optJSONArray("hanafiPrayers") ?: JSONArray()
            buildList {
                for (i in 0 until arr.length()) {
                    val pray = arr.getJSONObject(i)
                    val name = pray.optString("name")
                    val time = pray.optString("time")
                    val note = pray.optString("note")
                    val units = pray.optJSONArray("units") ?: continue
                    for (j in 0 until units.length()) {
                        val u = units.getJSONObject(j)
                        add(VoluntaryBlock(
                            name = u.optString("kind"),
                            detail = "${u.optInt("count")} rakahs",
                            time = time,
                            note = note,
                            prayer = name,
                        ))
                    }
                }
            }
        }
    }

    fun voluntaryPrayerBlocks(context: Context): List<VoluntaryBlock> {
        return context.assets.open("prayer-guides.json").bufferedReader().use { reader ->
            val obj = JSONObject(reader.readText())
            val arr = obj.optJSONArray("voluntaryPrayers") ?: JSONArray()
            (0 until arr.length()).map { i ->
                val b = arr.getJSONObject(i)
                VoluntaryBlock(
                    name = b.optString("name"),
                    detail = b.optString("units"),
                    time = b.optString("time"),
                    note = b.optString("note"),
                    prayer = "Voluntary",
                )
            }
        }
    }
}
