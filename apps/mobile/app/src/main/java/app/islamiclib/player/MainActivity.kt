package app.islamiclib.player

import android.Manifest
import android.app.Activity
import android.app.AlarmManager
import android.app.PendingIntent
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.text.Editable
import android.text.TextWatcher
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.core.content.ContextCompat
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.session.MediaController
import androidx.media3.session.SessionToken
import androidx.recyclerview.widget.DiffUtil
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.ListAdapter
import androidx.recyclerview.widget.RecyclerView
import app.islamiclib.player.databinding.ActivityMainBinding
import app.islamiclib.player.databinding.DialogSleepTimerBinding
import app.islamiclib.player.databinding.ItemContinueBinding
import app.islamiclib.player.databinding.ItemReciterBarBinding
import app.islamiclib.player.databinding.ItemStatCardBinding
import app.islamiclib.player.databinding.ItemTopTrackBinding
import app.islamiclib.player.databinding.ViewLyricsBinding
import app.islamiclib.player.databinding.ViewStatsBinding
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import com.google.common.util.concurrent.ListenableFuture
import java.util.Locale
import java.util.concurrent.Executor
import kotlin.math.abs

/**
 * IslamicLib Player — offline-first nasheed player for Android.
 *
 * The track list comes from the device media library (MediaStore via
 * [TrackLoader]); playback runs in [PlayerService] (ExoPlayer +
 * MediaSessionService) so it continues in the background with lock-screen
 * and notification controls. The app is fully offline and reads only local
 * device media.
 *
 * This is a production-grade interface: a refined listening-room design
 * system with eleven themes, three visualizer modes, a sleep timer, a
 * lyrics viewer, listening insights, continue-listening resume, saved
 * queues, favorites, crossfade and a full-screen immersive player — all
 * persisted locally on the device.
 */
class MainActivity : Activity() {
    private lateinit var binding: ActivityMainBinding
    private lateinit var adapter: TrackAdapter

    private lateinit var palette: ThemePalette
    private var themeName: String = "watermelon"
    private var vizMode: Int = 0
    private var sortMode: Int = 0 // 0 title, 1 artist, 2 length
    private var favOnly: Boolean = false

    private var tracks: List<Track> = emptyList()
    private var controller: MediaController? = null
    private var controllerFuture: ListenableFuture<MediaController>? = null

    // Overlays
    private lateinit var statsView: ViewStatsBinding
    private lateinit var lyricsView: ViewLyricsBinding
    private var lyricsVisible = false

    // Sleep timer (end-of-track uses a scheduled stop; minutes uses a timer)
    private val sleepHandler = Handler(Looper.getMainLooper())
    private var sleepRemainingMs: Long = 0L
    private var sleepRunnable: Runnable? = null

