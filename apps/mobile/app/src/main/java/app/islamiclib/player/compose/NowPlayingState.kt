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

    var favorite by mutableStateOf(false)
    var playing by mutableStateOf(false)
    var shuffle by mutableStateOf(false)
    var repeatMode by mutableIntStateOf(0) // 0 off · 1 all · 2 one

    var positionMs by mutableLongStateOf(0L)
    var durationMs by mutableLongStateOf(0L)

    var vizMode by mutableIntStateOf(0) // VisualizerView.MODE_NAMES index

    // Palette (synced from the activity's ThemePalette).
    var accent by mutableIntStateOf(0xFFFF7182.toInt())
    var base by mutableIntStateOf(0xFF101A17.toInt())
    var surface by mutableIntStateOf(0xFF17231F.toInt())
    var surface2 by mutableIntStateOf(0xFF20302A.toInt())
    var text by mutableIntStateOf(0xFFF1F7F3.toInt())
    var muted by mutableIntStateOf(0xFFA8BBB0.toInt())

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
