package app.islamiclib.player

import android.Manifest
import androidx.activity.ComponentActivity
import androidx.activity.result.ActivityResultLauncher
import androidx.activity.result.contract.ActivityResultContracts
import android.util.Log
import android.app.AlarmManager
import android.app.PendingIntent
import android.content.ComponentName
import android.content.Context
import android.content.BroadcastReceiver
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.graphics.Typeface
import android.content.res.ColorStateList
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
import android.net.Uri
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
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
import app.islamiclib.player.compose.NowPlayingActions
import app.islamiclib.player.compose.MiniPlayerBar
import app.islamiclib.player.compose.NowPlayingScreen
import app.islamiclib.player.compose.NowPlayingState
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import com.google.common.util.concurrent.ListenableFuture
import java.util.Date
import java.util.Locale
import java.text.SimpleDateFormat
import java.util.UUID
import java.util.Calendar
import java.util.concurrent.Executor
import kotlin.math.abs
import android.media.MediaPlayer
import android.view.inputmethod.EditorInfo
import android.widget.AdapterView
import android.widget.ArrayAdapter
import android.widget.Button as UiButton

/**
 * IslamicLib Player — offline-first nasheed player for Android.
 *
 * The track list comes from the device media library (MediaStore via
 * [TrackLoader]); playback runs in [PlayerService] (ExoPlayer +
 * MediaSessionService) so it continues in the background with lock-screen
 * and notification controls. The app is offline-first for the local
 * library and adds an optional online catalog, the Qur'an reader and
 * worship features backed by IslamicLib when signed in / online.
 *
 * This is a production-grade interface: a refined listening-room design
 * system with eleven themes, three visualizer modes, a sleep timer, a
 * lyrics viewer, listening insights, continue-listening resume, saved
 * queues, favorites, crossfade and a full-screen immersive player — all
 * persisted locally on the device.
 */
class MainActivity : ComponentActivity() {
    private lateinit var binding: ActivityMainBinding
    private lateinit var adapter: TrackAdapter

    private lateinit var palette: ThemePalette
    private var themeName: String = "watermelon"
    private var vizMode: Int = 0
    private var sortMode: Int = 0 // 0 title, 1 artist, 2 length
    private var favOnly: Boolean = false

    private var tracks: List<Track> = emptyList()
    private var controller: MediaController? = null

    // Bottom-navigation pages
    private var currentPage: Int = 0
    private var onlineMode: String = "search"
    private var onlineChipsSelected: Int = 0
    private var onlineLoaded: Boolean = false
    private var quranTranslation: String = QuranService.DEFAULT_TRANSLATION
    private var quranReciter: String = QuranService.DEFAULT_RECITER
    private var quranReadingSurah: Boolean = false
    private var quranVerseUrls: List<Pair<Int, String>> = emptyList()
    private var quranVerseCursor: Int = -1
    private var worshipPlayer: MediaPlayer? = null
    private var digestUpdating: Boolean = false
    private val dhikrCounts = mutableMapOf<String, Int>()
    private var controllerFuture: ListenableFuture<MediaController>? = null
    private lateinit var addFilesLauncher: ActivityResultLauncher<Array<String>>
    private lateinit var addFolderLauncher: ActivityResultLauncher<Uri?>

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
        try {
            Prefs.init(this)
            ApiClient.init(this)
            LocalReminders.scheduleAll(this)
        } catch (t: Throwable) {
            Log.e("IslamicLib", "startup init failed", t)
        }
        themeName = Prefs.theme
        vizMode = Prefs.visualizerMode.coerceIn(0, VisualizerView.MODE_NAMES.lastIndex)
        sortMode = when (Prefs.sortBy) {
            "artist" -> 1
            "length" -> 2
            else -> 0
        }
        favOnly = Prefs.favoritesOnly

        palette = ThemePalettes.forName(themeName)
        // Apply the palette's theme style before inflating the content view so
        // the window background, status bar and navigation bar match at first draw.
        val styleRes = ThemePalettes.styleRes(this, themeName)
        if (styleRes != 0) setTheme(styleRes)

        binding = ActivityMainBinding.inflate(layoutInflater)
        setContentView(binding.root)

