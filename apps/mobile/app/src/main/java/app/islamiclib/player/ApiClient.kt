package app.islamiclib.player

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder

/**
 * Thin client for the IslamicLib website API — the same endpoints the
 * desktop app uses. Cookies are persisted in shared preferences so a
 * signed-in session survives app restarts, and an `Origin` header is
 * always sent because the website enforces same-origin checks on writes.
 *
 * All functions are blocking; call them from a background thread and hop
 * back to the main thread for UI updates.
 */

class ApiException(val status: Int, message: String) : Exception(message)

data class OnlineTrack(
    val id: String,
    val slug: String,
    val title: String,
    val artist: String,
    val artistSlug: String,
    val durationSeconds: Int,
    val artworkUrl: String?,
    val offlineAllowed: Boolean,
    val downloadAllowed: Boolean,
    val recordingType: String,
    val language: String,
    val albumTitle: String?,
) {
    val durationMs: Long get() = durationSeconds * 1000L
}

data class OnlinePage(val items: List<OnlineTrack>, val page: Int, val pages: Int, val total: Int)

data class ServerNotification(
    val id: String, val kind: String, val title: String, val body: String,
    val actionPath: String?, val read: Boolean,
)

object ApiClient {
    const val BASE = "https://islamiclib.vercel.app"
    private const val USER_AGENT = "IslamicLibAndroid/0.4 (Android; IslamicLib Player)"
    private const val COOKIE_PREF = "cookie_jar"

    private var appContext: Context? = null

    fun init(context: Context) {
        appContext = context.applicationContext
    }

    private fun prefs() = checkNotNull(appContext) { "ApiClient.init(context) first" }
        .getSharedPreferences("islamiclib_prefs", Context.MODE_PRIVATE)

    /** Persisted cookies as `name=value; name2=value2` — mirrors the desktop jar. */
    private fun cookieHeader(): String? {
        val stored = prefs().getString(COOKIE_PREF, null) ?: return null
        return stored.takeIf { it.isNotBlank() }
    }

    private fun storeCookies(connection: HttpURLConnection) {
        val setCookies = connection.headerFields.entries
            .filter { it.key != null && it.key.equals("set-cookie", ignoreCase = true) }
            .flatMap { it.value ?: emptyList() }
        if (setCookies.isEmpty()) return
        val jar = LinkedHashMap<String, String>()
        prefs().getString(COOKIE_PREF, "")?.split(";")
            ?.filter { it.contains("=") }
            ?.forEach { pair ->
                val idx = pair.indexOf('=')
                val name = pair.substring(0, idx).trim()
                if (name.isNotEmpty()) jar[name] = pair.substring(idx + 1).trim()
            }
        for (raw in setCookies) {
            val first = raw.split(";", limit = 2).first().trim()
            if (!first.contains("=")) continue
            val idx = first.indexOf('=')
            val name = first.substring(0, idx).trim()
            if (name.isNotEmpty()) jar[name] = first.substring(idx + 1).trim()
        }
        prefs().edit().putString(COOKIE_PREF, jar.entries.joinToString("; ") { "${it.key}=${it.value}" }).apply()
    }

    fun clearCookies() {
        prefs().edit().remove(COOKIE_PREF).apply()
    }

    /** Raw request; returns (status, body). Throws on network failure. */
    fun rawRequest(
        method: String,
        path: String,
        body: String? = null,
        contentType: String? = null,
        timeoutMs: Int = 30_000,
        headers: Map<String, String>? = null,
    ): Pair<Int, String> {
        val url = URL(if (path.startsWith("http")) path else BASE + path)
        val connection = (url.openConnection() as HttpURLConnection).apply {
            requestMethod = method
            connectTimeout = timeoutMs
            readTimeout = timeoutMs
            instanceFollowRedirects = true
            setRequestProperty("User-Agent", USER_AGENT)
            setRequestProperty("Origin", BASE)
            cookieHeader()?.let { setRequestProperty("Cookie", it) }
            if (contentType != null) setRequestProperty("Content-Type", contentType)
            headers?.forEach { (k, v) -> setRequestProperty(k, v) }
            if (body != null) {
                doOutput = true
                outputStream.use { it.write(body.toByteArray(Charsets.UTF_8)) }
            }
        }
        val status = connection.responseCode
        storeCookies(connection)
        val stream = if (status >= 400) connection.errorStream ?: connection.inputStream else connection.inputStream
        val text = stream?.bufferedReader(Charsets.UTF_8)?.use { it.readText() } ?: ""
        connection.disconnect()
        return status to text
    }

