package app.islamiclib.playback

import android.Manifest
import android.content.pm.PackageManager
import android.media.audiofx.Visualizer
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.app.Activity
import android.app.PictureInPictureParams
import android.content.Intent
import android.content.Context
import android.content.ClipData
import android.content.ComponentName
import android.media.MediaRouter2
import android.media.MediaMetadataRetriever
import android.os.Build
import android.util.Rational
import android.util.Log
import android.media.audiofx.AudioEffect
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import androidx.activity.result.ActivityResult
import androidx.documentfile.provider.DocumentFile
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.DeviceInfo
import androidx.media3.common.Player
import androidx.media3.common.PlaybackException
import androidx.media3.session.MediaController
import androidx.media3.session.SessionToken
import androidx.media3.session.SessionCommand
import androidx.media3.session.SessionResult
import app.tauri.annotation.Command
import app.tauri.annotation.ActivityCallback
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.annotation.Permission
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.JSArray
import app.tauri.plugin.Plugin
import com.google.common.util.concurrent.ListenableFuture
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.net.URL
import java.security.MessageDigest
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec
import android.util.Base64
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean
import javax.net.ssl.HttpsURLConnection
import org.json.JSONObject
import com.google.android.gms.cast.framework.CastContext
import androidx.mediarouter.app.MediaRouteChooserDialog
import androidx.mediarouter.app.MediaRouteControllerDialog

@InvokeArg
class PlayArgs {
    var uri: String = ""
    var title: String = ""
    var artist: String = ""
    var playbackId: String = ""
    var artworkUri: String? = null
    var volume: Float = 0.72f
}
@InvokeArg
class QueueItemArgs { var id: String = ""; var uri: String = ""; var title: String = ""; var artist: String = ""; var artworkUri: String? = null }
@InvokeArg
class QueueArgs {
    var items: ArrayList<QueueItemArgs> = arrayListOf()
    var currentId: String = ""
    var positionMs: Long = 0
    var volume: Float = 0.72f
    var shuffle: Boolean = false
    var repeatMode: String = "off"
    var crossfadeSeconds: Int = 0
    var startPlayback: Boolean = true
}
@InvokeArg
class SeekArgs { var positionMs: Long = 0 }
@InvokeArg
class SleepArgs { var durationMs: Long = -1 }
@InvokeArg
class EqualizerArgs { var bands: ArrayList<Int> = arrayListOf(); var enabled: Boolean = true }
@InvokeArg
class SpeedArgs { var speed: Float = 1f }
@InvokeArg
class VolumeArgs { var volume: Int = 72 }
@InvokeArg
class ExternalUrlArgs { var url: String = "" }
@InvokeArg
class ExcludedAudioArgs { var uri: String = ""; var excluded: Boolean = true }
@InvokeArg
class AndroidUpdateArgs { var version: String = ""; var url: String = ""; var digest: String = ""; var size: Long = 0 }
@InvokeArg
class AndroidUpdateInstallArgs { var version: String = ""; var digest: String = ""; var size: Long = 0 }

@TauriPlugin(permissions = [Permission(strings = [Manifest.permission.RECORD_AUDIO], alias = "audioVisualization"), Permission(strings = [Manifest.permission.ACCESS_COARSE_LOCATION], alias = "location")])
class PlaybackPlugin(private val activity: Activity) : Plugin(activity) {
    private var visualizer: Visualizer? = null
    private val libraryWorker = Executors.newSingleThreadExecutor()
    private val updateWorker = Executors.newSingleThreadExecutor()
    private val updateHandler = Handler(Looper.getMainLooper())
    private val updateLock = Any()
    @Volatile private var activeUpdateCancellation: AtomicBoolean? = null
    @Volatile private var activeUpdateConnection: HttpsURLConnection? = null
    @Volatile private var activeUpdatePartial: File? = null
    private var updateRunning = false
    private val libraryPrefs by lazy { activity.getSharedPreferences("device-library", Activity.MODE_PRIVATE) }
    private val vaultPrefs by lazy { activity.getSharedPreferences("account-vault", Activity.MODE_PRIVATE) }
    private var future: ListenableFuture<MediaController>? = null
    private var observed: MediaController? = null
    private val listener = object : Player.Listener {
        override fun onIsPlayingChanged(isPlaying: Boolean) {
            val event = JSObject()
            event.put("playing", isPlaying)
            event.put("id", observed?.currentMediaItem?.mediaId ?: "")
            event.put("queueIndex", observed?.currentMediaItemIndex ?: 0)
            event.put("uri", observed?.currentMediaItem?.localConfiguration?.uri?.toString() ?: "")
            event.put("title", observed?.currentMediaItem?.mediaMetadata?.title?.toString() ?: "")
            event.put("artist", observed?.currentMediaItem?.mediaMetadata?.artist?.toString() ?: "")
            event.put("artworkUri", observed?.currentMediaItem?.mediaMetadata?.artworkUri?.toString() ?: "")
            event.put("remote", observed?.deviceInfo?.playbackType == DeviceInfo.PLAYBACK_TYPE_REMOTE)
            trigger("playback-state", event)
        }
        override fun onDeviceInfoChanged(deviceInfo: DeviceInfo) {
            val event = JSObject()
            event.put("id", observed?.currentMediaItem?.mediaId ?: "")
            event.put("queueIndex", observed?.currentMediaItemIndex ?: 0)
            event.put("remote", deviceInfo.playbackType == DeviceInfo.PLAYBACK_TYPE_REMOTE)
            trigger("playback-state", event)
        }
        override fun onMediaItemTransition(mediaItem: MediaItem?, reason: Int) {
            val current = observed?.currentMediaItem ?: return
            val event = JSObject()
            event.put("id", current.mediaId)
            event.put("queueIndex", observed?.currentMediaItemIndex ?: 0)
            event.put("uri", current.localConfiguration?.uri?.toString() ?: "")
            event.put("title", current.mediaMetadata.title?.toString() ?: "")
            event.put("artist", current.mediaMetadata.artist?.toString() ?: "")
            event.put("artworkUri", current.mediaMetadata.artworkUri?.toString() ?: "")
            event.put("playing", observed?.isPlaying ?: false)
            event.put("remote", observed?.deviceInfo?.playbackType == DeviceInfo.PLAYBACK_TYPE_REMOTE)
            event.put("state", "transition")
            trigger("playback-state", event)
        }
        override fun onPlaybackStateChanged(playbackState: Int) {
            val event = JSObject()
            event.put("id", observed?.currentMediaItem?.mediaId ?: "")
            event.put("queueIndex", observed?.currentMediaItemIndex ?: 0)
            event.put("uri", observed?.currentMediaItem?.localConfiguration?.uri?.toString() ?: "")
            event.put("title", observed?.currentMediaItem?.mediaMetadata?.title?.toString() ?: "")
            event.put("artist", observed?.currentMediaItem?.mediaMetadata?.artist?.toString() ?: "")
            event.put("artworkUri", observed?.currentMediaItem?.mediaMetadata?.artworkUri?.toString() ?: "")
            event.put("remote", observed?.deviceInfo?.playbackType == DeviceInfo.PLAYBACK_TYPE_REMOTE)
            event.put("state", when (playbackState) {
                Player.STATE_IDLE -> "idle"
                Player.STATE_BUFFERING -> "buffering"
                Player.STATE_READY -> "ready"
                Player.STATE_ENDED -> "ended"
                else -> "unknown"
            })
            trigger("playback-state", event)
        }
        override fun onPlayerError(error: PlaybackException) {
            Log.e("IslamicLibPlayback", "Player error: ${error.errorCodeName}")
            val event = JSObject()
            event.put("id", observed?.currentMediaItem?.mediaId ?: "")
            event.put("state", "error")
            event.put("message", error.errorCodeName)
            trigger("playback-state", event)
        }
    }

