package app.islamiclib.player

import android.content.Context
import androidx.annotation.ColorInt

/**
 * A complete resolved color set for the player UI, derived from a theme
 * name. Used by [GlassBackdropView], [VisualizerView], the track adapter
 * and the activity chrome so the visual system stays consistent.
 */
data class ThemePalette(
    @ColorInt val base: Int,
    @ColorInt val surface: Int,
    @ColorInt val surface2: Int,
    @ColorInt val surface3: Int,
    @ColorInt val accent: Int,
    @ColorInt val text: Int,
    @ColorInt val muted: Int,
    @ColorInt val onAccent: Int,
    @ColorInt val gold: Int = 0xFFD8B56B.toInt(),
)

/**
 * Maps a theme name (matching the desktop app) to a full [ThemePalette].
 * Kept as a pure lookup so the visual system stays consistent across
 * platforms.
 */
object ThemePalettes {
    val ALL: Map<String, ThemePalette> = mapOf(
        "emerald" to ThemePalette(
            0xFF08110D.toInt(), 0xFF0E1B15.toInt(), 0xFF152B21.toInt(), 0xFF1D362A.toInt(),
            0xFF3FD6A4.toInt(), 0xFFEDE8DA.toInt(), 0xFF8FAF9C.toInt(), 0xFF06231A.toInt(),
        ),
        "watermelon" to ThemePalette(
            0xFF120E10.toInt(), 0xFF1B1418.toInt(), 0xFF241B21.toInt(), 0xFF32242C.toInt(),
            0xFFFF8FA0.toInt(), 0xFFF5EEF0.toInt(), 0xFFB08F97.toInt(), 0xFF231117.toInt(),
        ),
        "midnight" to ThemePalette(
            0xFF101018.toInt(), 0xFF17171F.toInt(), 0xFF1F1F29.toInt(), 0xFF2A2A36.toInt(),
            0xFFB7A9FF.toInt(), 0xFFEFECF7.toInt(), 0xFF9C97AD.toInt(), 0xFF1D1830.toInt(),
        ),
        "aurora" to ThemePalette(
            0xFF0B1216.toInt(), 0xFF121E22.toInt(), 0xFF182A2F.toInt(), 0xFF21363C.toInt(),
            0xFF8FE0D0.toInt(), 0xFFECF6F2.toInt(), 0xFF96B3B1.toInt(), 0xFF102420.toInt(),
        ),
        "dune" to ThemePalette(
            0xFF1E1811.toInt(), 0xFF292117.toInt(), 0xFF342A1F.toInt(), 0xFF423425.toInt(),
            0xFFD9B878.toInt(), 0xFFF3EADA.toInt(), 0xFFB0A089.toInt(), 0xFF282014.toInt(),
        ),
        "rose" to ThemePalette(
            0xFF1C1217.toInt(), 0xFF271820.toInt(), 0xFF33212B.toInt(), 0xFF412C36.toInt(),
            0xFFF492B3.toInt(), 0xFFFAEBF0.toInt(), 0xFFB78E9B.toInt(), 0xFF2A161C.toInt(),
        ),
        "ocean" to ThemePalette(
            0xFF0B141F.toInt(), 0xFF11202F.toInt(), 0xFF17293B.toInt(), 0xFF203550.toInt(),
            0xFF7DC8F0.toInt(), 0xFFE9F3F9.toInt(), 0xFF93AEC2.toInt(), 0xFF10202E.toInt(),
        ),
        "amethyst" to ThemePalette(
            0xFF110F1C.toInt(), 0xFF191628.toInt(), 0xFF221E34.toInt(), 0xFF2D2846.toInt(),
            0xFFC09CFF.toInt(), 0xFFF0ECFF.toInt(), 0xFFA497C0.toInt(), 0xFF1E1630.toInt(),
        ),
        "forest" to ThemePalette(
            0xFF0B170F.toInt(), 0xFF102014.toInt(), 0xFF162A1E.toInt(), 0xFF1F372A.toInt(),
            0xFF93D3A6.toInt(), 0xFFE9F6EC.toInt(), 0xFF92AF9B.toInt(), 0xFF12231A.toInt(),
        ),
        "indigo" to ThemePalette(
            0xFF0D1022.toInt(), 0xFF141731.toInt(), 0xFF1B1E3E.toInt(), 0xFF262C54.toInt(),
            0xFF8FA3FF.toInt(), 0xFFECEFFE.toInt(), 0xFF99A1CB.toInt(), 0xFF1A1C30.toInt(),
        ),
        "ember" to ThemePalette(
            0xFF1B100D.toInt(), 0xFF251713.toInt(), 0xFF332017.toInt(), 0xFF422B20.toInt(),
            0xFFFF9F63.toInt(), 0xFFFAECE0.toInt(), 0xFFB99E90.toInt(), 0xFF2A1610.toInt(),
        ),
        "mint" to ThemePalette(
            0xFF0B1614.toInt(), 0xFF10201C.toInt(), 0xFF162B26.toInt(), 0xFF1F3831.toInt(),
            0xFF6FE3BF.toInt(), 0xFFE7F8EF.toInt(), 0xFF8FB8AB.toInt(), 0xFF102320.toInt(),
        ),
    )

    val NAMES: List<String> = ALL.keys.sorted()

    fun forName(theme: String): ThemePalette =
        ALL[theme] ?: ALL.getValue("emerald")

    /** Theme name -> Android theme style resource id. */
    fun styleRes(context: Context, theme: String): Int {
        val pkg = context.packageName
        val variant = when (theme) {
            "emerald" -> "Emerald"
            "midnight" -> "Midnight"
            "aurora" -> "Aurora"
            "dune" -> "Dune"
            "rose" -> "Rose"
            "ocean" -> "Ocean"
            "amethyst" -> "Amethyst"
            "forest" -> "Forest"
            "indigo" -> "Indigo"
            "ember" -> "Ember"
            "mint" -> "Mint"
            else -> "Watermelon"
        }
        return context.resources.getIdentifier(
            "AppTheme.$variant", "style", pkg
        )
    }
}
