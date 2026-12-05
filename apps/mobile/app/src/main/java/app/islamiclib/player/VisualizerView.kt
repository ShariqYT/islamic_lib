package app.islamiclib.player

import android.content.Context
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Path
import android.util.AttributeSet
import android.view.View
import kotlin.math.max

/** Restrained audio visualizer: Spectrum, Waveform, or Mirror. */
class VisualizerView @JvmOverloads constructor(
    context: Context,
    attrs: AttributeSet? = null,
) : View(context, attrs) {

    var mode: Int = 0
        set(value) { field = value.coerceIn(0, MODE_NAMES.lastIndex); invalidate() }
    var playing: Boolean = false
        set(value) {
            field = value
            removeCallbacks(ticker)
            if (value && isAttachedToWindow) post(ticker) else invalidate()
        }
    var accentColor: Int = 0xfff4f4f5.toInt()
        set(value) { field = value; paint.color = value; invalidate() }

    private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = accentColor
        strokeCap = Paint.Cap.ROUND
        strokeJoin = Paint.Join.ROUND
    }
    private val path = Path()
    private val ticker = object : Runnable {
        override fun run() {
            if (playing && isAttachedToWindow) {
                invalidate()
                postDelayed(this, 33L)
            }
        }
    }

    override fun onAttachedToWindow() {
        super.onAttachedToWindow()
        removeCallbacks(ticker)
        if (playing) post(ticker)
    }

    override fun onDetachedFromWindow() {
        removeCallbacks(ticker)
        super.onDetachedFromWindow()
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        val w = width.toFloat()
        val h = height.toFloat()
        if (w <= 0f || h <= 0f) return

        val hasFreshAudio = playing && AudioLevels.real &&
            System.currentTimeMillis() - AudioLevels.lastUpdateMs < 700L
        when (mode) {
            1 -> drawWave(canvas, w, h, hasFreshAudio)
            2 -> drawBars(canvas, w, h, hasFreshAudio, mirror = true)
            else -> drawBars(canvas, w, h, hasFreshAudio, mirror = false)
        }
    }

    private fun drawBars(canvas: Canvas, w: Float, h: Float, active: Boolean, mirror: Boolean) {
        val count = AudioLevels.BANDS
        val gap = max(2f, w * 0.006f)
        val barWidth = max(2f, (w - gap * (count - 1)) / count)
        val centerY = h * 0.52f
        val maxHeight = if (mirror) h * 0.40f else h * 0.84f
        paint.style = Paint.Style.FILL
        paint.color = accentColor
        paint.alpha = if (active) 220 else 100
        for (i in 0 until count) {
            val level = if (active) AudioLevels.bands[i].coerceIn(0f, 1f) else 0f
            val barHeight = if (active) max(2f, level * maxHeight) else 1.5f
            val left = i * (barWidth + gap)
            val top = if (mirror) centerY - barHeight else h - barHeight
            canvas.drawRoundRect(left, top, left + barWidth, if (mirror) centerY else h, 1.5f, 1.5f, paint)
            if (mirror && active) {
                paint.alpha = 72
                canvas.drawRoundRect(left, centerY, left + barWidth, centerY + barHeight * 0.7f, 1.5f, 1.5f, paint)
                paint.alpha = 220
            }
        }
        paint.alpha = 255
    }

    private fun drawWave(canvas: Canvas, w: Float, h: Float, active: Boolean) {
        val samples = AudioLevels.waveform
        val centerY = h * 0.52f
        path.reset()
        if (!active) {
            path.moveTo(0f, centerY)
            path.lineTo(w, centerY)
        } else {
            val step = 2
            for (x in 0..w.toInt() step step) {
                val index = ((x / w) * (samples.size - 1)).toInt().coerceIn(0, samples.lastIndex)
                val y = centerY + samples[index].coerceIn(-1f, 1f) * h * 0.38f
                if (x == 0) path.moveTo(0f, y) else path.lineTo(x.toFloat(), y)
            }
        }
        paint.style = Paint.Style.STROKE
        paint.strokeWidth = if (active) 1.6f * resources.displayMetrics.density else 1f
        paint.color = accentColor
        paint.alpha = if (active) 220 else 100
        canvas.drawPath(path, paint)
        paint.alpha = 255
        paint.style = Paint.Style.FILL
    }

    companion object {
        val MODE_NAMES = listOf("Spectrum", "Waveform", "Mirror")
    }
}
