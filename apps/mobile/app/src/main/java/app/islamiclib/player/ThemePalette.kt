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
)

/**
 * Maps a theme name (matching the desktop app) to a full [ThemePalette].
 * Kept as a pure lookup so the visual system stays consistent across
 * platforms.
 */
object ThemePalettes {
    val ALL: Map<String, ThemePalette> = mapOf(
        "watermelon" to ThemePalette(
            0xFF101A17.toInt(), 0xFF17231F.toInt(), 0xFF20302A.toInt(), 0xFF2B3D35.toInt(),
            0xFFFF7182.toInt(), 0xFFF1F7F3.toInt(), 0xFFA8BBB0.toInt(), 0xFF191119.toInt(),
        ),
        "midnight" to ThemePalette(
            0xFF101013.toInt(), 0xFF16161A.toInt(), 0xFF1C1C22.toInt(), 0xFF26262E.toInt(),
            0xFFB8A6FF.toInt(), 0xFFF3F1F5.toInt(), 0xFFA5A1AC.toInt(), 0xFF19161F.toInt(),
        ),
        "aurora" to ThemePalette(
            0xFF0B1214.toInt(), 0xFF111B1D.toInt(), 0xFF172426.toInt(), 0xFF213436.toInt(),
            0xFF8DD6C7.toInt(), 0xFFEDF4F1.toInt(), 0xFF9EB4B1.toInt(), 0xFF10201F.toInt(),
        ),
        "dune" to ThemePalette(
            0xFF211C17.toInt(), 0xFF2A241E.toInt(), 0xFF352C23.toInt(), 0xFF43372B.toInt(),
            0xFFD4AD78.toInt(), 0xFFF4EADB.toInt(), 0xFFBBAA95.toInt(), 0xFF282016.toInt(),
        ),
        "rose" to ThemePalette(
            0xFF1A1117.toInt(), 0xFF241A20.toInt(), 0xFF34202A.toInt(), 0xFF452C38.toInt(),
            0xFFFA8BAF.toInt(), 0xFFFBEAF0.toInt(), 0xFFC79AA6.toInt(), 0xFF2A161C.toInt(),
        ),
        "ocean" to ThemePalette(
            0xFF0C1722.toInt(), 0xFF122436.toInt(), 0xFF1D3346.toInt(), 0xFF28455C.toInt(),
            0xFF79C8EE.toInt(), 0xFFEAF4FA.toInt(), 0xFF9FB8C9.toInt(), 0xFF10202E.toInt(),
        ),
        "amethyst" to ThemePalette(
            0xFF100E1B.toInt(), 0xFF181427.toInt(), 0xFF211C34.toInt(), 0xFF312949.toInt(),
            0xFFBD9AFF.toInt(), 0xFFEFEBFF.toInt(), 0xFFB3A6C8.toInt(), 0xFF1E1630.toInt(),
        ),
        "forest" to ThemePalette(
            0xFF0C1712.toInt(), 0xFF122419.toInt(), 0xFF1F3328.toInt(), 0xFF2C4838.toInt(),
            0xFF90CDA7.toInt(), 0xFFE8F5EE.toInt(), 0xFF9FB8A8.toInt(), 0xFF12231A.toInt(),
        ),
        "indigo" to ThemePalette(
            0xFF0D1020.toInt(), 0xFF161A2C.toInt(), 0xFF1D2240.toInt(), 0xFF2A3160.toInt(),
            0xFF8EA2FF.toInt(), 0xFFEEF0FF.toInt(), 0xFFA6ADC8.toInt(), 0xFF1A1C30.toInt(),
        ),
        "ember" to ThemePalette(
            0xFF1A1010.toInt(), 0xFF241614.toInt(), 0xFF33201C.toInt(), 0xFF442C25.toInt(),
            0xFFFF9A5A.toInt(), 0xFFFBECE4.toInt(), 0xFFC2A89C.toInt(), 0xFF2A1610.toInt(),
        ),
        "mint" to ThemePalette(
            0xFF0C1715.toInt(), 0xFF10221E.toInt(), 0xFF1D3530.toInt(), 0xFF2A4A42.toInt(),
            0xFF6FE0C0.toInt(), 0xFFE6F7F0.toInt(), 0xFF9FC4B8.toInt(), 0xFF102320.toInt(),
        ),
    )

    val NAMES: List<String> = ALL.keys.sorted()

    fun forName(theme: String): ThemePalette =
        ALL[theme] ?: ALL.getValue("watermelon")

    /** Theme name -> Android theme style resource id. */
    fun styleRes(context: Context, theme: String): Int {
        val pkg = context.packageName
        val variant = when (theme) {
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
