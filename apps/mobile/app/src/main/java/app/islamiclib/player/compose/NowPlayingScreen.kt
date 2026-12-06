package app.islamiclib.player.compose

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.wrapContentHeight
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.BarChart
import androidx.compose.material.icons.filled.Bedtime
import androidx.compose.material.icons.filled.ChevronLeft
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.filled.FavoriteBorder
import androidx.compose.material.icons.filled.GraphicEq
import androidx.compose.material.icons.filled.Lyrics
import androidx.compose.material.icons.filled.Pause
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.automirrored.filled.QueueMusic
import androidx.compose.material.icons.filled.RestartAlt
import androidx.compose.material.icons.filled.Repeat
import androidx.compose.material.icons.filled.RepeatOne
import androidx.compose.material.icons.filled.Shuffle
import androidx.compose.material.icons.filled.SkipNext
import androidx.compose.material.icons.filled.SkipPrevious
import androidx.compose.material.icons.filled.Spa
import androidx.compose.material.icons.filled.Tune
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import app.islamiclib.player.VisualizerView
import kotlin.math.abs

private val EQ_BAND_LABELS = listOf("60", "250", "1k", "4k", "12k")
private val EQ_PRESETS = listOf(
    "Flat" to listOf(0, 0, 0, 0, 0),
    "Nasheed" to listOf(-2, -1, 2, 2, -1),
    "Duff" to listOf(2, 1, 0, -1, -2),
    "Vocal" to listOf(-2, 0, 3, 3, 1),
    "Warm" to listOf(3, 2, 0, -1, -2),
    "Bass" to listOf(5, 3, 0, -1, -1),
    "Presence" to listOf(-1, -1, 1, 3, 2),
    "Soft" to listOf(1, 1, -1, -1, -2),
)

private fun fmtMs(ms: Long): String {
    val total = (ms / 1000).coerceAtLeast(0)
    return "%d:%02d".format(total / 60, total % 60)
}

private fun hueBrush(hue: Int, base: Color): Brush = Brush.linearGradient(
    colors = listOf(
        Color.hsv(hue.toFloat(), 0.30f, 0.46f),
        Color.hsv(hue.toFloat(), 0.24f, 0.30f),
        base,
    ),
)

@Composable
fun NowPlayingScreen(state: NowPlayingState, actions: NowPlayingActions) {
    val accent = Color(state.accent)
    val base = Color(state.base)
    val surface = Color(state.surface)
    val surface2 = Color(state.surface2)
    val text = Color(state.text)
    val muted = Color(state.muted)

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(listOf(base, base.copy(alpha = 0.94f)))
            ),
    ) {
        // Ambient accent aura behind the artwork.
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(
                    Brush.radialGradient(
                        colors = listOf(accent.copy(alpha = 0.16f), Color.Transparent),
                        center = androidx.compose.ui.geometry.Offset(210f, 260f),
                        radius = 720f,
                    )
                ),
        )

        if (state.zen) {
            ZenContent(state = state, actions = actions, accent = accent, text = text, muted = muted, base = base)
        } else {
            MainContent(state = state, actions = actions, accent = accent, base = base, surface = surface, surface2 = surface2, text = text, muted = muted)
        }

        // Equalizer console sheet.
        AnimatedVisibility(
            visible = state.eqOpen && !state.zen,
            enter = slideInVertically(initialOffsetY = { it }) + fadeIn(),
            exit = slideOutVertically(targetOffsetY = { it }) + fadeOut(),
            modifier = Modifier.align(Alignment.BottomCenter),
        ) {
            EqualizerConsole(state = state, actions = actions, accent = accent, surface = surface, surface2 = surface2, text = text, muted = muted)
        }
    }
}

