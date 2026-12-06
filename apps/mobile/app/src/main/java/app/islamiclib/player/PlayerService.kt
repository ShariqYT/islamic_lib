package app.islamiclib.player

import android.content.Intent
import android.media.audiofx.Visualizer
import android.os.Handler
import android.os.Looper
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.Player
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.session.MediaSession
import androidx.media3.session.MediaSessionService
import kotlin.math.pow
import kotlin.math.sqrt

/**
 * Background playback service (Media3 MediaSessionService + ExoPlayer).
 *
 * Runs as a mediaPlayback foreground service with the default media
 * notification, so playback continues with the screen off / app
 * backgrounded, and lock-screen + notification controls work like any
 * proper Android music player. The activity drives it through a
 * MediaController connected to this service's session.
 *
 * Also attaches an Android [Visualizer] to the player's audio session
 * and publishes spectrum/waveform levels into [AudioLevels] for the
 * in-app visualizer views. Supports a crossfade volume ramp on track
 * transitions and a hard "stop" action from the sleep timer.
 */
class PlayerService : MediaSessionService() {
    private var mediaSession: MediaSession? = null
    private var visualizer: Visualizer? = null
    private var lastSessionId: Int = -1
    private var crossfadeHandler: Handler? = null
    private var crossfadeRunnable: Runnable? = null

    override fun onCreate() {
        super.onCreate()
        Prefs.init(this)
        val player = ExoPlayer.Builder(this)
            .setAudioAttributes(
                AudioAttributes.Builder()
                    .setUsage(C.USAGE_MEDIA)
                    .setContentType(C.AUDIO_CONTENT_TYPE_MUSIC)
                    .build(),
                true, // handle audio focus (pause on calls/other apps)
            )
            .build()
        player.addListener(object : Player.Listener {
            override fun onPlaybackStateChanged(playbackState: Int) {
                if (playbackState == Player.STATE_READY) {
                    attachVisualizer(player)
                    EqController.attach(player.audioSessionId)
                }
            }

            override fun onIsPlayingChanged(isPlaying: Boolean) {
                if (isPlaying) attachVisualizer(player)
            }

            override fun onMediaItemTransition(mediaItem: androidx.media3.common.MediaItem?, reason: Int) {
                if (Prefs.crossfadeEnabled) {
                    applyCrossfade(player)
                }
            }
        })
        // Equalizer attaches to the same audio session; the curve/bypass is
        // persisted in Prefs and driven from the Compose now-playing UI.
        EqController.attach(player.audioSessionId)
        mediaSession = MediaSession.Builder(this, player).build()
    }

    /** Crossfade: a brief volume dip and recovery around a track transition. */
    private fun applyCrossfade(player: ExoPlayer) {
        val seconds = Prefs.crossfadeSeconds.coerceIn(1, 12)
        val handler = crossfadeHandler ?: Handler(Looper.getMainLooper()).also {
            crossfadeHandler = it
        }
        crossfadeRunnable?.let { handler.removeCallbacks(it) }
        val steps = seconds * 2
        val baseVolume = player.volume
        var step = 0
        val runnable = object : Runnable {
            override fun run() {
                step++
                val t = step / steps.toFloat()
                // Dip to 30% over the first half, recover over the second half.
                val v = if (step <= steps / 2) {
                    baseVolume * (1f - 0.7f * t * 2)
                } else {
                    baseVolume * (0.3f + 0.7f * ((step - steps / 2) / (steps / 2f)))
                }
                player.volume = v.coerceIn(0f, 1f)
                if (step < steps) {
                    handler.postDelayed(this, 100L)
                } else {
                    player.volume = baseVolume
                    crossfadeRunnable = null
                }
            }
        }
        crossfadeRunnable = runnable
        handler.post(runnable)
    }

    private fun attachVisualizer(player: ExoPlayer) {
        try {
            val sessionId = player.audioSessionId
            if (sessionId <= 0) return
            if (sessionId == lastSessionId && visualizer != null) return
            visualizer?.release()
            lastSessionId = sessionId

            val vis = Visualizer(sessionId)
            val range = Visualizer.getCaptureSizeRange()
            if (range.size >= 2) {
                vis.captureSize = range[1]
            }
            val rate = Visualizer.getMaxCaptureRate() / 2
            vis.setDataCaptureListener(
                object : Visualizer.OnDataCaptureListener {
                    override fun onWaveFormDataCapture(
                        visualizer: Visualizer,
                        waveform: ByteArray,
                        samplingRate: Int,
                    ) {
                        if (waveform == null) return
                        val n = minOf(waveform.size, AudioLevels.waveform.size)
                        for (i in 0 until n) {
                            AudioLevels.waveform[i] =
                                (waveform[i].toInt() and 0xFF) / 127.5f - 1f
                        }
                    }

                    override fun onFftDataCapture(
                        visualizer: Visualizer,
                        fft: ByteArray,
                        samplingRate: Int,
                    ) {
                        if (fft == null || fft.size < 4) return
                        val bins = fft.size / 2 - 1
                        if (bins <= 0) return
                        for (b in 0 until AudioLevels.BANDS) {
                            val idx = ((b.toDouble() / AudioLevels.BANDS).pow(1.6) *
                                (bins - 1)).toInt().coerceIn(0, bins - 1)
                            val re = fft[2 * (idx + 1)].toDouble()
                            val im = fft[2 * (idx + 1) + 1].toDouble()
                            var mag = (sqrt(re * re + im * im) / 128.0).toFloat()
                            mag = (mag * 1.7f).coerceIn(0f, 1f)
                            val prev = AudioLevels.bands[b]
                            AudioLevels.bands[b] =
                                if (mag > prev) prev + (mag - prev) * 0.7f
                                else prev + (mag - prev) * 0.25f
                        }
                        AudioLevels.lastUpdateMs = System.currentTimeMillis()
                        AudioLevels.real = true
                    }
                },
                rate,
                true,
                true,
            )
            vis.enabled = true
            visualizer = vis
        } catch (e: Exception) {
            // The visualizer is an enhancement only; playback must never
            // depend on it. The UI falls back to synthetic levels.
            visualizer = null
        }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        // Handle the sleep-timer hard stop sent by SleepReceiver.
        if (intent?.action == "stop") {
            mediaSession?.player?.let { player ->
                player.pause()
                player.seekTo(0L)
            }
            stopForeground(STOP_FOREGROUND_REMOVE)
        }
        return super.onStartCommand(intent, flags, startId)
    }

    override fun onGetSession(controllerInfo: MediaSession.ControllerInfo): MediaSession? =
        mediaSession

    override fun onDestroy() {
        EqController.release()
        crossfadeRunnable?.let { crossfadeHandler?.removeCallbacks(it) }
        try {
            visualizer?.enabled = false
        } catch (e: Exception) {
            // already released
        }
        visualizer?.release()
        visualizer = null
        AudioLevels.reset()
        mediaSession?.run {
            player.release()
            release()
        }
        mediaSession = null
        super.onDestroy()
    }
}