    private fun withController(invoke: Invoke, action: (MediaController) -> Unit) {
        activity.runOnUiThread {
            try {
                val current = future ?: MediaController.Builder(
                    activity, SessionToken(activity, ComponentName(activity, PlaybackService::class.java))
                ).buildAsync().also { future = it }
                current.addListener({
                    try {
                        val controller = current.get()
                        if (observed !== controller) {
                            observed?.removeListener(listener)
                            observed = controller
                            controller.addListener(listener)
                        }
                        action(controller)
                    } catch (_: Exception) {
                        observed?.removeListener(listener)
                        observed = null
                        future = null
                        invoke.reject("Playback service unavailable")
                    }
                }, ContextCompat.getMainExecutor(activity))
            } catch (_: Exception) { invoke.reject("Playback service unavailable") }
        }
    }

    private fun allowedUri(value: String): Uri? {
        val uri = try { Uri.parse(value) } catch (_: Exception) { return null }
        if (uri.scheme == "https") {
            val host = uri.host?.lowercase() ?: return null
            if (uri.userInfo != null || (uri.port != -1 && uri.port != 443)) return null
            if (host == "cdn.islamic.network" || host.endsWith(".r2.cloudflarestorage.com")) return uri
        }
        if (uri.scheme == "file") {
            val candidate = try { File(uri.path ?: return null).canonicalFile } catch (_: Exception) { return null }
            val downloads = setOf(File(activity.dataDir, "downloads").canonicalFile, File(activity.filesDir, "downloads").canonicalFile)
            val recordings = File(activity.filesDir, "recordings").canonicalFile
            val quran = setOf(File(activity.dataDir, "quran-audio").canonicalFile, File(activity.filesDir, "quran-audio").canonicalFile)
            if ((candidate.parentFile in downloads || candidate.parentFile == recordings || candidate.parentFile in quran) && candidate.isFile) return Uri.fromFile(candidate)
        }
        return null
    }

    private fun allowedArtwork(value: String?): Uri? {
        if (value.isNullOrBlank()) return null
        val uri = try { Uri.parse(value) } catch (_: Exception) { return null }
        if (uri.scheme == "file") {
            val candidate = try { File(uri.path ?: return null).canonicalFile } catch (_: Exception) { return null }
            val root = File(activity.filesDir, "recording-artwork").canonicalFile
            if (candidate.parentFile == root && candidate.isFile) return Uri.fromFile(candidate)
            return null
        }
        val host = uri.host?.lowercase() ?: return null
        if (uri.scheme != "https" || uri.userInfo != null || (uri.port != -1 && uri.port != 443)) return null
        if (host == "islamiclib.vercel.app" || host == "cdn.islamic.network" || host.endsWith(".r2.cloudflarestorage.com")) return uri
        return null
    }

