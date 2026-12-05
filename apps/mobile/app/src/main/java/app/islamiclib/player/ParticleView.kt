package app.islamiclib.player

import android.content.Context
import android.graphics.Color
import android.graphics.Paint
import android.os.Handler
import android.os.Looper
import android.util.AttributeSet
import android.view.View
import kotlin.math.sin

/**
 * Ambient drifting particles behind the whole player screen. Density and
 * colour are driven by the appearance settings in [MainActivity].
 */
class ParticleView @JvmOverloads constructor(
    context: Context,
    attrs: AttributeSet? = null,
) : View(context, attrs) {

    var particlesEnabled: Boolean = true
        set(value) {
            field = value
            visibility = if (value) View.VISIBLE else View.GONE
        }

    var particleColor: Int = Color.parseColor("#6ea8ff")
    var particleColor2: Int = Color.parseColor("#b18cff")

    var density: Int = 80
        set(value) {
            field = value
            if (width > 0 && height > 0) rebuild(width.toFloat(), height.toFloat())
        }

    private data class Particle(
        var x: Float, var y: Float, val r: Float,
        val speed: Float, val drift: Float, val phase: Float, val second: Boolean,
    )

    private val particles = mutableListOf<Particle>()
    private val paint = Paint(Paint.ANTI_ALIAS_FLAG)

    private val handler = Handler(Looper.getMainLooper())
    private val ticker = object : Runnable {
        override fun run() {
            if (particlesEnabled) invalidate()
            handler.postDelayed(this, 50)
        }
    }

    override fun onAttachedToWindow() {
        super.onAttachedToWindow()
        handler.removeCallbacks(ticker)
        handler.post(ticker)
    }

    override fun onDetachedFromWindow() {
        handler.removeCallbacks(ticker)
        super.onDetachedFromWindow()
    }

    override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
        super.onSizeChanged(w, h, oldw, oldh)
        if (w > 0 && h > 0) rebuild(w.toFloat(), h.toFloat())
    }

    private fun rebuild(w: Float, h: Float) {
        particles.clear()
        val random = java.util.Random(42)
        repeat(density.coerceAtLeast(0)) {
            particles += Particle(
                x = random.nextFloat() * w,
                y = random.nextFloat() * h,
                r = 1.2f + random.nextFloat() * 3.2f,
                speed = 0.35f + random.nextFloat() * 1.1f,
                drift = 0.4f + random.nextFloat() * 1.2f,
                phase = random.nextFloat() * 6.28f,
                second = random.nextFloat() > 0.65f,
            )
        }
    }

    override fun onDraw(canvas: android.graphics.Canvas) {
        super.onDraw(canvas)
        if (!particlesEnabled || particles.isEmpty()) return
        val w = width.toFloat()
        val h = height.toFloat()
        val t = System.currentTimeMillis()
        val bass = if (AudioLevels.real &&
            System.currentTimeMillis() - AudioLevels.lastUpdateMs < 700
        ) AudioLevels.bass else 0f
        paint.style = Paint.Style.FILL
        for (p in particles) {
            p.y -= p.speed * (0.7f + bass * 1.3f)
            p.x += sin(t * 0.0004f + p.phase) * p.drift * 0.35f
            if (p.y < -6f) {
                p.y = h + 6f
                p.x = Math.random().toFloat() * w
            }
            if (p.x < -6f) p.x = w + 6f
            if (p.x > w + 6f) p.x = -6f
            val tw = 0.5f + 0.5f * sin(t * 0.001f + p.phase)
            paint.alpha = ((0.12f + tw * 0.5f) * (0.7f + bass * 0.6f) * 255).toInt().coerceIn(0, 255)
            paint.color = if (p.second) particleColor2 else particleColor
            canvas.drawCircle(p.x, p.y, p.r * (0.85f + bass * 0.4f), paint)
        }
        paint.alpha = 255
    }
}