    private fun errorMessage(body: String, fallback: String): String {
        return runCatching { JSONObject(body).optString("error") }
            .getOrNull()?.takeIf { it.isNotBlank() } ?: fallback
    }

    /** JSON request/response; throws [ApiException] on non-2xx. */
    fun apiJsonObject(
        method: String, path: String,
        bodyJson: JSONObject? = null,
    ): Pair<Int, JSONObject> {
        val result = rawRequest(
            method, path,
            body = bodyJson?.toString(),
            contentType = if (bodyJson != null) "application/json" else null,
        )
        val (status, text) = result
        if (status !in 200..299) {
            throw ApiException(status, errorMessage(text, "The server returned $status."))
        }
        return status to runCatching { JSONObject(text) }.getOrDefault(JSONObject())
    }

    fun apiJsonArray(
        method: String, path: String,
        bodyJson: JSONObject? = null,
    ): Pair<Int, JSONArray> {
        val result = rawRequest(
            method, path,
            body = bodyJson?.toString(),
            contentType = if (bodyJson != null) "application/json" else null,
        )
        val (status, text) = result
        if (status !in 200..299) {
            throw ApiException(status, errorMessage(text, "The server returned $status."))
        }
        return status to runCatching { JSONArray(text) }.getOrDefault(JSONArray())
    }

    // -------------------------------------------------------------- Auth

    /** Mirrors the desktop sign-in: CSRF token, credentials callback, then a session check. */
    fun signInWithPassword(email: String, password: String) {
        val (csrfStatus, csrfBody) = rawRequest("GET", "/api/auth/csrf")
        if (csrfStatus != 200) throw ApiException(csrfStatus, "Could not reach the sign-in service.")
        val csrfToken = runCatching { JSONObject(csrfBody).optString("csrfToken") }.getOrNull()
            ?.takeIf { it.isNotBlank() }
            ?: throw ApiException(500, "Sign-in service did not return a CSRF token.")
        val form = buildString {
            append("csrfToken=").append(URLEncoder.encode(csrfToken, "UTF-8"))
            append("&email=").append(URLEncoder.encode(email.trim(), "UTF-8"))
            append("&password=").append(URLEncoder.encode(password, "UTF-8"))
            append("&callbackUrl=").append(URLEncoder.encode("/", "UTF-8"))
        }
        val (callbackStatus, callbackBody) = rawRequest(
            "POST", "/api/auth/callback/credentials",
            body = form, contentType = "application/x-www-form-urlencoded",
            headers = mapOf("X-Auth-Return-Redirect" to "1", "Accept" to "application/json"),
        )
        if (callbackStatus >= 400) {
            throw ApiException(callbackStatus, "Sign in failed. Check your email and password — the account must be email-verified.")
        }
        runCatching { JSONObject(callbackBody).optString("url") }
            .getOrNull()?.takeIf { Regex("[?&]error(=|&|$)").containsMatchIn(it) }?.let {
                throw ApiException(401, "Sign in failed. Check your email and password — the account must be email-verified.")
            }
        runCatching { JSONObject(callbackBody).optString("error") }
            .getOrNull()?.takeIf { it.isNotBlank() && it != "null" }?.let {
                throw ApiException(401, "Sign in failed. Check your email and password — the account must be email-verified.")
            }
        val verify = rawRequest("GET", "/api/library/player-state")
        if (verify.first == 401 || verify.first == 403) {
            throw ApiException(401, "Sign in failed. Check your email and password — the account must be email-verified.")
        }
        if (verify.first !in 200..299) {
            throw ApiException(verify.first, errorMessage(verify.second, "Signed in, but the account could not be verified."))
        }
    }

    fun signOut() {
        runCatching {
            val (csrfStatus, csrfBody) = rawRequest("GET", "/api/auth/csrf")
            if (csrfStatus == 200) {
                val csrfToken = JSONObject(csrfBody).optString("csrfToken")
                val form = "csrfToken=${URLEncoder.encode(csrfToken, "UTF-8")}&callbackUrl=%2F"
                rawRequest(
                    "POST", "/api/auth/signout", body = form,
                    contentType = "application/x-www-form-urlencoded",
                    headers = mapOf("X-Auth-Return-Redirect" to "1", "Accept" to "application/json"),
                )
            }
        }
        clearCookies()
    }

