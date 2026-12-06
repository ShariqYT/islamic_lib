package app.islamiclib.player.compose

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue

/**
 * State holder for the immersive Compose now-playing surface.
 * MainActivity mutates these fields; the composable observes them.
 */
class NowPlayingState {
    var title by mutableStateOf("Nothing playing")
    var artist by mutableStateOf("Pick a track to start listening")
    var album by mutableStateOf("")
    var artHue by mutableIntStateOf(215)
    var letter by mutableStateOf("N")

    /** Generated arabesque artwork for the current track (null = letter fallback). */
    var artwork by mutableStateOf<android.graphics.Bitmap?>(null)

    var favorite by mutableStateOf(false)
    var playing by mutableStateOf(false)
    var shuffle by mutableStateOf(false)
    var repeatMode by mutableIntStateOf(0) // 0 off · 1 all · 2 one

    var positionMs by mutableLongStateOf(0L)
    var durationMs by mutableLongStateOf(0L)

    var vizMode by mutableIntStateOf(0) // VisualizerView.MODE_NAMES index

    // Palette (synced from the activity's ThemePalette).
    var accent by mutableIntStateOf(0xFF3FD6A4.toInt())
    var base by mutableIntStateOf(0xFF08110D.toInt())
    var surface by mutableIntStateOf(0xFF0E1B15.toInt())
    var surface2 by mutableIntStateOf(0xFF152B21.toInt())
    var text by mutableIntStateOf(0xFFEDE8DA.toInt())
    var muted by mutableIntStateOf(0xFF8FAF9C.toInt())
    var gold by mutableIntStateOf(0xFFD8B56B.toInt())

    var eqEnabled by mutableStateOf(true)
    var eqBands by mutableStateOf(listOf(0, 0, 0, 0, 0))

    /** Full-screen zen stage (breathing artwork, ambient light, nothing else). */
    var zen by mutableStateOf(false)

    /** Equalizer console sheet. */
    var eqOpen by mutableStateOf(false)

    /** Sleep timer active (Prefs.sleepTimer > 0) — tints the bedtime control. */
    var sleepActive by mutableStateOf(false)
}

/** User intents from the Compose surface back into the activity. */
class NowPlayingActions(
    val onClose: () -> Unit,
    val onTogglePlay: () -> Unit,
    val onPrevious: () -> Unit,
    val onNext: () -> Unit,
    val onSeekTo: (Long) -> Unit,
    val onToggleFavorite: () -> Unit,
    val onToggleShuffle: () -> Unit,
    val onRepeat: () -> Unit,
    val onCycleViz: () -> Unit,
    val onShowSleep: () -> Unit,
    val onShowLyrics: () -> Unit,
    val onShowStats: () -> Unit,
    val onShowQueue: () -> Unit,
    val onToggleEq: (Boolean) -> Unit,
    val onEqBand: (Int, Int) -> Unit,
    val onEqPreset: (List<Int>) -> Unit,
    val onEqReset: () -> Unit,
)
