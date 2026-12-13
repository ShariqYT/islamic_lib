package app.islamiclib.playback

import android.app.Activity
import android.content.ComponentName
import android.content.Intent
import android.media.audiofx.AudioEffect
import android.net.Uri
import android.os.Bundle
import androidx.core.content.ContextCompat
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.Player
import androidx.media3.common.PlaybackException
import androidx.media3.session.MediaController
import androidx.media3.session.SessionToken
import androidx.media3.session.SessionCommand
import androidx.media3.session.SessionResult
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin
import com.google.common.util.concurrent.ListenableFuture
import java.io.File

@InvokeArg
class PlayArgs {
    var uri: String = ""
    var title: String = ""
    var artist: String = ""
    var playbackId: String = ""
}
@InvokeArg
class SeekArgs { var positionMs: Long = 0 }
@InvokeArg
class SleepArgs { var durationMs: Long = -1 }

@TauriPlugin
class PlaybackPlugin(private val activity: Activity) : Plugin(activity) {
    private var future: ListenableFuture<MediaController>? = null
    private var observed: MediaController? = null
    private val listener = object : Player.Listener {
        override fun onIsPlayingChanged(isPlaying: Boolean) {
            val event = JSObject()
            event.put("playing", isPlaying)
            event.put("id", observed?.currentMediaItem?.mediaId ?: "")
            trigger("playback-state", event)
        }
        override fun onPlaybackStateChanged(playbackState: Int) {
            val event = JSObject()
            event.put("id", observed?.currentMediaItem?.mediaId ?: "")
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
            val event = JSObject()
            event.put("id", observed?.currentMediaItem?.mediaId ?: "")
            event.put("state", "error")
            event.put("message", "Audio could not be played.")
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
            val root = File(activity.dataDir, "downloads").canonicalFile
            if (candidate.parentFile == root && candidate.isFile) return Uri.fromFile(candidate)
        }
        return null
    }

    @Command
    fun play(invoke: Invoke) {
        val args = invoke.parseArgs(PlayArgs::class.java)
        val uri = allowedUri(args.uri) ?: run { invoke.reject("Unsupported playback source"); return }
        withController(invoke) { controller ->
            val metadata = MediaMetadata.Builder().setTitle(args.title.take(300)).setArtist(args.artist.take(300)).build()
            val item = MediaItem.Builder().setMediaId(args.playbackId.take(100)).setUri(uri).setMediaMetadata(metadata).build()
            controller.setMediaItem(item)
            controller.prepare()
            controller.play()
            invoke.resolve(JSObject())
        }
    }
    @Command fun pause(invoke: Invoke) = withController(invoke) { it.pause(); invoke.resolve(JSObject()) }
    @Command fun resume(invoke: Invoke) = withController(invoke) { it.play(); invoke.resolve(JSObject()) }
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
    @Command fun status(invoke: Invoke) = withController(invoke) {
        val result = JSObject()
        result.put("playing", it.isPlaying)
        result.put("positionMs", it.currentPosition)
        result.put("durationMs", it.duration.coerceAtLeast(0))
        invoke.resolve(result)
    }
}