        // Fit content around the system bars (Android 15 renders the app edge-to-edge):
        // the scrollable column consumes the status-bar inset on top, the pinned bottom
        // navigation consumes the navigation-bar inset, and the scroll column keeps
        // enough bottom padding that its last content is never hidden behind the bar.
        WindowCompat.setDecorFitsSystemWindows(window, false)
        var topBar = 0
        fun applyInsets() {
            val chromeHeight = binding.bottomChrome.height
            binding.contentScroll.setPadding(0, topBar, 0, chromeHeight + dp(8))
        }
        ViewCompat.setOnApplyWindowInsetsListener(binding.rootLayout) { _, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars())
            topBar = bars.top
            binding.bottomChrome.setPadding(0, 0, 0, bars.bottom)
            applyInsets()
            WindowInsetsCompat.CONSUMED
        }
        binding.bottomChrome.post { applyInsets() }

        addFilesLauncher = registerForActivityResult(ActivityResultContracts.OpenMultipleDocuments()) { uris ->
            if (uris.isNotEmpty()) importAudio { AudioImporter.importUris(this, uris) }
        }
        addFolderLauncher = registerForActivityResult(ActivityResultContracts.OpenDocumentTree()) { treeUri ->
            if (treeUri != null) importAudio { AudioImporter.importTree(this, treeUri) }
        }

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
        setupPages()
        try {
            applyTheme(themeName, persist = false)
        } catch (t: Throwable) {
            Log.e("IslamicLib", "applyTheme failed", t)
        }
        connectController()
        try {
            schedulePrayerAlerts()
        } catch (t: Throwable) {
            Log.e("IslamicLib", "schedulePrayerAlerts failed", t)
        }

        if (hasPermissions()) {
            loadLibrary()
        } else {
            requestPermissions(requiredPermissions(), PERMISSION_REQUEST)
            binding.summaryText.text = getString(R.string.empty_library_desc)
        }
        handleIncomingAudio(intent)
    }

    // -- Wiring --------------------------------------------------------------

    private fun wireControls() {
        binding.refreshBtn.setOnClickListener { loadLibrary() }
        binding.addMusicBtn.setOnClickListener { showAddMusicDialog() }
        binding.emptyLibraryRescan.setOnClickListener { loadLibrary() }
        wireComposePlayer()
        binding.statsBtn.setOnClickListener { openStats() }
        statsView.statsClose.setOnClickListener { statsView.root.visibility = View.GONE }

        binding.queueCloseBtn.setOnClickListener { binding.queueSheet.visibility = View.GONE }
        binding.queueSheet.setOnClickListener { binding.queueSheet.visibility = View.GONE }
        binding.queueSaveBtn.setOnClickListener { saveCurrentQueue() }
        binding.queueClearBtn.setOnClickListener { clearQueue() }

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
        themeName = ThemePalettes.ALL.keys.firstOrNull { it == theme } ?: "emerald"
        palette = ThemePalettes.forName(themeName)
        if (persist) Prefs.theme = themeName

        // Re-apply the theme style so the window background matches the palette.
        val styleRes = ThemePalettes.styleRes(this, themeName)
        if (styleRes != 0) setTheme(styleRes)

        binding.rootLayout.setBackgroundColor(palette.base)
        binding.ambientBackdrop.setPalette(palette.base, palette.accent, palette.surface2)
        window.statusBarColor = palette.surface
        window.navigationBarColor = palette.base

        nowPlayingState.vizMode = vizMode
        syncComposePalette(nowPlayingState)
        binding.emptyLibraryGlow.backgroundTintList = ColorStateList.valueOf(palette.gold)
        applyDockSelection()

        // Text colors
        binding.brandText.setTextColor(palette.text)
        binding.searchInput.setTextColor(palette.text)
        binding.searchInput.setHintTextColor(palette.muted)
        binding.summaryText.setTextColor(palette.muted)
        binding.appearanceLabel.setTextColor(palette.muted)
        binding.visualLabel.setTextColor(palette.muted)
        binding.queueTitle.setTextColor(palette.text)
        binding.continueLabel.setTextColor(palette.muted)

        // Surfaces
        binding.headerLayout.background = null
        binding.settingsPanel.background = glassBackground(18)
        binding.queuePanel.setCardBackgroundColor(palette.surface)
        binding.headerDivider.setBackgroundColor(palette.surface2)
        binding.navHairline.setBackgroundColor(palette.surface2)
        binding.summaryTitle.setTextColor(palette.text)
        binding.statsBtn.imageTintList = ColorStateList.valueOf(palette.muted)
        binding.settingsBtn.imageTintList = ColorStateList.valueOf(palette.muted)
        binding.refreshBtn.imageTintList = ColorStateList.valueOf(palette.muted)
        binding.addMusicBtn.imageTintList = ColorStateList.valueOf(palette.accent)

        // Cross-tab actions: flat pill buttons under the active palette
        val accent = palette.accent
        styleButton(binding.onlinePage.onlineModeBtn, filled = false, accent = accent)
        styleButton(binding.onlinePage.onlineSearchBtn, filled = true, accent = accent)
        styleButton(binding.quranPage.quranBackBtn, filled = false, accent = accent)
        styleButton(binding.quranPage.quranReciteBtn, filled = true, accent = accent)
        styleButton(binding.worshipPage.reminderAddBtn, filled = true, accent = accent)
        styleButton(binding.worshipPage.dhikrResetBtn, filled = false, accent = accent)
        styleButton(binding.accountPage.accountSignInBtn, filled = true, accent = accent)
        styleButton(binding.accountPage.accountSignOutBtn, filled = true, accent = accent)
        styleButton(binding.accountPage.accountNameSaveBtn, filled = false, accent = accent)
        styleButton(binding.accountPage.accountMarkReadBtn, filled = false, accent = accent)
        styleButton(binding.accountPage.accountChangePasswordBtn, filled = false, accent = accent)
        styleButton(binding.queueSaveBtn, filled = false, accent = accent)
        styleButton(binding.queueClearBtn, filled = false, accent = accent)
        styleButton(binding.queueCloseBtn, filled = true, accent = accent)
        refreshWorshipPanelButtons()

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
            btn.setTransformationMethod(null)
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
        val content = GradientDrawable().apply {
            shape = GradientDrawable.RECTANGLE
            cornerRadius = dp(17).toFloat()
            setColor(if (filled) accent else palette.surface3)
        }
        btn.backgroundTintList = null
        btn.background = content
        btn.setTextColor(if (filled) palette.onAccent else palette.text)
        btn.setTransformationMethod(null)
        btn.elevation = 0f
        btn.minHeight = dp(34)
        btn.setPadding(dp(14), dp(5), dp(14), dp(5))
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
        nowPlayingState.vizMode = vizMode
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
        syncModeState()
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
            Triple(getString(R.string.stats_most_listened), tracks.maxByOrNull { listening[it.id] ?: 0L }?.title ?: "—", "${plays.values.sum()} plays"),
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
            .map { Triple(it, listening[it.id] ?: 0L, plays[it.id] ?: 0) }
            .filter { it.second > 0 }
            .sortedByDescending { it.second }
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
            val maxBar = ranked.maxOfOrNull { it.second }?.coerceAtLeast(1L) ?: 1L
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
        setTransformationMethod(null)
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
            nowPlayingState.sleepActive = false
        } else if (value > 0) {
            scheduleSleepStop(value * 60_000L, useAlarm = true)
            sleepRemainingMs = value * 60_000L
            startSleepCountdown()
        } else {
            // End of track: handled when the current track finishes.
            sleepRemainingMs = 0
            nowPlayingState.sleepActive = true
            startSleepCountdown()
        }
    }

    private fun startSleepCountdown() {
        sleepRunnable?.let { sleepHandler.removeCallbacks(it) }
        if (Prefs.sleepTimer <= 0) {
            nowPlayingState.sleepActive = false
            return
        }
        sleepRemainingMs = Prefs.sleepTimer * 60_000L
        nowPlayingState.sleepActive = true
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
        nowPlayingState.playing = false
        nowPlayingState.sleepActive = false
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
                setTransformationMethod(null)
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
                setTransformationMethod(null)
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
            nowPlayingState.zen -> nowPlayingState.zen = false
            binding.expandedCompose.visibility == View.VISIBLE -> closeExpanded()
            statsView.root.visibility == View.VISIBLE -> statsView.root.visibility = View.GONE
            lyricsVisible -> toggleLyrics()
            binding.quranPage.quranReaderPanel.visibility == View.VISIBLE -> closeSurahReader()
            currentPage != 0 -> selectPage(0)
            else -> super.onBackPressed()
        }
    }

    // -- Bottom navigation & pages -----------------------------------------

    private fun setupPages() {
        // Bespoke emerald/gold dock — item taps switch pages.
        val dockItems = listOf(
            binding.navPlayer,
            binding.navOnline,
            binding.navQuran,
            binding.navWorship,
            binding.navAccount,
        )
        dockItems.forEachIndexed { page, item ->
            item.setOnClickListener { selectPage(page) }
        }
        wireOnlinePage()
        wireQuranPage()
        wireWorshipPage()
        wireAccountPage()
        applyDockSelection()
    }

    /** Repaints the dock for [currentPage]: jade icon/label + glow when selected. */
    private fun applyDockSelection() {
        val items = listOf(
            Triple(binding.navPlayerPill, binding.navPlayerIcon, binding.navPlayerLabel),
            Triple(binding.navOnlinePill, binding.navOnlineIcon, binding.navOnlineLabel),
            Triple(binding.navQuranPill, binding.navQuranIcon, binding.navQuranLabel),
            Triple(binding.navWorshipPill, binding.navWorshipIcon, binding.navWorshipLabel),
            Triple(binding.navAccountPill, binding.navAccountIcon, binding.navAccountLabel),
        )
        val activePill = ContextCompat.getDrawable(this, R.drawable.bg_nav_active)
        items.forEachIndexed { page, (pill, icon, label) ->
            val selected = page == currentPage
            pill.background = if (selected) activePill else null
            icon.imageTintList = ColorStateList.valueOf(if (selected) palette.accent else palette.muted)
            label.setTextColor(if (selected) palette.text else palette.muted)
            val scale = if (selected) 1.06f else 1.0f
            icon.animate().scaleX(scale).scaleY(scale).setDuration(140).start()
        }
    }

    private fun selectPage(page: Int) {
        currentPage = page
        applyDockSelection()
        val player = page == 0
        binding.headerLayout.visibility = if (player) View.VISIBLE else View.GONE
        binding.summaryRow.visibility = if (player) View.VISIBLE else View.GONE
        binding.settingsPanel.visibility = View.GONE
        binding.trackList.visibility = if (player) View.VISIBLE else View.GONE
        binding.onlinePage.root.visibility = if (page == 1) View.VISIBLE else View.GONE
        binding.quranPage.root.visibility = if (page == 2) View.VISIBLE else View.GONE
        binding.worshipPage.root.visibility = if (page == 3) View.VISIBLE else View.GONE
        binding.accountPage.root.visibility = if (page == 4) View.VISIBLE else View.GONE
        if (player) {
            renderContinueListening()
        } else {
            binding.continueSection.visibility = View.GONE
        }
        when (page) {
            1 -> if (!onlineLoaded) loadExplore() else Unit
            3 -> refreshWorship()
            4 -> refreshAccount()
        }
    }

    // -- Online catalog ------------------------------------------------------

    private fun onlineSearchAdapter(): ArrayAdapter<OnlineTrack> {
        val items = mutableListOf<OnlineTrack>()
        return object : ArrayAdapter<OnlineTrack>(this, 0, items) {
            override fun getView(position: Int, convertView: View?, parent: android.view.ViewGroup): View {
                val row = convertView ?: layoutInflater.inflate(R.layout.item_result, parent, false)
                val track = getItem(position)!!
                row.findViewById<android.widget.ImageView>(R.id.resultArt)
                    .setImageBitmap(Artwork.bitmap("online|${track.id}|${track.title}",
                        track.title.trim().firstOrNull()?.uppercaseChar()?.toString() ?: "♪"))
                row.findViewById<android.widget.TextView>(R.id.resultTitle).text = track.title
                val subParts = mutableListOf<String>()
                if (track.artist.isNotBlank()) subParts += track.artist
                track.albumTitle?.takeIf { it.isNotBlank() }?.let { subParts += it }
                subParts += formatTime(track.durationMs)
                row.findViewById<android.widget.TextView>(R.id.resultSub).text = subParts.joinToString(" • ")
                val downloadBtn = row.findViewById<android.widget.Button>(R.id.resultDownloadBtn)
                downloadBtn.visibility = if (track.downloadAllowed) View.VISIBLE else View.GONE
                downloadBtn.setOnClickListener { downloadOnlineTrack(track) }
                row.setOnClickListener { playOnlineTrack(track) }
                row.setOnLongClickListener {
                    if (Session.isSignedIn(this@MainActivity)) {
                        Toast.makeText(this@MainActivity, "Updating favorites…", Toast.LENGTH_SHORT).show()
                        Thread {
                            runCatching {
                                val fav = ApiClient.isFavorite(track.id)
                                ApiClient.setFavorite(track.id, !fav)
                            }.onFailure { e ->
                                runOnUiThread { Toast.makeText(this@MainActivity, e.message ?: "Favorites sync failed.", Toast.LENGTH_SHORT).show() }
                            }
                        }.start()
                    } else {
                        Toast.makeText(this@MainActivity, "Sign in from the Account tab to sync favorites.", Toast.LENGTH_SHORT).show()
                    }
                    true
                }
                return row
            }
        }
    }

    private fun downloadsAdapter(): ArrayAdapter<DownloadRecord> {
        val items = mutableListOf<DownloadRecord>()
        return object : ArrayAdapter<DownloadRecord>(this, 0, items) {
            override fun getView(position: Int, convertView: View?, parent: android.view.ViewGroup): View {
                val row = convertView ?: layoutInflater.inflate(R.layout.item_download, parent, false)
                val record = getItem(position)!!
                row.findViewById<android.widget.ImageView>(R.id.downloadArt)
                    .setImageBitmap(Artwork.bitmap("download|${record.filename}",
                        record.title.trim().firstOrNull()?.uppercaseChar()?.toString() ?: "♪"))
                row.findViewById<android.widget.TextView>(R.id.downloadTitle).text = record.title
                row.findViewById<android.widget.TextView>(R.id.downloadMeta).text =
                    listOf(record.artist, ApiClient.formatBytes(record.sizeBytes))
                        .filter { it.isNotBlank() }.joinToString(" • ")
                row.findViewById<android.widget.TextView>(R.id.downloadDelete).setOnClickListener {
                    Downloads.remove(this@MainActivity, record.filename)
                    refreshDownloads()
                    Toast.makeText(this@MainActivity, "Removed ${record.filename}", Toast.LENGTH_SHORT).show()
                }
                row.setOnClickListener { playDownloaded(record) }
                return row
            }
        }
    }

    private fun wireOnlinePage() {
        val page = binding.onlinePage

        wireOnlineChipsOnly()

        page.onlineResults.adapter = onlineSearchAdapter()
        page.onlineDownloads.adapter = downloadsAdapter()
        page.onlineModeBtn.setOnClickListener { toggleOnlineMode() }
        page.onlineSearchBtn.setOnClickListener { runOnlineSearch() }
        page.onlineSearchInput.setOnEditorActionListener { _, actionId, _ ->
            if (actionId == EditorInfo.IME_ACTION_SEARCH) {
                runOnlineSearch()
                true
            } else false
        }
    }

    private fun wireOnlineChipsOnly() {
        // Rebuild chips with the new selection state.
        val page = binding.onlinePage
        page.onlineChips.removeAllViews()
        listOf("Explore", "Trending").forEachIndexed { index, label ->
            val btn = UiButton(this).apply {
                text = label
                setTransformationMethod(null)
                textSize = 12f
                styleButton(this, filled = index == onlineChipsSelected, accent = palette.accent)
                setOnClickListener {
                    onlineChipsSelected = index
                    wireOnlineChipsOnly()
                    loadOnlineForChip(index)
                }
            }
            val lp = android.widget.LinearLayout.LayoutParams(
                android.view.ViewGroup.LayoutParams.WRAP_CONTENT,
                android.view.ViewGroup.LayoutParams.WRAP_CONTENT,
            )
            lp.rightMargin = dp(8)
            btn.layoutParams = lp
            page.onlineChips.addView(btn)
        }
    }

    private fun loadOnlineForChip(index: Int) {
        if (index == 0) loadExplore() else loadTrending()
    }

    private fun toggleOnlineMode() {
        onlineMode = if (onlineMode == "search") "downloads" else "search"
        val downloads = onlineMode == "downloads"
        binding.onlinePage.onlineResults.visibility = if (downloads) View.GONE else View.VISIBLE
        binding.onlinePage.onlineDownloads.visibility = if (downloads) View.VISIBLE else View.GONE
        binding.onlinePage.onlineModeBtn.text =
            getString(if (downloads) R.string.online_show_search else R.string.online_downloads)
        if (downloads) refreshDownloads() else loadExploreIfNeeded()
    }

    private fun loadExploreIfNeeded() {
        if (!onlineLoaded) loadExplore()
    }

    private fun setOnlineStatus(message: String) {
        binding.onlinePage.onlineStatus.text = message
    }

    private fun submitOnlineResults(page: OnlinePage, label: String) {
        val adapter = binding.onlinePage.onlineResults.adapter as? ArrayAdapter<OnlineTrack> ?: return
        adapter.clear()
        adapter.addAll(page.items)
        adapter.notifyDataSetChanged()
        setOnlineStatus(
            if (page.items.isEmpty()) getString(R.string.online_empty)
            else "${page.total} recordings · $label",
        )
        onlineLoaded = true
    }

    private fun runOnlineSearch() {
        val query = binding.onlinePage.onlineSearchInput.text.toString().trim()
        setOnlineStatus(getString(R.string.online_loading))
        Thread {
            val result = runCatching { ApiClient.searchCatalog(query, page = 1, limit = 30) }
            runOnUiThread {
                result.onSuccess { submitOnlineResults(it, if (query.isEmpty()) "Latest uploads" else "Results for “$query”") }
                    .onFailure { showOnlineError(it) }
            }
        }.start()
    }

    private fun loadExplore() {
        setOnlineStatus(getString(R.string.online_loading))
        Thread {
            val result = runCatching { ApiClient.searchCatalog("", page = 1, limit = 30, sort = "recent") }
            runOnUiThread {
                result.onSuccess { submitOnlineResults(it, "Fresh from IslamicLib") }
                    .onFailure { showOnlineError(it) }
            }
        }.start()
    }

    private fun loadTrending() {
        setOnlineStatus(getString(R.string.online_loading))
        Thread {
            val result = runCatching { ApiClient.getTrending(30) }
            runOnUiThread {
                result.onSuccess { submitOnlineResults(it, "Trending in the last 30 days") }
                    .onFailure { showOnlineError(it) }
            }
        }.start()
    }

    private fun showOnlineError(error: Throwable) {
        val message = when (error) {
            is ApiException -> when (error.status) {
                401, 403 -> "Sign in from the Account tab to stream."
                else -> error.message ?: "The catalog request failed."
            }
            else -> "Could not reach islamiclib.vercel.app — check your connection."
        }
        setOnlineStatus(message)
    }

    private fun playOnlineTrack(track: OnlineTrack) {
        setOnlineStatus("Loading “${track.title}”…")
        Thread {
            val result = runCatching { ApiClient.getMediaUrl(track.slug) }
            runOnUiThread {
                result.onSuccess { (url, _) ->
                    val item = MediaItem.Builder()
                        .setUri(url)
                        .setMediaId("online:${track.slug}")
                        .setMediaMetadata(
                            MediaMetadata.Builder()
                                .setTitle(track.title)
                                .setArtist(track.artist)
                                .setAlbumTitle(track.albumTitle.orEmpty())
                                .build(),
                        )
                        .build()
                    val c = controller
                    if (c == null) {
                        setOnlineStatus("Player not ready yet — try again.")
                        return@onSuccess
                    }
                    c.setMediaItems(listOf(item), 0, 0L)
                    c.prepare()
                    c.play()
                    setOnlineStatus("Playing “${track.title}” · ${track.artist}")
                    if (Session.isSignedIn(this)) {
                        Thread { ApiClient.startHistorySession(track.id, UUID.randomUUID().toString()) }.start()
                    }
                }.onFailure { error -> showOnlineError(error) }
            }
        }.start()
    }

    private fun downloadOnlineTrack(track: OnlineTrack) {
        setOnlineStatus("Downloading “${track.title}”…")
        Thread {
            val result = runCatching {
                val (url, filename) = ApiClient.getDownloadInfo(track.slug)
                val (file, size) = ApiClient.downloadToDevice(this, url, filename)
                DownloadRecord(
                    slug = track.slug,
                    title = track.title,
                    artist = track.artist,
                    album = track.albumTitle.orEmpty(),
                    filename = file.name,
                    sizeBytes = size,
                    at = System.currentTimeMillis(),
                )
            }
            runOnUiThread {
                result.onSuccess { record ->
                    Downloads.add(this, record)
                    setOnlineStatus(getString(R.string.online_downloaded) + " — ${record.filename}")
                }.onFailure {
                    setOnlineStatus(getString(R.string.online_download_failed))
                }
            }
        }.start()
    }

    private fun refreshDownloads() {
        val list = Downloads.all(this)
        val adapter = binding.onlinePage.onlineDownloads.adapter as? ArrayAdapter<DownloadRecord> ?: return
        adapter.clear()
        adapter.addAll(list)
        adapter.notifyDataSetChanged()
        val totalBytes = list.sumOf { it.sizeBytes }
        setOnlineStatus(
            if (list.isEmpty()) "No downloads yet — tap DL on a track in the catalog."
            else "${list.size} files · ${ApiClient.formatBytes(totalBytes)}",
        )
    }

    private fun playDownloaded(record: DownloadRecord) {
        val file = Downloads.fileFor(this, record)
        if (!file.exists()) {
            Toast.makeText(this, "That file is missing — download it again.", Toast.LENGTH_SHORT).show()
            refreshDownloads()
            return
        }
        val item = MediaItem.Builder()
            .setUri(Uri.fromFile(file))
            .setMediaId("download:${record.slug}")
            .setMediaMetadata(
                MediaMetadata.Builder()
                    .setTitle(record.title)
                    .setArtist(record.artist)
                    .setAlbumTitle(record.album)
                    .build(),
            )
            .build()
        val c = controller ?: run {
            Toast.makeText(this, "Player not ready yet — try again.", Toast.LENGTH_SHORT).show()
            return
        }
        c.setMediaItems(listOf(item), 0, 0L)
        c.prepare()
        c.play()
    }

    // -- Qur'an reader --------------------------------------------------------

    private fun wireQuranPage() {
        val page = binding.quranPage

        val reciterLabels = QuranService.reciters.map { it.name }
        page.quranReciterSpinner.adapter =
            ArrayAdapter(this, R.layout.spinner_item, reciterLabels).apply {
                setDropDownViewResource(R.layout.spinner_dropdown_item)
            }
        page.quranReciterSpinner.setSelection(QuranService.reciters.indexOfFirst { it.id == quranReciter }.coerceAtLeast(0))
        page.quranReciterSpinner.onItemSelectedListener = object : AdapterView.OnItemSelectedListener {
            override fun onItemSelected(parent: AdapterView<*>?, view: View?, position: Int, id: Long) {
                quranReciter = QuranService.reciters[position].id
                stopSurahRecitation()
                binding.quranPage.quranReciteBtn.text = getString(R.string.quran_recite_surah)
            }
            override fun onNothingSelected(parent: AdapterView<*>?) = Unit
        }

        val langLabels = QuranService.translations.map { "${it.label} (${it.nativeLabel})" }
        page.quranLangSpinner.adapter =
            ArrayAdapter(this, R.layout.spinner_item, langLabels).apply {
                setDropDownViewResource(R.layout.spinner_dropdown_item)
            }
        page.quranLangSpinner.setSelection(QuranService.translations.indexOfFirst { it.code == quranTranslation }.coerceAtLeast(0))
        page.quranLangSpinner.onItemSelectedListener = object : AdapterView.OnItemSelectedListener {
            override fun onItemSelected(parent: AdapterView<*>?, view: View?, position: Int, id: Long) {
                quranTranslation = QuranService.translations[position].code
                filterSurahList(page.quranFilter.text.toString())
                if (quranReadingSurah) currentSurahId()?.let { openSurah(it) }
            }
            override fun onNothingSelected(parent: AdapterView<*>?) = Unit
        }

        page.quranFilter.addTextChangedListener(object : TextWatcher {
            override fun afterTextChanged(s: Editable?) = filterSurahList(s?.toString().orEmpty())
            override fun beforeTextChanged(s: CharSequence?, a: Int, b: Int, c: Int) = Unit
            override fun onTextChanged(s: CharSequence?, a: Int, b: Int, c: Int) = Unit
        })

        page.quranSurahList.adapter = object : ArrayAdapter<SurahSummary>(
            this, 0, QuranService.surahs(this).toMutableList(),
        ) {
            override fun getView(position: Int, convertView: View?, parent: android.view.ViewGroup): View {
                val row = convertView ?: layoutInflater.inflate(R.layout.item_surah, parent, false)
                val surah = getItem(position)!!
                row.findViewById<android.widget.TextView>(R.id.surahNumber).text = surah.id.toString()
                row.findViewById<android.widget.TextView>(R.id.surahNameAr).text = surah.name
                row.findViewById<android.widget.TextView>(R.id.surahLatin).text =
                    "${surah.transliteration} · ${surah.translation}"
                row.findViewById<android.widget.TextView>(R.id.surahMeta).text =
                    "${surah.type.replaceFirstChar { it.uppercase() }} • ${surah.totalVerses} verses"
                return row
            }
        }
        page.quranSurahList.onItemClickListener =
            AdapterView.OnItemClickListener { _, _, position, _ ->
                val adapter = page.quranSurahList.adapter as ArrayAdapter<SurahSummary>
                openSurah(adapter.getItem(position)!!.id)
            }

        page.quranBackBtn.setOnClickListener { closeSurahReader() }
        page.quranReciteBtn.setOnClickListener { toggleSurahRecitation() }
    }

    private fun filterSurahList(query: String) {
        val page = binding.quranPage
        val all = QuranService.surahs(this)
        val q = query.trim().lowercase(Locale.ROOT)
        val filtered = if (q.isEmpty()) all else all.filter {
            "${it.id} ${it.transliteration} ${it.translation} ${it.name}".lowercase(Locale.ROOT).contains(q)
        }
        val adapter = page.quranSurahList.adapter as? ArrayAdapter<SurahSummary> ?: return
        adapter.clear()
        adapter.addAll(filtered)
        adapter.notifyDataSetChanged()
    }

    private fun currentSurahId(): Int? {
        val tag = binding.quranPage.quranSurahName.tag
        return tag as? Int
    }

    private fun openSurah(surahId: Int) {
        val page = binding.quranPage
        page.quranIndexPanel.visibility = View.GONE
        page.quranReaderPanel.visibility = View.VISIBLE
        page.quranReciteBtn.text = getString(R.string.quran_recite_surah)
        binding.quranPage.quranSurahName.tag = surahId
        binding.quranPage.quranSurahName.text = "…"
        page.quranSurahMeta.text = getString(R.string.quran_loading)
        page.quranVerseList.removeAllViews()
        Thread {
            val result = runCatching { QuranService.chapter(this, surahId, quranTranslation) }
            runOnUiThread {
                result.onSuccess { surah -> renderSurah(surah) }
                    .onFailure {
                        Toast.makeText(this, "Could not load the surah — check your connection.", Toast.LENGTH_LONG).show()
                        closeSurahReader()
                    }
            }
        }.start()
    }

    private fun renderSurah(surah: Surah) {
        val page = binding.quranPage
        page.quranSurahName.text = surah.summary.name
        page.quranSurahName.tag = surah.summary.id
        page.quranSurahMeta.text =
            "${surah.summary.transliteration} · ${surah.summary.translation} · ${surah.summary.totalVerses} verses"
        page.quranVerseList.removeAllViews()

        if (QuranService.showsBasmalah(surah.summary.id)) {
            val basmalah = android.widget.TextView(this).apply {
                text = QuranService.BASMALAH
                textSize = 19f
                setTextColor(palette.text)
                gravity = android.view.Gravity.CENTER
                setPadding(0, dp(14), 0, dp(14))
            }
            page.quranVerseList.addView(basmalah)
        }

        val isRtl = QuranService.translations.firstOrNull { it.code == quranTranslation }?.rtl == true
        for (verse in surah.verses) {
            val row = android.widget.LinearLayout(this).apply {
                orientation = android.widget.LinearLayout.VERTICAL
                setPadding(dp(4), dp(10), dp(4), dp(10))
                isClickable = true
                isFocusable = true
            }
            val arabic = android.widget.TextView(this).apply {
                text = "${verse.number}.  ${verse.text}"
                textSize = 20f
                setTextColor(palette.text)
                gravity = android.view.Gravity.END
                textDirection = View.TEXT_DIRECTION_RTL
                setLineSpacing(dp(4).toFloat(), 1.15f)
            }
            val translation = android.widget.TextView(this).apply {
                text = verse.translation
                textSize = 12.5f
                setTextColor(palette.muted)
                setPadding(0, dp(6), 0, 0)
                if (isRtl) {
                    gravity = android.view.Gravity.END
                    textDirection = View.TEXT_DIRECTION_RTL
                }
            }
            row.addView(arabic)
            row.addView(translation)
            row.setOnClickListener { playQuranVerse(surah.summary.id, verse.number) }
            page.quranVerseList.addView(row)
        }
    }

    private fun closeSurahReader() {
        stopSurahRecitation()
        binding.quranPage.quranIndexPanel.visibility = View.VISIBLE
        binding.quranPage.quranReaderPanel.visibility = View.GONE
        quranReadingSurah = false
    }

    private fun playQuranVerse(surahId: Int, verseNumber: Int) {
        stopSurahRecitation()
        val url = QuranService.recitationUrl(QuranService.surahs(this), surahId, verseNumber, quranReciter)
        playWorshipUrl(url) { }
        Toast.makeText(this, "Verse $verseNumber", Toast.LENGTH_SHORT).show()
    }

    private fun toggleSurahRecitation() {
        if (quranReadingSurah) {
            stopSurahRecitation()
            binding.quranPage.quranReciteBtn.text = getString(R.string.quran_recite_surah)
            return
        }
        val surahId = currentSurahId() ?: return
        quranVerseUrls = QuranService.surahVerseAudio(this, surahId, quranReciter)
        if (quranVerseUrls.isEmpty()) return
        quranVerseCursor = 0
        quranReadingSurah = true
        binding.quranPage.quranReciteBtn.text = getString(R.string.quran_stop)
        playSurahVerse(0)
    }

    private fun playSurahVerse(index: Int) {
        if (index >= quranVerseUrls.size) {
            stopSurahRecitation()
            binding.quranPage.quranReciteBtn.text = getString(R.string.quran_recite_surah)
            return
        }
        quranVerseCursor = index
        val (_, url) = quranVerseUrls[index]
        playWorshipUrl(url) { playSurahVerse(index + 1) }
    }

    private fun stopSurahRecitation() {
        quranReadingSurah = false
        quranVerseCursor = -1
        releaseWorshipPlayer()
    }

    /** Shared player for Qur'an recitation and Hisn audio. */
    private fun playWorshipUrl(url: String, onComplete: () -> Unit) {
        releaseWorshipPlayer()
        worshipPlayer = MediaPlayer().apply {
            setDataSource(url)
            setOnPreparedListener { player -> player.start() }
            setOnCompletionListener { onComplete() }
            setOnErrorListener { _, what, _ ->
                Toast.makeText(this@MainActivity, "Audio could not be played.", Toast.LENGTH_SHORT).show()
                true
            }
            prepareAsync()
        }
    }

    private fun releaseWorshipPlayer() {
        worshipPlayer?.let { player ->
            runCatching { player.stop() }
            player.release()
        }
        worshipPlayer = null
    }

    // -- Worship --------------------------------------------------------------

    private fun prayerPrefs() = getSharedPreferences("islamiclib_prefs", Context.MODE_PRIVATE)
    private fun prayerPlaceId() = prayerPrefs().getString("prayer_place", "kanpur") ?: "kanpur"
    private fun prayerMethodId() = prayerPrefs().getString("prayer_method", null)
        ?: PrayerPlaces.byId(prayerPlaceId()).method
    private fun prayerMadhab() = prayerPrefs().getString("prayer_madhab", "hanafi") ?: "hanafi"
    private fun prayerAlertsEnabled() = prayerPrefs().getBoolean("prayer_alerts", true)
    private fun setPrayerAlertsEnabled(enabled: Boolean) =
        prayerPrefs().edit().putBoolean("prayer_alerts", enabled).apply()

    private fun currentPlace() = PrayerPlaces.byId(prayerPlaceId())

    private fun currentPrayerParams(): CalculationParameters {
        val params = CalculationMethods.parametersFor(prayerMethodId())
        params.hanafiMadhab = prayerMadhab() == "hanafi"
        return params
    }

    private fun wireWorshipPage() {
        val page = binding.worshipPage

        // Places
        page.worshipPlaceSpinner.adapter =
            ArrayAdapter(this, R.layout.spinner_item, PrayerPlaces.list.map { it.label }).apply {
                setDropDownViewResource(R.layout.spinner_dropdown_item)
            }
        page.worshipPlaceSpinner.setSelection(
            PrayerPlaces.list.indexOfFirst { it.id == prayerPlaceId() }.coerceAtLeast(0),
        )

        // Methods
        page.worshipMethodSpinner.adapter =
            ArrayAdapter(this, R.layout.spinner_item, CalculationMethods.ids.map { CalculationMethods.labels[it] ?: it }).apply {
                setDropDownViewResource(R.layout.spinner_dropdown_item)
            }
        page.worshipMethodSpinner.setSelection(
            CalculationMethods.ids.indexOf(prayerMethodId()).coerceAtLeast(0),
        )

        // Madhab
        page.worshipMadhabSpinner.adapter =
            ArrayAdapter(this, R.layout.spinner_item, listOf("Hanafi Asr", "Standard Asr")).apply {
                setDropDownViewResource(R.layout.spinner_dropdown_item)
            }
        page.worshipMadhabSpinner.setSelection(if (prayerMadhab() == "hanafi") 0 else 1)

        page.worshipPlaceSpinner.onItemSelectedListener = object : AdapterView.OnItemSelectedListener {
            override fun onItemSelected(parent: AdapterView<*>?, view: View?, position: Int, id: Long) {
                val place = PrayerPlaces.list[position]
                prayerPrefs().edit()
                    .putString("prayer_place", place.id)
                    .putString("prayer_method", place.method)
                    .apply()
                page.worshipMethodSpinner.setSelection(
                    CalculationMethods.ids.indexOf(place.method).coerceAtLeast(0),
                )
                refreshWorship()
                schedulePrayerAlerts()
            }
            override fun onNothingSelected(parent: AdapterView<*>?) = Unit
        }

        page.worshipMethodSpinner.onItemSelectedListener = object : AdapterView.OnItemSelectedListener {
            override fun onItemSelected(parent: AdapterView<*>?, view: View?, position: Int, id: Long) {
                prayerPrefs().edit().putString("prayer_method", CalculationMethods.ids[position]).apply()
                refreshWorship()
                schedulePrayerAlerts()
            }
            override fun onNothingSelected(parent: AdapterView<*>?) = Unit
        }

        page.worshipMadhabSpinner.onItemSelectedListener = object : AdapterView.OnItemSelectedListener {
            override fun onItemSelected(parent: AdapterView<*>?, view: View?, position: Int, id: Long) {
                prayerPrefs().edit().putString("prayer_madhab", if (position == 0) "hanafi" else "standard").apply()
                refreshWorship()
                schedulePrayerAlerts()
            }
            override fun onNothingSelected(parent: AdapterView<*>?) = Unit
        }

        page.worshipAlertBtn.setOnClickListener {
            val enabled = !prayerAlertsEnabled()
            setPrayerAlertsEnabled(enabled)
            if (enabled) schedulePrayerAlerts() else cancelPrayerAlerts()
            Toast.makeText(
                this,
                getString(if (enabled) R.string.prayer_alerts_on else R.string.prayer_alerts_off),
                Toast.LENGTH_SHORT,
            ).show()
            refreshWorship()
        }

        // Panel chips
        page.worshipHisnBtn.setOnClickListener { toggleWorshipPanel("hisn") }
        page.worshipDuasBtn.setOnClickListener { toggleWorshipPanel("duas") }
        page.worshipGuideBtn.setOnClickListener { toggleWorshipPanel("guide") }
        page.worshipDhikrBtn.setOnClickListener { toggleWorshipPanel("dhikr") }
        refreshWorshipPanelButtons()

        // Hisn al-Muslim
        page.hisnChapterList.adapter = object : ArrayAdapter<HisnChapter>(
            this, 0, WorshipData.hisnChapters(this).toMutableList(),
        ) {
            override fun getView(position: Int, convertView: View?, parent: android.view.ViewGroup): View {
                val row = convertView ?: layoutInflater.inflate(R.layout.item_hisn_chapter, parent, false)
                val chapter = getItem(position)!!
                row.findViewById<android.widget.TextView>(R.id.hisnChapterNumber).text = chapter.id.toString()
                row.findViewById<android.widget.TextView>(R.id.hisnChapterTitle).text = chapter.title
                return row
            }
        }
        page.hisnChapterList.onItemClickListener =
            AdapterView.OnItemClickListener { _, _, position, _ ->
                val chapter = (page.hisnChapterList.adapter as ArrayAdapter<HisnChapter>).getItem(position)!!
                loadHisnEntries(chapter)
            }
        page.hisnSearch.addTextChangedListener(object : TextWatcher {
            override fun afterTextChanged(s: Editable?) = filterHisnChapters(s?.toString().orEmpty())
            override fun beforeTextChanged(s: CharSequence?, a: Int, b: Int, c: Int) = Unit
            override fun onTextChanged(s: CharSequence?, a: Int, b: Int, c: Int) = Unit
        })

        // Du'as
        page.duasList.adapter = object : ArrayAdapter<DuaItem>(
            this, 0, WorshipData.duas(this).toMutableList(),
        ) {
            override fun getView(position: Int, convertView: View?, parent: android.view.ViewGroup): View {
                val row = convertView ?: layoutInflater.inflate(R.layout.item_dua, parent, false)
                val dua = getItem(position)!!
                row.findViewById<android.widget.TextView>(R.id.duaCategory).text = dua.category.uppercase()
                row.findViewById<android.widget.TextView>(R.id.duaTitle).text = dua.title
                row.findViewById<android.widget.TextView>(R.id.duaMeaning).text = dua.meaning
                return row
            }
        }
        page.duasList.onItemClickListener =
            AdapterView.OnItemClickListener { _, _, position, _ ->
                val dua = (page.duasList.adapter as ArrayAdapter<DuaItem>).getItem(position)!!
                showDuaDialog(dua)
            }

        // Salah guide
        page.guideList.adapter = object : ArrayAdapter<PrayerGuide>(
            this, 0, WorshipData.prayerGuides(this).toMutableList(),
        ) {
            override fun getView(position: Int, convertView: View?, parent: android.view.ViewGroup): View {
                val row = convertView ?: layoutInflater.inflate(R.layout.item_guide, parent, false)
                val guide = getItem(position)!!
                row.findViewById<android.widget.TextView>(R.id.guideTitle).text = "${guide.prayer} — ${guide.label}"
                row.findViewById<android.widget.TextView>(R.id.guideMeta).text =
                    "${guide.count} rakahs · ${guide.kind} · ${guide.time}"
                return row
            }
        }
        page.guideList.onItemClickListener =
            AdapterView.OnItemClickListener { _, _, position, _ ->
                val guide = (page.guideList.adapter as ArrayAdapter<PrayerGuide>).getItem(position)!!
                showGuideDialog(guide)
            }

        buildDhikrRows()
        page.dhikrResetBtn.setOnClickListener { resetDhikrCounters() }

        // Reminders
        page.reminderAddBtn.setOnClickListener { showAddReminderDialog() }
        page.remindersList.adapter = object : ArrayAdapter<LocalReminder>(
            this, 0, LocalReminders.all(this).toMutableList(),
        ) {
            override fun getView(position: Int, convertView: View?, parent: android.view.ViewGroup): View {
                val row = convertView ?: layoutInflater.inflate(R.layout.item_reminder, parent, false)
                val reminder = getItem(position)!!
                row.findViewById<android.widget.TextView>(R.id.reminderTitle).text = reminder.title
                val repeat = if (reminder.days.isEmpty()) "Daily"
                    else reminder.days.joinToString(", ") { arrayOf("Sun","Mon","Tue","Wed","Thu","Fri","Sat")[it] }
                row.findViewById<android.widget.TextView>(R.id.reminderMeta).text =
                    "${reminder.kindLabel} · ${reminder.time} · $repeat"
                row.findViewById<android.widget.TextView>(R.id.reminderDelete).setOnClickListener {
                    LocalReminders.delete(this@MainActivity, reminder.id)
                    refreshReminderList()
                }
                return row
            }
        }
        page.remindersList.onItemClickListener =
            AdapterView.OnItemClickListener { _, _, position, _ ->
                val reminder = (page.remindersList.adapter as ArrayAdapter<LocalReminder>).getItem(position)!!
                LocalReminders.toggle(this@MainActivity, reminder.id, !reminder.enabled)
                refreshReminderList()
                Toast.makeText(
                    this@MainActivity,
                    if (reminder.enabled) "Reminder off" else "Reminder on",
                    Toast.LENGTH_SHORT,
                ).show()
            }
    }

    /** Flat pill styling for the segmented Worship panel buttons. */
    private fun refreshWorshipPanelButtons() {
        val page = binding.worshipPage
        styleButton(page.worshipHisnBtn, filled = page.worshipPanelHisn.visibility == View.VISIBLE, accent = palette.accent)
        styleButton(page.worshipDuasBtn, filled = page.duasList.visibility == View.VISIBLE, accent = palette.accent)
        styleButton(page.worshipGuideBtn, filled = page.guideList.visibility == View.VISIBLE, accent = palette.accent)
        styleButton(page.worshipDhikrBtn, filled = page.dhikrPanel.visibility == View.VISIBLE, accent = palette.accent)
    }

    private fun toggleWorshipPanel(which: String) {
        val page = binding.worshipPage
        val hisn = page.worshipPanelHisn
        val duas = page.duasList
        val guide = page.guideList
        val dhikr = page.dhikrPanel
        fun gone() {
            hisn.visibility = View.GONE
            duas.visibility = View.GONE
            guide.visibility = View.GONE
            dhikr.visibility = View.GONE
        }
        val target = when (which) {
            "hisn" -> hisn
            "duas" -> duas
            "guide" -> guide
            else -> dhikr
        }
        if (target.visibility == View.VISIBLE) gone() else { gone(); target.visibility = View.VISIBLE }
        refreshWorshipPanelButtons()
    }

    private fun filterHisnChapters(query: String) {
        val page = binding.worshipPage
        val all = WorshipData.hisnChapters(this)
        val q = query.trim().lowercase(Locale.ROOT)
        val filtered = if (q.isEmpty()) all
            else all.filter { "${it.id} ${it.title}".lowercase(Locale.ROOT).contains(q) }
        val adapter = page.hisnChapterList.adapter as? ArrayAdapter<HisnChapter> ?: return
        adapter.clear()
        adapter.addAll(filtered)
        adapter.notifyDataSetChanged()
    }

    private fun loadHisnEntries(chapter: HisnChapter) {
        val page = binding.worshipPage
        page.hisnEntriesHeader.visibility = View.VISIBLE
        page.hisnEntryList.visibility = View.VISIBLE
        page.hisnEntriesHeader.text = "Chapter ${chapter.id} — ${chapter.title} · loading…"
        Thread {
            val result = runCatching { WorshipData.hisnChapterEntries(chapter.id) }
            runOnUiThread {
                result.onSuccess { entries ->
                    page.hisnEntriesHeader.text = "Chapter ${chapter.id} — ${chapter.title}"
                    page.hisnEntryList.adapter = object : ArrayAdapter<HisnEntry>(this@MainActivity, 0, entries) {
                        override fun getView(position: Int, convertView: View?, parent: android.view.ViewGroup): View {
                            val row = convertView ?: layoutInflater.inflate(R.layout.item_hisn_entry, parent, false)
                            val entry = getItem(position)!!
                            row.findViewById<android.widget.TextView>(R.id.entryArabic).text = entry.arabic
                            row.findViewById<android.widget.TextView>(R.id.entryTransliteration).text = entry.transliteration
                            row.findViewById<android.widget.TextView>(R.id.entryMeaning).text = entry.translation
                            val playBtn = row.findViewById<android.widget.Button>(R.id.entryPlayBtn)
                            val audio = WorshipData.safeHisnAudio(entry.audio)
                            playBtn.visibility = if (audio != null) View.VISIBLE else View.GONE
                            playBtn.setOnClickListener { audio?.let { url -> playWorshipUrl(url) { } } }
                            return row
                        }
                    }
                }.onFailure { error ->
                    page.hisnEntriesHeader.text = (error as? ApiException)?.message
                        ?: "Could not load this chapter — check your connection."
                }
            }
        }.start()
    }

    private fun showDuaDialog(dua: DuaItem) {
        MaterialAlertDialogBuilder(this)
            .setTitle(dua.title)
            .setMessage("${dua.arabic}\n\n${dua.transliteration}\n\n${dua.meaning}\n\n— ${dua.source}")
            .setPositiveButton(android.R.string.ok, null)
            .show()
    }

    private fun showGuideDialog(guide: PrayerGuide) {
        val body = buildString {
            append("${guide.count} rakahs · ${guide.kind}\n")
            append("${guide.time}\n\n")
            append(guide.note.trim())
            append("\n\nTHE STEPS (Hanafi):\n")
            WorshipData.prayerSteps(this@MainActivity).forEachIndexed { index, step ->
                append("\n${index + 1}. ${step.title}\n${step.instruction}\n")
                if (step.arabic.isNotBlank()) append("${step.arabic}\n")
            }
        }
        MaterialAlertDialogBuilder(this)
            .setTitle("${guide.prayer} — ${guide.label}")
            .setMessage(body.take(6000))
            .setPositiveButton(android.R.string.ok, null)
            .show()
    }

    private fun buildDhikrRows() {
        val page = binding.worshipPage
        page.dhikrContainer.removeAllViews()
        WorshipData.dhikrPresets.forEach { preset ->
            val row = android.widget.LinearLayout(this).apply {
                orientation = android.widget.LinearLayout.HORIZONTAL
                gravity = android.view.Gravity.CENTER_VERTICAL
                setPadding(dp(2), dp(7), dp(2), dp(7))
            }
            val column = android.widget.LinearLayout(this).apply {
                orientation = android.widget.LinearLayout.VERTICAL
                layoutParams = android.widget.LinearLayout.LayoutParams(
                    0, android.view.ViewGroup.LayoutParams.WRAP_CONTENT, 1f,
                )
            }
            val arabic = android.widget.TextView(this).apply {
                text = preset.arabic
                textSize = 17f
                setTextColor(palette.text)
                gravity = android.view.Gravity.END
                textDirection = View.TEXT_DIRECTION_RTL
            }
            val meaning = android.widget.TextView(this).apply {
                text = preset.meaning
                textSize = 11f
                setTextColor(palette.muted)
            }
            column.addView(arabic)
            column.addView(meaning)
            val counter = UiButton(this).apply {
                val target = preset.target
                fun label(value: Int) = "$value/$target"
                text = label(dhikrCounts[preset.id] ?: 0)
                setTransformationMethod(null)
                textSize = 13f
                minWidth = dp(64)
                styleButton(this, filled = (dhikrCounts[preset.id] ?: 0) >= target, accent = palette.accent)
                setOnClickListener {
                    val next = ((dhikrCounts[preset.id] ?: 0) + 1).coerceAtMost(target)
                    dhikrCounts[preset.id] = next
                    text = label(next)
                    styleButton(this, filled = next >= target, accent = palette.accent)
                    if (next >= target) {
                        Toast.makeText(this@MainActivity, "${preset.transliteration} ×$target — complete", Toast.LENGTH_SHORT).show()
                        postDelayed({ dhikrCounts[preset.id] = 0; rebuildDhikrCounter(preset.id) }, 1200)
                    }
                }
            }
            counter.layoutParams = android.widget.LinearLayout.LayoutParams(
                android.view.ViewGroup.LayoutParams.WRAP_CONTENT,
                android.view.ViewGroup.LayoutParams.WRAP_CONTENT,
            ).apply { marginStart = dp(8) }
            row.addView(column)
            row.addView(counter)
            page.dhikrContainer.addView(row)
        }
    }

    private fun rebuildDhikrCounter(presetId: String) {
        buildDhikrRows()
    }

    private fun resetDhikrCounters() {
        dhikrCounts.clear()
        buildDhikrRows()
    }

    private fun showAddReminderDialog() {
        val container = android.widget.LinearLayout(this).apply {
            orientation = android.widget.LinearLayout.VERTICAL
            setPadding(dp(20), dp(8), dp(20), 0)
        }
        val titleInput = android.widget.EditText(this).apply {
            hint = getString(R.string.reminder_title_hint)
            setSingleLine()
            textSize = 15f
        }
        val timeInput = android.widget.EditText(this).apply {
            hint = getString(R.string.reminder_time_hint)
            setSingleLine()
            textSize = 15f
            inputType = android.text.InputType.TYPE_CLASS_DATETIME
        }
        val kindSpinner = android.widget.Spinner(this)
        val kinds = listOf("DHIKR", "QURAN", "DUA", "NASHEED", "CUSTOM")
        kindSpinner.adapter = ArrayAdapter(this, R.layout.spinner_item, kinds).apply {
            setDropDownViewResource(R.layout.spinner_dropdown_item)
        }
        val noteInput = android.widget.EditText(this).apply {
            hint = getString(R.string.reminder_note_hint)
            setSingleLine()
            textSize = 15f
        }
        val daily = android.widget.TextView(this).apply {
            text = getString(R.string.reminder_daily)
            textSize = 11f
            setTextColor(palette.muted)
            setPadding(0, dp(6), 0, 0)
        }
        container.addView(titleInput)
        container.addView(timeInput)
        container.addView(kindSpinner)
        container.addView(noteInput)
        container.addView(daily)

        MaterialAlertDialogBuilder(this)
            .setTitle(getString(R.string.reminder_add))
            .setView(container)
            .setPositiveButton("Add") { _, _ ->
                val title = titleInput.text.toString().trim()
                val time = timeInput.text.toString().trim()
                if (title.isEmpty() || !Regex("""^([01]\d|2[0-3]):[0-5]\d$""").matches(time)) {
                    Toast.makeText(this, "Enter a title and a valid 24h time (HH:MM).", Toast.LENGTH_LONG).show()
                    return@setPositiveButton
                }
                val reminder = LocalReminders.newReminder(
                    title = title,
                    kind = kinds[kindSpinner.selectedItemPosition],
                    time = time,
                    days = emptyList(),
                    note = noteInput.text.toString().trim(),
                )
                LocalReminders.upsert(this, reminder)
                refreshReminderList()
                schedulePrayerAlerts()
                Toast.makeText(this, "Reminder saved — daily at $time.", Toast.LENGTH_SHORT).show()
            }
            .setNegativeButton(android.R.string.cancel, null)
            .show()
    }

    private fun refreshReminderList() {
        val page = binding.worshipPage
        val adapter = page.remindersList.adapter as? ArrayAdapter<LocalReminder> ?: return
        adapter.clear()
        adapter.addAll(LocalReminders.all(this))
        adapter.notifyDataSetChanged()
    }

    private fun refreshWorship() {
        val page = binding.worshipPage
        val place = currentPlace()
        val params = currentPrayerParams()
        val now = System.currentTimeMillis()
        val eventNow = localNoonMillis(now)

        // Prayer rows
        page.worshipTimesList.removeAllViews()
        val schedule = PrayerTimes.compute(place.latitude, place.longitude, Calendar.getInstance(), params)
        val next = PrayerTimes.nextPrayer(place.latitude, place.longitude, now, params)
        val current = PrayerTimes.currentPrayer(schedule, now)
        val labels = PrayerTimes.labels
        val arabic = PrayerTimes.arabicLabels
        val timeFormat = SimpleDateFormat("h:mm a", Locale.getDefault())
        PrayerTimes.names.forEach { name ->
            val at = schedule.millisFor(name)
            val row = android.widget.LinearLayout(this).apply {
                orientation = android.widget.LinearLayout.HORIZONTAL
                gravity = android.view.Gravity.CENTER_VERTICAL
                setPadding(dp(2), dp(6), dp(2), dp(6))
            }
            val label = android.widget.TextView(this).apply {
                text = labels[name]
                textSize = 14f
                setTypeface(
                    android.graphics.Typeface.DEFAULT,
                    if (name == current || next?.first == name) android.graphics.Typeface.BOLD else android.graphics.Typeface.NORMAL,
                )
                setTextColor(if (name == current || next?.first == name) palette.accent else palette.text)
                layoutParams = android.widget.LinearLayout.LayoutParams(0, android.view.ViewGroup.LayoutParams.WRAP_CONTENT, 1.2f)
            }
            val arabicLabel = android.widget.TextView(this).apply {
                text = arabic[name].orEmpty()
                textSize = 14f
                setTextColor(palette.muted)
                gravity = android.view.Gravity.END
                layoutParams = android.widget.LinearLayout.LayoutParams(0, android.view.ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
            }
            val time = android.widget.TextView(this).apply {
                text = if (at == Long.MIN_VALUE) "—" else timeFormat.format(Date(at))
                textSize = 14f
                setTextColor(if (next?.first == name) palette.accent else palette.text)
                gravity = android.view.Gravity.END
                layoutParams = android.widget.LinearLayout.LayoutParams(0, android.view.ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
            }
            row.addView(label)
            row.addView(arabicLabel)
            row.addView(time)
            page.worshipTimesList.addView(row)
        }

        page.worshipNextPrayer.text = next?.let { (name, at) ->
            val remaining = at - now
            val hours = remaining / 3_600_000
            val minutes = (remaining % 3_600_000) / 60_000
            "Next: ${labels[name]} at ${timeFormat.format(Date(at))} · in ${hours}h ${minutes}m"
        } ?: "Next prayer unavailable"

        // Alerts button
        page.worshipAlertBtn.text = if (prayerAlertsEnabled()) "Prayer alerts: On" else "Prayer alerts: Off"
        styleButton(page.worshipAlertBtn, filled = prayerAlertsEnabled(), accent = palette.accent)

        // Qibla
        val bearing = PrayerTimes.qiblaDirection(place.latitude, place.longitude)
        page.worshipQiblaBearing.text = "${bearing.toInt()}°"
        page.worshipQiblaCardinal.text = PrayerTimes.compassPoint(bearing)
        page.worshipQiblaDistance.text =
            String.format(Locale.ROOT, "%,d km from the Kaaba", PrayerTimes.distanceToKaabaKm(place.latitude, place.longitude).toLong())

        // Hijri calendar
        page.worshipHijri.text = HijriCalendar.format(now)
        page.worshipGregorian.text =
            SimpleDateFormat("EEEE, d MMMM yyyy", Locale.getDefault()).format(Date(now))

        page.worshipEventsList.removeAllViews()
        val upcoming = IslamicEvents.upcoming(eventNow).take(4)
        if (upcoming.isEmpty()) {
            val tv = android.widget.TextView(this).apply {
                text = "No upcoming events found."
                setTextColor(palette.muted)
                textSize = 11f
            }
            page.worshipEventsList.addView(tv)
        } else {
            upcoming.forEach { (event, at) ->
                val (d, m, y) = HijriCalendar.fromMillis(at)
                val row = android.widget.LinearLayout(this).apply {
                    orientation = android.widget.LinearLayout.HORIZONTAL
                    setPadding(0, dp(3), 0, dp(3))
                }
                val title = android.widget.TextView(this).apply {
                    text = event.title
                    textSize = 12f
                    setTextColor(palette.text)
                    layoutParams = android.widget.LinearLayout.LayoutParams(0, android.view.ViewGroup.LayoutParams.WRAP_CONTENT, 1.6f)
                }
                val date = android.widget.TextView(this).apply {
                    text = "$d ${HijriCalendar.monthNames.getOrNull(m - 1).orEmpty()} $y AH"
                    textSize = 11f
                    setTextColor(palette.muted)
                    gravity = android.view.Gravity.END
                    layoutParams = android.widget.LinearLayout.LayoutParams(0, android.view.ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
                }
                row.addView(title)
                row.addView(date)
                page.worshipEventsList.addView(row)
            }
        }
        refreshReminderList()
    }

    private fun schedulePrayerAlerts() {
        PrayerAlertScheduler.schedule(this)
    }

    private fun cancelPrayerAlerts() {
        PrayerAlertScheduler.cancel(this)
    }

    // -- Account ---------------------------------------------------------------

    private fun wireAccountPage() {
        val page = binding.accountPage

        page.accountSignInBtn.setOnClickListener {
            val email = page.accountEmailInput.text.toString().trim()
            val password = page.accountPasswordInput.text.toString()
            if (email.isEmpty() || password.isEmpty()) {
                Toast.makeText(this, "Enter your email and password.", Toast.LENGTH_SHORT).show()
                return@setOnClickListener
            }
            page.accountSignInBtn.isEnabled = false
            page.accountSignInBtn.text = "Signing in…"
            Thread {
                val result = runCatching { ApiClient.signInWithPassword(email, password) }
                runOnUiThread {
                    page.accountSignInBtn.isEnabled = true
                    page.accountSignInBtn.text = getString(R.string.account_signin)
                    result.onSuccess {
                        Session.set(this, email)
                        page.accountPasswordInput.setText("")
                        Toast.makeText(this, "Welcome — signed in as $email", Toast.LENGTH_SHORT).show()
                        refreshAccount()
                    }.onFailure { error ->
                        val message = (error as? ApiException)?.message
                            ?: error.message
                            ?: "Sign in failed — check your connection."
                        Toast.makeText(this, message, Toast.LENGTH_LONG).show()
                    }
                }
            }.start()
        }

        page.accountSignOutBtn.setOnClickListener {
            page.accountSignOutBtn.isEnabled = false
            Thread {
                runCatching { ApiClient.signOut() }
                runOnUiThread {
                    page.accountSignOutBtn.isEnabled = true
                    Session.clear(this)
                    Toast.makeText(this, "Signed out.", Toast.LENGTH_SHORT).show()
                    refreshAccount()
                }
            }.start()
        }

        page.accountNameSaveBtn.setOnClickListener {
            val name = page.accountNameInput.text.toString().trim()
            if (name.length !in 2..100) {
                Toast.makeText(this, "Name must be 2–100 characters.", Toast.LENGTH_SHORT).show()
                return@setOnClickListener
            }
            Thread {
                val result = runCatching { ApiClient.updateProfileName(name) }
                runOnUiThread {
                    result.onSuccess { Toast.makeText(this, "Display name updated.", Toast.LENGTH_SHORT).show() }
                        .onFailure { e -> Toast.makeText(this, (e as? ApiException)?.message ?: "Could not update your name.", Toast.LENGTH_SHORT).show() }
                }
            }.start()
        }

        page.accountDigestCheck.setOnCheckedChangeListener { _, checked ->
            if (digestUpdating) return@setOnCheckedChangeListener
            Thread { runCatching { ApiClient.setWeeklyDigest(checked) } }.start()
        }

        page.accountMarkReadBtn.setOnClickListener {
            page.accountMarkReadBtn.isEnabled = false
            Thread {
                runCatching { ApiClient.markAllNotificationsRead() }
                runOnUiThread {
                    page.accountMarkReadBtn.isEnabled = true
                    Toast.makeText(this, "All notifications marked as read.", Toast.LENGTH_SHORT).show()
                    refreshAccount()
                }
            }.start()
        }

        page.accountChangePasswordBtn.setOnClickListener {
            val newPassword = page.accountNewPasswordInput.text.toString()
            if (newPassword.length < 12) {
                Toast.makeText(this, "New password must be at least 12 characters.", Toast.LENGTH_SHORT).show()
                return@setOnClickListener
            }
            val currentInput = android.widget.EditText(this).apply {
                hint = "Current password"
                inputType = android.text.InputType.TYPE_CLASS_TEXT or android.text.InputType.TYPE_TEXT_VARIATION_PASSWORD
                setSingleLine()
            }
            MaterialAlertDialogBuilder(this)
                .setTitle("Change password")
                .setView(currentInput)
                .setPositiveButton("Change") { _, _ ->
                    val currentPassword = currentInput.text.toString()
                    if (currentPassword.isEmpty()) {
                        Toast.makeText(this, "Enter your current password.", Toast.LENGTH_SHORT).show()
                        return@setPositiveButton
                    }
                    Thread {
                        val result = runCatching { ApiClient.changePassword(currentPassword, newPassword) }
                        runOnUiThread {
                            result.onSuccess {
                                page.accountNewPasswordInput.setText("")
                                Toast.makeText(this, "Password updated — other devices will be signed out.", Toast.LENGTH_LONG).show()
                            }.onFailure { e ->
                                Toast.makeText(this, (e as? ApiException)?.message ?: "Could not change your password.", Toast.LENGTH_LONG).show()
                            }
                        }
                    }.start()
                }
                .setNegativeButton(android.R.string.cancel, null)
                .show()
        }
    }

    private fun refreshAccount() {
        val page = binding.accountPage
        val email = Session.email(this)
        val signedIn = email != null
        page.accountSignedOutBlock.visibility = if (signedIn) View.GONE else View.VISIBLE
        page.accountSignedInBlock.visibility = if (signedIn) View.VISIBLE else View.GONE
        if (!signedIn) {
            page.accountUnreadLabel.text = getString(R.string.account_unread)
            return
        }
        page.accountStatusIn.text = "Signed in as $email"
        Thread {
            val unread = runCatching { ApiClient.unreadNotificationCount() }.getOrDefault(-1)
            val digest = runCatching { ApiClient.getEmailPreferences() }.getOrDefault(false)
            runOnUiThread {
                page.accountUnreadLabel.text =
                    if (unread >= 0) "Unread notifications: $unread" else "Notifications unavailable right now"
                digestUpdating = true
                page.accountDigestCheck.isChecked = digest
                digestUpdating = false
            }
        }.start()
    }

    // -- Importing audio (files / whole folders / shared-via-app) ------------

    private fun showAddMusicDialog() {
        MaterialAlertDialogBuilder(this)
            .setTitle(getString(R.string.add_music))
            .setItems(arrayOf(getString(R.string.add_files), getString(R.string.add_folder))) { _, which ->
                when (which) {
                    0 -> addFilesLauncher.launch(arrayOf("audio/*"))
                    1 -> addFolderLauncher.launch(null)
                }
            }
            .show()
    }

    /** Run the copy on a background thread and refresh the library afterwards. */
    private fun importAudio(doImport: () -> AudioImporter.ImportOutcome) {
        binding.summaryText.text = getString(R.string.import_started)
        Thread {
            val outcome = runCatching { doImport() }.getOrDefault(AudioImporter.ImportOutcome(0, 0))
            runOnUiThread {
                val (imported, duplicates) = outcome
                val message = when {
                    imported > 0 && duplicates > 0 ->
                        "Imported $imported file${if (imported == 1) "" else "s"} · $duplicates already added (skipped)"
                    imported > 0 ->
                        "Imported $imported audio file${if (imported == 1) "" else "s"}"
                    duplicates > 0 ->
                        "Already in your library — nothing to add"
                    else ->
                        "Nothing was imported"
                }
                Toast.makeText(this, message, Toast.LENGTH_SHORT).show()
                loadLibrary()
            }
        }.start()
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handleIncomingAudio(intent)
    }

    /** ACTION_VIEW / ACTION_SEND(_MULTIPLE) — e.g. "Open with IslamicLib" or Share from a file manager. */
    private fun handleIncomingAudio(intent: Intent?) {
        if (intent == null) return
        val uris: List<Uri> = when (intent.action) {
            Intent.ACTION_VIEW -> listOfNotNull(intent.data)
            Intent.ACTION_SEND -> {
                val extra: Uri? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri::class.java)
                } else {
                    @Suppress("DEPRECATION") intent.getParcelableExtra(Intent.EXTRA_STREAM)
                }
                listOfNotNull(extra)
            }
            Intent.ACTION_SEND_MULTIPLE -> {
                val extras: List<Uri>? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM, Uri::class.java)
                } else {
                    @Suppress("DEPRECATION") intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM)
                }
                extras ?: emptyList()
            }
            else -> emptyList()
        }
        if (uris.isEmpty()) return
        importAudio { AudioImporter.importUris(this, uris) }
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
        permissions: Array<String>,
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
                TrackLoader.loadAll(this)
            } catch (e: Exception) {
                emptyList()
            }
            runOnUiThread {
                tracks = loaded
                applyFilter(binding.searchInput.text.toString())
                renderContinueListening()
                if (loaded.isEmpty()) {
                    binding.summaryText.text = "Your offline library is empty"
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
        binding.emptyLibrary.visibility = if (tracks.isEmpty()) View.VISIBLE else View.GONE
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
                    nowPlayingState.playing = isPlaying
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

    private fun openExpanded() {
        binding.expandedCompose.visibility = View.VISIBLE
        renderComposePlayer()
        updateSeek()
    }

    private fun closeExpanded() {
        binding.expandedCompose.visibility = View.GONE
        nowPlayingState.zen = false
        nowPlayingState.eqOpen = false
    }

    private fun updateNowPlaying() {
        renderComposePlayer()
    }

    // -- Compose immersive player -------------------------------------------

    private val nowPlayingState = NowPlayingState()

    private fun syncComposePalette(state: NowPlayingState) {
        state.accent = palette.accent
        state.base = palette.base
        state.surface = palette.surface
        state.surface2 = palette.surface2
        state.text = palette.text
        state.muted = palette.muted
        state.gold = palette.gold
    }

    private fun syncModeState() {
        val c = controller
        nowPlayingState.shuffle = c?.shuffleModeEnabled == true
        nowPlayingState.repeatMode = when (c?.repeatMode) {
            Player.REPEAT_MODE_ALL -> 1
            Player.REPEAT_MODE_ONE -> 2
            else -> 0
        }
    }

    private fun wireComposePlayer() {
        try {
            wireComposePlayerInner()
        } catch (t: Throwable) {
            Log.e("IslamicLib", "wireComposePlayer failed", t)
        }
    }

    private fun wireComposePlayerInner() {
        syncComposePalette(nowPlayingState)
        nowPlayingState.eqEnabled = Prefs.eqEnabled
        nowPlayingState.eqBands = Prefs.eqBands
        nowPlayingState.vizMode = vizMode
        syncModeState()
        binding.expandedCompose.setContent {
            NowPlayingScreen(nowPlayingState, composeActions)
        }
        binding.miniPlayerCompose.setContent {
            MiniPlayerBar(nowPlayingState, composeActions, onExpand = { openExpanded() })
        }
    }

    private fun renderComposePlayer() {
        val c = controller
        val item = c?.currentMediaItem
        val track = currentTrack()
        val title = item?.mediaMetadata?.title?.toString()
            ?: track?.title
            ?: getString(R.string.nothing_playing)
        nowPlayingState.title = title
        nowPlayingState.artist = item?.mediaMetadata?.artist?.toString()
            ?: track?.artist
            ?: ""
        nowPlayingState.album = item?.mediaMetadata?.albumTitle?.toString() ?: track?.album ?: ""
        nowPlayingState.letter = title.trim().firstOrNull()?.uppercaseChar()?.toString() ?: "N"
        nowPlayingState.artHue = track?.let { abs((it.title + it.artist).hashCode() % 360) } ?: 215
        // Generated arabesque artwork follows the current track (cached).
        nowPlayingState.artwork = track?.let { Artwork.bitmap("${it.id}|${it.title}", nowPlayingState.letter) }
        nowPlayingState.favorite = track != null && Prefs.isFavorite(track.id)
        nowPlayingState.playing = c?.isPlaying == true
        nowPlayingState.durationMs = c?.duration?.takeIf { it > 0 } ?: 0L
        nowPlayingState.positionMs = c?.currentPosition ?: 0L
        nowPlayingState.vizMode = vizMode
        syncModeState()
    }

    private val composeActions = NowPlayingActions(
        onClose = { closeExpanded() },
        onTogglePlay = { togglePlay() },
        onPrevious = { controller?.seekToPreviousMediaItem() },
        onNext = { controller?.seekToNextMediaItem() },
        onSeekTo = { positionMs -> controller?.seekTo(positionMs) },
        onToggleFavorite = { toggleCurrentFavorite() },
        onToggleShuffle = {
            val c = controller ?: return@NowPlayingActions
            c.shuffleModeEnabled = !c.shuffleModeEnabled
            Prefs.shuffle = c.shuffleModeEnabled
            updateModeButtons()
        },
        onRepeat = { cycleRepeat() },
        onCycleViz = { cycleVizMode() },
        onShowSleep = { showSleepTimerDialog() },
        onShowLyrics = { toggleLyrics() },
        onShowStats = { openStats() },
        onShowQueue = { openQueue() },
        onToggleEq = { enabled ->
            Prefs.eqEnabled = enabled
            nowPlayingState.eqEnabled = enabled
            EqController.setEnabled(enabled)
        },
        onEqBand = { index, db ->
            Prefs.setEqBand(index, db)
            val bands = Prefs.eqBands
            nowPlayingState.eqBands = bands
            EqController.applyBands(bands)
        },
        onEqPreset = { bands ->
            Prefs.eqBands = bands
            nowPlayingState.eqBands = bands
            EqController.applyBands(bands)
        },
        onEqReset = {
            val flat = List(5) { 0 }
            Prefs.eqBands = flat
            nowPlayingState.eqBands = flat
            EqController.applyBands(flat)
        },
    )

    private fun updateSeek() {
        val c = controller ?: return
        val duration = c.duration
        nowPlayingState.positionMs = c.currentPosition
        nowPlayingState.durationMs = if (duration > 0) duration else 0L
        nowPlayingState.playing = c.isPlaying
        // Persist position + listening time for the current track.
        val id = c.currentMediaItem?.mediaId?.toLongOrNull()
        if (id != null && id >= 0) {
            Prefs.savePosition(id, c.currentPosition)
            Prefs.addListening(id, 500L)
        }
    }

    override fun onPause() {
        super.onPause()
        // The shared worship player (Qur'an recitation / Hisn audio) has no
        // background service or notification — don't leave it playing from a
        // backgrounded activity.
        if (quranReadingSurah) {
            quranReadingSurah = false
            runCatching { binding.quranPage.quranReciteBtn.text = getString(R.string.quran_recite_surah) }
        }
        releaseWorshipPlayer()
    }

    override fun onDestroy() {
        seekHandler.removeCallbacks(seekUpdater)
        sleepHandler.removeCallbacks(sleepRunnable ?: Runnable {})
        stopSleepScheduled()
        releaseWorshipPlayer()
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

    }
}

/** Receiver that fires a hard stop when the AlarmManager sleep timer elapses. */
class SleepReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.getStringExtra("action") == "stop") {
            val serviceIntent = Intent(context, PlayerService::class.java).apply {
                action = "stop"
            }
            context.startService(serviceIntent)
            // Also pause via a controller request.
            val token = SessionToken(context, ComponentName(context, PlayerService::class.java))
            val future = MediaController.Builder(context, token).buildAsync()
            future.addListener(
                {
                    runCatching {
                        val controller = future.get()
                        controller.pause()
                        controller.release()
                    }
                },
                Executor { r -> Handler(Looper.getMainLooper()).post(r) },
            )
        }
    }
}

