package app.islamiclib.player.compose

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import app.islamiclib.player.Artwork

/**
 * Design-time previews — Android Studio renders these without a device or
 * emulator (split view, @Preview). Not shipped behavior.
 */

private fun sampleState(zen: Boolean = false, eqOpen: Boolean = false): NowPlayingState =
    NowPlayingState().apply {
        title = "Tala' al-Badr 'Alayna"
        artist = "Mishary Rashid Alafasy"
        album = "NASHEED"
        artHue = Artwork.hueFor("Tala' al-Badr")
        letter = "T"
        artwork = Artwork.bitmap("preview|Tala' al-Badr", "T")
        playing = true
        durationMs = 251_000
        positionMs = 94_000
        this.zen = zen
        this.eqOpen = eqOpen
    }

private val sampleActions = NowPlayingActions(
    onClose = {}, onTogglePlay = {}, onPrevious = {}, onNext = {}, onSeekTo = {},
    onToggleFavorite = {}, onToggleShuffle = {}, onRepeat = {}, onCycleViz = {},
    onShowSleep = {}, onShowLyrics = {}, onShowStats = {}, onShowQueue = {},
    onToggleEq = {}, onEqBand = { _, _ -> }, onEqPreset = {}, onEqReset = {},
)

@Preview(name = "Now Playing — Emerald", showBackground = true, backgroundColor = 0xFF08110D, widthDp = 380, heightDp = 780)
@Composable
private fun NowPlayingPreview() {
    MaterialTheme(colorScheme = darkColorScheme()) {
        Box(modifier = Modifier.background(androidx.compose.ui.graphics.Color(0xFF08110D))) {
            NowPlayingScreen(state = sampleState(), actions = sampleActions)
        }
    }
}

@Preview(name = "Now Playing — EQ console open", showBackground = true, backgroundColor = 0xFF08110D, widthDp = 380, heightDp = 780)
@Composable
private fun NowPlayingEqPreview() {
    MaterialTheme(colorScheme = darkColorScheme()) {
        Box(modifier = Modifier.background(androidx.compose.ui.graphics.Color(0xFF08110D))) {
            NowPlayingScreen(state = sampleState(eqOpen = true), actions = sampleActions)
        }
    }
}

@Preview(name = "Zen stage", showBackground = true, backgroundColor = 0xFF04060B, widthDp = 380, heightDp = 780)
@Composable
private fun ZenPreview() {
    MaterialTheme(colorScheme = darkColorScheme()) {
        NowPlayingScreen(state = sampleState(zen = true), actions = sampleActions)
    }
}

@Preview(name = "Mini player", showBackground = true, backgroundColor = 0xFF08110D, widthDp = 380, heightDp = 88)
@Composable
private fun MiniPlayerPreview() {
    MaterialTheme(colorScheme = darkColorScheme()) {
        Box(
            modifier = Modifier.background(androidx.compose.ui.graphics.Color(0xFF08110D)),
        ) {
            MiniPlayerBar(
                state = sampleState(),
                actions = sampleActions,
                onExpand = {},
                modifier = Modifier,
            )
        }
    }
}
