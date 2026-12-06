package app.islamiclib.player

import android.content.Context
import android.graphics.Canvas
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RadialGradient
import android.graphics.Shader
import android.util.AttributeSet
import android.view.View
import kotlin.math.cos
import kotlin.math.sin

/**
 * Ambient "listening room" field behind the native surfaces:
 * a near-black emerald gradient, two soft colour washes (jade above-left,
 * champagne gold below-right) and a faint khatam (8-pointed star) lattice —
 * the signature ornament of Islamic art. Static and cheap: no animation,
 * no blur pass; redrawn only when palette changes.
 */
class GlassBackdropView @JvmOverloads constructor(
    context: Context,
    attrs: AttributeSet? = null,
) : View(context, attrs) {
    private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val star = Path()
    private var baseColor: Int = 0xFF08110D.toInt()
    private var accentColor: Int = 0xFF3FD6A4.toInt()
    private var secondaryColor: Int = 0xFF152B21.toInt()

    init {
        // Unit khatam star, scaled per draw via canvas save/translate/scale.
        val outer = 1f
        val inner = 0.42f
        for (i in 0 until 16) {
            val radius = if (i % 2 == 0) outer else inner
            val angle = Math.toRadians(90.0 - i * 22.5)
            val x = (radius * cos(angle)).toFloat()
            val y = (-radius * sin(angle)).toFloat()
            if (i == 0) star.moveTo(x, y) else star.lineTo(x, y)
        }
        star.close()
    }

    fun setPalette(base: Int, accent: Int, secondary: Int) {
        baseColor = base
        accentColor = accent
        secondaryColor = secondary
        invalidate()
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        val w = width.toFloat()
        val h = height.toFloat()
        if (w <= 0f || h <= 0f) return

        // -- 1 · Canvas: vertical emerald gradient (top lifts, bottom sinks) --
        val canvasTop = mixColor(baseColor, 0xFFFFFFFF.toInt(), 0.045f)
        paint.shader = LinearGradient(
            0f, 0f, 0f, h,
            intArrayOf(canvasTop, baseColor),
            floatArrayOf(0f, 1f),
            Shader.TileMode.CLAMP,
        )
        canvas.drawRect(0f, 0f, w, h, paint)
        paint.shader = null

        // -- 2 · Jade wash, top-left -----------------------------------------
        paint.shader = RadialGradient(
            w * 0.10f,
            h * 0.09f,
            w * 0.85f,
            intArrayOf(withAlpha(accentColor, 34), withAlpha(accentColor, 0)),
            floatArrayOf(0f, 1f),
            Shader.TileMode.CLAMP,
        )
        canvas.drawRect(0f, 0f, w, h, paint)

        // -- 3 · Champagne gold wash, bottom-right -----------------------------
        val gold = 0xFFD8B56B.toInt()
        paint.shader = RadialGradient(
            w * 0.96f,
            h * 0.88f,
            w * 0.72f,
            intArrayOf(withAlpha(gold, 22), withAlpha(gold, 0)),
            floatArrayOf(0f, 1f),
            Shader.TileMode.CLAMP,
        )
        canvas.drawRect(0f, 0f, w, h, paint)
        paint.shader = null

        // -- 4 · Faint khatam lattice ------------------------------------------
        paint.style = Paint.Style.STROKE
        paint.strokeWidth = 1.15f * resources.displayMetrics.density
        paint.color = accentColor
        paint.alpha = 16
        val step = 56f * resources.displayMetrics.density
        var row = 0
        var y = -step * 0.25f
        while (y < h + step) {
            val offset = if (row % 2 == 0) 0f else step / 2f
            var x = -step * 0.25f + offset
            while (x < w + step) {
                canvas.save()
                canvas.translate(x, y)
                canvas.scale(step * 0.30f, step * 0.30f)
                canvas.drawPath(star, paint)
                canvas.restore()
                x += step
            }
            y += step * 0.92f
            row++
        }
        paint.style = Paint.Style.FILL
        paint.alpha = 255

        // -- 5 · Top-scrim so the status bar melts into the canvas ------------
        paint.shader = LinearGradient(
            0f, 0f, 0f, 96f * resources.displayMetrics.density,
            intArrayOf(withAlpha(baseColor, 150), withAlpha(baseColor, 0)),
            floatArrayOf(0f, 1f),
            Shader.TileMode.CLAMP,
        )
        canvas.drawRect(0f, 0f, w, 96f * resources.displayMetrics.density, paint)
        paint.shader = null
    }

    private fun mixColor(from: Int, to: Int, amount: Float): Int {
        val t = amount.coerceIn(0f, 1f)
        return android.graphics.Color.rgb(
            (android.graphics.Color.red(from) + (android.graphics.Color.red(to) - android.graphics.Color.red(from)) * t).toInt(),
            (android.graphics.Color.green(from) + (android.graphics.Color.green(to) - android.graphics.Color.green(from)) * t).toInt(),
            (android.graphics.Color.blue(from) + (android.graphics.Color.blue(to) - android.graphics.Color.blue(from)) * t).toInt(),
        )
    }

    private fun withAlpha(color: Int, alpha: Int): Int =
        (color and 0x00ffffff) or (alpha.coerceIn(0, 255) shl 24)
}