    private val seekHandler = Handler(Looper.getMainLooper())
    private val seekUpdater = object : Runnable {
        override fun run() {
            updateSeek()
            updateSleepCountdown()
            seekHandler.postDelayed(this, 500)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        Prefs.init(this)
        themeName = Prefs.theme
        vizMode = Prefs.visualizerMode.coerceIn(0, VisualizerView.MODE_NAMES.lastIndex)
        sortMode = when (Prefs.sortBy) {
            "artist" -> 1
            "length" -> 2
            else -> 0
        }
        favOnly = Prefs.favoritesOnly

        palette = ThemePalettes.for(themeName)
        // Apply the palette's theme style before inflating the content view so
        // the window background, status bar and navigation bar match at first draw.
        val styleRes = ThemePalettes.styleRes(this, themeName)
        if (styleRes != 0) setTheme(styleRes)

        binding = ActivityMainBinding.inflate(layoutInflater)
        setContentView(binding.root)

        // Overlays
        statsView = ViewStatsBinding.inflate(layoutInflater, binding.rootLayout, true)
        statsView.root.visibility = View.GONE
        lyricsView = ViewLyricsBinding.inflate(layoutInflater, binding.rootLayout, true)
        lyricsView.root.visibility = View.GONE

        adapter = TrackAdapter(
            onClick = { track -> playTrack(track) },
            onFavToggle = { track -> toggleFavorite(track.id) },
        )
        binding.trackList.layoutManager = LinearLayoutManager(this)
        binding.trackList.adapter = adapter

        wireControls()
        applyTheme(themeName, persist = false)
        connectController()

        if (hasPermissions()) {
            loadLibrary()
        } else {
            requestPermissions(requiredPermissions(), PERMISSION_REQUEST)
            binding.summaryText.text = getString(R.string.empty_library_desc)
        }
    }

    // -- Wiring --------------------------------------------------------------

    private fun wireControls() {
        binding.refreshBtn.setOnClickListener { loadLibrary() }
        binding.prevBtn.setOnClickListener { controller?.seekToPreviousMediaItem() }
        binding.nextBtn.setOnClickListener { controller?.seekToNextMediaItem() }
        binding.playBtn.setOnClickListener { togglePlay() }
        binding.shuffleBtn.setOnClickListener {
            val c = controller ?: return@setOnClickListener
            c.shuffleModeEnabled = !c.shuffleModeEnabled
            Prefs.shuffle = c.shuffleModeEnabled
            updateModeButtons()
        }
        binding.repeatBtn.setOnClickListener { cycleRepeat() }
        binding.favBtn.setOnClickListener { toggleCurrentFavorite() }
        binding.vizCycleBtn.setOnClickListener { cycleVizMode() }
        binding.sleepBtn.setOnClickListener { showSleepTimerDialog() }
        binding.lyricsBtn.setOnClickListener { toggleLyrics() }

        binding.artworkView.setOnClickListener { openExpanded() }
        binding.nowTitle.setOnClickListener { openExpanded() }
        binding.queueBtn.setOnClickListener { openQueue() }
        binding.expandedCloseBtn.setOnClickListener { closeExpanded() }
        binding.expandedQueueBtn.setOnClickListener { openQueue() }
        binding.expandedPlay.setOnClickListener { togglePlay() }
        binding.expandedPrev.setOnClickListener { controller?.seekToPreviousMediaItem() }
        binding.expandedNext.setOnClickListener { controller?.seekToNextMediaItem() }
        binding.expandedFav.setOnClickListener { toggleCurrentFavorite() }
        binding.expandedVizCycle.setOnClickListener { cycleVizMode() }
        binding.expandedSleep.setOnClickListener { showSleepTimerDialog() }
        binding.expandedRepeat.setOnClickListener { cycleRepeat() }
        binding.expandedShuffle.setOnClickListener {
            val c = controller ?: return@setOnClickListener
            c.shuffleModeEnabled = !c.shuffleModeEnabled
            Prefs.shuffle = c.shuffleModeEnabled
            updateModeButtons()
        }
        binding.expandedLyrics.setOnClickListener { toggleLyrics() }
        binding.expandedStats.setOnClickListener { openStats() }
        binding.statsBtn.setOnClickListener { openStats() }

        binding.queueCloseBtn.setOnClickListener { binding.queueSheet.visibility = View.GONE }
        binding.queueSheet.setOnClickListener { binding.queueSheet.visibility = View.GONE }
        binding.queueSaveBtn.setOnClickListener { saveCurrentQueue() }
        binding.queueClearBtn.setOnClickListener { clearQueue() }

        binding.expandedSeek.setOnSeekBarChangeListener(seekListener(binding.expandedCur))
        binding.seekBar.setOnSeekBarChangeListener(seekListener(binding.curTimeText))

        binding.settingsBtn.setOnClickListener {
            binding.settingsPanel.visibility =
                if (binding.settingsPanel.visibility == View.VISIBLE) View.GONE else View.VISIBLE
        }
        binding.sortBtn.setOnClickListener {
            sortMode = (sortMode + 1) % 3
            Prefs.sortBy = when (sortMode) {
                1 -> "artist"
                2 -> "length"
                else -> "title"
            }
            updateSortBtn()
            applyFilter(binding.searchInput.text.toString())
        }
        binding.favFilterBtn.setOnClickListener {
            favOnly = !favOnly
            Prefs.favoritesOnly = favOnly
            updateFavFilterBtn()
            applyFilter(binding.searchInput.text.toString())
        }
        binding.searchInput.addTextChangedListener(object : TextWatcher {
            override fun afterTextChanged(s: Editable?) =
                applyFilter(s?.toString().orEmpty())
            override fun beforeTextChanged(s: CharSequence?, a: Int, b: Int, c: Int) = Unit
            override fun onTextChanged(s: CharSequence?, a: Int, b: Int, c: Int) = Unit
        })
        lyricsView.lyricsClose.setOnClickListener { toggleLyrics() }
    }

    private fun seekListener(timeText: TextView) =
        object : android.widget.SeekBar.OnSeekBarChangeListener {
            override fun onProgressChanged(bar: android.widget.SeekBar?, progress: Int, fromUser: Boolean) {
                if (fromUser) timeText.text = formatTime(progress * 1000L)
            }
            override fun onStartTrackingTouch(bar: android.widget.SeekBar?) = Unit
            override fun onStopTrackingTouch(bar: android.widget.SeekBar?) {
                controller?.seekTo(bar?.progress?.times(1000L) ?: 0L)
            }
        }

    // -- Appearance ----------------------------------------------------------

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()

    private fun glassBackground(radiusDp: Int): GradientDrawable {
        val base = palette.surface
        val top = mixColor(base, palette.accent, 0.05f)
        val bottom = mixColor(base, palette.base, 0.04f)
        return GradientDrawable(
            GradientDrawable.Orientation.TL_BR,
            intArrayOf(withAlpha(top, 238), withAlpha(bottom, 218)),
        ).apply {
            shape = GradientDrawable.RECTANGLE
            cornerRadius = dp(radiusDp).toFloat()
            setStroke(dp(1), withAlpha(palette.surface2, 210))
        }
    }

    private fun applyTheme(theme: String, persist: Boolean = true) {
        themeName = ThemePalettes.ALL.keys.firstOrNull { it == theme } ?: "watermelon"
        palette = ThemePalettes.for(themeName)
        if (persist) Prefs.theme = themeName

        // Re-apply the theme style so the window background matches the palette.
        val styleRes = ThemePalettes.styleRes(this, themeName)
        if (styleRes != 0) setTheme(styleRes)

        binding.rootLayout.setBackgroundColor(palette.base)
        binding.ambientBackdrop.setPalette(palette.base, palette.accent, palette.surface2)
        window.statusBarColor = palette.surface
        window.navigationBarColor = palette.base

        binding.vizView.accentColor = palette.accent
        binding.vizView.mode = vizMode
        binding.vizCycleBtn.text = VisualizerView.MODE_NAMES[vizMode]
        binding.vizViewBig.accentColor = palette.accent
        binding.vizViewBig.mode = vizMode
        binding.expandedVizCycle.text = VisualizerView.MODE_NAMES[vizMode]

        // Text colors
        binding.brandText.setTextColor(palette.text)
        binding.searchInput.setTextColor(palette.text)
        binding.searchInput.setHintTextColor(palette.muted)
        binding.summaryText.setTextColor(palette.muted)
        binding.appearanceLabel.setTextColor(palette.muted)
        binding.visualLabel.setTextColor(palette.muted)
        binding.nowTitle.setTextColor(palette.text)
        binding.nowArtist.setTextColor(palette.muted)
        binding.nowAlbum.setTextColor(palette.muted)
        binding.curTimeText.setTextColor(palette.muted)
        binding.totalTimeText.setTextColor(palette.muted)
        binding.expandedTitle.setTextColor(palette.text)
        binding.expandedArtist.setTextColor(palette.muted)
        binding.expandedAlbum.setTextColor(palette.muted)
        binding.expandedCur.setTextColor(palette.muted)
        binding.expandedTotal.setTextColor(palette.muted)
        binding.queueTitle.setTextColor(palette.text)
        binding.continueLabel.setTextColor(palette.muted)

        // Surfaces
        binding.headerLayout.background = glassBackground(0)
        binding.settingsPanel.background = glassBackground(18)
        binding.searchInput.background = glassBackground(10)
        binding.playerCard.setCardBackgroundColor(palette.surface)
        binding.queuePanel.setCardBackgroundColor(palette.surface)
        binding.headerDivider.setBackgroundColor(palette.surface2)
        binding.visualizerDivider.setBackgroundColor(palette.surface2)

        // Seekbars
        val accentList = ColorStateList.valueOf(palette.accent)
        val surfaceList = ColorStateList.valueOf(palette.surface2)
        binding.seekBar.progressTintList = accentList
        binding.seekBar.thumbTintList = accentList
        binding.seekBar.progressBackgroundTintList = surfaceList
        binding.expandedSeek.progressTintList = accentList
        binding.expandedSeek.thumbTintList = accentList
        binding.expandedSeek.progressBackgroundTintList = surfaceList

        buildThemeChips()
        buildVizChips()
        updateSortBtn()
        updateFavFilterBtn()
        adapter.setPalette(palette, Prefs.favoriteIds, resources.displayMetrics.density)
        updateNowPlaying()
        if (lyricsVisible) renderLyrics()
    }

    private fun buildChips(
        container: LinearLayout,
        labels: List<String>,
        selected: Int,
        onPick: (Int) -> Unit,
    ) {
        container.removeAllViews()
        labels.forEachIndexed { i, label ->
            val btn = Button(this)
            btn.text = label
            btn.textAllCaps = false
            btn.textSize = 12f
            val lp = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT,
                ViewGroup.LayoutParams.WRAP_CONTENT,
            )
            lp.rightMargin = dp(8)
            btn.layoutParams = lp
            val sel = i == selected
            styleButton(btn, filled = sel, accent = palette.accent)
            btn.setOnClickListener { onPick(i) }
            container.addView(btn)
        }
    }

