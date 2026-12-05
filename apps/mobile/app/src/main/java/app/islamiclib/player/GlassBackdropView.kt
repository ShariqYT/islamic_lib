package app.islamiclib.player

import android.content.Context
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.RadialGradient
import android.graphics.Shader
import android.util.AttributeSet
import android.view.View

/** Static, low-cost ambient color field behind the native glass surfaces. */
class GlassBackdropView @JvmOverloads constructor(
    context: Context,
    attrs: AttributeSet? = null,
) : View(context, attrs) {
    private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
    private var baseColor: Int = 0xff0a0a0b.toInt()
    private var accentColor: Int = 0xff8ab4ff.toInt()
    private var secondaryColor: Int = 0xff1a1a1e.toInt()

    fun setPalette(base: Int, accent: Int, secondary: Int) {
        baseColor = base
        accentColor = accent
        secondaryColor = secondary
        invalidate()
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        canvas.drawColor(baseColor)
        val w = width.toFloat()
        val h = height.toFloat()
        if (w <= 0f || h <= 0f) return

        // Two static radial washes: no bitmap, blur pass, or animation loop.
        paint.shader = RadialGradient(
            w * 0.08f,
            h * 0.12f,
            w * 0.82f,
            intArrayOf(withAlpha(accentColor, 34), withAlpha(accentColor, 0)),
            floatArrayOf(0f, 1f),
            Shader.TileMode.CLAMP,
        )
        canvas.drawRect(0f, 0f, w, h, paint)

        paint.shader = RadialGradient(
            w * 0.95f,
            h * 0.86f,
            w * 0.68f,
            intArrayOf(withAlpha(secondaryColor, 45), withAlpha(secondaryColor, 0)),
            floatArrayOf(0f, 1f),
            Shader.TileMode.CLAMP,
        )
        canvas.drawRect(0f, 0f, w, h, paint)
        paint.shader = null
    }

    private fun withAlpha(color: Int, alpha: Int): Int =
        (color and 0x00ffffff) or (alpha.coerceIn(0, 255) shl 24)
}