    @Command
    fun play(invoke: Invoke) {
        val args = invoke.parseArgs(PlayArgs::class.java)
        if (!args.volume.isFinite() || args.volume !in 0f..1f) { invoke.reject("Invalid playback volume"); return }
        val uri = allowedUri(args.uri) ?: run { invoke.reject("Unsupported playback source"); return }
        withController(invoke) { controller ->
            val metadataBuilder = MediaMetadata.Builder().setTitle(args.title.take(300)).setArtist(args.artist.take(300))
            allowedArtwork(args.artworkUri)?.let(metadataBuilder::setArtworkUri)
            val metadata = metadataBuilder.build()
            val item = MediaItem.Builder().setMediaId(args.playbackId.take(100)).setUri(uri).setMediaMetadata(metadata).build()
            controller.setMediaItem(item)
            if (controller.deviceInfo.playbackType == DeviceInfo.PLAYBACK_TYPE_LOCAL) controller.volume = args.volume
            controller.prepare()
            controller.play()
            invoke.resolve(JSObject())
        }
    }
    @Command
    fun setQueue(invoke: Invoke) {
        val args = invoke.parseArgs(QueueArgs::class.java)
        if (args.items.isEmpty() || args.items.size > 1000 || args.currentId.isBlank() || args.currentId.length > 400 || !args.volume.isFinite() || args.volume !in 0f..1f || args.positionMs !in 0..86_400_000 || args.repeatMode !in setOf("off", "all", "one") || args.crossfadeSeconds !in 0..12) { invoke.reject("Invalid playback queue"); return }
        if (args.items.any { it.id.isBlank() || it.id.length > 400 || it.title.length > 300 || it.artist.length > 300 } || args.items.none { it.id == args.currentId }) { invoke.reject("Invalid playback queue item"); return }
        val mediaItems = args.items.map { entry ->
            val uri = allowedUri(entry.uri) ?: run { invoke.reject("Unsupported playback source"); return }
            val metadata = MediaMetadata.Builder().setTitle(entry.title.take(300)).setArtist(entry.artist.take(300))
            allowedArtwork(entry.artworkUri)?.let(metadata::setArtworkUri)
            MediaItem.Builder().setMediaId(entry.id).setUri(uri).setMediaMetadata(metadata.build()).build()
        }
        val start = args.items.indexOfFirst { it.id == args.currentId }
        withController(invoke) { controller ->
            val result = controller.sendCustomCommand(
                SessionCommand("app.islamiclib.playback.QUEUE_OPTIONS", Bundle.EMPTY),
                Bundle().apply { putInt("crossfadeSeconds", args.crossfadeSeconds); putFloat("baseVolume", args.volume) }
            )
            result.addListener({
                try {
                    if (result.get().resultCode != SessionResult.RESULT_SUCCESS) { invoke.reject("Could not configure Android queue"); return@addListener }
                    if (!args.startPlayback && controller.currentMediaItem?.mediaId != args.currentId) { invoke.reject("Playback changed during queue update"); return@addListener }
                    val sameQueue = !args.startPlayback && controller.mediaItemCount == mediaItems.size &&
                        controller.currentMediaItemIndex == start && mediaItems.indices.all {
                            val existing = controller.getMediaItemAt(it)
                            existing.mediaId == mediaItems[it].mediaId && existing.localConfiguration?.uri == mediaItems[it].localConfiguration?.uri
                        }
                    if (!sameQueue) {
                        val position = if (args.startPlayback) args.positionMs else controller.currentPosition.coerceAtLeast(0)
                        controller.setMediaItems(mediaItems, start, position)
                    }
                    if (controller.deviceInfo.playbackType == DeviceInfo.PLAYBACK_TYPE_LOCAL) controller.volume = args.volume
                    controller.shuffleModeEnabled = args.shuffle
                    controller.repeatMode = when (args.repeatMode) { "all" -> Player.REPEAT_MODE_ALL; "one" -> Player.REPEAT_MODE_ONE; else -> Player.REPEAT_MODE_OFF }
                    if (args.startPlayback || controller.playbackState == Player.STATE_IDLE) controller.prepare()
                    if (args.startPlayback) controller.play()
                    invoke.resolve(JSObject())
                } catch (_: Exception) { invoke.reject("Could not start Android playback queue") }
            }, ContextCompat.getMainExecutor(activity))
        }
    }
    @Command fun pause(invoke: Invoke) = withController(invoke) { it.pause(); invoke.resolve(JSObject()) }
    @Command fun resume(invoke: Invoke) = withController(invoke) { controller ->
        // A stopped player or an ExoPlayer error leaves the item idle; play() alone
        // does not prepare it again. Retrying should actually reload the source.
        if (controller.playbackState == Player.STATE_IDLE && controller.mediaItemCount > 0) controller.prepare()
        controller.play()
        invoke.resolve(JSObject())
    }
    @Command fun stop(invoke: Invoke) = withController(invoke) { it.stop(); it.clearMediaItems(); invoke.resolve(JSObject()) }
    @Command fun seek(invoke: Invoke) {
        val args = invoke.parseArgs(SeekArgs::class.java)
        withController(invoke) { it.seekTo(args.positionMs.coerceAtLeast(0)); invoke.resolve(JSObject()) }
    }
    @Command fun sleepTimer(invoke: Invoke) {
        val args = invoke.parseArgs(SleepArgs::class.java)
        if (args.durationMs < -1 || args.durationMs > 4 * 60 * 60 * 1000L) { invoke.reject("Invalid sleep timer"); return }
        withController(invoke) { controller ->
            val command = SessionCommand("app.islamiclib.playback.SLEEP_TIMER", Bundle.EMPTY)
            val result = controller.sendCustomCommand(command, Bundle().apply { putLong("durationMs", args.durationMs) })
            result.addListener({
                try {
                    val reply = result.get()
                    if (reply.resultCode != SessionResult.RESULT_SUCCESS) invoke.reject("Sleep timer unavailable")
                    else invoke.resolve(JSObject().apply { put("remainingMs", reply.extras.getLong("remainingMs")) })
                } catch (_: Exception) { invoke.reject("Sleep timer unavailable") }
            }, ContextCompat.getMainExecutor(activity))
        }
    }
    @Command fun openEqualizer(invoke: Invoke) = withController(invoke) { controller ->
        val result = controller.sendCustomCommand(SessionCommand("app.islamiclib.playback.EQUALIZER_SESSION", Bundle.EMPTY), Bundle.EMPTY)
        result.addListener({
            try {
                val reply = result.get()
                val sessionId = reply.extras.getInt("audioSessionId", 0)
                if (reply.resultCode != SessionResult.RESULT_SUCCESS || sessionId <= 0) { invoke.reject("Audio effects are unavailable for this recording"); return@addListener }
                val panel = Intent(AudioEffect.ACTION_DISPLAY_AUDIO_EFFECT_CONTROL_PANEL).apply {
                    putExtra(AudioEffect.EXTRA_AUDIO_SESSION, sessionId)
                    putExtra(AudioEffect.EXTRA_PACKAGE_NAME, activity.packageName)
                    putExtra(AudioEffect.EXTRA_CONTENT_TYPE, AudioEffect.CONTENT_TYPE_MUSIC)
                }
                activity.startActivity(panel)
                invoke.resolve(JSObject())
            } catch (_: Exception) { invoke.reject("No compatible equalizer is available on this device") }
        }, ContextCompat.getMainExecutor(activity))
    }
    // Android's Visualizer reads this app's playback session, not the microphone.
    // RECORD_AUDIO is nevertheless required by the OS, and is requested separately by the UI.
    @Command fun visualizerStart(invoke: Invoke) {
        if (ContextCompat.checkSelfPermission(activity, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) { invoke.reject("Audio visualization permission is required"); return }
        withController(invoke) { controller ->
            val result = controller.sendCustomCommand(SessionCommand("app.islamiclib.playback.EQUALIZER_SESSION", Bundle.EMPTY), Bundle.EMPTY)
            result.addListener({
                try {
                    val reply = result.get()
                    val sessionId = reply.extras.getInt("audioSessionId", 0)
                    if (reply.resultCode != SessionResult.RESULT_SUCCESS || sessionId <= 0) { invoke.reject("Playback visualization is unavailable"); return@addListener }
                    visualizer?.release(); visualizer = null
                    val effect = Visualizer(sessionId)
                    try {
                        effect.captureSize = Visualizer.getCaptureSizeRange()[0].coerceAtLeast(128)
                        effect.enabled = true
                        visualizer = effect
                    } catch (error: Exception) { effect.release(); throw error }
                    invoke.resolve(JSObject())
                } catch (_: Exception) { invoke.reject("This device cannot visualize this audio session") }
            }, ContextCompat.getMainExecutor(activity))
        }
    }
    @Command fun visualizerRead(invoke: Invoke) {
        try {
            val effect = visualizer ?: run { invoke.reject("Visualizer is not running"); return }
            val fft = ByteArray(effect.captureSize); val wave = ByteArray(effect.captureSize)
            if (effect.getFft(fft) != Visualizer.SUCCESS || effect.getWaveForm(wave) != Visualizer.SUCCESS) { invoke.reject("Could not read playback audio"); return }
            val frequencies = JSArray(); val waveform = JSArray()
            for (i in 0 until fft.size / 2) {
                val real = fft[i * 2].toInt(); val imaginary = fft[i * 2 + 1].toInt()
                frequencies.put((kotlin.math.sqrt((real * real + imaginary * imaginary).toDouble()) * 2.0).toInt().coerceIn(0, 255))
            }
            for (sample in wave) waveform.put(sample.toInt() and 0xff)
            invoke.resolve(JSObject().apply { put("frequency", frequencies); put("waveform", waveform) })
        } catch (_: Exception) { invoke.reject("Playback visualization is unavailable") }
    }
    @Command fun visualizerStop(invoke: Invoke) {
        try { visualizer?.release() } catch (_: Exception) { } finally { visualizer = null }
        invoke.resolve(JSObject())
    }
    @Command fun setEqualizer(invoke: Invoke) {
        val args = invoke.parseArgs(EqualizerArgs::class.java)
        if (args.bands.size != 5 || args.bands.any { it !in -12..12 }) { invoke.reject("Invalid equalizer settings"); return }
        withController(invoke) { controller ->
            val result = controller.sendCustomCommand(
                SessionCommand("app.islamiclib.playback.SET_EQUALIZER", Bundle.EMPTY),
                Bundle().apply { putIntArray("bands", args.bands.toIntArray()); putBoolean("enabled", args.enabled) }
            )
            result.addListener({
                try {
                    if (result.get().resultCode == SessionResult.RESULT_SUCCESS) invoke.resolve(JSObject())
                    else invoke.reject("The Android equalizer is unavailable for this output")
                } catch (_: Exception) { invoke.reject("The Android equalizer is unavailable for this output") }
            }, ContextCompat.getMainExecutor(activity))
        }
    }
    @Command fun setPlaybackSpeed(invoke: Invoke) {
        val args = invoke.parseArgs(SpeedArgs::class.java)
        if (!args.speed.isFinite() || args.speed !in 0.25f..2f) { invoke.reject("Invalid playback speed"); return }
        withController(invoke) { controller -> controller.setPlaybackSpeed(args.speed); invoke.resolve(JSObject()) }
    }
    @Command fun setVolume(invoke: Invoke) {
        val args = invoke.parseArgs(VolumeArgs::class.java)
        if (args.volume !in 0..100) { invoke.reject("Invalid playback volume"); return }
        withController(invoke) { controller ->
            if (controller.deviceInfo.playbackType == DeviceInfo.PLAYBACK_TYPE_REMOTE) { invoke.reject("Change Cast volume with the Android volume buttons"); return@withController }
            val result = controller.sendCustomCommand(SessionCommand("app.islamiclib.playback.QUEUE_OPTIONS", Bundle.EMPTY), Bundle().apply { putInt("crossfadeSeconds", -1); putFloat("baseVolume", args.volume / 100f) })
            result.addListener({
                try {
                    if (result.get().resultCode != SessionResult.RESULT_SUCCESS) { invoke.reject("Could not change Android playback volume"); return@addListener }
                    if (controller.deviceInfo.playbackType == DeviceInfo.PLAYBACK_TYPE_LOCAL) controller.volume = args.volume / 100f
                    invoke.resolve(JSObject())
                } catch (_: Exception) { invoke.reject("Could not change Android playback volume") }
            }, ContextCompat.getMainExecutor(activity))
        }
    }
    @Command fun openCastPicker(invoke: Invoke) {
        activity.runOnUiThread {
            try {
                val castContext = CastContext.getSharedInstance(activity)
                // MediaRouter dialogs require an AppCompat theme; Tauri's activity need not have one.
                val dialogContext = androidx.appcompat.view.ContextThemeWrapper(activity, androidx.appcompat.R.style.Theme_AppCompat_DayNight_Dialog_Alert)
                if (castContext.sessionManager.currentCastSession != null) {
                    MediaRouteControllerDialog(dialogContext).apply {
                        setTitle("Casting")
                        show()
                    }
                } else {
                    val selector = castContext.mergedSelector ?: throw IllegalStateException("Cast routes unavailable")
                    MediaRouteChooserDialog(dialogContext).apply {
                        setRouteSelector(selector)
                        setTitle("Cast to device")
                        show()
                    }
                }
                invoke.resolve(JSObject())
            } catch (error: Exception) {
                Log.e("IslamicLibPlayback", "Could not open Cast picker", error)
                invoke.reject("Google Cast is unavailable on this device")
            }
        }
    }
    @Command fun openOutputPicker(invoke: Invoke) {
        if (Build.VERSION.SDK_INT < 34) { invoke.reject("The Android output picker is available on Android 14 and later. Use Cast or the system media controls on this device."); return }
        activity.runOnUiThread {
            try {
                if (MediaRouter2.getInstance(activity).showSystemOutputSwitcher()) invoke.resolve(JSObject())
                else invoke.reject("Android could not open the output picker while the app is in the background")
            } catch (_: Exception) { invoke.reject("Android output selection is unavailable") }
        }
    }
    @Command fun openExternalUrl(invoke: Invoke) {
        val args = invoke.parseArgs(ExternalUrlArgs::class.java)
        val uri = try { Uri.parse(args.url) } catch (_: Exception) { null }
        if (uri == null || uri.scheme != "https" || uri.host?.lowercase() != "islamiclib.vercel.app" || uri.userInfo != null || (uri.port != -1 && uri.port != 443)) { invoke.reject("Unsupported link"); return }
        try { activity.startActivity(Intent(Intent.ACTION_VIEW, uri)); invoke.resolve(JSObject()) }
        catch (_: Exception) { invoke.reject("Could not open this link") }
    }
    @Command fun openUpdateReleasePage(invoke: Invoke) {
        try {
            activity.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://github.com/ShariqYT/islamic_lib/releases/latest")))
            invoke.resolve(JSObject())
        } catch (_: Exception) { invoke.reject("Could not open the GitHub releases page") }
    }

    @Command fun downloadAndroidUpdate(invoke: Invoke) {
        val args = invoke.parseArgs(AndroidUpdateArgs::class.java)
        if (!validUpdateMetadata(args.version, args.digest, args.size) || !validUpdateUrl(args.url, args.version)) { invoke.reject("Untrusted Android update metadata"); return }
        val cancellation = AtomicBoolean(false)
        synchronized(updateLock) {
            if (updateRunning) { invoke.reject("An Android update download is already running"); return }
            updateRunning = true
            activeUpdateCancellation = cancellation
        }
        updateWorker.execute {
            val destination = updateFile(args.version)
            val partial = destination?.let { File(it.parentFile, it.name + ".partial") }
            try {
                if (destination == null || partial == null) throw IOException("Android update storage is unavailable")
                if (destination.isFile && destination.length() == args.size && sha256(destination) == args.digest.substringAfter(':').lowercase()) {
                    invoke.resolve(JSObject().apply { put("alreadyDownloaded", true) })
                    return@execute
                }
                partial.delete()
                synchronized(updateLock) { activeUpdatePartial = partial }
                val connection = openGithubUpdateConnection(args.url, cancellation)
                synchronized(updateLock) { activeUpdateConnection = connection }
                val responseSize = connection.contentLengthLong
                if (responseSize >= 0 && responseSize != args.size) throw IOException("The APK size did not match the release metadata")
                var total = 0L
                var lastProgressAt = 0L
                val digest = MessageDigest.getInstance("SHA-256")
                connection.inputStream.use { input ->
                    FileOutputStream(partial).use { output ->
                        val buffer = ByteArray(64 * 1024)
                        while (true) {
                            if (cancellation.get() || Thread.currentThread().isInterrupted) throw IOException("Download cancelled")
                            val count = input.read(buffer)
                            if (count < 0) break
                            total += count
                            if (total > args.size) throw IOException("The APK exceeded its expected release size")
                            digest.update(buffer, 0, count)
                            output.write(buffer, 0, count)
                            val now = System.currentTimeMillis()
                            if (now - lastProgressAt >= 180 || total == args.size) {
                                lastProgressAt = now
                                emitUpdateProgress(total, args.size)
                            }
                        }
                        output.fd.sync()
                    }
                }
                if (cancellation.get()) throw IOException("Download cancelled")
                if (total != args.size) throw IOException("The downloaded APK was incomplete")
                val actualDigest = digest.digest().joinToString("") { byte -> "%02x".format(byte.toInt() and 0xff) }
                if (!MessageDigest.isEqual(actualDigest.toByteArray(), args.digest.substringAfter(':').lowercase().toByteArray())) throw IOException("The APK checksum did not match the GitHub release")
                destination.delete()
                if (!partial.renameTo(destination)) throw IOException("Could not save the verified update")
                emitUpdateProgress(args.size, args.size)
                invoke.resolve(JSObject().apply { put("verified", true) })
            } catch (error: Exception) {
                partial?.delete()
                if (cancellation.get()) invoke.resolve(JSObject().apply { put("cancelled", true) })
                else invoke.reject(error.message ?: "Could not download the Android update")
            } finally {
                synchronized(updateLock) {
                    activeUpdateConnection?.disconnect()
                    activeUpdateConnection = null
                    activeUpdatePartial = null
                    activeUpdateCancellation = null
                    updateRunning = false
                }
            }
        }
    }

    @Command fun cancelAndroidUpdate(invoke: Invoke) {
        synchronized(updateLock) {
            activeUpdateCancellation?.set(true)
            activeUpdateConnection?.disconnect()
            activeUpdatePartial?.delete()
        }
        invoke.resolve(JSObject())
    }

    @Command fun installAndroidUpdate(invoke: Invoke) {
        val args = invoke.parseArgs(AndroidUpdateInstallArgs::class.java)
        if (!validUpdateMetadata(args.version, args.digest, args.size)) { invoke.reject("Invalid Android update metadata"); return }
        val file = updateFile(args.version)
        if (file == null || !file.isFile || file.length() != args.size || sha256(file) != args.digest.substringAfter(':').lowercase()) { invoke.reject("Download and verify the update before installing it"); return }
        activity.runOnUiThread {
            try {
                if (Build.VERSION.SDK_INT >= 26 && !activity.packageManager.canRequestPackageInstalls()) {
                    val settingsIntent = Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:${activity.packageName}"))
                    activity.startActivity(settingsIntent)
                    invoke.resolve(JSObject().apply { put("permissionRequired", true) })
                    return@runOnUiThread
                }
                val uri = FileProvider.getUriForFile(activity, "${activity.packageName}.playback.updates", file)
                val installIntent = Intent(Intent.ACTION_VIEW).apply {
                    setDataAndType(uri, "application/vnd.android.package-archive")
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    clipData = ClipData.newUri(activity.contentResolver, "IslamicLib update", uri)
                }
                activity.startActivity(installIntent)
                invoke.resolve(JSObject().apply { put("installerOpened", true) })
            } catch (_: Exception) { invoke.reject("Could not open Android’s package installer") }
        }
    }

    private fun validUpdateMetadata(version: String, digest: String, size: Long): Boolean =
        Regex("^\\d+\\.\\d+\\.\\d+$").matches(version) && Regex("(?i)^sha256:[a-f0-9]{64}$").matches(digest) && size in 1..(250L * 1024 * 1024)

    private fun validUpdateUrl(raw: String, version: String): Boolean {
        if (raw.length > 2048) return false
        val uri = try { Uri.parse(raw) } catch (_: Exception) { return false }
        val prefix = "/ShariqYT/islamic_lib/releases/download/v$version/"
        return uri.scheme == "https" && uri.host == "github.com" && uri.userInfo == null && (uri.port == -1 || uri.port == 443) && uri.query == null && uri.fragment == null && (uri.path == "${prefix}IslamicLib-Tauri-Android-latest.apk" || uri.path == "${prefix}IslamicLib-Tauri-Android-v$version-arm64.apk")
    }

    private fun updateFile(version: String): File? {
        if (!Regex("^\\d+\\.\\d+\\.\\d+$").matches(version)) return null
        return try {
            val directory = File(activity.cacheDir, "updates").canonicalFile
            if (!directory.exists() && !directory.mkdirs()) return null
            File(directory, "IslamicLib-Tauri-Android-v$version.apk").canonicalFile.takeIf { it.parentFile == directory }
        } catch (_: Exception) { null }
    }

    private fun sha256(file: File): String {
        val digest = MessageDigest.getInstance("SHA-256")
        file.inputStream().use { input ->
            val buffer = ByteArray(64 * 1024)
            while (true) { val count = input.read(buffer); if (count < 0) break; digest.update(buffer, 0, count) }
        }
        return digest.digest().joinToString("") { byte -> "%02x".format(byte.toInt() and 0xff) }
    }

    private fun openGithubUpdateConnection(raw: String, cancellation: AtomicBoolean): HttpsURLConnection {
        var current = URL(raw)
        repeat(6) {
            if (cancellation.get()) throw IOException("Download cancelled")
            val host = current.host.lowercase()
            if (current.protocol != "https" || (host != "github.com" && !host.endsWith(".githubusercontent.com")) || current.userInfo != null || (current.port != -1 && current.port != 443)) throw IOException("The APK download redirected to an untrusted host")
            val connection = current.openConnection() as? HttpsURLConnection ?: throw IOException("Secure APK download is unavailable")
            connection.instanceFollowRedirects = false
            connection.connectTimeout = 20_000
            connection.readTimeout = 30_000
            connection.requestMethod = "GET"
            connection.setRequestProperty("Accept", "application/octet-stream")
            synchronized(updateLock) { activeUpdateConnection = connection }
            val status = connection.responseCode
            if (status == 200) return connection
            if (status in setOf(301, 302, 303, 307, 308)) {
                val location = connection.getHeaderField("Location") ?: throw IOException("GitHub returned an invalid APK redirect")
                connection.disconnect()
                current = URL(current, location)
            } else {
                connection.disconnect()
                throw IOException("GitHub could not download this Android release (HTTP $status)")
            }
        }
        throw IOException("The APK download redirected too many times")
    }

    private fun emitUpdateProgress(downloaded: Long, total: Long) {
        updateHandler.post { trigger("update-download-progress", JSObject().apply { put("downloaded", downloaded); put("total", total) }) }
    }
    @Command fun enterPictureInPicture(invoke: Invoke) {
        if (Build.VERSION.SDK_INT < 26) { invoke.reject("Picture-in-picture requires Android 8 or later"); return }
        try {
            activity.enterPictureInPictureMode(PictureInPictureParams.Builder().setAspectRatio(Rational(16, 9)).build())
            invoke.resolve(JSObject())
        } catch (_: Exception) { invoke.reject("Android could not open picture-in-picture") }
    }
    @Command fun status(invoke: Invoke) = withController(invoke) {
        val result = JSObject()
        result.put("playing", it.isPlaying)
        result.put("positionMs", it.currentPosition)
        result.put("durationMs", it.duration.coerceAtLeast(0))
        result.put("remote", it.deviceInfo.playbackType == DeviceInfo.PLAYBACK_TYPE_REMOTE)
        result.put("mediaId", it.currentMediaItem?.mediaId ?: "")
        result.put("mediaItemIndex", it.currentMediaItemIndex)
        result.put("title", it.currentMediaItem?.mediaMetadata?.title?.toString() ?: "")
        result.put("artist", it.currentMediaItem?.mediaMetadata?.artist?.toString() ?: "")
        result.put("artworkUri", it.currentMediaItem?.mediaMetadata?.artworkUri?.toString() ?: "")
        result.put("uri", it.currentMediaItem?.localConfiguration?.uri?.toString() ?: "")
        invoke.resolve(result)
    }

    @Command fun openAppSettings(invoke: Invoke) {
        try {
            activity.startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", activity.packageName, null)))
            invoke.resolve(JSObject())
        } catch (_: Exception) { invoke.reject("Could not open Android app settings") }
    }

    @Suppress("DEPRECATION")
    @Command fun getDeviceLocation(invoke: Invoke) {
        if (ContextCompat.checkSelfPermission(activity, Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
            invoke.reject("Location permission is not granted"); return
        }
        val manager = activity.getSystemService(Context.LOCATION_SERVICE) as LocationManager
        val done = AtomicBoolean(false)
        val handler = Handler(Looper.getMainLooper())
        var listener: LocationListener? = null
        val finish: (Location?) -> Unit = { location ->
            if (done.compareAndSet(false, true)) {
                listener?.let { runCatching { manager.removeUpdates(it) } }
                if (location == null) invoke.reject("Could not get a current location. Check Android location services.")
                else invoke.resolve(JSObject().apply { put("latitude", location.latitude); put("longitude", location.longitude); put("accuracy", location.accuracy.toDouble()) })
            }
        }
        activity.runOnUiThread {
            try {
                if (!manager.isProviderEnabled(LocationManager.NETWORK_PROVIDER)) { finish(null); return@runOnUiThread }
                val last = manager.getLastKnownLocation(LocationManager.NETWORK_PROVIDER)
                if (last != null && System.currentTimeMillis() - last.time in 0L..60_000L) { finish(last); return@runOnUiThread }
                val currentListener = object : LocationListener {
                    override fun onLocationChanged(location: Location) { finish(location) }
                    override fun onProviderEnabled(provider: String) {}
                    override fun onProviderDisabled(provider: String) { finish(null) }
                    @Deprecated("Deprecated in Android") override fun onStatusChanged(provider: String?, status: Int, extras: Bundle?) {}
                }
                listener = currentListener
                manager.requestSingleUpdate(LocationManager.NETWORK_PROVIDER, currentListener, Looper.getMainLooper())
                handler.postDelayed({ finish(null) }, 15_000)
            } catch (_: Exception) { finish(null) }
        }
    }

    @Command fun chooseMusicFolder(invoke: Invoke) {
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT_TREE).apply {
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION or Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION)
            putExtra("android.content.extra.SHOW_ADVANCED", true)
        }
        startActivityForResult(invoke, intent, "onMusicFolderChosen")
    }

