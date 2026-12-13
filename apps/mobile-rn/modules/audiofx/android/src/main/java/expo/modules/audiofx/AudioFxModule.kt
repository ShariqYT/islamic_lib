package expo.modules.audiofx

import android.media.audiofx.Equalizer
import android.media.MediaMetadataRetriever
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Color
import android.net.Uri
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import kotlin.math.abs
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Real 5-band equalizer for Android, backed by `android.media.audiofx.Equalizer`
 * on the global output mix (session 0). Session 0 applies to the whole output
 * chain, so it works regardless of which player owns the audio (expo-audio /
 * ExoPlayer, WebView, …). Requires MODIFY_AUDIO_SETTINGS (declared here and by
 * expo-audio). Devices that refuse the effect report `isAvailable() == false`
 * and every other call returns false — the JS side hides the EQ UI.
 *
 * Gains are expressed in decibels (-12…+12) and mapped onto the device's real
 * bands by nearest center frequency; device range is clamped automatically.
 */
class AudioFxModule : Module() {
  private var equalizer: Equalizer? = null
  private var supported = true

  private val targetFrequenciesHz = intArrayOf(60, 230, 910, 3600, 14000)

  private fun decodeArtwork(context: android.content.Context, source: String): Bitmap? {
    val options = BitmapFactory.Options().apply { inSampleSize = 8 }
    val uri = Uri.parse(source)
    return try {
      when (uri.scheme?.lowercase()) {
        "file", "content" -> context.contentResolver.openInputStream(uri)?.use {
          BitmapFactory.decodeStream(it, null, options)
        }
        "https" -> {
          // Artwork URLs are returned by the catalog API. Keep this native
          // fetch on the catalog origin and bound time/size so palette lookup
          // never becomes an arbitrary-network or memory-heavy operation.
          if (uri.host?.lowercase() !in setOf("islamiclib.vercel.app", "www.islamiclib.vercel.app")) return null
          val connection = (URL(source).openConnection() as HttpURLConnection).apply {
            connectTimeout = 2500
            readTimeout = 3500
            instanceFollowRedirects = false
          }
          try {
            if (connection.responseCode != HttpURLConnection.HTTP_OK) return null
            if (connection.contentLengthLong > 8L * 1024L * 1024L) return null
            connection.inputStream.use { BitmapFactory.decodeStream(it, null, options) }
          } finally {
            connection.disconnect()
          }
        }
        else -> null
      }
    } catch (_: Exception) {
      null
    }
  }

  private fun artworkAccent(bitmap: Bitmap): String {
    val width = bitmap.width
    val height = bitmap.height
    if (width <= 0 || height <= 0) return "#A855F7"
    val sampleX = maxOf(1, width / 48)
    val sampleY = maxOf(1, height / 48)
    val histogram = FloatArray(24)
    val hueTotals = FloatArray(24)
    var neutralR = 0.0
    var neutralG = 0.0
    var neutralB = 0.0
    var neutralCount = 0
    val hsv = FloatArray(3)
    var y = 0
    while (y < height) {
      var x = 0
      while (x < width) {
        val pixel = bitmap.getPixel(x, y)
        if (Color.alpha(pixel) > 96) {
          Color.colorToHSV(pixel, hsv)
          neutralR += Color.red(pixel)
          neutralG += Color.green(pixel)
          neutralB += Color.blue(pixel)
          neutralCount += 1
          if (hsv[1] >= 0.24f && hsv[2] in 0.13f..0.96f) {
            val bucket = ((hsv[0] / 15f).toInt()).coerceIn(0, 23)
            val weight = hsv[1] * (1f - abs(hsv[2] - 0.58f) * 0.55f)
            histogram[bucket] += weight
            hueTotals[bucket] += hsv[0] * weight
          }
        }
        x += sampleX
      }
      y += sampleY
    }
    val winner = histogram.indices.maxByOrNull { histogram[it] } ?: 0
    val hue = if (histogram[winner] > 0f) hueTotals[winner] / histogram[winner] else 282f
    val saturated = Color.HSVToColor(floatArrayOf(hue, 0.56f, 0.48f))
    // Very low chroma covers artwork that is almost monochrome.
    val color = if (histogram[winner] > 0f) saturated else if (neutralCount > 0) {
      val r = (neutralR / neutralCount).toInt().coerceIn(32, 176)
      val g = (neutralG / neutralCount).toInt().coerceIn(32, 176)
      val b = (neutralB / neutralCount).toInt().coerceIn(32, 176)
      Color.rgb(r, g, b)
    } else saturated
    return "#%06X".format(color and 0x00FFFFFF)
  }

