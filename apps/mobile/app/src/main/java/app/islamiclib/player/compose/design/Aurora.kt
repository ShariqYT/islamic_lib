package app.islamiclib.player.compose.design

import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

/**
 * "Aurora Stage" design tokens, shared by every Compose surface so the
 * Android app speaks the same visual language as the desktop app.
 *
 * Desktop counterpart lives in apps/desktop/src/index.css (`--bg`, `--surface*`,
 * `--accent`, `--hairline`, …) — keep the two in sync when tuning.
 */
object Aurora {
    /** Desktop `--line`: text at 10% opacity. Hairline borders on glass panels. */
    const val HAIRLINE_ALPHA = 0.10f

    /** Slightly stronger hairline for dividers on raised surfaces (`--line-strong`). */
    const val HAIRLINE_STRONG_ALPHA = 0.20f

    /** Glass panel fill: the surface color at this opacity lets the backdrop bleed through. */
    const val PANEL_ALPHA = 0.82f

    /** Compact panel used for bottom bars, sheets and the mini player. */
    const val ELEVATED_PANEL_ALPHA = 0.88f

    /** Accent glow alpha used behind the artwork / hero art (desktop `--glow`). */
    const val GLOW_ALPHA = 0.16f

    val RADIUS_CARD = 22.dp
    val RADIUS_PANEL = 18.dp
    val RADIUS_CONTROL = 14.dp
    val RADIUS_CHIP = 999.dp
}

/** 1dp hairline stroke color derived from the palette's text color (desktop `--line`). */
fun hairline(text: Color, alpha: Float = Aurora.HAIRLINE_ALPHA): Color = text.copy(alpha = alpha)

/**
 * Artwork brush seeded from [hue] — same idea as the desktop "artwork from seed hue"
 * and the classic `artworkGradient` on Android.
 */
fun hueBrush(hue: Int, base: Color): Brush = Brush.linearGradient(
    colors = listOf(
        Color.hsv(hue.toFloat(), 0.30f, 0.46f),
        Color.hsv(hue.toFloat(), 0.24f, 0.30f),
        base,
    ),
)

/** Vertical gradient used by full-screen Compose surfaces: base -> base at 94% opacity. */
fun stageBackground(base: Color): Brush =
    Brush.verticalGradient(listOf(base, base.copy(alpha = 0.94f)))

/** Accent aura behind hero artwork (desktop `--glow` radial gradient). */
fun accentAura(accent: Color): Brush = Brush.radialGradient(
    colors = listOf(accent.copy(alpha = Aurora.GLOW_ALPHA), Color.Transparent),
    radius = 720f,
)

/** Glass card modifier: soft shadow + rounded clip; the background is applied by the caller
 *  because callers pick between panel and elevated-panel fills. */
fun Modifier.glassShadow(elevation: Dp = 18.dp): Modifier =
    this.shadow(elevation, androidx.compose.foundation.shape.RoundedCornerShape(Aurora.RADIUS_CARD), clip = false)

fun Modifier.panelClip(): Modifier =
    this.clip(androidx.compose.foundation.shape.RoundedCornerShape(Aurora.RADIUS_PANEL))
