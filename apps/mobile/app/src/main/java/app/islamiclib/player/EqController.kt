package app.islamiclib.player

import android.media.audiofx.Equalizer

/**
 * Bridges the Compose equalizer console to the ExoPlayer audio session.
 * The playback service calls [attach] with the player's session id; the
 * UI reads [Prefs] for the persisted curve and calls [applyBands] /
 * [setEnabled]. All effect calls are best-effort — devices without the
 * Android equalizer effect must not crash playback.
 */
object EqController {
    private var equalizer: Equalizer? = null

    val isAttached: Boolean get() = equalizer != null

    fun attach(audioSessionId: Int) {
        if (equalizer?.audioSessionId == audioSessionId && audioSessionId != 0) return
        release()
        if (audioSessionId <= 0) return
        runCatching {
            equalizer = Equalizer(0, audioSessionId).apply {
                enabled = Prefs.eqEnabled
                applyBands(Prefs.eqBands)
            }
        }
    }

    /** dB values −12…+12 mapped onto the device's actual band count. */
    fun applyBands(dbValues: List<Int>) {
        val eq = equalizer ?: return
        runCatching {
            val bandCount = minOf(5, eq.numberOfBands.toInt())
            for (i in 0 until bandCount) {
                val db = dbValues.getOrElse(i) { 0 }.coerceIn(-12, 12)
                eq.setBandLevel(i.toShort(), (db * 100).toShort())
            }
            eq.enabled = Prefs.eqEnabled
        }
    }

    fun setEnabled(enabled: Boolean) {
        runCatching { equalizer?.enabled = enabled }
    }

    fun release() {
        runCatching { equalizer?.release() }
        equalizer = null
    }
}