  private fun ensure(): Equalizer? {
    equalizer?.let { return it }
    if (!supported) return null
    return try {
      Equalizer(0, 0).also { eq ->
        eq.enabled = false
        equalizer = eq
      }
    } catch (e: Throwable) {
      supported = false
      null
    }
  }

  private fun closestBand(eq: Equalizer, freqHz: Int): Short {
    var best = 0
    var bestDelta = Int.MAX_VALUE
    for (i in 0 until eq.numberOfBands) {
      val centerHz = eq.getCenterFreq(i.toShort()) / 1000
      val delta = Math.abs(centerHz - freqHz)
      if (delta < bestDelta) {
        bestDelta = delta
        best = i
      }
    }
    return best.toShort()
  }

  override fun definition() = ModuleDefinition {
    Name("AudioFx")

    // Read embedded art only when a visible row or player requests it. The
    // bounded JS queue prevents a long library from opening hundreds of files.
    AsyncFunction("extractArtwork") { source: String ->
      val context = appContext.reactContext ?: return@AsyncFunction null
      val parsed = Uri.parse(source)
      if (parsed.scheme != "file" && parsed.scheme != "content") return@AsyncFunction null
      val retriever = MediaMetadataRetriever()
      try {
        retriever.setDataSource(context, parsed)
        val image = retriever.embeddedPicture ?: return@AsyncFunction null
        if (image.isEmpty() || image.size > 8 * 1024 * 1024) return@AsyncFunction null
        val digest = MessageDigest.getInstance("SHA-256").digest(source.toByteArray(Charsets.UTF_8))
        val key = digest.joinToString("") { "%02x".format(it.toInt() and 0xff) }
        val directory = File(context.cacheDir, "recording-artwork").apply { mkdirs() }
        val output = File(directory, key)
        output.writeBytes(image)
        Uri.fromFile(output).toString()
      } catch (_: Exception) {
        null
      } finally {
        retriever.release()
      }
    }

    AsyncFunction("extractArtworkAccent") { source: String ->
      val context = appContext.reactContext ?: return@AsyncFunction null
      val bitmap = decodeArtwork(context, source) ?: return@AsyncFunction null
      try {
        artworkAccent(bitmap)
      } finally {
        bitmap.recycle()
      }
    }

    Function("isAvailable") {
      ensure() != null
    }

    /** Five dB gains for the 60 Hz / 230 Hz / 910 Hz / 3.6 kHz / 14 kHz bands. */
    Function("setBandLevels") { gainsDb: List<Double> ->
      val eq = ensure() ?: return@Function false
      try {
        val range = eq.bandLevelRange
        val lo = range[0].toInt()
        val hi = range[1].toInt()
        for (index in targetFrequenciesHz.indices) {
          val db = gainsDb.getOrNull(index) ?: 0.0
          val millibels = Math.round(db * 100.0).toInt().coerceIn(lo, hi)
          eq.setBandLevel(closestBand(eq, targetFrequenciesHz[index]), millibels.toShort())
        }
        true
      } catch (e: Throwable) {
        false
      }
    }

    Function("setEnabled") { enabled: Boolean ->
      val eq = ensure() ?: return@Function false
      try {
        eq.enabled = enabled
        true
      } catch (e: Throwable) {
        false
      }
    }

    /** Actual device band gains after clamping/mapping, in dB. */
    Function("getBandLevels") {
      val eq = ensure() ?: return@Function listOf(0.0, 0.0, 0.0, 0.0, 0.0)
      try {
        targetFrequenciesHz.map { freq -> eq.getBandLevel(closestBand(eq, freq)) / 100.0 }
      } catch (e: Throwable) {
        listOf(0.0, 0.0, 0.0, 0.0, 0.0)
      }
    }
  }
}
