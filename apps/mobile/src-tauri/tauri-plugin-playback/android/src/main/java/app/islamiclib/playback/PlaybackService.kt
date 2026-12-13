package app.islamiclib.playback

import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import androidx.media3.session.SessionCommand
import androidx.media3.session.SessionResult
import com.google.common.util.concurrent.Futures
import com.google.common.util.concurrent.ListenableFuture
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.session.MediaSession
import androidx.media3.session.MediaSessionService

class PlaybackService : MediaSessionService() {
    private var session: MediaSession? = null
    private val handler = Handler(Looper.getMainLooper())
    private var sleepDeadline = 0L
    private var sleepTask: Runnable? = null
    private val equalizerCommand = SessionCommand("app.islamiclib.playback.EQUALIZER_SESSION", Bundle.EMPTY)
    private val sleepCommand = SessionCommand("app.islamiclib.playback.SLEEP_TIMER", Bundle.EMPTY)
    private val callback = object : MediaSession.Callback {
        override fun onConnect(session: MediaSession, controller: MediaSession.ControllerInfo): MediaSession.ConnectionResult {
            val result = super.onConnect(session, controller)
            if (controller.packageName != packageName) return result
            return MediaSession.ConnectionResult.accept(result.availableSessionCommands.buildUpon().add(sleepCommand).add(equalizerCommand).build(), result.availablePlayerCommands)
        }
        @androidx.annotation.OptIn(androidx.media3.common.util.UnstableApi::class)
        override fun onCustomCommand(session: MediaSession, controller: MediaSession.ControllerInfo, command: SessionCommand, args: Bundle): ListenableFuture<SessionResult> {
            if (controller.packageName != packageName) return Futures.immediateFuture(SessionResult(SessionResult.RESULT_ERROR_NOT_SUPPORTED))
            if (command.customAction == equalizerCommand.customAction) {
                val id = (session.player as? ExoPlayer)?.audioSessionId ?: C.AUDIO_SESSION_ID_UNSET
                if (id == C.AUDIO_SESSION_ID_UNSET || id == 0) return Futures.immediateFuture(SessionResult(SessionResult.RESULT_ERROR_NOT_SUPPORTED))
                return Futures.immediateFuture(SessionResult(SessionResult.RESULT_SUCCESS, Bundle().apply { putInt("audioSessionId", id) }))
            }
            if (command.customAction != sleepCommand.customAction) return Futures.immediateFuture(SessionResult(SessionResult.RESULT_ERROR_NOT_SUPPORTED))
            val duration = args.getLong("durationMs", -1)
            if (duration < -1 || duration > 4 * 60 * 60 * 1000L) return Futures.immediateFuture(SessionResult(SessionResult.RESULT_ERROR_BAD_VALUE))
            if (duration >= 0) {
                sleepTask?.let { handler.removeCallbacks(it) }
                sleepTask = null
                sleepDeadline = if (duration > 0) SystemClock.elapsedRealtime() + duration else 0L
                if (duration > 0) {
                    val task = Runnable { sleepDeadline = 0; sleepTask = null; session.player.pause() }
                    sleepTask = task
                    handler.postDelayed(task, duration)
                }
            }
            val extras = Bundle().apply { putLong("remainingMs", (sleepDeadline - SystemClock.elapsedRealtime()).coerceAtLeast(0)) }
            return Futures.immediateFuture(SessionResult(SessionResult.RESULT_SUCCESS, extras))
        }
    }

    override fun onCreate() {
        super.onCreate()
        val audioAttributes = AudioAttributes.Builder()
            .setUsage(C.USAGE_MEDIA)
            .setContentType(C.AUDIO_CONTENT_TYPE_MUSIC)
            .build()
        val player = ExoPlayer.Builder(this)
            .setAudioAttributes(audioAttributes, true)
            .setHandleAudioBecomingNoisy(true)
            .build()
        session = MediaSession.Builder(this, player).setCallback(callback).build()
    }

    override fun onGetSession(controllerInfo: MediaSession.ControllerInfo): MediaSession? {
        // Permit system media controls and this app, but reject unknown apps.
        return if (controllerInfo.isTrusted || controllerInfo.packageName == packageName) session else null
    }

    override fun onDestroy() {
        sleepTask?.let { handler.removeCallbacks(it) }
        sleepTask = null
        sleepDeadline = 0
        session?.run { player.release(); release() }
        session = null
        super.onDestroy()
    }
}