    private fun styleButton(btn: Button, filled: Boolean, accent: Int) {
        val fill = if (filled) accent else palette.surface
        val content = GradientDrawable(
            GradientDrawable.Orientation.TOP_BOTTOM,
            intArrayOf(
                withAlpha(mixColor(fill, Color.WHITE, if (filled) 0.12f else 0.065f), 248),
                withAlpha(mixColor(fill, palette.base, 0.035f), 236),
            ),
        ).apply {
            shape = GradientDrawable.RECTANGLE
            cornerRadius = dp(10).toFloat()
            setStroke(dp(1), withAlpha(if (filled) accent else palette.surface2, 230))
        }
        btn.backgroundTintList = null
        btn.background = content
        btn.setTextColor(if (filled) palette.onAccent else palette.text)
        btn.textAllCaps = false
        btn.elevation = dp(if (filled) 3 else 1).toFloat()
        btn.minHeight = dp(36)
        btn.setPadding(dp(12), dp(6), dp(12), dp(6))
    }

    private fun buildThemeChips() {
        buildChips(binding.themeChips, ThemePalettes.NAMES, ThemePalettes.NAMES.indexOf(themeName)) { idx ->
            applyTheme(ThemePalettes.NAMES[idx])
        }
    }

    private fun buildVizChips() {
        buildChips(binding.vizChips, VisualizerView.MODE_NAMES, vizMode) { idx -> setVizMode(idx) }
    }

    private fun setVizMode(mode: Int) {
        vizMode = mode.coerceIn(0, VisualizerView.MODE_NAMES.lastIndex)
        binding.vizView.mode = vizMode
        binding.vizViewBig.mode = vizMode
        binding.vizCycleBtn.text = VisualizerView.MODE_NAMES[vizMode]
        binding.expandedVizCycle.text = VisualizerView.MODE_NAMES[vizMode]
        Prefs.visualizerMode = vizMode
        buildVizChips()
    }

    private fun cycleVizMode() {
        setVizMode((vizMode + 1) % VisualizerView.MODE_NAMES.size)
        Toast.makeText(this, "Visualizer: ${VisualizerView.MODE_NAMES[vizMode]}", Toast.LENGTH_SHORT).show()
    }

    private fun updateSortBtn() {
        val label = listOf("Title", "Artist", "Length")[sortMode]
        binding.sortBtn.text = getString(R.string.sort_title).replace("Title", label)
        styleButton(binding.sortBtn, filled = false, accent = palette.accent)
    }

    private fun updateFavFilterBtn() {
        binding.favFilterBtn.text = if (favOnly) getString(R.string.section_favorites) else "All tracks"
        styleButton(binding.favFilterBtn, filled = favOnly, accent = palette.accent)
    }

    private fun updateModeButtons() {
        val c = controller
        styleButton(binding.shuffleBtn, filled = c?.shuffleModeEnabled == true, accent = palette.accent)
        val repeatOn = c != null && c.repeatMode != Player.REPEAT_MODE_OFF
        binding.repeatBtn.text = if (c?.repeatMode == Player.REPEAT_MODE_ONE) "Repeat one" else getString(R.string.repeat)
        styleButton(binding.repeatBtn, filled = repeatOn, accent = palette.accent)
        styleButton(binding.expandedShuffle, filled = c?.shuffleModeEnabled == true, accent = palette.accent)
        binding.expandedRepeat.text = binding.repeatBtn.text
        styleButton(binding.expandedRepeat, filled = repeatOn, accent = palette.accent)
    }

    // -- Stats overlay -------------------------------------------------------

    private fun openStats() {
        closeExpanded()
        binding.queueSheet.visibility = View.GONE
        if (lyricsVisible) toggleLyrics()
        statsView.root.visibility = View.VISIBLE
        renderStats()
    }

    private fun renderStats() {
        val listening = Prefs.listening()
        val plays = Prefs.plays()
        val totalSeconds = listening.values.sum()
        val totalPlays = plays.values.sum()
        val favs = Prefs.favoriteIds

        // Stat cards
        statsView.statsCards.removeAllViews()
        listOf(
            Triple(getString(R.string.stats_time_listening), formatDuration(totalSeconds), "$totalPlays plays"),
            Triple(getString(R.string.stats_library), "${tracks.size} recordings", "${favs.size} favorites"),
            Triple(getString(R.string.stats_most_listened), tracks.maxOrNull { listening[it.id] ?: 0L }?.title ?: "—", "${plays.values.sum()} plays"),
        ).forEach { (eyebrow, value, sub) ->
            val card = ItemStatCardBinding.inflate(layoutInflater, statsView.statsCards, false)
            card.statEyebrow.text = eyebrow.uppercase()
            card.statValue.text = value
            card.statSub.text = sub
            card.statCardRoot.setCardBackgroundColor(palette.surface)
            statsView.statsCards.addView(card.root)
        }

        // Ranked tracks
        val ranked = tracks
            .map { it to (listening[it.id] ?: 0L) to (plays[it.id] ?: 0) }
            .filter { it.second.first > 0 }
            .sortedByDescending { it.second.first }
            .take(5)

        statsView.topRecordingsList.removeAllViews()
        statsView.topRecordingsLabel.visibility = if (ranked.isNotEmpty()) View.VISIBLE else View.GONE
        ranked.forEachIndexed { i, (track, secs, count) ->
            val row = ItemTopTrackBinding.inflate(layoutInflater, statsView.topRecordingsList, false)
            row.topRank.text = String.format("%02d", i + 1)
            row.topTitle.text = track.title
            row.topArtist.text = track.artist
            row.topTime.text = formatDuration(secs)
            row.topPlays.text = count.toString()
            row.topTrackRoot.setCardBackgroundColor(palette.surface)
            val maxBar = ranked.maxOfOrNull { it.second.first }?.coerceAtLeast(1L) ?: 1L
            val pct = ((secs * 100) / maxBar).coerceIn(0, 100)
            // Weighted bar fill: set the fill's layout weight to the percentage.
            row.topBarFill.background = GradientDrawable().apply {
                setColor(palette.accent)
            }
            row.topBarTrack.background = GradientDrawable().apply {
                setColor(palette.surface3)
            }
            val fillLp = row.topBarFill.layoutParams as LinearLayout.LayoutParams
            fillLp.weight = pct.toFloat()
            row.topBarFill.layoutParams = fillLp
            statsView.topRecordingsList.addView(row.root)
        }

        // By reciter
        val byReciter = mutableMapOf<String, Long>()
        listening.forEach { (id, secs) ->
            tracks.firstOrNull { it.id == id }?.artist?.let { artist ->
                byReciter[artist] = (byReciter[artist] ?: 0L) + secs
            }
        }
        val reciterStats = byReciter.entries.sortedByDescending { it.value }.take(5)
        statsView.byReciterList.removeAllViews()
        statsView.byReciterLabel.visibility = if (reciterStats.isNotEmpty()) View.VISIBLE else View.GONE
        val maxReciter = reciterStats.maxOfOrNull { it.value }?.coerceAtLeast(1L) ?: 1L
        reciterStats.forEach { (name, secs) ->
            val row = ItemReciterBarBinding.inflate(layoutInflater, statsView.byReciterList, false)
            row.reciterName.text = name
            row.reciterTime.text = formatDuration(secs)
            val pct = ((secs * 100) / maxReciter).coerceIn(0, 100)
            val fillLp = row.reciterBarFill.layoutParams as LinearLayout.LayoutParams
            fillLp.weight = pct.toFloat()
            row.reciterBarFill.layoutParams = fillLp
            statsView.byReciterList.addView(row.root)
        }

        statsView.statsEmpty.visibility = if (totalSeconds > 0) View.GONE else View.VISIBLE
        statsView.statsTitle.setTextColor(palette.text)
        statsView.statsSubtitle.setTextColor(palette.muted)
    }