@Composable
private fun MainContent(
    state: NowPlayingState,
    actions: NowPlayingActions,
    accent: Color,
    base: Color,
    surface: Color,
    surface2: Color,
    text: Color,
    muted: Color,
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 18.dp, vertical = 12.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        // Top bar
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            IconButton(onClick = actions.onClose) {
                Icon(Icons.Filled.ChevronLeft, contentDescription = "Close player", tint = muted)
            }
            Text(
                text = "NOW PLAYING",
                color = muted,
                fontSize = 10.sp,
                fontWeight = FontWeight.Bold,
                letterSpacing = 2.6.sp,
            )
            Row {
                IconButton(onClick = { state.zen = true }) {
                    Icon(Icons.Filled.Spa, contentDescription = "Zen mode", tint = accent)
                }
                IconButton(onClick = { state.eqOpen = !state.eqOpen }) {
                    Icon(Icons.Filled.Tune, contentDescription = "Equalizer", tint = if (state.eqOpen) accent else muted)
                }
                IconButton(onClick = actions.onShowQueue) {
                    Icon(Icons.AutoMirrored.Filled.QueueMusic, contentDescription = "Queue", tint = muted)
                }
            }
        }

        Spacer(Modifier.height(14.dp))

        // Artwork — generated khatam sleeve, haloed in champagne gold.
        Box(contentAlignment = Alignment.Center) {
            Box(
                modifier = Modifier
                    .size(236.dp)
                    .clip(RoundedCornerShape(44.dp))
                    .background(
                        Brush.radialGradient(
                            listOf(Color(state.gold).copy(alpha = 0.17f), Color.Transparent),
                        ),
                    ),
            )
            val art = state.artwork
            if (art != null) {
                Image(
                    bitmap = art.asImageBitmap(),
                    contentDescription = state.title,
                    modifier = Modifier
                        .size(196.dp)
                        .clip(RoundedCornerShape(28.dp))
                        .border(
                            1.dp,
                            Color(state.gold).copy(alpha = 0.45f),
                            RoundedCornerShape(28.dp),
                        ),
                )
            } else {
                Box(
                    modifier = Modifier
                        .size(196.dp)
                        .clip(RoundedCornerShape(28.dp))
                        .background(hueBrush(state.artHue, base))
                        .border(
                            1.dp,
                            Color(state.gold).copy(alpha = 0.45f),
                            RoundedCornerShape(28.dp),
                        ),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(
                        text = state.letter,
                        color = text,
                        fontSize = 74.sp,
                        fontFamily = FontFamily.Serif,
                        fontWeight = FontWeight.Bold,
                    )
                }
            }
        }

        Spacer(Modifier.height(16.dp))

        // Meta
        Text(
            text = state.album.uppercase(),
            color = Color(state.gold),
            fontSize = 9.sp,
            fontWeight = FontWeight.Bold,
            letterSpacing = 2.4.sp,
            textAlign = TextAlign.Center,
            maxLines = 1,
        )
        Text(
            text = state.title,
            color = text,
            fontSize = 24.sp,
            fontFamily = FontFamily.Serif,
            fontWeight = FontWeight.Bold,
            lineHeight = 30.sp,
            textAlign = TextAlign.Center,
            maxLines = 2,
        )
        Text(
            text = state.artist,
            color = muted,
            fontSize = 14.sp,
            fontWeight = FontWeight.Medium,
            textAlign = TextAlign.Center,
            maxLines = 1,
        )

        Spacer(Modifier.height(12.dp))

        // Live spectrum — wired to the same AudioLevels the service publishes.
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(96.dp)
                .clip(RoundedCornerShape(16.dp))
                .background(surface.copy(alpha = 0.55f))
                .border(1.dp, Color.White.copy(alpha = 0.06f), RoundedCornerShape(16.dp)),
            contentAlignment = Alignment.Center,
        ) {
            AndroidView(
                factory = { context ->
                    VisualizerView(context).apply {
                        accentColor = state.accent
                        mode = state.vizMode
                        playing = state.playing
                    }
                },
                update = { view ->
                    view.accentColor = state.accent
                    view.mode = state.vizMode
                    view.playing = state.playing
                },
                modifier = Modifier.fillMaxSize().padding(6.dp),
            )
        }

        Spacer(Modifier.height(12.dp))

        // Seek
        SeekBar(state = state, actions = actions, accent = accent, surface2 = surface2, muted = muted)

        Spacer(Modifier.height(4.dp))

        // Transport
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(18.dp),
        ) {
            IconButton(onClick = actions.onToggleShuffle) {
                Icon(
                    Icons.Filled.Shuffle,
                    contentDescription = "Shuffle",
                    tint = if (state.shuffle) accent else muted,
                )
            }
            IconButton(onClick = actions.onPrevious) {
                Icon(Icons.Filled.SkipPrevious, contentDescription = "Previous", tint = text, modifier = Modifier.size(34.dp))
            }
            Box(
                modifier = Modifier
                    .size(64.dp)
                    .clip(CircleShape)
                    .background(Brush.linearGradient(listOf(accent, accent.copy(green = accent.green * 0.75f, blue = accent.blue * 0.75f))))
                    .clickable(onClick = actions.onTogglePlay),
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    if (state.playing) Icons.Filled.Pause else Icons.Filled.PlayArrow,
                    contentDescription = if (state.playing) "Pause" else "Play",
                    tint = Color(0xFF101014),
                    modifier = Modifier.size(34.dp),
                )
            }
            IconButton(onClick = actions.onNext) {
                Icon(Icons.Filled.SkipNext, contentDescription = "Next", tint = text, modifier = Modifier.size(34.dp))
            }
            IconButton(onClick = actions.onRepeat) {
                Icon(
                    if (state.repeatMode == 2) Icons.Filled.RepeatOne else Icons.Filled.Repeat,
                    contentDescription = "Repeat",
                    tint = if (state.repeatMode != 0) accent else muted,
                )
            }
        }

        Spacer(Modifier.height(10.dp))

        // Tools row: favorite · EQ · visualizer · sleep · lyrics · stats
        Row(
            horizontalArrangement = Arrangement.spacedBy(10.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            IconButton(onClick = actions.onToggleFavorite) {
                Icon(
                    if (state.favorite) Icons.Filled.Favorite else Icons.Filled.FavoriteBorder,
                    contentDescription = "Favorite",
                    tint = if (state.favorite) Color(0xFFFF5F74) else muted,
                )
            }
            IconButton(onClick = { state.eqOpen = !state.eqOpen }) {
                Icon(Icons.Filled.Tune, contentDescription = "Equalizer", tint = if (state.eqEnabled) accent else muted)
            }
            IconButton(onClick = actions.onCycleViz) {
                Icon(Icons.Filled.GraphicEq, contentDescription = "Change visualizer", tint = muted)
            }
            IconButton(onClick = actions.onShowSleep) {
                Icon(Icons.Filled.Bedtime, contentDescription = "Sleep timer", tint = if (state.sleepActive) accent else muted)
            }
            IconButton(onClick = actions.onShowLyrics) {
                Icon(Icons.Filled.Lyrics, contentDescription = "Lyrics", tint = muted)
            }
            IconButton(onClick = actions.onShowStats) {
                Icon(Icons.Filled.BarChart, contentDescription = "Listening stats", tint = muted)
            }
        }
    }
}

