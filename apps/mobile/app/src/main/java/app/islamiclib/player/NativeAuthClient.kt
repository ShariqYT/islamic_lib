package app.islamiclib.player

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.security.KeyStore
import java.security.MessageDigest
import java.security.SecureRandom
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec
import kotlin.concurrent.thread

/** Native authorization-code + PKCE handoff to the existing IslamicLib account. */
object NativeAuthClient {
    private const val PREFS = "native_auth_secure"
    private const val KEY_ALIAS = "islamiclib.native.auth.v1"
    private const val REDIRECT_URI = "islamiclib-player://auth/callback"
    private const val CLIENT_ID = "islamiclib-player"

    fun hasSession(context: Context): Boolean = securePrefs(context).contains("refresh_token")

    fun beginLogin(activity: Activity) {
        val site = Uri.parse(BuildConfig.SITE_URL)
        if (site.scheme != "https" || site.host.isNullOrBlank() || site.host.endsWith(".example")) {
            throw IllegalStateException("Set ISLAMICLIB_WEB_URL to the live HTTPS website before building the app.")
        }
        val verifier = randomUrlToken()
        val state = randomUrlToken()
        val challenge = Base64.encodeToString(
            MessageDigest.getInstance("SHA-256").digest(verifier.toByteArray(Charsets.US_ASCII)),
            Base64.URL_SAFE or Base64.NO_WRAP or Base64.NO_PADDING,
        )
        securePrefs(activity).edit()
            .putString("pending_verifier", verifier)
            .putString("pending_state", state)
            .apply()
        val authorize = site.buildUpon()
            .appendPath("api")
            .appendPath("native")
            .appendPath("authorize")
            .appendQueryParameter("client_id", CLIENT_ID)
            .appendQueryParameter("response_type", "code")
            .appendQueryParameter("redirect_uri", REDIRECT_URI)
            .appendQueryParameter("state", state)
            .appendQueryParameter("code_challenge", challenge)
            .appendQueryParameter("code_challenge_method", "S256")
            .build()
        activity.startActivity(Intent(Intent.ACTION_VIEW, authorize))
    }

    fun logout(context: Context, complete: (String) -> Unit) {
        val prefs = securePrefs(context)
        val refresh = prefs.getString("refresh_token", null)
        prefs.edit()
            .remove("access_token")
            .remove("refresh_token")
            .remove("access_expires_at")
            .apply()
        thread(name = "islamiclib-native-revoke") {
            if (!refresh.isNullOrBlank()) {
                try {
                    val url = Uri.parse(BuildConfig.SITE_URL).buildUpon()
                        .appendPath("api").appendPath("native").appendPath("revoke").build().toString()
                    val connection = (URL(url).openConnection() as HttpURLConnection).apply {
                        requestMethod = "POST"
                        connectTimeout = 8_000
                        readTimeout = 8_000
                        doOutput = true
                        setRequestProperty("Content-Type", "application/json")
                    }
                    try {
                        val body = JSONObject().put("refresh_token", refresh).toString()
                        connection.outputStream.use { it.write(body.toByteArray(Charsets.UTF_8)) }
                        connection.responseCode
                    } finally {
                        connection.disconnect()
                    }
                } catch (_: Exception) {
                    // Local sign-out succeeds even when revocation cannot reach the server.
                }
            }
            (context as? Activity)?.runOnUiThread { complete("Signed out of this device.") }
        }
    }