    // -- Lyrics overlay ------------------------------------------------------

    private fun toggleLyrics() {
        lyricsVisible = !lyricsVisible
        if (lyricsVisible) {
            closeExpanded()
            binding.queueSheet.visibility = View.GONE
            statsView.root.visibility = View.GONE
            lyricsView.root.visibility = View.VISIBLE
            renderLyrics()
        } else {
            lyricsView.root.visibility = View.GONE
        }
    }

    private fun renderLyrics() {
        val track = currentTrack()
        val raw = track?.lyrics?.trim().orEmpty()
        lyricsView.lyricsContainer.removeAllViews()
        if (raw.isEmpty()) {
            val empty = TextView(this).apply {
                text = getString(R.string.lyrics_unavailable_desc)
                setTextColor(palette.muted)
                setPadding(0, dp(40), 0, 0)
                textSize = 14f
            }
            lyricsView.lyricsContainer.addView(empty)
            lyricsView.lyricsOverline.text = getString(R.string.lyrics_unavailable).uppercase()
            lyricsView.lyricsTitle.text = track?.title ?: getString(R.string.nothing_playing)
            return
        }

        val lines = raw.split("\n").map { it.trim() }.filter { it.isNotEmpty() }
        val timeRegex = Regex("""^\[(\d{1,2}):(\d{1,2})(?:[.:](\d{1,3}))?\]""")
        val hasTimes = lines.any { timeRegex.containsMatchIn(it) }
        lyricsView.lyricsOverline.text = getString(
            if (hasTimes) R.string.lyrics_timed else R.string.lyrics_plain
        )
        lyricsView.lyricsTitle.text = track?.title ?: getString(R.string.nothing_playing)
        lyricsView.lyricsProgress.setBackgroundColor(palette.surface3)
        lines.forEach { line ->
            val tv = TextView(this).apply {
                text = line
                textSize = 17f
                setTextColor(palette.text)
                setPadding(0, dp(14), 0, dp(14))
            }
            lyricsView.lyricsContainer.addView(tv)
        }
    }

    // -- Continue listening -------------------------------------------------

    private fun renderContinueListening() {
        val positions = Prefs.positions()
        val inProgress = tracks
            .filter { (positions[it.id] ?: 0L) > 5_000 && (positions[it.id] ?: 0L) < it.durationMs - 5_000 }
            .sortedByDescending { positions[it.id] ?: 0L }
            .take(3)
        if (inProgress.isEmpty()) {
            binding.continueSection.visibility = View.GONE
            return
        }
        binding.continueSection.visibility = View.VISIBLE
        binding.continueContainer.removeAllViews()
        inProgress.forEach { track ->
            val pos = positions[track.id] ?: 0L
            val pct = ((pos * 100) / track.durationMs.coerceAtLeast(1)).coerceIn(0, 100)
            val card = ItemContinueBinding.inflate(layoutInflater, binding.continueContainer, false)
            card.continueTitle.text = track.title
            card.continueArtist.text = track.artist
            card.continueTime.text = "${formatTime(pos)} of ${formatTime(track.durationMs)}"
            card.continueResume.setTextColor(palette.accent)
            card.continueProgressFill.setBackgroundColor(palette.accent)
            val continueFillLp = card.continueProgressFill.layoutParams as LinearLayout.LayoutParams
            continueFillLp.weight = pct.toFloat()
            card.continueProgressFill.layoutParams = continueFillLp
            card.continueRoot.setCardBackgroundColor(palette.surface)
            card.continueArtInitial.text = (track.title.trim().firstOrNull()?.uppercaseChar()?.toString() ?: "N")
            card.continueRoot.strokeColor = palette.surface2
            card.continueRoot.strokeWidth = dp(1)
            card.continueRoot.setOnClickListener {
                restorePosition(track.id)
                binding.continueSection.visibility = View.GONE
            }
            binding.continueContainer.addView(card.root)
        }
    }

    // -- Sleep timer --------------------------------------------------------

    private fun showSleepTimerDialog() {
        val current = Prefs.sleepTimer
        val dialogBinding = DialogSleepTimerBinding.inflate(layoutInflater)
        dialogBinding.sleepStatus.text = sleepStatusText(current)
        dialogBinding.sleepOptions.removeAllViews()
        val off = button(dialogBinding, getString(R.string.sleep_off), current == 0) {
            setSleepTimer(0)
        }
        dialogBinding.sleepOptions.addView(off)
        val presets = listOf(5, 10, 15, 30, 45, 60)
        presets.forEach { min ->
            dialogBinding.sleepOptions.addView(
                button(dialogBinding, getString(R.string.sleep_minutes, min), current == min) {
                    setSleepTimer(min)
                }
            )
        }
        dialogBinding.sleepOptions.addView(
            button(dialogBinding, getString(R.string.sleep_track), current == -1) {
                setSleepTimer(-1)
            }
        )
        MaterialAlertDialogBuilder(this)
            .setTitle(getString(R.string.sleep_timer))
            .setView(dialogBinding.root)
            .setNegativeButton(android.R.string.cancel, null)
            .show()
    }