/** Track list rows: hue-seeded artwork, title/artist, duration, favorite. */
class TrackAdapter(
    private val onClick: (Track) -> Unit,
    private val onFavToggle: (Track) -> Unit,
) : ListAdapter<Track, TrackAdapter.ViewHolder>(DIFF) {
    private var currentId: Long = -1L
    private var palette: ThemePalette = ThemePalettes.forName("watermelon")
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
        bgNormal = null
        bgCurrent = rounded(
            withAlpha(mixColor(palette.surface, palette.accent, 0.16f), 235),
            withAlpha(palette.accent, 96), 1f, density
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
        private val artwork: android.widget.ImageView = view.findViewById(R.id.rowArtwork)
        private val ring: android.widget.ImageView = view.findViewById(R.id.rowArtworkRing)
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
            itemView.elevation = 0f
            // Generated khatam artwork — deterministic per track, cached.
            val letter = track.title.trim().firstOrNull()?.uppercaseChar()?.toString() ?: "♪"
            artwork.setImageBitmap(Artwork.bitmap("${track.id}|${track.title}", letter))
            ring.visibility = if (isCurrent) View.VISIBLE else View.GONE
            title.text = track.title
            title.setTextColor(if (isCurrent) palette.accent else palette.text)
            title.setTypeface(Typeface.DEFAULT, if (isCurrent) Typeface.BOLD else Typeface.NORMAL)
            artist.text = listOf(track.artist, track.album)
                .filter { it.isNotBlank() }
                .joinToString(" • ")
            artist.setTextColor(palette.muted)
            duration.text = MainActivity.formatTime(track.durationMs)
            duration.setTextColor(palette.muted)
            star.text = if (isFav) "★" else "☆"
            star.setTextColor(if (isFav) palette.gold else palette.muted)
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
/** File-private color helpers shared by MainActivity and TrackAdapter. */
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