@Composable
private fun SeekBar(
    state: NowPlayingState,
    actions: NowPlayingActions,
    accent: Color,
    surface2: Color,
    muted: Color,
) {
    var scrubbing by remember { mutableStateOf(false) }
    var scrubValue by remember { mutableIntStateOf(0) }
    val duration = state.durationMs.coerceAtLeast(1L).toFloat()
    val value = if (scrubbing) scrubValue.toFloat() else state.positionMs.toFloat()

    Column(modifier = Modifier.fillMaxWidth()) {
        Slider(
            value = value.coerceIn(0f, duration),
            onValueChange = { scrubbing = true; scrubValue = it.toInt() },
            onValueChangeFinished = { actions.onSeekTo(scrubValue.toLong()); scrubbing = false },
            valueRange = 0f..duration,
            colors = SliderDefaults.colors(
                thumbColor = accent,
                activeTrackColor = accent,
                inactiveTrackColor = surface2,
            ),
        )
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Text(fmtMs(if (scrubbing) scrubValue.toLong() else state.positionMs), color = muted, fontSize = 11.sp)
            Text(fmtMs(state.durationMs), color = muted, fontSize = 11.sp)
        }
    }
}

/** Zen mode — breathing artwork, ambient light, and nothing else. */
@Composable
private fun ZenContent(
    state: NowPlayingState,
    actions: NowPlayingActions,
    accent: Color,
    text: Color,
    muted: Color,
    base: Color,
) {
    val transition = rememberInfiniteTransition(label = "breathe")
    val scale by transition.animateFloat(
        initialValue = 0.955f,
        targetValue = 1.05f,
        animationSpec = infiniteRepeatable(tween(2800, easing = FastOutSlowInEasing), RepeatMode.Reverse),
        label = "artworkScale",
    )

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.radialGradient(
                    colors = listOf(Color(state.gold).copy(alpha = 0.16f), Color(0xFF04060B)),
                    center = androidx.compose.ui.geometry.Offset(300f, 340f),
                    radius = 950f,
                )
            ),
    ) {
        IconButton(
            onClick = { state.zen = false },
            modifier = Modifier.align(Alignment.TopEnd).padding(top = 26.dp, end = 18.dp),
        ) {
            Icon(Icons.Filled.Close, contentDescription = "Leave zen mode", tint = text.copy(alpha = 0.75f))
        }

        Column(
            modifier = Modifier.fillMaxSize().padding(horizontal = 30.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center,
        ) {
            Box(contentAlignment = Alignment.Center) {
                val art = state.artwork
                if (art != null) {
                    Image(
                        bitmap = art.asImageBitmap(),
                        contentDescription = state.title,
                        modifier = Modifier
                            .size(268.dp)
                            .graphicsLayer { scaleX = scale; scaleY = scale }
                            .clip(RoundedCornerShape(34.dp))
                            .border(1.dp, Color(state.gold).copy(alpha = 0.5f), RoundedCornerShape(34.dp)),
                    )
                } else {
                    Box(
                        modifier = Modifier
                            .size(268.dp)
                            .graphicsLayer { scaleX = scale; scaleY = scale }
                            .clip(RoundedCornerShape(34.dp))
                            .background(hueBrush(state.artHue, base))
                            .border(1.dp, Color(state.gold).copy(alpha = 0.5f), RoundedCornerShape(34.dp)),
                        contentAlignment = Alignment.Center,
                    ) {
                        Text(state.letter, color = text, fontSize = 92.sp, fontFamily = FontFamily.Serif, fontWeight = FontWeight.Bold)
                    }
                }
            }

            Spacer(Modifier.height(30.dp))
            Text(
                text = state.title,
                color = text,
                fontSize = 23.sp,
                fontFamily = FontFamily.Serif,
                lineHeight = 28.sp,
                fontWeight = FontWeight.Bold,
                textAlign = TextAlign.Center,
                maxLines = 2,
            )
            Text(
                text = state.artist,
                color = muted,
                fontSize = 12.sp,
                letterSpacing = 1.6.sp,
                textAlign = TextAlign.Center,
            )

            Spacer(Modifier.height(26.dp))
            val duration = state.durationMs.coerceAtLeast(1L).toFloat()
            val fraction = (state.positionMs / duration).coerceIn(0f, 1f)
            Box(
                modifier = Modifier
                    .fillMaxWidth(0.72f)
                    .height(3.dp)
                    .clip(CircleShape)
                    .background(Color.White.copy(alpha = 0.12f)),
            ) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth(fraction)
                        .fillMaxHeight()
                        .background(accent),
                )
            }

            Spacer(Modifier.height(26.dp))
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(30.dp)) {
                IconButton(onClick = actions.onPrevious) {
                    Icon(Icons.Filled.SkipPrevious, contentDescription = "Previous", tint = text.copy(alpha = 0.9f), modifier = Modifier.size(34.dp))
                }
                Box(
                    modifier = Modifier
                        .size(74.dp)
                        .clip(CircleShape)
                        .background(accent)
                        .clickable(onClick = actions.onTogglePlay),
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(
                        if (state.playing) Icons.Filled.Pause else Icons.Filled.PlayArrow,
                        contentDescription = if (state.playing) "Pause" else "Play",
                        tint = Color(0xFF0B0B0E),
                        modifier = Modifier.size(36.dp),
                    )
                }
                IconButton(onClick = actions.onNext) {
                    Icon(Icons.Filled.SkipNext, contentDescription = "Next", tint = text.copy(alpha = 0.9f), modifier = Modifier.size(34.dp))
                }
            }
        }
    }
}