    private fun button(
        parent: DialogSleepTimerBinding,
        label: String,
        chosen: Boolean,
        onClick: () -> Unit,
    ): Button = Button(this).apply {
        text = label
        textAllCaps = false
        textSize = 13f
        styleButton(this, filled = chosen, accent = palette.accent)
        setOnClickListener {
            onClick()
            parent.sleepStatus.text = sleepStatusText(Prefs.sleepTimer)
            applyTheme(themeName) // refresh chosen state
            showSleepTimerDialog()
        }
    }

    private fun sleepStatusText(value: Int): String = when (value) {
        0 -> getString(R.string.sleep_off)
        -1 -> getString(R.string.sleep_track)
        else -> getString(R.string.sleep_minutes, value)
    }

    private fun setSleepTimer(value: Int) {
        Prefs.sleepTimer = value
        if (value == 0) {
            sleepHandler.removeCallbacks(sleepRunnable ?: Runnable {})
            sleepRemainingMs = 0
            stopSleepScheduled()
        } else if (value > 0) {
            scheduleSleepStop(value * 60_000L, useAlarm = true)
            sleepRemainingMs = value * 60_000L
            startSleepCountdown()
        } else {
            // End of track: handled when the current track finishes.
            sleepRemainingMs = 0
            startSleepCountdown()
        }
    }

    private fun startSleepCountdown() {
        sleepRunnable?.let { sleepHandler.removeCallbacks(it) }
        if (Prefs.sleepTimer <= 0) {
            binding.sleepBtn.text = getString(R.string.sleep_timer)
            styleButton(binding.sleepBtn, filled = false, accent = palette.accent)
            styleButton(binding.expandedSleep, filled = false, accent = palette.accent)
            return
        }
        sleepRemainingMs = Prefs.sleepTimer * 60_000L
        styleButton(binding.sleepBtn, filled = true, accent = palette.accent)
        styleButton(binding.expandedSleep, filled = true, accent = palette.accent)
        sleepRunnable = Runnable { updateSleepCountdown() }.also {
            sleepHandler.post(it)
        }
    }

    private fun updateSleepCountdown() {
        if (Prefs.sleepTimer <= 0) return
        if (Prefs.sleepTimer > 0) {
            sleepRemainingMs -= 500
            if (sleepRemainingMs <= 0) {
                onSleepExpired()
                return
            }
        }
    }

    private fun onSleepExpired() {
        Prefs.sleepTimer = 0
        sleepRemainingMs = 0
        controller?.pause()
        controller?.seekTo(0L)
        Toast.makeText(this, getString(R.string.sleep_expired), Toast.LENGTH_LONG).show()
        binding.playBtn.text = getString(R.string.play)
        binding.expandedPlay.text = getString(R.string.play)
        binding.sleepBtn.text = getString(R.string.sleep_timer)
        styleButton(binding.sleepBtn, filled = false, accent = palette.accent)
        styleButton(binding.expandedSleep, filled = false, accent = palette.accent)
    }

    /** Schedule a hard stop via AlarmManager so it fires even if the UI closes. */
    private fun scheduleSleepStop(delayMs: Long, useAlarm: Boolean) {
        stopSleepScheduled()
        if (!useAlarm) return
        val am = getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val intent = Intent(this, SleepReceiver::class.java).apply {
            putExtra("action", "stop")
        }
        val pi = PendingIntent.getBroadcast(
            this, SLEEP_REQUEST, intent,
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
        val triggerAt = System.currentTimeMillis() + delayMs
        am.set(AlarmManager.RTC_WAKEUP, triggerAt, pi)
    }

    private fun stopSleepScheduled() {
        val intent = Intent(this, SleepReceiver::class.java)
        PendingIntent.getBroadcast(
            this, SLEEP_REQUEST, intent,
            PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE,
        )?.cancel()
    }

    // -- Queue --------------------------------------------------------------

    private fun openQueue() {
        binding.queueRows.removeAllViews()
        val c = controller
        if (c == null || c.mediaItemCount == 0) {
            queueRowsAddEmpty(getString(R.string.no_queue))
        } else {
            val currentIndex = c.currentMediaItemIndex
            for (i in 0 until c.mediaItemCount) {
                val item = c.getMediaItemAt(i)
                val title = item.mediaMetadata.title?.toString()
                    ?: tracks.getOrNull(i)?.title ?: "Track ${i + 1}"
                val artist = item.mediaMetadata.artist?.toString().orEmpty()
                val tv = TextView(this).apply {
                    text = if (i == currentIndex) "Playing — $title · $artist" else "$title — $artist"
                    textSize = 15f
                    setTextColor(if (i == currentIndex) palette.accent else palette.text)
                    if (i == currentIndex) setTypeface(Typeface.DEFAULT, Typeface.BOLD)
                    setPadding(dp(6), dp(10), dp(6), dp(10))
                    setOnClickListener {
                        c.seekTo(i, 0L)
                        c.play()
                        binding.queueSheet.visibility = View.GONE
                    }
                }
                binding.queueRows.addView(tv)
            }
        }
        renderQueueSnapshots()
        binding.queueSheet.visibility = View.VISIBLE
    }

    private fun queueRowsAddEmpty(message: String) {
        val tv = TextView(this).apply {
            text = message
            setTextColor(palette.muted)
            setPadding(0, dp(12), 0, dp(12))
        }
        binding.queueRows.addView(tv)
    }

    private fun renderQueueSnapshots() {
        val snapshots = Prefs.queueSnapshots()
        binding.queueSnapshots.removeAllViews()
        if (snapshots.isEmpty()) {
            binding.queueSnapshotsLabel.visibility = View.GONE
            return
        }
        binding.queueSnapshotsLabel.visibility = View.VISIBLE
        snapshots.forEach { snap ->
            val row = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = android.view.Gravity.CENTER_VERTICAL
            }
            val label = Button(this).apply {
                text = "${snap.name} (${snap.ids.size})"
                textAllCaps = false
                textSize = 13f
                styleButton(this, filled = false, accent = palette.accent)
                setOnClickListener {
                    // Restore: set the queue to the snapshot's tracks.
                    val restored = snap.ids.mapNotNull { id -> tracks.firstOrNull { it.id == id } }
                    if (restored.isNotEmpty()) {
                        playTrackList(restored, restorePositions = false)
                        Toast.makeText(this@MainActivity, getString(R.string.queue_restored), Toast.LENGTH_SHORT).show()
                    }
                    binding.queueSheet.visibility = View.GONE
                }
            }
            val params = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
            label.layoutParams = params
            row.addView(label)
            val del = Button(this).apply {
                text = "✕"
                textAllCaps = false
                setTextColor(palette.muted)
                setOnClickListener {
                    Prefs.deleteQueueSnapshot(snap.at)
                    renderQueueSnapshots()
                }
            }
            row.addView(del)
            binding.queueSnapshots.addView(row)
        }
    }