    fun hasValidSession(): Boolean {
        return runCatching {
            val (status, _) = rawRequest("GET", "/api/library/player-state")
            status in 200..299
        }.getOrDefault(false)
    }

    fun updateProfileName(name: String) {
        apiJsonObject("PATCH", "/api/account/profile", JSONObject().put("name", name))
    }

    fun changePassword(currentPassword: String, newPassword: String) {
        apiJsonObject(
            "POST", "/api/account/password",
            JSONObject().put("currentPassword", currentPassword).put("newPassword", newPassword),
        )
    }

    fun setWeeklyDigest(enabled: Boolean) {
        apiJsonObject("PATCH", "/api/account/email-preferences", JSONObject().put("weeklyDigest", enabled))
    }

    fun getEmailPreferences(): Boolean {
        val (_, obj) = apiJsonObject("GET", "/api/account/email-preferences")
        return obj.optBoolean("weeklyDigest", false)
    }

    // ---------------------------------------------------------- Catalog

    private fun parseTrack(item: JSONObject): OnlineTrack = OnlineTrack(
        id = item.optString("id"),
        slug = item.optString("slug"),
        title = item.optString("title", "Untitled"),
        artist = item.optJSONObject("primaryArtist")?.optString("name") ?: "Unknown artist",
        artistSlug = item.optJSONObject("primaryArtist")?.optString("slug") ?: "",
        durationSeconds = item.optInt("durationSeconds"),
        artworkUrl = item.optString("artworkUrl").takeIf { it.isNotBlank() && it != "null" },
        offlineAllowed = item.optBoolean("offlineAllowed"),
        downloadAllowed = item.optBoolean("downloadAllowed"),
        recordingType = item.optString("recordingType"),
        language = item.optString("language"),
        albumTitle = item.optJSONObject("album")?.optString("title")
            ?: item.optString("albumTitle").takeIf { it.isNotBlank() && it != "null" },
    )

    fun parsePage(text: String): OnlinePage {
        val obj = JSONObject(text)
        val items = obj.optJSONArray("items") ?: JSONArray()
        val tracks = (0 until items.length()).mapNotNull { i ->
            items.optJSONObject(i)?.let { parseTrack(it) }?.takeIf { it.slug.isNotBlank() }
        }
        return OnlinePage(
            items = tracks,
            page = obj.optInt("page", 1),
            pages = obj.optInt("pages", 1),
            total = obj.optInt("total", tracks.size),
        )
    }

    fun searchCatalog(query: String, page: Int = 1, limit: Int = 24, sort: String = "recent"): OnlinePage {
        val q = URLEncoder.encode(query, "UTF-8")
        val (status, text) = rawRequest(
            "GET", "/api/catalog/tracks?q=$q&page=$page&limit=$limit&sort=$sort",
        )
        if (status !in 200..299) throw ApiException(status, errorMessage(text, "The catalog request failed."))
        return parsePage(text)
    }

    fun getTrending(limit: Int = 24): OnlinePage {
        val (status, text) = rawRequest("GET", "/api/catalog/trending?limit=$limit")
        if (status !in 200..299) throw ApiException(status, errorMessage(text, "The catalog request failed."))
        return parsePage(text)
    }

    fun getMediaUrl(slug: String): Pair<String, Int> {
        val (_, obj) = apiJsonObject("GET", "/api/catalog/tracks/${URLEncoder.encode(slug, "UTF-8")}/media")
        val url = obj.optString("audioUrl")
        if (url.isBlank()) throw ApiException(500, "The server did not return a playback URL.")
        val expires = obj.optInt("expiresInSeconds", 3600)
        return url to expires
    }

    fun getDownloadInfo(slug: String): Pair<String, String> {
        val (_, obj) = apiJsonObject(
            "GET", "/api/catalog/tracks/${URLEncoder.encode(slug, "UTF-8")}/download?format=json",
        )
        val url = obj.optString("url")
        val filename = obj.optString("filename").takeIf { it.isNotBlank() } ?: "$slug.mp3"
        if (url.isBlank()) throw ApiException(500, "The server did not return a download URL.")
        return url to filename
    }