    @ActivityCallback
    private fun onMusicFolderChosen(invoke: Invoke, result: ActivityResult) {
        if (result.resultCode != Activity.RESULT_OK) { invoke.resolve(JSObject().apply { put("cancelled", true) }); return }
        val uri = result.data?.data ?: run { invoke.reject("No folder was selected"); return }
        try {
            val flags = result.data?.flags ?: 0
            activity.contentResolver.takePersistableUriPermission(uri, flags and (Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION))
            val roots = libraryPrefs.getStringSet("trees", emptySet())!!.toMutableSet()
            roots.add(uri.toString())
            libraryPrefs.edit().putStringSet("trees", roots).apply()
            val name = DocumentFile.fromTreeUri(activity, uri)?.name ?: "Music folder"
            invoke.resolve(JSObject().apply { put("cancelled", false); put("uri", uri.toString()); put("name", name) })
        } catch (_: Exception) { invoke.reject("Android could not retain access to that folder") }
    }

    @Command fun chooseAudioFiles(invoke: Invoke) {
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "*/*"
            putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("audio/*", "text/plain", "application/x-subrip"))
            putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION)
        }
        startActivityForResult(invoke, intent, "onAudioFilesChosen")
    }

    @ActivityCallback
    private fun onAudioFilesChosen(invoke: Invoke, result: ActivityResult) {
        if (result.resultCode != Activity.RESULT_OK) { invoke.resolve(JSObject().apply { put("cancelled", true) }); return }
        val data = result.data ?: run { invoke.reject("No audio files were selected"); return }
        val selected = LinkedHashSet<String>()
        data.data?.let { selected.add(it.toString()) }
        data.clipData?.let { clip -> for (index in 0 until clip.itemCount) clip.getItemAt(index).uri?.let { selected.add(it.toString()) } }
        try {
            for (raw in selected) {
                val uri = Uri.parse(raw)
                activity.contentResolver.takePersistableUriPermission(uri, data.flags and (Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION))
            }
            val files = libraryPrefs.getStringSet("files", emptySet())!!.toMutableSet()
            files.addAll(selected)
            libraryPrefs.edit().putStringSet("files", files).apply()
            invoke.resolve(JSObject().apply { put("cancelled", false); put("count", selected.size) })
        } catch (_: Exception) { invoke.reject("Android could not retain access to the selected audio") }
    }

    @Command fun removeMusicFolder(invoke: Invoke) {
        val args = invoke.parseArgs(FolderArgs::class.java)
        val uri = Uri.parse(args.uri)
        val roots = libraryPrefs.getStringSet("trees", emptySet())!!.toMutableSet()
        if (!roots.remove(uri.toString())) { invoke.reject("Folder is not in your library"); return }
        libraryPrefs.edit().putStringSet("trees", roots).apply()
        runCatching { activity.contentResolver.releasePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION) }
        invoke.resolve(JSObject())
    }

    @Command fun setMusicItemExcluded(invoke: Invoke) {
        val args = invoke.parseArgs(ExcludedAudioArgs::class.java)
        if (!args.uri.startsWith("content://") || args.uri.length > 2048) { invoke.reject("Invalid audio source"); return }
        val excluded = libraryPrefs.getStringSet("excluded", emptySet())!!.toMutableSet()
        if (args.excluded) excluded.add(args.uri) else excluded.remove(args.uri)
        libraryPrefs.edit().putStringSet("excluded", excluded).apply()
        invoke.resolve(JSObject())
    }

    @Command fun scanMusicFolders(invoke: Invoke) {
        libraryWorker.execute {
            try { invoke.resolve(JSObject().apply { put("items", scanLibrary()) }) }
            catch (_: Exception) { invoke.reject("Could not scan selected music folders") }
        }
    }

    @Command fun saveCredentials(invoke: Invoke) {
        val args = invoke.parseArgs(CredentialsArgs::class.java)
        if (args.email.length !in 3..320 || args.password.isEmpty() || args.password.length > 1024) { invoke.reject("Invalid account credentials"); return }
        try {
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.ENCRYPT_MODE, vaultKey())
            val plain = JSONObject().put("email", args.email).put("password", args.password).toString().toByteArray(Charsets.UTF_8)
            val encrypted = cipher.doFinal(plain)
            val packed = cipher.iv + encrypted
            vaultPrefs.edit().putString("login", Base64.encodeToString(packed, Base64.NO_WRAP)).apply()
            invoke.resolve(JSObject())
        } catch (_: Exception) { invoke.reject("Android secure storage is unavailable") }
    }

    @Command fun loadCredentials(invoke: Invoke) {
        val packed = vaultPrefs.getString("login", null)
        if (packed.isNullOrBlank()) { invoke.resolve(JSObject().apply { put("saved", false) }); return }
        try {
            val bytes = Base64.decode(packed, Base64.NO_WRAP)
            if (bytes.size < 29) throw IllegalArgumentException("Invalid secure data")
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.DECRYPT_MODE, vaultKey(), GCMParameterSpec(128, bytes.copyOfRange(0, 12)))
            val decoded = JSONObject(String(cipher.doFinal(bytes.copyOfRange(12, bytes.size)), Charsets.UTF_8))
            invoke.resolve(JSObject().apply { put("saved", true); put("email", decoded.optString("email")); put("password", decoded.optString("password")) })
        } catch (_: Exception) {
            vaultPrefs.edit().remove("login").apply()
            invoke.resolve(JSObject().apply { put("saved", false) })
        }
    }

    @Command fun clearCredentials(invoke: Invoke) {
        vaultPrefs.edit().remove("login").apply()
        invoke.resolve(JSObject())
    }

    private fun vaultKey(): SecretKey {
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (store.getKey("islamiclib.account.aes.v1", null) as? SecretKey)?.let { return it }
        val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
        generator.init(KeyGenParameterSpec.Builder("islamiclib.account.aes.v1", KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setRandomizedEncryptionRequired(true).build())
        return generator.generateKey()
    }

    private fun scanLibrary(): JSArray {
        val sources = LinkedHashMap<String, DocumentFile>()
        val sourceParents = HashMap<String, String>()
        val sidecarsByParent = HashMap<String, MutableList<DocumentFile>>()
        val directories = ArrayList<DocumentFile>()
        val roots = libraryPrefs.getStringSet("trees", emptySet()).orEmpty()
        val selectedFiles = libraryPrefs.getStringSet("files", emptySet()).orEmpty()
        val excluded = libraryPrefs.getStringSet("excluded", emptySet()).orEmpty()
        roots.forEach { raw -> DocumentFile.fromTreeUri(activity, Uri.parse(raw))?.let(directories::add) }
        var visited = 0
        while (directories.isNotEmpty() && visited < 20_000) {
            val directory = directories.removeAt(directories.lastIndex)
            visited++
            val children = runCatching { directory.listFiles() }.getOrDefault(emptyArray())
            for (child in children) {
                if (child.isDirectory) { if (directories.size < 20_000) directories.add(child); continue }
                if (!child.isFile) continue
                val name = child.name ?: continue
                val parent = directory.uri.toString()
                if (isAudio(name, child.type)) {
                    val raw = child.uri.toString()
                    sources[raw] = child
                    sourceParents[raw] = parent
                } else if (name.substringAfterLast('.', "").lowercase() in setOf("lrc", "txt")) {
                    sidecarsByParent.getOrPut(parent) { ArrayList() }.add(child)
                }
            }
        }
        val selectedSidecars = ArrayList<DocumentFile>()
        selectedFiles.forEach { raw -> runCatching { DocumentFile.fromSingleUri(activity, Uri.parse(raw)) }.getOrNull()?.let { file ->
            if (!file.isFile) return@let
            val name = file.name ?: return@let
            if (isAudio(name, file.type)) sources[raw] = file
            else if (name.substringAfterLast('.', "").lowercase() in setOf("lrc", "txt")) selectedSidecars.add(file)
        } }

        val artworkDir = File(activity.filesDir, "recording-artwork").apply { mkdirs() }
        val mediaDir = File(activity.filesDir, "recordings").apply { mkdirs() }
        val fingerprints = libraryPrefs.getStringSet("fingerprints", emptySet()).orEmpty().toMutableSet()
        val results = JSArray()
        for ((rawUri, document) in sources) {
            if (rawUri in excluded) continue
            val name = document.name ?: continue
            val sourceParent = sourceParents[rawUri] ?: document.parentFile?.uri?.toString().orEmpty()
            val id = "device-" + sha256(rawUri).take(32)
            val size = document.length().coerceAtLeast(0)
            val modified = document.lastModified().coerceAtLeast(0)
            val ext = name.substringAfterLast('.', "mp3").lowercase().filter { it.isLetterOrDigit() }.take(8).ifBlank { "mp3" }
            val destination = File(mediaDir, "$id.$ext")
            val fingerprint = "$id:$size:$modified"
            if (!destination.isFile || !fingerprints.contains(fingerprint)) {
                val temp = File(mediaDir, "$id.$ext.partial")
                try {
                    activity.contentResolver.openInputStream(document.uri)?.use { input ->
                        temp.outputStream().use { output ->
                            val buffer = ByteArray(64 * 1024); var total = 0L
                            while (true) { val read = input.read(buffer); if (read < 0) break; total += read; if (total > 512L * 1024 * 1024) throw IllegalArgumentException("Audio file is too large"); output.write(buffer, 0, read) }
                        }
                    } ?: continue
                    if (!temp.renameTo(destination)) throw IllegalStateException("Could not finish media copy")
                    fingerprints.removeAll { it.startsWith("$id:") }; fingerprints.add(fingerprint)
                } catch (_: Exception) { temp.delete(); continue }
            }
            val retriever = MediaMetadataRetriever()
            var title = name.substringBeforeLast('.', name).take(200)
            var artist = "Unknown artist"
            var album = ""
            var duration = 0L
            var artworkPath: String? = null
            try {
                retriever.setDataSource(destination.absolutePath)
                title = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_TITLE)?.take(200)?.ifBlank { title } ?: title
                artist = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_ARTIST)?.take(200)?.ifBlank { artist } ?: artist
                album = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_ALBUM)?.take(200) ?: ""
                duration = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLongOrNull() ?: 0L
                val picture = retriever.embeddedPicture
                if (picture != null && picture.size <= 4 * 1024 * 1024) {
                    val suffix = when { picture.size > 12 && picture.copyOfRange(0, 4).contentEquals(byteArrayOf(0x52,0x49,0x46,0x46)) -> "webp"; picture.size > 8 && picture.copyOfRange(0, 8).contentEquals(byteArrayOf(0x89.toByte(),0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a)) -> "png"; else -> "jpg" }
                    val art = File(artworkDir, "$id.$suffix")
                    if (!art.exists()) art.writeBytes(picture)
                    artworkPath = art.absolutePath
                }
            } catch (_: Exception) { } finally { runCatching { retriever.release() } }
            val sidecars = sidecarsByParent[sourceParent].orEmpty()
            val selectedSiblings = selectedSidecars.filter { it.parentFile?.uri?.toString() == sourceParent }
            val stem = name.substringBeforeLast('.', name).lowercase()
            var lyrics = ""
            if (lyrics.isBlank()) {
                val sidecar = sidecars.firstOrNull { candidate -> candidate.name?.let { it.substringBeforeLast('.', it).equals(stem, true) && it.substringAfterLast('.', "").lowercase() in setOf("lrc", "txt") } == true }
                    ?: selectedSiblings.firstOrNull { candidate -> candidate.name?.let { it.substringBeforeLast('.', it).equals(stem, true) && it.substringAfterLast('.', "").lowercase() in setOf("lrc", "txt") } == true }
                    ?: selectedSidecars.firstOrNull { candidate -> candidate.name?.let { it.substringBeforeLast('.', it).equals(stem, true) && it.substringAfterLast('.', "").lowercase() in setOf("lrc", "txt") } == true }
                if (sidecar != null && sidecar.length() in 1..1_000_000) lyrics = runCatching { activity.contentResolver.openInputStream(sidecar.uri)?.bufferedReader()?.use { it.readText().take(1_000_000) } ?: "" }.getOrDefault("")
            }
            results.put(JSONObject().apply {
                put("id", id); put("name", name); put("title", title); put("artist", artist); put("album", album)
                put("size", destination.length()); put("duration", duration); put("path", destination.absolutePath)
                put("artworkPath", artworkPath ?: JSONObject.NULL); put("lyrics", lyrics); put("sourceUri", rawUri)
                put("addedAt", modified); put("folder", document.parentFile?.name ?: "Selected audio")
            })
        }
        libraryPrefs.edit().putStringSet("fingerprints", fingerprints).apply()
        return results
    }

    private fun isAudio(name: String, mime: String?): Boolean = mime?.startsWith("audio/") == true || name.substringAfterLast('.', "").lowercase() in setOf("mp3", "m4a", "aac", "ogg", "opus", "wav", "flac", "wma", "aiff", "aif", "ape")
    private fun sha256(value: String): String = MessageDigest.getInstance("SHA-256").digest(value.toByteArray()).joinToString("") { "%02x".format(it) }
}

@InvokeArg
class FolderArgs { var uri: String = "" }

@InvokeArg
class CredentialsArgs { var email: String = ""; var password: String = "" }