    private fun saveCurrentQueue() {
        val c = controller ?: return
        val ids = (0 until c.mediaItemCount).mapNotNull { i ->
            c.getMediaItemAt(i).mediaId.toLongOrNull()
        }
        if (ids.isEmpty()) {
            Toast.makeText(this, "Nothing to save", Toast.LENGTH_SHORT).show()
            return
        }
        Prefs.saveQueueSnapshot("My queue", ids)
        Toast.makeText(this, getString(R.string.queue_saved), Toast.LENGTH_SHORT).show()
        renderQueueSnapshots()
    }

    private fun clearQueue() {
        val c = controller ?: return
        c.clearMediaItems()
        binding.queueRows.removeAllViews()
    }

    override fun onBackPressed() {
        when {
            binding.queueSheet.visibility == View.VISIBLE -> binding.queueSheet.visibility = View.GONE
            binding.expandedPlayer.visibility == View.VISIBLE -> closeExpanded()
            statsView.root.visibility == View.VISIBLE -> statsView.root.visibility = View.GONE
            lyricsVisible -> toggleLyrics()
            else -> super.onBackPressed()
        }
    }

    // -- Permissions ---------------------------------------------------------

    private fun requiredPermissions(): Array<String> {
        val permissions = mutableListOf<String>()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            permissions += Manifest.permission.READ_MEDIA_AUDIO
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED
            ) permissions += Manifest.permission.POST_NOTIFICATIONS
        } else {
            permissions += Manifest.permission.READ_EXTERNAL_STORAGE
        }
        return permissions.toTypedArray()
    }

    private fun hasPermissions(): Boolean =
        requiredPermissions().all {
            checkSelfPermission(it) == PackageManager.PERMISSION_GRANTED
        }

    override fun onRequestPermissionsResult(
        requestCode: Int,
        permissions: Array<out String>,
        grantResults: IntArray,
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == PERMISSION_REQUEST) {
            if (hasPermissions()) loadLibrary()
            else binding.summaryText.text =
                "Music permission is needed to build your offline library. Tap Rescan after allowing it in Settings."
        }
    }

    // -- Library -------------------------------------------------------------

    private fun loadLibrary() {
        binding.summaryText.text = getString(R.string.scanning)
        Thread {
            val loaded = try {
                TrackLoader.load(this)
            } catch (e: Exception) {
                emptyList()
            }
            runOnUiThread {
                tracks = loaded
                applyFilter(binding.searchInput.text.toString())
                renderContinueListening()
                if (loaded.isEmpty()) {
                    binding.summaryText.text =
                        "No music files found on this device yet. Download or copy nasheeds here, then tap Rescan."
                }
                updateNowPlaying()
            }
        }.start()
    }

    private fun applyFilter(query: String) {
        var filtered = tracks
        if (favOnly) filtered = filtered.filter { it.id in Prefs.favoriteIds }
        val q = query.trim().lowercase(Locale.ROOT)
        if (q.isNotEmpty()) {
            filtered = filtered.filter {
                "${it.title} ${it.artist} ${it.album}".lowercase(Locale.ROOT).contains(q)
            }
        }
        filtered = when (sortMode) {
            1 -> filtered.sortedWith(
                compareBy<Track> { it.artist.lowercase(Locale.ROOT) }
                    .thenBy { it.title.lowercase(Locale.ROOT) }
            )
            2 -> filtered.sortedBy { it.durationMs }
            else -> filtered
        }
        adapter.submitList(filtered)
        if (tracks.isNotEmpty()) {
            binding.summaryText.text = if (favOnly) {
                "${filtered.size} favorites · ${tracks.size} tracks"
            } else {
                "${tracks.size} tracks on this device"
            }
        }
        highlightCurrent()
        renderContinueListening()
    }

    // -- Playback -----------------------------------------------------------

    private fun connectController() {
        val token = SessionToken(this, ComponentName(this, PlayerService::class.java))
        val future = MediaController.Builder(this, token).buildAsync()
        controllerFuture = future
        val mainExecutor = Executor { runnable -> Handler(Looper.getMainLooper()).post(runnable) }
        future.addListener({
            val c = try { future.get() } catch (e: Exception) { null }
            controller = c
            c?.shuffleModeEnabled = Prefs.shuffle
            c?.repeatMode = when (Prefs.repeatMode) {
                1 -> Player.REPEAT_MODE_ALL
                2 -> Player.REPEAT_MODE_ONE
                else -> Player.REPEAT_MODE_OFF
            }
            c?.addListener(object : Player.Listener {
                override fun onMediaItemTransition(mediaItem: MediaItem?, reason: Int) {
                    highlightCurrent()
                    updateNowPlaying()
                    if (Prefs.sleepTimer == -1) {
                        // End-of-track sleep: stop after this track finishes.
                        onSleepExpired()
                    }
                    c.currentMediaItem?.mediaId?.toLongOrNull()?.let { id ->
                        if (id >= 0) Prefs.incrementPlays(id)
                    }
                }

                override fun onIsPlayingChanged(isPlaying: Boolean) {
                    binding.playBtn.text = if (isPlaying) getString(R.string.pause) else getString(R.string.play)
                    binding.expandedPlay.text = if (isPlaying) getString(R.string.pause) else getString(R.string.play)
                    binding.vizView.playing = isPlaying
                    binding.vizViewBig.playing = isPlaying
                    highlightCurrent()
                }

                override fun onPlayerError(error: PlaybackException) {
                    Toast.makeText(
                        this@MainActivity,
                        "Could not play that file (unsupported format?).",
                        Toast.LENGTH_SHORT,
                    ).show()
                }
            })
            updateModeButtons()
            updateNowPlaying()
            seekHandler.post(seekUpdater)
        }, mainExecutor)
    }

    private fun mediaItemFor(track: Track): MediaItem =
        MediaItem.Builder()
            .setUri(track.uri)
            .setMediaId(track.id.toString())
            .setMediaMetadata(
                MediaMetadata.Builder()
                    .setTitle(track.title)
                    .setArtist(track.artist)
                    .setAlbumTitle(track.album)
                    .build()
            )
            .build()

    private fun playTrack(track: Track) {
        val c = controller ?: return
        val index = tracks.indexOfFirst { it.id == track.id }
        if (index < 0) return
        c.setMediaItems(tracks.map { mediaItemFor(it) }, index, 0L)
        Prefs.incrementPlays(track.id)
        c.prepare()
        c.play()
    }

    private fun playTrackList(list: List<Track>, restorePositions: Boolean) {
        val c = controller ?: return
        c.setMediaItems(list.map { mediaItemFor(it) }, 0, 0L)
        c.prepare()
        c.play()
    }

    private fun togglePlay() {
        val c = controller ?: return
        if (c.isPlaying) c.pause()
        else if (c.mediaItemCount == 0) tracks.firstOrNull()?.let { playTrack(it) }
        else c.play()
    }

    private fun cycleRepeat() {
        val c = controller ?: return
        c.repeatMode = when (c.repeatMode) {
            Player.REPEAT_MODE_OFF -> Player.REPEAT_MODE_ALL
            Player.REPEAT_MODE_ALL -> Player.REPEAT_MODE_ONE
            else -> Player.REPEAT_MODE_OFF
        }
        Prefs.repeatMode = when (c.repeatMode) {
            Player.REPEAT_MODE_ALL -> 1
            Player.REPEAT_MODE_ONE -> 2
            else -> 0
        }
        updateModeButtons()
    }

    private fun restorePosition(id: Long) {
        val pos = Prefs.positions()[id] ?: return
        val c = controller ?: return
        val index = tracks.indexOfFirst { it.id == id }
        if (index < 0) return
        c.setMediaItems(tracks.map { mediaItemFor(it) }, index, pos)
        c.prepare()
        c.play()
    }

    private fun highlightCurrent() {
        val currentId = controller?.currentMediaItem?.mediaId?.toLongOrNull() ?: -1L
        adapter.setCurrentId(currentId)
    }

    private fun currentTrack(): Track? {
        val id = controller?.currentMediaItem?.mediaId?.toLongOrNull() ?: return null
        return tracks.firstOrNull { it.id == id }
    }

    private fun toggleCurrentFavorite() {
        val current = currentTrack()
        if (current == null) {
            Toast.makeText(this, "Play a track first, then favorite it.", Toast.LENGTH_SHORT).show()
        } else {
            toggleFavorite(current.id)
        }
    }

    private fun toggleFavorite(trackId: Long) {
        Prefs.toggleFavorite(trackId)
        adapter.setFavorites(Prefs.favoriteIds)
        if (favOnly) applyFilter(binding.searchInput.text.toString())
        updateNowPlaying()
    }

    private fun artworkGradient(track: Track?): GradientDrawable {
        val base = if (track != null) {
            val hue = abs((track.title + track.artist).hashCode() % 360).toFloat()
            Color.HSVToColor(floatArrayOf(hue, 0.26f, 0.42f))
        } else {
            palette.surface2
        }
        return GradientDrawable(
            GradientDrawable.Orientation.TL_BR,
            intArrayOf(mixColor(base, Color.WHITE, 0.12f), mixColor(base, palette.base, 0.06f)),
        ).apply {
            shape = GradientDrawable.RECTANGLE
            cornerRadius = dp(14).toFloat()
            setStroke(dp(1), withAlpha(Color.WHITE, 64))
        }
    }

    private fun openExpanded() {
        binding.expandedPlayer.visibility = View.VISIBLE
        updateNowPlaying()
        updateSeek()
    }

    private fun closeExpanded() {
        binding.expandedPlayer.visibility = View.GONE
    }

    private fun updateNowPlaying() {
        val c = controller
        val item = c?.currentMediaItem
        val track = currentTrack()
        if (item == null) {
            binding.nowTitle.text = getString(R.string.nothing_playing)
            binding.nowArtist.text = if (tracks.isEmpty()) getString(R.string.empty_library_desc)
            else "Pick a track to start listening offline"
            binding.nowAlbum.text = ""
            binding.artworkView.background = artworkGradient(null)
            binding.artworkView.text = "N"
            binding.favBtn.text = getString(R.string.favorite)
            styleButton(binding.favBtn, filled = false, accent = palette.accent)
            binding.vizView.playing = false
            binding.expandedTitle.text = getString(R.string.nothing_playing)
            binding.expandedArtist.text = binding.nowArtist.text
            binding.expandedAlbum.text = ""
            binding.expandedArtwork.background = artworkGradient(null)
            binding.expandedArtwork.text = "N"
            binding.expandedFav.text = getString(R.string.favorite)
            styleButton(binding.expandedFav, filled = false, accent = palette.accent)
            binding.expandedPlay.text = getString(R.string.play)
            binding.vizViewBig.playing = false
            return
        }
        binding.nowTitle.text = item.mediaMetadata.title?.toString() ?: track?.title ?: "Unknown title"
        binding.nowArtist.text = item.mediaMetadata.artist?.toString() ?: track?.artist ?: ""
        binding.nowAlbum.text = item.mediaMetadata.albumTitle?.toString() ?: track?.album ?: ""
        binding.artworkView.background = artworkGradient(track)
        val letter = (track?.title ?: binding.nowTitle.text.toString()).trim().firstOrNull()
        binding.artworkView.text = letter?.uppercaseChar()?.toString() ?: "N"
        val isFav = track != null && Prefs.isFavorite(track.id)
        binding.favBtn.text = if (isFav) "Saved" else getString(R.string.favorite)
        styleButton(binding.favBtn, filled = isFav, accent = palette.accent)
        binding.vizView.playing = c.isPlaying
        binding.expandedTitle.text = binding.nowTitle.text
        binding.expandedArtist.text = binding.nowArtist.text
        binding.expandedAlbum.text = binding.nowAlbum.text
        binding.expandedArtwork.background = artworkGradient(track)
        binding.expandedArtwork.text = binding.artworkView.text
        binding.expandedFav.text = if (isFav) "Saved" else getString(R.string.favorite)
        styleButton(binding.expandedFav, filled = isFav, accent = palette.accent)
        binding.expandedPlay.text = if (c.isPlaying) getString(R.string.pause) else getString(R.string.play)
        binding.vizViewBig.playing = c.isPlaying
    }

    private fun updateSeek() {
        val c = controller ?: return
        val duration = c.duration
        if (duration > 0) {
            binding.seekBar.max = (duration / 1000).toInt()
            binding.seekBar.progress = (c.currentPosition / 1000).toInt()
            binding.totalTimeText.text = formatTime(duration)
            binding.expandedSeek.max = (duration / 1000).toInt()
            binding.expandedSeek.progress = (c.currentPosition / 1000).toInt()
            binding.expandedTotal.text = formatTime(duration)
        }
        binding.curTimeText.text = formatTime(c.currentPosition)
        binding.expandedCur.text = formatTime(c.currentPosition)
        binding.vizView.playing = c.isPlaying
        binding.vizViewBig.playing = c.isPlaying
        // Persist position + listening time for the current track.
        val id = c.currentMediaItem?.mediaId?.toLongOrNull()
        if (id != null && id >= 0) {
            Prefs.savePosition(id, c.currentPosition)
            Prefs.addListening(id, 500L)
        }
    }

    override fun onDestroy() {
        seekHandler.removeCallbacks(seekUpdater)
        sleepHandler.removeCallbacks(sleepRunnable ?: Runnable {})
        stopSleepScheduled()
        controllerFuture?.let { MediaController.releaseFuture(it) }
        controller = null
        super.onDestroy()
    }

    companion object {
        private const val PERMISSION_REQUEST = 1001
        private const val SLEEP_REQUEST = 2002

        fun formatTime(ms: Long): String {
            if (ms <= 0) return "0:00"
            val totalSeconds = ms / 1000
            val hours = totalSeconds / 3600
            val minutes = (totalSeconds % 3600) / 60
            val seconds = totalSeconds % 60
            return if (hours > 0) {
                String.format(Locale.ROOT, "%d:%02d:%02d", hours, minutes, seconds)
            } else {
                String.format(Locale.ROOT, "%d:%02d", minutes, seconds)
            }
        }

        fun formatDuration(seconds: Long): String {
            if (seconds <= 0) return "0 min"
            val h = seconds / 3600
            val m = (seconds % 3600) / 60
            return if (h > 0 && m > 0) "$h hr $m min"
            else if (h > 0) "$h hr"
            else "$m min"
        }

        private fun parseColor(hex: String): Int = Color.parseColor(hex)

        private fun mixColor(from: Int, to: Int, amount: Float): Int {
            val t = amount.coerceIn(0f, 1f)
            return Color.rgb(
                (Color.red(from) + (Color.red(to) - Color.red(from)) * t).toInt(),
                (Color.green(from) + (Color.green(to) - Color.green(from)) * t).toInt(),
                (Color.blue(from) + (Color.blue(to) - Color.blue(from)) * t).toInt(),
            )
        }

        private fun withAlpha(color: Int, alpha: Int): Int =
            (color and 0x00ffffff) or (alpha.coerceIn(0, 255) shl 24)
    }
}