/** Equalizer console — vertical faders, one-tap presets, bypass. */
@Composable
private fun EqualizerConsole(
    state: NowPlayingState,
    actions: NowPlayingActions,
    accent: Color,
    surface: Color,
    surface2: Color,
    text: Color,
    muted: Color,
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(surface.copy(alpha = 0.97f))
            .padding(horizontal = 16.dp, vertical = 14.dp),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Column {
                Text("EQUALIZER", color = muted, fontSize = 9.sp, fontWeight = FontWeight.Bold, letterSpacing = 2.2.sp)
                Text(
                    if (state.eqEnabled) "Shapes local & downloaded recordings" else "Bypassed — your curve is kept",
                    color = muted,
                    fontSize = 10.sp,
                )
            }
            Row(verticalAlignment = Alignment.CenterVertically) {
                TextButton(onClick = actions.onEqReset) {
                    Icon(Icons.Filled.RestartAlt, contentDescription = "Reset EQ", tint = muted, modifier = Modifier.size(17.dp))
                    Text(" Flat", color = muted, fontSize = 11.sp)
                }
                Switch(
                    checked = state.eqEnabled,
                    onCheckedChange = actions.onToggleEq,
                    colors = SwitchDefaults.colors(checkedTrackColor = accent),
                )
            }
        }

        Spacer(Modifier.height(10.dp))

        // Preset chips
        Row(
            modifier = Modifier.horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            EQ_PRESETS.forEach { (name, bands) ->
                val selected = state.eqBands == bands
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(99.dp))
                        .background(if (selected) accent else surface2.copy(alpha = 0.55f))
                        .border(
                            1.dp,
                            if (selected) Color.Transparent else Color.White.copy(alpha = 0.07f),
                            RoundedCornerShape(99.dp),
                        )
                        .clickable { actions.onEqPreset(bands) }
                        .padding(horizontal = 14.dp, vertical = 6.dp),
                ) {
                    Text(
                        name,
                        color = if (selected) Color(0xFF101014) else text,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.SemiBold,
                    )
                }
            }
        }

        Spacer(Modifier.height(12.dp))

        // Faders
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceEvenly,
        ) {
            EQ_BAND_LABELS.forEachIndexed { index, label ->
                val db = state.eqBands.getOrElse(index) { 0 }
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(
                        if (db > 0) "+$db" else "$db",
                        color = if (db == 0) muted else accent,
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                    )
                    Box(
                        modifier = Modifier.size(width = 40.dp, height = 132.dp),
                        contentAlignment = Alignment.Center,
                    ) {
                        Slider(
                            value = db.toFloat(),
                            onValueChange = { actions.onEqBand(index, it.toInt()) },
                            valueRange = -12f..12f,
                            enabled = state.eqEnabled,
                            modifier = Modifier.width(124.dp).rotate(270f),
                            colors = SliderDefaults.colors(
                                thumbColor = if (state.eqEnabled) accent else muted,
                                activeTrackColor = if (state.eqEnabled) accent else muted,
                                inactiveTrackColor = surface2,
                            ),
                        )
                    }
                    Text(label, color = muted, fontSize = 9.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.sp)
                }
            }
        }
    }
}
