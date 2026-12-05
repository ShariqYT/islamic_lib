package app.islamiclib.player

/**
 * Shared, process-local audio levels written by [PlayerService] (via the
 * Android Visualizer) and read by [VisualizerView]. Both run in the same
 * app process, so a plain singleton is enough — no IPC needed.
 */
object AudioLevels {
    const val BANDS = 32

    /** Normalised spectrum magnitudes 0..1 (attack fast, decay slow). */
    val bands = FloatArray(BANDS)

    /** Normalised waveform samples -1..1 (first samples of the capture). */
    val waveform = FloatArray(256)

    /** Average of the lowest bands — drives glow/pulse effects. */
    @Volatile var bass: Float = 0f

    @Volatile var lastUpdateMs: Long = 0L

    /** True once real FFT data has arrived at least once. */
    @Volatile var real: Boolean = false

    fun reset() {
        bands.fill(0f)
        waveform.fill(0f)
        bass = 0f
        real = false
        lastUpdateMs = 0L
    }
}