/** Receiver that fires a hard stop when the AlarmManager sleep timer elapses. */
class SleepReceiver : android.app.BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.getStringExtra("action") == "stop") {
            val serviceIntent = Intent(context, PlayerService::class.java).apply {
                action = "stop"
            }
            context.startService(serviceIntent)
            // Also pause via a controller request.
            val token = SessionToken(context, ComponentName(context, PlayerService::class.java))
            MediaController.Builder(context, token).buildAsync().addListener({
                it.pause()
            }, Executor { r -> Handler(Looper.getMainLooper()).post(r) })
        }
    }
}

/** Track list rows: indicator, title/artist, duration, favorite. */
class TrackAdapter(
    private val onClick: (Track) -> Unit,
    private val onFavToggle: (Track) -> Unit,
) : ListAdapter<Track, TrackAdapter.ViewHolder>(DIFF) {
    private var currentId: Long = -1L
    private var palette: ThemePalette = ThemePalettes.for("watermelon")
    private var favorites: Set<Long> = emptySet()
    private var bgNormal: android.graphics.drawable.Drawable? = null
    private var bgCurrent: android.graphics.drawable.Drawable? = null

    fun setCurrentId(id: Long) {
        if (currentId == id) return
        currentId = id
        notifyDataSetChanged()
    }

    fun setPalette(palette: ThemePalette, favorites: Set<Long>, density: Float) {
        this.palette = palette
        this.favorites = favorites
        bgNormal = rounded(withAlpha(palette.surface, 218), withAlpha(palette.surface2, 185), 1f, density)
        bgCurrent = rounded(
            withAlpha(mixColor(palette.surface, palette.accent, 0.1f), 236),
            palette.accent, 1f, density
        )
        notifyDataSetChanged()
    }

    fun setFavorites(favorites: Set<Long>) {
        this.favorites = favorites
        notifyDataSetChanged()
    }

    private fun rounded(fill: Int, strokeColor: Int, strokeDp: Float, density: Float): GradientDrawable =
        GradientDrawable().apply {
            shape = GradientDrawable.RECTANGLE
            cornerRadius = 14f * density
            setColor(fill)
            if (strokeDp > 0f) setStroke((strokeDp * density).toInt(), strokeColor)
        }

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): ViewHolder {
        val view = LayoutInflater.from(parent.context)
            .inflate(R.layout.item_track, parent, false)
        return ViewHolder(view)
    }

    override fun onBindViewHolder(holder: ViewHolder, position: Int) {
        holder.bind(
            track = getItem(position),
            position = position,
            isCurrent = getItem(position).id == currentId,
            palette = palette,
            isFav = favorites.contains(getItem(position).id),
            background = if (getItem(position).id == currentId) bgCurrent else bgNormal,
            onClick = onClick,
            onFavToggle = onFavToggle,
        )
    }

    inner class ViewHolder(view: View) : RecyclerView.ViewHolder(view) {
        private val indicator: TextView = view.findViewById(R.id.rowIndicator)
        private val title: TextView = view.findViewById(R.id.rowTitle)
        private val artist: TextView = view.findViewById(R.id.rowArtist)
        private val duration: TextView = view.findViewById(R.id.rowDuration)
        private val star: TextView = view.findViewById(R.id.rowStar)

        fun bind(
            track: Track,
            position: Int,
            isCurrent: Boolean,
            palette: ThemePalette,
            isFav: Boolean,
            background: android.graphics.drawable.Drawable?,
            onClick: (Track) -> Unit,
            onFavToggle: (Track) -> Unit,
        ) {
            itemView.background = background
            itemView.elevation = if (isCurrent) 3f else 1f
            title.text = track.title
            title.setTextColor(if (isCurrent) palette.accent else palette.text)
            title.setTypeface(Typeface.DEFAULT, if (isCurrent) Typeface.BOLD else Typeface.NORMAL)
            artist.text = listOf(track.artist, track.album)
                .filter { it.isNotBlank() }
                .joinToString(" • ")
            artist.setTextColor(palette.muted)
            duration.text = MainActivity.formatTime(track.durationMs)
            duration.setTextColor(palette.muted)
            indicator.text = if (isCurrent) "Now" else (position + 1).toString()
            indicator.setTextColor(if (isCurrent) palette.accent else palette.muted)
            star.text = if (isFav) "Saved" else "Save"
            star.setTextColor(if (isFav) palette.accent else palette.muted)
            star.setOnClickListener { onFavToggle(track) }
            itemView.setOnClickListener { onClick(track) }
        }
    }

    companion object {
        private val DIFF = object : DiffUtil.ItemCallback<Track>() {
            override fun areItemsTheSame(oldItem: Track, newItem: Track): Boolean =
                oldItem.id == newItem.id

            override fun areContentsTheSame(oldItem: Track, newItem: Track): Boolean =
                oldItem == newItem
        }
    }
}