    fun artworkUrl(track: OnlineTrack): String? =
        track.artworkUrl?.let { if (it.startsWith("http")) it else BASE + it }

    // ---------------------------------------------------------- Library

    fun isFavorite(trackId: String): Boolean {
        return runCatching {
            val (status, text) = rawRequest("GET", "/api/library/favorites?trackId=${URLEncoder.encode(trackId, "UTF-8")}")
            if (status !in 200..299) return false
            JSONObject(text).optBoolean("favorited", false)
        }.getOrDefault(false)
    }

    fun setFavorite(trackId: String, favorite: Boolean) {
        apiJsonObject(
            if (favorite) "POST" else "DELETE",
            "/api/library/favorites",
            JSONObject().put("trackId", trackId),
        )
    }

    fun startHistorySession(trackId: String, sessionId: String) {
        runCatching {
            apiJsonObject("POST", "/api/library/history", JSONObject().put("trackId", trackId).put("sessionId", sessionId))
        }
    }

    /** Unread notification count, or -1 if unavailable (signed out / offline). */
    fun unreadNotificationCount(): Int {
        return runCatching {
            val (status, text) = rawRequest("GET", "/api/notifications?limit=1")
            if (status !in 200..299) return -1
            JSONObject(text).optInt("unread", 0)
        }.getOrDefault(-1)
    }

    fun listNotifications(limit: Int = 20): List<ServerNotification> {
        val (status, text) = rawRequest("GET", "/api/notifications?limit=$limit")
        if (status !in 200..299) throw ApiException(status, errorMessage(text, "Could not load notifications."))
        val obj = JSONObject(text)
        val items = obj.optJSONArray("items") ?: return emptyList()
        return (0 until items.length()).mapNotNull { i ->
            val n = items.optJSONObject(i) ?: return@mapNotNull null
            ServerNotification(
                id = n.optString("_id"),
                kind = n.optString("kind"),
                title = n.optString("title"),
                body = n.optString("body"),
                actionPath = n.optString("actionPath").takeIf { it.isNotBlank() && it != "null" },
                read = !n.optString("readAt").isNullOrBlank() && n.optString("readAt") != "null",
            )
        }
    }

    fun markAllNotificationsRead() {
        rawRequest("PATCH", "/api/notifications", body = JSONObject().put("all", true).toString(), contentType = "application/json")
    }

    // ---------------------------------------------------------- Downloads

    /** Sanitise a filename to something safe for the app-private downloads dir. */
    fun sanitizeFilename(name: String): String {
        val cleaned = name.replace(Regex("[\\\\/:*?\"<>|]"), "_").trim().trim('.')
        return cleaned.takeIf { it.isNotBlank() } ?: "track.mp3"
    }

    fun downloadsDir(context: Context): File =
        File(context.filesDir, "downloads").apply { mkdirs() }

    /** Streams a track to app-private storage. Returns (file, sizeBytes). */
    fun downloadToDevice(context: Context, url: String, filename: String): Pair<File, Long> {
        val safe = sanitizeFilename(filename)
        val dest = File(downloadsDir(context), safe)
        val connection = URL(url).openConnection() as HttpURLConnection
        connection.connectTimeout = 30_000
        connection.readTimeout = 60_000
        connection.setRequestProperty("User-Agent", USER_AGENT)
        if (connection.responseCode >= 400) {
            throw ApiException(connection.responseCode, "The download failed (${connection.responseCode}).")
        }
        var total = 0L
        connection.inputStream.use { input ->
            dest.outputStream().use { output ->
                val buffer = ByteArray(64 * 1024)
                while (true) {
                    val read = input.read(buffer)
                    if (read == -1) break
                    output.write(buffer, 0, read)
                    total += read
                }
            }
        }
        connection.disconnect()
        return dest to total
    }

    fun formatBytes(bytes: Long): String = when {
        bytes < 1024 -> "$bytes B"
        bytes < 1024 * 1024 -> String.format("%.1f KB", bytes / 1024.0)
        bytes < 1024L * 1024 * 1024 -> String.format("%.2f MB", bytes / (1024.0 * 1024.0))
        else -> String.format("%.2f GB", bytes / (1024.0 * 1024.0 * 1024.0))
    }
}
