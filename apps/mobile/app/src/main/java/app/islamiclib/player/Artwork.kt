package app.islamiclib.player

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RadialGradient
import android.graphics.Shader
import android.graphics.Typeface
import android.util.LruCache
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.sin

/**
 * Procedural "generated cover art" for tracks that carry no embedded artwork:
 * a deep gradient seeded by the track, a repeating 8-pointed star lattice
 * (the khatam al-nuzumi motif used across Islamic ornament), a champagne-gold
 * medallion ring, and a serif monogram — so every imported nasheed gets a
 * unique, intentional-looking sleeve instead of a blank letter tile.
 *
 * Bitmaps are 192px and cached by seed — cheap enough to bind from a list.
 */
object Artwork {
    private const val SIZE = 192
    private const val GOLD = 0xFFD8B56B.toInt()
    private const val IVORY = 0xFFF4EDDC.toInt()

    private val cache = LruCache<String, Bitmap>(96)

    /** Deterministic hue seed for a key (same key → same artwork, always). */
    fun hueFor(key: String): Int = abs(key.hashCode() % 360)

    /** Cached arabesque sleeve for [seedKey]; [letter] is drawn in the medallion. */
    fun bitmap(seedKey: String, letter: String): Bitmap {
        val key = "$seedKey|$letter"
        cache.get(key)?.let { return it }
        val bitmap = render(seedKey, letter.trim().firstOrNull()?.uppercaseChar() ?: '♪')
        cache.put(key, bitmap)
        return bitmap
    }

    /** 8-pointed khatam star path centred on (cx, cy). */
    private fun starPath(cx: Float, cy: Float, outerRadius: Float, innerRatio: Float = 0.42f): Path {
        val inner = outerRadius * innerRatio
        val path = Path()
        for (i in 0 until 16) {
            val radius = if (i % 2 == 0) outerRadius else inner
            // Start at 90° (top) and step 22.5° per vertex.
            val angle = Math.toRadians(90.0 - i * 22.5)
            val x = cx + (radius * cos(angle)).toFloat()
            val y = cy - (radius * sin(angle)).toFloat()
            if (i == 0) path.moveTo(x, y) else path.lineTo(x, y)
        }
        path.close()
        return path
    }

    private fun render(seedKey: String, letter: Char): Bitmap {
        val hue = hueFor(seedKey).toFloat()
        val bitmap = Bitmap.createBitmap(SIZE, SIZE, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)
        val paint = Paint(Paint.ANTI_ALIAS_FLAG)

        // -- 1 · Deep sleeve gradient -------------------------------------
        paint.shader = LinearGradient(
            0f, 0f, 0f, SIZE.toFloat(),
            intArrayOf(
                Color.HSVToColor(floatArrayOf(hue, 0.52f, 0.38f)),
                Color.HSVToColor(floatArrayOf(hue, 0.56f, 0.24f)),
                Color.HSVToColor(floatArrayOf(hue, 0.66f, 0.13f)),
            ),
            floatArrayOf(0f, 0.55f, 1f),
            Shader.TileMode.CLAMP,
        )
        canvas.drawRect(0f, 0f, SIZE.toFloat(), SIZE.toFloat(), paint)
        paint.shader = null

        // -- 2 · Soft key light from the upper left ------------------------
        paint.shader = RadialGradient(
            SIZE * 0.18f, SIZE * 0.14f, SIZE * 0.95f,
            intArrayOf(withAlpha(Color.WHITE, 34), withAlpha(Color.WHITE, 0)),
            floatArrayOf(0f, 1f),
            Shader.TileMode.CLAMP,
        )
        canvas.drawRect(0f, 0f, SIZE.toFloat(), SIZE.toFloat(), paint)
        paint.shader = null

        // -- 3 · Khatam lattice field ---------------------------------------
        val lattice = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeWidth = 1.5f
            color = Color.HSVToColor(floatArrayOf(hue, 0.30f, 0.78f))
            alpha = 26
        }
        val step = 34f
        var row = 0
        var y = 12f
        while (y < SIZE + step) {
            val offset = if (row % 2 == 0) 0f else step / 2f
            var x = 8f + offset
            while (x < SIZE + step) {
                canvas.drawPath(starPath(x, y, 11.5f), lattice)
                x += step
            }
            y += step * 0.9f
            row++
        }

        // -- 4 · Concentric hairline orbit around the medallion -------------
        val orbit = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeWidth = 1.2f
            color = GOLD
            alpha = 64
        }
        canvas.drawCircle(SIZE / 2f, SIZE / 2f, 74f, orbit)

        // -- 5 · Medallion disc + double gold ring ---------------------------
        val disc = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.FILL
            shader = RadialGradient(
                SIZE / 2f, SIZE / 2f - 10f, 60f,
                intArrayOf(Color.HSVToColor(floatArrayOf(hue, 0.42f, 0.16f)), Color.HSVToColor(floatArrayOf(hue, 0.55f, 0.07f))),
                floatArrayOf(0f, 1f),
                Shader.TileMode.CLAMP,
            )
        }
        canvas.drawCircle(SIZE / 2f, SIZE / 2f, 55f, disc)

        val ringOuter = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeWidth = 3.1f
            color = GOLD
            alpha = 226
        }
        canvas.drawCircle(SIZE / 2f, SIZE / 2f, 55f, ringOuter)
        val ringInner = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeWidth = 1.1f
            color = GOLD
            alpha = 150
        }
        canvas.drawCircle(SIZE / 2f, SIZE / 2f, 47.5f, ringInner)

        // -- 6 · Corner rosettes --------------------------------------------
        val rosette = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.FILL
            color = GOLD
            alpha = 150
        }
        val corner = 15.5f
        for ((cx, cy) in listOf(
            corner to corner,
            (SIZE - corner) to corner,
            corner to (SIZE - corner),
            (SIZE - corner) to (SIZE - corner),
        )) {
            canvas.drawPath(starPath(cx, cy, 6.4f, 0.46f), rosette)
        }

        // -- 7 · Serif monogram ----------------------------------------------
        val monogram = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            typeface = Typeface.create(Typeface.SERIF, Typeface.BOLD)
            textSize = 58f
            color = IVORY
            textAlign = Paint.Align.CENTER
            setShadowLayer(6f, 0f, 2f, 0x66000000)
        }
        val baseline = SIZE / 2f - (monogram.ascent() + monogram.descent()) / 2f
        canvas.drawText(letter.toString(), SIZE / 2f, baseline, monogram)

        // -- 8 · Vignette ------------------------------------------------------
        paint.shader = RadialGradient(
            SIZE / 2f, SIZE / 2f, SIZE * 0.72f,
            intArrayOf(withAlpha(Color.BLACK, 0), withAlpha(Color.BLACK, 66)),
            floatArrayOf(0.62f, 1f),
            Shader.TileMode.CLAMP,
        )
        canvas.drawRect(0f, 0f, SIZE.toFloat(), SIZE.toFloat(), paint)
        paint.shader = null

        return bitmap
    }

    private fun withAlpha(color: Int, alpha: Int): Int =
        (color and 0x00ffffff) or (alpha.coerceIn(0, 255) shl 24)
}
