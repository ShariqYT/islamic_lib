package app.islamiclib.player

import android.content.Context
import android.content.SharedPreferences
import org.json.JSONArray
import org.json.JSONObject

/**
 * Persistent app preferences: theme, visualizer mode, sort, favorites,
 * playback positions, listening statistics, sleep timer, crossfade and
 * saved queue snapshots. Everything is stored locally on the device.
 *
 * Initialize once with the application context via [init]; all accessors
 * then read/write the same shared preferences instance.
 */
object Prefs {
    private const val NAME = "islamiclib_prefs"
    @Volatile private var appContext: Context? = null

    /** Call from Application.onCreate or Activity.onCreate. */
    fun init(context: Context) {
        appContext = context.applicationContext
    }

    private val store: SharedPreferences
        get() = checkNotNull(appContext) {
            "Prefs.init(context) must be called before using Prefs"
        }.getSharedPreferences(NAME, Context.MODE_PRIVATE)

    // -- Theme & appearance ------------------------------------------------
    var theme: String
        get() = store.getString("theme", "watermelon") ?: "watermelon"
        set(value) = store.edit().putString("theme", value).apply()

    var visualizerMode: Int
        get() = store.getInt("viz_mode", 0)
        set(value) = store.edit().putInt("viz_mode", value).apply()

    var sortBy: String
        get() = store.getString("sort", "title") ?: "title"
        set(value) = store.edit().putString("sort", value).apply()

    var favoritesOnly: Boolean
        get() = store.getBoolean("fav_only", false)
        set(value) = store.edit().putBoolean("fav_only", value).apply()

    // -- Playback --------------------------------------------------------
    var shuffle: Boolean
        get() = store.getBoolean("shuffle", false)
        set(value) = store.edit().putBoolean("shuffle", value).apply()

    var repeatMode: Int
        get() = store.getInt("repeat", 0)
        set(value) = store.edit().putInt("repeat", value).apply()

    var crossfadeEnabled: Boolean
        get() = store.getBoolean("crossfade", false)
        set(value) = store.edit().putBoolean("crossfade", value).apply()

    var crossfadeSeconds: Int
        get() = store.getInt("crossfade_secs", 4)
        set(value) = store.edit().putInt("crossfade_secs", value).apply()

    // -- Equalizer --------------------------------------------------------
    /** Master EQ switch — bypass keeps the saved curve intact. */
    var eqEnabled: Boolean
        get() = store.getBoolean("eq_enabled", true)
        set(value) = store.edit().putBoolean("eq_enabled", value).apply()

    /** Five band gains in dB (−12…+12): 60 Hz, 250 Hz, 1 kHz, 4 kHz, 12 kHz. */
    var eqBands: List<Int>
        get() {
            val raw = store.getString("eq_bands", "0,0,0,0,0") ?: "0,0,0,0,0"
            val parts = raw.split(",").mapNotNull { it.trim().toIntOrNull() }
            return List(5) { index -> (parts.getOrElse(index) { 0 }).coerceIn(-12, 12) }
        }
        set(value) = store.edit()
            .putString("eq_bands", List(5) { i -> value.getOrElse(i) { 0 }.coerceIn(-12, 12) }.joinToString(","))
            .apply()

    fun setEqBand(index: Int, db: Int) {
        if (index !in 0..4) return
        val next = eqBands.toMutableList()
        next[index] = db.coerceIn(-12, 12)
        eqBands = next
    }

    // -- Sleep timer ------------------------------------------------------
    /** 0 = off, otherwise minutes; -1 = end of track. */
    var sleepTimer: Int
        get() = store.getInt("sleep", 0)
        set(value) = store.edit().putInt("sleep", value).apply()

    // -- Saved positions & stats (JSON-encoded maps) --------------------
    /** Map of track id (Long as string) -> position in ms. */
    fun positions(): Map<Long, Long> =
        jsonLongMap("positions")

    fun savePosition(id: Long, positionMs: Long) {
        val map = positions().toMutableMap()
        map[id] = positionMs
        saveJsonMap("positions", map)
    }

