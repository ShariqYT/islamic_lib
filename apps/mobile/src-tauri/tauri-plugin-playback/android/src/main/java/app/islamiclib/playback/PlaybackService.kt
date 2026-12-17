package app.islamiclib.playback

import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.content.Intent
import android.media.audiofx.Equalizer
import android.media.AudioManager
import androidx.media3.cast.Cast
import androidx.media3.cast.CastPlayer
import androidx.media3.common.DeviceInfo
import androidx.media3.common.MediaMetadata
import androidx.media3.common.Player
import androidx.media3.session.SessionCommand
import androidx.media3.session.SessionResult
import com.google.common.util.concurrent.Futures
import com.google.common.util.concurrent.ListenableFuture
import org.json.JSONArray
import org.json.JSONObject
import android.net.Uri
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
    private var localPlayer: ExoPlayer? = null
    private var currentAudioSessionId = C.AUDIO_SESSION_ID_UNSET
    private var equalizer: Equalizer? = null
    private var equalizerSessionId = C.AUDIO_SESSION_ID_UNSET
    private var equalizerBands = intArrayOf(0, 0, 0, 0, 0)
    private var equalizerEnabled = true
    private val playbackPreferences by lazy { getSharedPreferences("media-queue", MODE_PRIVATE) }
    private var crossfadeSeconds = 0
    private var crossfadeBaseVolume = 1f
    private var crossfadePreloadedIndex = C.INDEX_UNSET
    private var crossfadeStartElapsed = 0L
    private var crossfadePromoting = false
    private var crossfadePlayer: ExoPlayer? = null
    private val equalizerCommand = SessionCommand("app.islamiclib.playback.EQUALIZER_SESSION", Bundle.EMPTY)
    private val setEqualizerCommand = SessionCommand("app.islamiclib.playback.SET_EQUALIZER", Bundle.EMPTY)
    private val queueOptionsCommand = SessionCommand("app.islamiclib.playback.QUEUE_OPTIONS", Bundle.EMPTY)
    private val sleepCommand = SessionCommand("app.islamiclib.playback.SLEEP_TIMER", Bundle.EMPTY)
    private val playerListener = object : Player.Listener {
        override fun onMediaItemTransition(mediaItem: androidx.media3.common.MediaItem?, reason: Int) { if (!crossfadePromoting) resetCrossfade(); saveQueueState() }
        override fun onPlaybackStateChanged(playbackState: Int) { saveQueueState() }
        @androidx.annotation.OptIn(androidx.media3.common.util.UnstableApi::class)
        override fun onAudioSessionIdChanged(audioSessionId: Int) {
            currentAudioSessionId = audioSessionId
            applyEqualizer(audioSessionId)
        }
        @androidx.annotation.OptIn(androidx.media3.common.util.UnstableApi::class)
        override fun onDeviceInfoChanged(deviceInfo: DeviceInfo) {
            if (deviceInfo.playbackType == DeviceInfo.PLAYBACK_TYPE_LOCAL) {
                if (currentAudioSessionId != C.AUDIO_SESSION_ID_UNSET) applyEqualizer(currentAudioSessionId)
            }
        }
    }
    private val persistTask = object : Runnable {
        override fun run() { saveQueueState(); handler.postDelayed(this, 2000) }
    }
    private val callback = object : MediaSession.Callback {
        @androidx.annotation.OptIn(androidx.media3.common.util.UnstableApi::class)
        override fun onConnectAsync(session: MediaSession, controller: MediaSession.ControllerInfo): ListenableFuture<MediaSession.ConnectionResult> {
            val builder = MediaSession.ConnectionResult.AcceptedResultBuilder(session, controller)
            if (controller.packageName == packageName && controller.uid == android.os.Process.myUid()) {
                val commands = MediaSession.ConnectionResult.DEFAULT_SESSION_COMMANDS.buildUpon()
                    .add(sleepCommand).add(equalizerCommand).add(setEqualizerCommand).add(queueOptionsCommand).build()
                builder.setAvailableSessionCommands(commands)
                    .setAvailablePlayerCommands(MediaSession.ConnectionResult.DEFAULT_PLAYER_COMMANDS)
            }
            return Futures.immediateFuture(builder.build())
        }
        @androidx.annotation.OptIn(androidx.media3.common.util.UnstableApi::class)
        override fun onCustomCommand(session: MediaSession, controller: MediaSession.ControllerInfo, command: SessionCommand, args: Bundle): ListenableFuture<SessionResult> {
            if (controller.packageName != packageName) return Futures.immediateFuture(SessionResult(SessionResult.RESULT_ERROR_NOT_SUPPORTED))
            if (command.customAction == equalizerCommand.customAction) {
                if (session.player.deviceInfo.playbackType == DeviceInfo.PLAYBACK_TYPE_REMOTE) return Futures.immediateFuture(SessionResult(SessionResult.RESULT_ERROR_NOT_SUPPORTED))
                val id = currentAudioSessionId
                if (id == C.AUDIO_SESSION_ID_UNSET || id == 0) return Futures.immediateFuture(SessionResult(SessionResult.RESULT_ERROR_NOT_SUPPORTED))
                return Futures.immediateFuture(SessionResult(SessionResult.RESULT_SUCCESS, Bundle().apply { putInt("audioSessionId", id) }))
            }
            if (command.customAction == setEqualizerCommand.customAction) {
                if (session.player.deviceInfo.playbackType == DeviceInfo.PLAYBACK_TYPE_REMOTE) return Futures.immediateFuture(SessionResult(SessionResult.RESULT_ERROR_NOT_SUPPORTED))
                val bands = args.getIntArray("bands") ?: return Futures.immediateFuture(SessionResult(SessionResult.RESULT_ERROR_BAD_VALUE))
                if (bands.size != 5 || bands.any { it !in -12..12 }) return Futures.immediateFuture(SessionResult(SessionResult.RESULT_ERROR_BAD_VALUE))
                equalizerBands = bands
                equalizerEnabled = args.getBoolean("enabled", true)
                val audioSessionId = currentAudioSessionId
                if (audioSessionId != C.AUDIO_SESSION_ID_UNSET && audioSessionId != 0) {
                    try { applyEqualizer(audioSessionId) }
                    catch (_: Exception) { return Futures.immediateFuture(SessionResult(SessionResult.RESULT_ERROR_NOT_SUPPORTED)) }
                }
                return Futures.immediateFuture(SessionResult(SessionResult.RESULT_SUCCESS))
            }
            if (command.customAction == queueOptionsCommand.customAction) {
                val seconds = args.getInt("crossfadeSeconds", 0)
                val volume = args.getFloat("baseVolume", 1f)
                if (seconds !in -1..12 || !volume.isFinite() || volume !in 0f..1f) return Futures.immediateFuture(SessionResult(SessionResult.RESULT_ERROR_BAD_VALUE))
                if (seconds >= 0) crossfadeSeconds = seconds
                crossfadeBaseVolume = volume
                playbackPreferences.edit().putInt("crossfadeSeconds", crossfadeSeconds).putFloat("baseVolume", volume).apply()
                resetCrossfade()
                return Futures.immediateFuture(SessionResult(SessionResult.RESULT_SUCCESS))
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

    @androidx.annotation.OptIn(androidx.media3.common.util.UnstableApi::class)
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
        @Suppress("DEPRECATION")
        val generatedSessionId = (getSystemService(AUDIO_SERVICE) as AudioManager).generateAudioSessionId()
        if (generatedSessionId > 0) {
            player.setAudioSessionId(generatedSessionId)
            currentAudioSessionId = generatedSessionId
        }
        localPlayer = player
        player.addListener(playerListener)
        crossfadePlayer = ExoPlayer.Builder(this).setAudioAttributes(audioAttributes, false).build().also { secondary ->
            if (generatedSessionId > 0) secondary.setAudioSessionId(generatedSessionId)
        }
        crossfadeSeconds = playbackPreferences.getInt("crossfadeSeconds", 0).coerceIn(0, 12)
        restoreQueue(player)
        // Devices without Google Play services must still be able to play local
        // and Bluetooth audio. Cast is optional, not a prerequisite for playback.
        val sessionPlayer: Player = try {
            Cast.getSingletonInstance(this).initialize()
            CastPlayer.Builder(this).setLocalPlayer(player).build()
        } catch (_: Exception) {
            player
        }
        session = MediaSession.Builder(this, sessionPlayer).setCallback(callback).build()
        handler.post(persistTask)
        handler.post(crossfadeTask)
    }

    private val crossfadeTask = object : Runnable {
        override fun run() { updateCrossfade(); handler.postDelayed(this, 100) }
    }

    private fun resetCrossfade() {
        crossfadePreloadedIndex = C.INDEX_UNSET
        crossfadeStartElapsed = 0L
        crossfadePromoting = false
        crossfadePlayer?.let { secondary ->
            secondary.volume = 0f
            secondary.pause()
            secondary.clearMediaItems()
        }
        localPlayer?.let { it.volume = crossfadeBaseVolume }
    }

    private fun updateCrossfade() {
        val primary = localPlayer ?: return
        val secondary = crossfadePlayer ?: return
        if (crossfadeSeconds <= 0 || crossfadePromoting || session?.player?.deviceInfo?.playbackType == DeviceInfo.PLAYBACK_TYPE_REMOTE || primary.repeatMode == Player.REPEAT_MODE_ONE || !primary.isPlaying) return
        val duration = primary.duration
        if (duration <= 0 || primary.mediaItemCount < 2) return
        val nextIndex = primary.getNextMediaItemIndex()
        if (nextIndex == C.INDEX_UNSET) return
        val fadeMs = crossfadeSeconds * 1000L
        val remaining = duration - primary.currentPosition
        if (remaining <= fadeMs + 1500 && crossfadePreloadedIndex != nextIndex) {
            crossfadePreloadedIndex = nextIndex
            crossfadeStartElapsed = 0L
            secondary.volume = 0f
            secondary.setMediaItem(primary.getMediaItemAt(nextIndex))
            secondary.prepare()
        }
        if (remaining > fadeMs || crossfadePreloadedIndex != nextIndex || secondary.playbackState != Player.STATE_READY) return
        if (crossfadeStartElapsed == 0L) {
            crossfadeStartElapsed = SystemClock.elapsedRealtime()
            secondary.volume = 0f
            secondary.play()
        }
        val progress = ((SystemClock.elapsedRealtime() - crossfadeStartElapsed).toFloat() / fadeMs).coerceIn(0f, 1f)
        primary.volume = crossfadeBaseVolume * kotlin.math.cos(progress * Math.PI.toFloat() / 2f)
        secondary.volume = crossfadeBaseVolume * kotlin.math.sin(progress * Math.PI.toFloat() / 2f)
        if (progress >= 1f) promoteCrossfade(nextIndex, secondary.currentPosition)
    }

    private fun promoteCrossfade(nextIndex: Int, positionMs: Long) {
        val primary = localPlayer ?: return
        val secondary = crossfadePlayer ?: return
        crossfadePromoting = true
        primary.pause()
        primary.volume = 0f
        primary.seekTo(nextIndex, positionMs.coerceAtLeast(0))
        primary.prepare()
        primary.play()
        handler.postDelayed({
            if (localPlayer === primary && crossfadePlayer === secondary) {
                primary.volume = crossfadeBaseVolume
                secondary.volume = 0f
                secondary.pause()
                secondary.clearMediaItems()
                crossfadePreloadedIndex = C.INDEX_UNSET
                crossfadeStartElapsed = 0L
                crossfadePromoting = false
            }
        }, 220)
    }

    private fun restoreQueue(player: ExoPlayer) {
        val saved = playbackPreferences.getString("queue", null) ?: return
        try {
            val data = JSONObject(saved)
            val raw = data.getJSONArray("items")
            val items = ArrayList<androidx.media3.common.MediaItem>()
            for (index in 0 until raw.length()) {
                val entry = raw.getJSONObject(index)
                val uri = Uri.parse(entry.getString("uri"))
                if (uri.scheme != "https" && uri.scheme != "file") continue
                val metadataBuilder = MediaMetadata.Builder().setTitle(entry.optString("title").take(300)).setArtist(entry.optString("artist").take(300))
                entry.optString("artworkUri").takeIf { it.isNotBlank() }?.let { metadataBuilder.setArtworkUri(Uri.parse(it)) }
                val metadata = metadataBuilder.build()
                items.add(androidx.media3.common.MediaItem.Builder().setMediaId(entry.getString("id").take(400)).setUri(uri).setMediaMetadata(metadata).build())
            }
            if (items.isEmpty()) return
            val index = data.optInt("index", 0).coerceIn(0, items.lastIndex)
            player.setMediaItems(items, index, data.optLong("positionMs", 0).coerceAtLeast(0))
            player.repeatMode = data.optInt("repeatMode", Player.REPEAT_MODE_OFF).coerceIn(Player.REPEAT_MODE_OFF, Player.REPEAT_MODE_ALL)
            player.shuffleModeEnabled = data.optBoolean("shuffle", false)
            crossfadeBaseVolume = 1f
            player.volume = crossfadeBaseVolume
            player.prepare()
            player.playWhenReady = false
        } catch (_: Exception) { playbackPreferences.edit().remove("queue").apply() }
    }

    private fun saveQueueState() {
        val player = localPlayer ?: return
        if (player.mediaItemCount == 0) {
            playbackPreferences.edit().remove("queue").apply()
            return
        }
        if (player.currentMediaItemIndex !in 0 until player.mediaItemCount) return
        try {
            val items = JSONArray()
            for (index in 0 until player.mediaItemCount.coerceAtMost(1000)) {
                val item = player.getMediaItemAt(index)
                val uri = item.localConfiguration?.uri?.toString() ?: continue
                items.put(JSONObject().put("id", item.mediaId.take(400)).put("uri", uri).put("title", item.mediaMetadata.title?.toString() ?: "").put("artist", item.mediaMetadata.artist?.toString() ?: "").put("artworkUri", item.mediaMetadata.artworkUri?.toString() ?: ""))
            }
            val data = JSONObject().put("items", items).put("index", player.currentMediaItemIndex).put("positionMs", player.currentPosition.coerceAtLeast(0)).put("repeatMode", player.repeatMode).put("shuffle", player.shuffleModeEnabled).put("volume", crossfadeBaseVolume.toDouble()).put("playWhenReady", player.playWhenReady)
            playbackPreferences.edit().putString("queue", data.toString()).apply()
        } catch (_: Exception) { }
    }

    private fun applyEqualizer(sessionId: Int) {
        if (sessionId == C.AUDIO_SESSION_ID_UNSET || sessionId == 0) return
        if (equalizerSessionId != sessionId) {
            equalizer?.release()
            equalizer = Equalizer(0, sessionId)
            equalizerSessionId = sessionId
        }
        val effect = equalizer ?: return
        val targetFrequencies = doubleArrayOf(60.0, 250.0, 1000.0, 4000.0, 12000.0)
        val range = effect.bandLevelRange
        val minimum = range[0].toInt()
        val maximum = range[1].toInt()
        for (band in 0 until effect.numberOfBands.toInt()) {
            val frequency = effect.getCenterFreq(band.toShort()).toDouble() / 1000.0
            val logFrequency = kotlin.math.ln(frequency.coerceAtLeast(targetFrequencies.first()))
            val upper = targetFrequencies.indexOfFirst { it >= frequency }.let { if (it < 0) targetFrequencies.lastIndex else it }
            val lower = (upper - 1).coerceAtLeast(0)
            val lowerX = kotlin.math.ln(targetFrequencies[lower])
            val upperX = kotlin.math.ln(targetFrequencies[upper])
            val mix = if (upper == lower || upperX == lowerX) 0.0 else ((logFrequency - lowerX) / (upperX - lowerX)).coerceIn(0.0, 1.0)
            val gain = equalizerBands[lower] + (equalizerBands[upper] - equalizerBands[lower]) * mix
            effect.setBandLevel(band.toShort(), (gain * 100).toInt().coerceIn(minimum, maximum).toShort())
        }
        effect.enabled = equalizerEnabled
    }

    override fun onGetSession(controllerInfo: MediaSession.ControllerInfo): MediaSession? {
        // Permit system media controls and this app, but reject unknown apps.
        return if (controllerInfo.isTrusted || controllerInfo.packageName == packageName) session else null
    }

    override fun onDestroy() {
        handler.removeCallbacks(crossfadeTask)
        handler.removeCallbacks(persistTask)
        saveQueueState()
        sleepTask?.let { handler.removeCallbacks(it) }
        sleepTask = null
        sleepDeadline = 0
        equalizer?.release()
        equalizer = null
        equalizerSessionId = C.AUDIO_SESSION_ID_UNSET
        currentAudioSessionId = C.AUDIO_SESSION_ID_UNSET
        localPlayer?.removeListener(playerListener)
        session?.release()
        localPlayer?.release()
        crossfadePlayer?.release()
        crossfadePlayer = null
        localPlayer = null
        session = null
        super.onDestroy()
    }

    override fun onTaskRemoved(rootIntent: Intent?) {
        saveQueueState()
        super.onTaskRemoved(rootIntent)
    }
}
