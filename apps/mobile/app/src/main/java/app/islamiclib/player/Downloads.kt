package app.islamiclib.player

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

/**
 * App-private download registry. Files live in `filesDir/downloads/`
 * (written by [ApiClient.downloadToDevice]); the list of records is kept
 * as JSON in shared preferences so it survives restarts.
 */

data class DownloadRecord(
    val slug: String,
    val title: String,
    val artist: String,
    val album: String,
    val filename: String,
    val sizeBytes: Long,
    val at: Long,
)

object Downloads {
    private const val PREF = "islamiclib_prefs"
    private const val KEY = "downloads"

    fun all(context: Context): List<DownloadRecord> {
        val raw = context.getSharedPreferences(PREF, Context.MODE_PRIVATE).getString(KEY, null)
            ?: return emptyList()
        return runCatching {
            val arr = JSONArray(raw)
            (0 until arr.length()).map { i ->
                val o = arr.getJSONObject(i)
                DownloadRecord(
                    slug = o.optString("slug"),
                    title = o.optString("title"),
                    artist = o.optString("artist"),
                    album = o.optString("album"),
                    filename = o.optString("filename"),
                    sizeBytes = o.optLong("sizeBytes"),
                    at = o.optLong("at"),
                )
            }.sortedByDescending { it.at }
        }.getOrDefault(emptyList())
    }

    fun add(context: Context, record: DownloadRecord) {
        val list = all(context).filterNot { it.filename == record.filename } + record
        save(context, list)
    }

    /** Removes the record and deletes the file. */
    fun remove(context: Context, filename: String): Boolean {
        val dir = ApiClient.downloadsDir(context)
        val target = File(dir, File(filename).name).canonicalFile
        if (!target.path.startsWith(dir.canonicalPath)) return false
        runCatching { if (target.exists()) target.delete() }
        save(context, all(context).filterNot { it.filename == filename })
        return true
    }

    fun fileFor(context: Context, record: DownloadRecord): File =
        File(ApiClient.downloadsDir(context), record.filename)

    private fun save(context: Context, list: List<DownloadRecord>) {
        val arr = JSONArray()
        list.forEach { r ->
            arr.put(JSONObject().apply {
                put("slug", r.slug); put("title", r.title); put("artist", r.artist)
                put("album", r.album); put("filename", r.filename)
                put("sizeBytes", r.sizeBytes); put("at", r.at)
            })
        }
        context.getSharedPreferences(PREF, Context.MODE_PRIVATE).edit().putString(KEY, arr.toString()).apply()
    }
}

/** Tiny signed-in session store (email of the IslamicLib account). */
object Session {
    private const val PREF = "islamiclib_prefs"
    private const val KEY = "signed_in_email"

    fun email(context: Context): String? =
        context.getSharedPreferences(PREF, Context.MODE_PRIVATE).getString(KEY, null)?.takeIf { it.isNotBlank() }

    fun isSignedIn(context: Context): Boolean = email(context) != null

    fun set(context: Context, email: String) {
        context.getSharedPreferences(PREF, Context.MODE_PRIVATE).edit().putString(KEY, email.trim()).apply()
    }

    fun clear(context: Context) {
        context.getSharedPreferences(PREF, Context.MODE_PRIVATE).edit().remove(KEY).apply()
    }
}