    fun clearPosition(id: Long) {
        val map = positions().toMutableMap()
        map.remove(id)
        saveJsonMap("positions", map)
    }

    /** Map of track id (Long as string) -> listening ms. */
    fun listening(): Map<Long, Long> =
        jsonLongMap("listening")

    fun addListening(id: Long, ms: Long) {
        val map = listening().toMutableMap()
        map[id] = (map[id] ?: 0L) + ms
        saveJsonMap("listening", map)
    }

    /** Map of track id (Long as string) -> play count. */
    fun plays(): Map<Long, Int> =
        jsonIntMap("plays")

    fun incrementPlays(id: Long) {
        val map = plays().toMutableMap()
        map[id] = (map[id] ?: 0) + 1
        saveJsonMap("plays", map)
    }

    // -- Favorites --------------------------------------------------------
    val favoriteIds: Set<Long>
        get() = store.getString("favorites", null)
            ?.split(",")
            ?.mapNotNull { it.toLongOrNull() }
            ?.toSet()
            ?: emptySet()

    fun toggleFavorite(id: Long) {
        val next = favoriteIds.toMutableSet()
        if (id in next) next.remove(id) else next.add(id)
        store.edit().putString("favorites", next.joinToString(",")).apply()
    }

    fun isFavorite(id: Long): Boolean = id in favoriteIds

    // -- Queue snapshots --------------------------------------------------
    data class QueueSnapshot(val name: String, val ids: List<Long>, val at: Long)

    fun queueSnapshots(): List<QueueSnapshot> {
        val raw = store.getString("queue_snaps", null) ?: return emptyList()
        return runCatching {
            JSONArray(raw).let { arr ->
                (0 until arr.length()).map { i ->
                    val o = arr.getJSONObject(i)
                    QueueSnapshot(
                        name = o.getString("name"),
                        ids = o.getJSONArray("ids").let { ids ->
                            (0 until ids.length()).map { ids.getLong(it) }
                        },
                        at = o.getLong("at"),
                    )
                }
            }
        }.getOrDefault(emptyList())
    }

    fun saveQueueSnapshot(name: String, ids: List<Long>) {
        val list = queueSnapshots().toMutableList()
        list.add(0, QueueSnapshot(name, ids, System.currentTimeMillis()))
        store.edit()
            .putString("queue_snaps", snapshotsToJson(list))
            .apply()
    }

    fun deleteQueueSnapshot(at: Long) {
        val list = queueSnapshots().filter { it.at != at }
        store.edit().putString("queue_snaps", snapshotsToJson(list)).apply()
    }

    private fun snapshotsToJson(list: List<QueueSnapshot>): String =
        JSONArray().apply {
            list.forEach { obj ->
                put(JSONObject().apply {
                    put("name", obj.name)
                    put("ids", JSONArray().apply { obj.ids.forEach { put(it) } })
                    put("at", obj.at)
                })
            }
        }.toString()

    private fun jsonLongMap(name: String): Map<Long, Long> {
        val raw = store.getString(name, null) ?: return emptyMap()
        return runCatching {
            val obj = JSONObject(raw)
            obj.keys().asSequence().mapNotNull { key ->
                val id = key.toLongOrNull() ?: return@mapNotNull null
                id to obj.optLong(key)
            }.toMap()
        }.getOrDefault(emptyMap())
    }

    private fun jsonIntMap(name: String): Map<Long, Int> {
        val raw = store.getString(name, null) ?: return emptyMap()
        return runCatching {
            val obj = JSONObject(raw)
            obj.keys().asSequence().mapNotNull { key ->
                val id = key.toLongOrNull() ?: return@mapNotNull null
                id to obj.optInt(key)
            }.toMap()
        }.getOrDefault(emptyMap())
    }

    private fun saveJsonMap(key: String, map: Map<*, *>) {
        val obj = JSONObject()
        map.forEach { (k, v) -> obj.put(k.toString(), v) }
        store.edit().putString(key, obj.toString()).apply()
    }
}
