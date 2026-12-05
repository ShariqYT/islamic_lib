package app.islamiclib.player

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RadialGradient
import android.graphics.RectF
import android.graphics.Shader
import android.os.Handler
import android.os.Looper
import android.util.AttributeSet
import android.view.View
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.exp
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sin
import kotlin.math.sqrt

/**
 * Audio-reactive visualizer with several rendering modes:
 * 0 Spectrum bars · 1 Waveform · 2 Circular · 3 Pulse Orb · 4 Mirror · 5 Geometry.
 *
 * Data comes from [AudioLevels] (filled by the Visualizer in
 * [PlayerService]); when no real data is available it falls back to a
 * synthetic beat-matched signal so the view is always alive while
 * music plays.
 */
class VisualizerView @JvmOverloads constructor(
    context: Context,
    attrs: AttributeSet? = null,
) : View(context, attrs) {

    var mode: Int = 0
    var playing: Boolean = false
    var accentColor: Int = Color.parseColor("#6ea8ff")
    var accent2Color: Int = Color.parseColor("#b18cff")

    private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val path = Path()
    private val rect = RectF()
    private val synthBands = FloatArray(AudioLevels.BANDS)
    private val synthWave = FloatArray(256)

    private var gradient: LinearGradient? = null
    private var gradientForW = -1
    private var gradientForH = -1
    private var gradientForA = 0
    private var gradientForA2 = 0

    private val handler = Handler(Looper.getMainLooper())
    private val ticker = object : Runnable {
        override fun run() {
            invalidate()
            handler.postDelayed(this, 33)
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

    private fun barGradient(w: Int, h: Int): LinearGradient {
        if (gradient == null || gradientForW != w || gradientForH != h ||
            gradientForA != accentColor || gradientForA2 != accent2Color
        ) {
            gradient = LinearGradient(
                0f, h.toFloat(), 0f, 0f,
                accent2Color, accentColor, Shader.TileMode.CLAMP,
            )
            gradientForW = w
            gradientForH = h
            gradientForA = accentColor
            gradientForA2 = accent2Color
        }
        return gradient!!
    }

    /** Returns (bands, waveform, bass) — real when fresh, else synthetic. */
    private fun levels(tMs: Long): Triple<FloatArray, FloatArray, Float> {
        val fresh = AudioLevels.real &&
            System.currentTimeMillis() - AudioLevels.lastUpdateMs < 700
        if (fresh) {
            return Triple(AudioLevels.bands, AudioLevels.waveform, AudioLevels.bass)
        }
        val t = tMs / 1000f
        val phase = (t * 2f) % 1f // ~120 bpm pulse
        val pulse = exp(-phase * 5.5).toFloat()
        val amp = if (playing) 1f else 0.22f
        var bass = 0f
        for (i in 0 until AudioLevels.BANDS) {
            val fall = exp(-i / 6.5).toFloat()
            val wob = kotlin.math.abs(sin(t * 1.9f + i * 0.85f))
            val n = ((sin(i * 127.1 + (tMs / 140).toDouble() * 311.7) * 43758.5453) % 1.0)
                .let { if (it < 0) -it else it }.toFloat()
            var v = (0.1f + pulse * 0.8f * fall + wob * 0.34f * exp(-i / 13f) + n * 0.16f) * amp
            v = v.coerceIn(0.02f, 1f)
            val prev = synthBands[i]
            synthBands[i] = prev + (v - prev) * if (v > prev) 0.55f else 0.18f
            if (i < 5) bass += synthBands[i]
        }
        bass = (bass / 5f) * (0.65f + pulse * 0.5f) * amp
        for (i in synthWave.indices) {
            val p = i.toFloat() / synthWave.size
            synthWave[i] = amp * (
                0.55f * sin(2f * PI.toFloat() * (2f * p + t * 1.4f)) +
                    0.3f * sin(2f * PI.toFloat() * (5f * p - t * 2.2f)) +
                    0.15f * sin(2f * PI.toFloat() * (11f * p + t * 3.1f))
                ) * (0.35f + pulse * 0.65f)
        }
        return Triple(synthBands, synthWave, bass.coerceIn(0f, 1f))
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        val w = width.toFloat()
        val h = height.toFloat()
        if (w <= 0f || h <= 0f) return
        val tMs = System.currentTimeMillis()
        val (bands, wave, bass) = levels(tMs)
        when (mode) {
            1 -> drawWave(canvas, w, h, wave)
            2 -> drawCircular(canvas, w, h, bands, bass, tMs)
            3 -> drawOrb(canvas, w, h, bass, tMs)
            4 -> drawBars(canvas, w, h, bands, mirror = true)
            5 -> drawGeometry(canvas, w, h, bass, tMs)
            else -> drawBars(canvas, w, h, bands, mirror = false)
        }
    }

    private fun drawBars(canvas: Canvas, w: Float, h: Float, bands: FloatArray, mirror: Boolean) {
        val n = AudioLevels.BANDS
        val gap = max(2f, w * 0.006f)
        val barW = max(3f, w / n - gap)
        val baseY = if (mirror) h * 0.55f else h
        val maxH = if (mirror) h * 0.42f else h * 0.92f
        paint.style = Paint.Style.FILL
        paint.shader = barGradient(width, height)
        paint.alpha = 255
        for (i in 0 until n) {
            val bh = max(3f, bands[i] * maxH)
            val x = i * (barW + gap)
            rect.set(x, baseY - bh, x + barW, baseY)
            canvas.drawRoundRect(rect, barW * 0.35f, barW * 0.35f, paint)
            if (mirror) {
                paint.alpha = 90
                rect.set(x, baseY, x + barW, baseY + bh * 0.7f)
                canvas.drawRoundRect(rect, barW * 0.35f, barW * 0.35f, paint)
                paint.alpha = 255
            }
        }
        paint.shader = null
    }

    private fun drawWave(canvas: Canvas, w: Float, h: Float, wave: FloatArray) {
        path.reset()
        val midY = h * 0.55f
        for (px in 0..w.toInt() step 2) {
            val idx = (px / w * (wave.size - 1)).toInt().coerceIn(0, wave.size - 1)
            val y = midY + wave[idx] * h * 0.38f
            if (px == 0) path.moveTo(px.toFloat(), y) else path.lineTo(px.toFloat(), y)
        }
        paint.style = Paint.Style.STROKE
        paint.strokeWidth = 3f
        paint.color = accentColor
        paint.shader = LinearGradient(0f, 0f, w, 0f, accent2Color, accentColor, Shader.TileMode.CLAMP)
        paint.setShadowLayer(14f, 0f, 0f, accentColor)
        canvas.drawPath(path, paint)
        paint.clearShadowLayer()
        paint.shader = null
    }

    private fun drawCircular(canvas: Canvas, w: Float, h: Float, bands: FloatArray, bass: Float, tMs: Long) {
        val cx = w / 2f
        val cy = h / 2f
        val r = min(w, h) * 0.2f * (1f + bass * 0.12f)
        val t = tMs / 1000f
        paint.style = Paint.Style.STROKE
        paint.strokeCap = Paint.Cap.ROUND
        paint.strokeWidth = 3f
        val spokes = 56
        for (i in 0 until spokes) {
            val ang = (i.toFloat() / spokes) * 2f * PI.toFloat() + t * 0.25f
            val v = bands[i % bands.size]
            val r2 = r + 4f + v * r * 1.05f
            paint.color = if (i % 3 == 0) accent2Color else accentColor
            paint.alpha = (90 + v * 165).toInt().coerceIn(0, 255)
            canvas.drawLine(
                cx + cos(ang) * r, cy + sin(ang) * r,
                cx + cos(ang) * r2, cy + sin(ang) * r2,
                paint,
            )
        }
        paint.alpha = 255
        val core = RadialGradient(
            cx, cy, r, intArrayOf(Color.WHITE, accentColor, Color.TRANSPARENT),
            floatArrayOf(0f, 0.55f, 1f), Shader.TileMode.CLAMP,
        )
        paint.style = Paint.Style.FILL
        paint.shader = core
        canvas.drawCircle(cx, cy, r, paint)
        paint.shader = null
    }

    private fun drawOrb(canvas: Canvas, w: Float, h: Float, bass: Float, tMs: Long) {
        val cx = w / 2f
        val cy = h / 2f
        val baseR = min(w, h) * 0.16f
        val t = tMs / 1000f
        paint.style = Paint.Style.STROKE
        paint.strokeWidth = 2.5f
        for (k in 0..2) {
            val p = (t * 0.35f + k / 3f) % 1f
            paint.color = accent2Color
            paint.alpha = ((1f - p) * 130).toInt()
            canvas.drawCircle(cx, cy, baseR * (1f + p * 2.2f), paint)
        }
        paint.alpha = 255
        val coreR = baseR * (0.85f + bass * 0.55f)
        val core = RadialGradient(
            cx, cy, coreR * 1.7f, intArrayOf(Color.WHITE, accentColor, Color.TRANSPARENT),
            floatArrayOf(0f, 0.35f, 1f), Shader.TileMode.CLAMP,
        )
        paint.style = Paint.Style.FILL
        paint.shader = core
        canvas.drawCircle(cx, cy, coreR * 1.7f, paint)
        paint.shader = null
        paint.color = accentColor
        paint.alpha = 200
        for (i in 0 until 16) {
            val ang = t * (0.7f + i * 0.02f) + i * 2.4f
            val rr = baseR * (1.55f + 0.3f * sin(t * 1.3f + i))
            canvas.drawCircle(cx + cos(ang) * rr, cy + sin(ang) * rr, 2f + (i % 3), paint)
        }
        paint.alpha = 255
    }

    private fun drawGeometry(canvas: Canvas, w: Float, h: Float, bass: Float, tMs: Long) {
        val cx = w / 2f
        val cy = h / 2f
        val r = min(w, h) * 0.34f * (1f + bass * 0.18f)
        val rot = tMs / 1000f * 0.3f
        paint.style = Paint.Style.STROKE
        paint.strokeWidth = 2.5f
        star(canvas, cx, cy, r, rot, accentColor, 230)
        star(canvas, cx, cy, r * 0.72f, rot + PI.toFloat() / 16f, accent2Color, 170)
        paint.style = Paint.Style.FILL
        paint.color = accentColor
        paint.alpha = 255
        canvas.drawCircle(cx, cy, 4f + bass * 12f, paint)
    }

    private fun star(
        canvas: Canvas, cx: Float, cy: Float, radius: Float,
        rotation: Float, color: Int, alpha: Int,
    ) {
        path.reset()
        for (i in 0 until 16) {
            val ang = rotation + (i / 16f) * 2f * PI.toFloat()
            val rr = if (i % 2 == 0) radius else radius * 0.58f
            val x = cx + cos(ang) * rr
            val y = cy + sin(ang) * rr
            if (i == 0) path.moveTo(x, y) else path.lineTo(x, y)
        }
        path.close()
        paint.color = color
        paint.alpha = alpha
        paint.setShadowLayer(12f, 0f, 0f, color)
        canvas.drawPath(path, paint)
        paint.clearShadowLayer()
        paint.alpha = 255
    }

    companion object {
        val MODE_NAMES = listOf("Spectrum", "Waveform", "Circular", "Pulse Orb", "Mirror", "Geometry")
    }
}