    fun handleCallback(context: Context, callback: Uri, complete: (Boolean, String) -> Unit) {
        val prefs = securePrefs(context)
        val expectedState = prefs.getString("pending_state", null)
        val verifier = prefs.getString("pending_verifier", null)
        val code = callback.getQueryParameter("code")
        val returnedState = callback.getQueryParameter("state")
        prefs.edit().remove("pending_state").remove("pending_verifier").apply()
        if (callback.scheme != "islamiclib-player" || callback.host != "auth" || callback.path != "/callback" ||
            expectedState.isNullOrBlank() || verifier.isNullOrBlank() || code.isNullOrBlank() || returnedState != expectedState
        ) {
            complete(false, "Sign-in could not be verified. Please try again.")
            return
        }
        thread(name = "islamiclib-native-auth") {
            try {
                val url = Uri.parse(BuildConfig.SITE_URL).buildUpon()
                    .appendPath("api").appendPath("native").appendPath("token").build().toString()
                val connection = (URL(url).openConnection() as HttpURLConnection).apply {
                    requestMethod = "POST"
                    connectTimeout = 12_000
                    readTimeout = 15_000
                    doOutput = true
                    setRequestProperty("Content-Type", "application/json")
                    setRequestProperty("Accept", "application/json")
                }
                try {
                    val body = JSONObject()
                        .put("grant_type", "authorization_code")
                        .put("code", code)
                        .put("code_verifier", verifier)
                        .put("redirect_uri", REDIRECT_URI)
                        .put("device_name", android.os.Build.MODEL ?: "Android device")
                        .toString()
                    connection.outputStream.use { it.write(body.toByteArray(Charsets.UTF_8)) }
                    val stream = if (connection.responseCode in 200..299) connection.inputStream else connection.errorStream
                    val response = stream?.bufferedReader()?.use { it.readText() }.orEmpty()
                    if (connection.responseCode !in 200..299) throw IllegalStateException(
                        JSONObject(response).optString("error", "Sign-in failed. Please try again."),
                    )
                    val json = JSONObject(response)
                    val access = json.optString("access_token")
                    val refresh = json.optString("refresh_token")
                    if (json.optString("token_type") != "Bearer" || access.isBlank() || refresh.isBlank()) {
                        throw IllegalStateException("Sign-in response was incomplete.")
                    }
                    prefs.edit()
                        .putString("access_token", access)
                        .putString("refresh_token", refresh)
                        .putLong("access_expires_at", System.currentTimeMillis() + json.optLong("expires_in", 900L) * 1000L)
                        .apply()
                    (context as? Activity)?.runOnUiThread { complete(true, "IslamicLib account connected.") }
                } finally {
                    connection.disconnect()
                }
            } catch (error: Exception) {
                (context as? Activity)?.runOnUiThread {
                    complete(false, error.message ?: "Could not connect to IslamicLib.")
                }
            }
        }
    }

    private fun randomUrlToken(): String {
        val bytes = ByteArray(32)
        SecureRandom().nextBytes(bytes)
        return Base64.encodeToString(bytes, Base64.URL_SAFE or Base64.NO_WRAP or Base64.NO_PADDING)
    }

    private fun securePrefs(context: Context): SecurePreferences = SecurePreferences(context)

    /** AES-GCM values protected by an Android Keystore key, not plaintext SharedPreferences. */
    private class SecurePreferences(context: Context) {
        private val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        fun contains(name: String) = prefs.contains("$name.cipher")
        fun getString(name: String, fallback: String?): String? {
            val iv = prefs.getString("$name.iv", null)?.let { Base64.decode(it, Base64.NO_WRAP) } ?: return fallback
            val cipherText = prefs.getString("$name.cipher", null)?.let { Base64.decode(it, Base64.NO_WRAP) } ?: return fallback
            return try {
                val cipher = Cipher.getInstance("AES/GCM/NoPadding")
                cipher.init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, iv))
                cipher.doFinal(cipherText).toString(Charsets.UTF_8)
            } catch (_: Exception) {
                null
            }
        }
        fun getLong(name: String, fallback: Long) = prefs.getLong(name, fallback)
        fun edit() = Editor(prefs, key())

        private fun key(): SecretKey {
            val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
            (store.getKey(KEY_ALIAS, null) as? SecretKey)?.let { return it }
            val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
            generator.init(
                KeyGenParameterSpec.Builder(KEY_ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                    .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                    .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                    .setRandomizedEncryptionRequired(true)
                    .build(),
            )
            return generator.generateKey()
        }

        class Editor(private val prefs: android.content.SharedPreferences, private val key: SecretKey) {
            private val editor = prefs.edit()
            fun putString(name: String, value: String) = apply {
                val cipher = Cipher.getInstance("AES/GCM/NoPadding")
                cipher.init(Cipher.ENCRYPT_MODE, key)
                val encrypted = cipher.doFinal(value.toByteArray(Charsets.UTF_8))
                editor.putString("$name.iv", Base64.encodeToString(cipher.iv, Base64.NO_WRAP))
                editor.putString("$name.cipher", Base64.encodeToString(encrypted, Base64.NO_WRAP))
            }
            fun putLong(name: String, value: Long) = apply { editor.putLong(name, value) }
            fun remove(name: String) = apply { editor.remove("$name.iv").remove("$name.cipher").remove(name) }
            fun apply() = editor.apply()
        }
    }
}
