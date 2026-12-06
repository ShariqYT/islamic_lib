package app.islamiclib.player.compose

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Pause
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.SkipNext
import androidx.compose.material.icons.filled.SkipPrevious
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.graphics.asImageBitmap
import app.islamiclib.player.compose.design.Aurora
import app.islamiclib.player.compose.design.hairline
import app.islamiclib.player.compose.design.hueBrush

/**
 * Persistent mini player, mirroring the desktop app's `.bottom-player`:
 * a hairline progress track flush with the top of the panel, artwork,
 * title/artist, and compact transport — tap the artwork/title (or the
 * progress hairline area is reserved for seeking) to open the immersive
 * stage.
 */
@Composable
fun MiniPlayerBar(
    state: NowPlayingState,
    actions: NowPlayingActions,
    onExpand: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val accent = Color(state.accent)
    val base = Color(state.base)
    val surface = Color(state.surface)
    val text = Color(state.text)
    val muted = Color(state.muted)

    val fraction = if (state.durationMs > 0) {
        (state.positionMs.toFloat() / state.durationMs.toFloat()).coerceIn(0f, 1f)
    } else 0f

    Box(
        modifier = modifier
            .fillMaxWidth()
            .height(72.dp)
            .clip(RoundedCornerShape(Aurora.RADIUS_PANEL))
            .background(surface.copy(alpha = Aurora.ELEVATED_PANEL_ALPHA))
            .border(1.dp, hairline(text), RoundedCornerShape(Aurora.RADIUS_PANEL)),
    ) {
        Column(Modifier.fillMaxSize()) {
            // -- Hairline progress (tap to seek) -----------------------------
            val seekTouch = Modifier
                .fillMaxWidth()
                .height(14.dp)
                .pointerInput(state.durationMs) {
                    detectTapGestures { offset: Offset ->
                        if (size.width > 0 && state.durationMs > 0L) {
                            val target = (offset.x / size.width * state.durationMs).toLong()
                            actions.onSeekTo(target)
                        }
                    }
                }

            Box(modifier = seekTouch, contentAlignment = Alignment.CenterStart) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(2.dp)
                        .background(text.copy(alpha = 0.10f)),
                )
                Box(
                    modifier = Modifier
                        .fillMaxWidth(fraction)
                        .height(2.dp)
                        .background(accent),
                )
            }

            // -- Artwork · meta · transport -----------------------------------
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .weight(1f)
                    .padding(horizontal = 10.dp, vertical = 4.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Box(
                    modifier = Modifier
                        .size(46.dp)
                        .clip(RoundedCornerShape(14.dp))
                        .background(hueBrush(state.artHue, base))
                        .border(1.dp, Color(0xFFD8B56B).copy(alpha = 0.45f), RoundedCornerShape(14.dp))
                        .clickable(onClick = onExpand),
                    contentAlignment = Alignment.Center,
                ) {
                    val art = state.artwork
                    if (art != null) {
                        Image(
                            bitmap = art.asImageBitmap(),
                            contentDescription = state.title,
                            modifier = Modifier.fillMaxSize(),
                        )
                    } else {
                        Text(
                            text = state.letter,
                            color = text,
                            fontSize = 17.sp,
                            fontWeight = FontWeight.ExtraBold,
                        )
                    }
                }

                Column(
                    modifier = Modifier
                        .weight(1f)
                        .padding(horizontal = 10.dp)
                        .clickable(onClick = onExpand),
                ) {
                    Text(
                        text = state.title,
                        color = text,
                        fontSize = 14.sp,
                        fontWeight = FontWeight.SemiBold,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                    Text(
                        text = state.artist,
                        color = muted,
                        fontSize = 11.sp,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }

                IconButton(
                    onClick = actions.onPrevious,
                    modifier = Modifier.size(36.dp),
                ) {
                    Icon(
                        Icons.Filled.SkipPrevious,
                        contentDescription = "Previous",
                        tint = text,
                        modifier = Modifier.size(20.dp),
                    )
                }

                Box(
                    modifier = Modifier
                        .size(42.dp)
                        .clip(androidx.compose.foundation.shape.CircleShape)
                        .background(
                            Brush.linearGradient(
                                listOf(
                                    accent,
                                    accent.copy(
                                        green = (accent.green * 0.78f).coerceIn(0f, 1f),
                                        blue = (accent.blue * 0.78f).coerceIn(0f, 1f),
                                    ),
                                ),
                            ),
                        )
                        .clickable(onClick = actions.onTogglePlay),
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(
                        if (state.playing) Icons.Filled.Pause else Icons.Filled.PlayArrow,
                        contentDescription = if (state.playing) "Pause" else "Play",
                        tint = Color(0xFF08231A),
                        modifier = Modifier.size(22.dp),
                    )
                }

                IconButton(
                    onClick = actions.onNext,
                    modifier = Modifier.size(36.dp),
                ) {
                    Icon(
                        Icons.Filled.SkipNext,
                        contentDescription = "Next",
                        tint = text,
                        modifier = Modifier.size(20.dp),
                    )
                }
            }
        }
    }
}
