package app.islamiclib.playback

import android.app.Activity
import android.content.ComponentName
import android.net.Uri
import androidx.core.content.ContextCompat
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.session.MediaController
import androidx.media3.session.SessionToken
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
}
@InvokeArg
class SeekArgs { var positionMs: Long = 0 }

@TauriPlugin
class PlaybackPlugin(private val activity: Activity) : Plugin(activity) {
    private var future: ListenableFuture<MediaController>? = null

    private fun withController(invoke: Invoke, action: (MediaController) -> Unit) {
        activity.runOnUiThread {
            try {
                val current = future ?: MediaController.Builder(
                    activity, SessionToken(activity, ComponentName(activity, PlaybackService::class.java))
                ).buildAsync().also { future = it }
                current.addListener({
                    try { action(current.get()) }
                    catch (_: Exception) { future = null; invoke.reject("Playback service unavailable") }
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
            val root = File(activity.filesDir, "downloads").canonicalFile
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
            val item = MediaItem.Builder().setUri(uri).setMediaMetadata(metadata).build()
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
    @Command fun status(invoke: Invoke) = withController(invoke) {
        val result = JSObject()
        result.put("playing", it.isPlaying)
        result.put("positionMs", it.currentPosition)
        result.put("durationMs", it.duration.coerceAtLeast(0))
        invoke.resolve(result)
    }
}
