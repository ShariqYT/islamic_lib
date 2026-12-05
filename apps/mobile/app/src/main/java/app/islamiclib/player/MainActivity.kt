package app.islamiclib.player

import android.Manifest
import android.app.Activity
import android.content.ComponentName
import android.content.Intent
import android.content.SharedPreferences
import android.content.pm.PackageManager
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.Drawable
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.RippleDrawable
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
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.SeekBar
import android.widget.TextView
import android.widget.Toast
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
import com.google.common.util.concurrent.ListenableFuture
import java.util.Locale
import java.util.concurrent.Executor
import kotlin.math.abs

/** One appearance variant: every colour the player UI needs. */
private data class ThemeDef(
    val name: String,
    val bg: Int,
    val surface: Int,
    val surface2: Int,
    val header: Int,
    val accent: Int,
    val text: Int,
    val muted: Int,
    val headerText: Int,
    val headerMuted: Int,
    val onAccent: Int,
)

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

private val THEMES = listOf(
    ThemeDef(
        "Midnight", parseColor("#101013"), parseColor("#16161a"), parseColor("#1c1c22"),
        parseColor("#151518"), parseColor("#b8a6ff"), parseColor("#f3f1f5"), parseColor("#a5a1ac"),
        parseColor("#f3f1f5"), parseColor("#a5a1ac"), parseColor("#19161f"),
    ),
    ThemeDef(
        "Obsidian", parseColor("#0b0c0e"), parseColor("#121417"), parseColor("#191c20"),
        parseColor("#101114"), parseColor("#c3c9cf"), parseColor("#f0f1f2"), parseColor("#9ca1a7"),
        parseColor("#f0f1f2"), parseColor("#9ca1a7"), parseColor("#111316"),
    ),
    ThemeDef(
        "Aurora", parseColor("#0b1214"), parseColor("#111b1d"), parseColor("#172426"),
        parseColor("#10191b"), parseColor("#8dd6c7"), parseColor("#edf4f1"), parseColor("#9eb4b1"),
        parseColor("#edf4f1"), parseColor("#9eb4b1"), parseColor("#10201f"),
    ),
    ThemeDef(
        "Dune", parseColor("#211c17"), parseColor("#2a241e"), parseColor("#352c23"),
        parseColor("#28221c"), parseColor("#d4ad78"), parseColor("#f4eadb"), parseColor("#bbaa95"),
        parseColor("#f4eadb"), parseColor("#bbaa95"), parseColor("#282016"),
    ),
    ThemeDef(
        "Paper", parseColor("#f1eee8"), parseColor("#f8f6f1"), parseColor("#ebe7df"),
        parseColor("#f8f6f1"), parseColor("#7563a8"), parseColor("#24221f"), parseColor("#716d65"),
        parseColor("#24221f"), parseColor("#716d65"), parseColor("#ffffff"),
    ),
)

/**
 * IslamicLib Player — offline-first nasheed player for Android.
 *
 * The track list comes from the device media library (MediaStore via
 * [TrackLoader]); playback runs in [PlayerService] (ExoPlayer +
 * MediaSessionService) so it continues in the background with lock-screen
 * and notification controls. The website lives in [OnlineActivity].
 * Appearance (five curated themes and three visualizer modes) is
 * customizable and persisted in SharedPreferences.
 */
class MainActivity : Activity() {
    private lateinit var adapter: TrackAdapter
    private lateinit var prefs: SharedPreferences

    private lateinit var rootLayout: FrameLayout
    private lateinit var ambientBackdrop: GlassBackdropView
    private lateinit var headerLayout: View
    private lateinit var brandText: TextView
    private lateinit var searchInput: EditText
    private lateinit var summaryText: TextView
    private lateinit var settingsPanel: View
    private lateinit var appearanceLabel: TextView
    private lateinit var visualLabel: TextView
    private lateinit var themeChips: LinearLayout
    private lateinit var vizChips: LinearLayout
    private lateinit var headerDivider: View
    private lateinit var visualizerDivider: View
    private lateinit var sortBtn: Button
    private lateinit var favFilterBtn: Button
    private lateinit var playerCard: View
    private lateinit var artworkView: TextView
    private lateinit var nowTitle: TextView
    private lateinit var nowArtist: TextView
    private lateinit var nowAlbum: TextView
    private lateinit var favBtn: Button
    private lateinit var vizView: VisualizerView
    private lateinit var vizCycleBtn: Button
    private lateinit var expandedPlayer: FrameLayout
    private lateinit var expandedArtwork: TextView
    private lateinit var expandedTitle: TextView
    private lateinit var expandedArtist: TextView
    private lateinit var expandedAlbum: TextView
    private lateinit var vizViewBig: VisualizerView
    private lateinit var expandedSeek: SeekBar
    private lateinit var expandedCur: TextView
    private lateinit var expandedTotal: TextView
    private lateinit var expandedPlay: Button
    private lateinit var expandedFav: Button
    private lateinit var expandedVizCycle: Button
    private lateinit var queueSheet: FrameLayout
    private lateinit var queuePanel: View
    private lateinit var queueTitle: TextView
    private lateinit var queueRows: LinearLayout
    private lateinit var playBtn: Button
    private lateinit var shuffleBtn: Button
    private lateinit var repeatBtn: Button
    private lateinit var seekBar: SeekBar
    private lateinit var curTimeText: TextView
    private lateinit var totalTimeText: TextView

    private var tracks: List<Track> = emptyList()
    private var controller: MediaController? = null
    private var controllerFuture: ListenableFuture<MediaController>? = null

    private var palette: ThemeDef = THEMES[0]
    private var themeIndex: Int = 0
    private var vizMode: Int = 0
    private var sortMode: Int = 0 // 0 title, 1 artist, 2 length
    private var favOnly: Boolean = false
    private var favorites: Set<Long> = emptySet()

    private val seekHandler = Handler(Looper.getMainLooper())
    private val seekUpdater = object : Runnable {
        override fun run() {
            updateSeek()
            seekHandler.postDelayed(this, 500)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        prefs = getSharedPreferences("player_settings", MODE_PRIVATE)
        themeIndex = prefs.getInt("theme", 0).coerceIn(0, THEMES.size - 1)
        vizMode = prefs.getInt("viz", 0).coerceIn(0, VisualizerView.MODE_NAMES.size - 1)
        sortMode = prefs.getInt("sort", 0).coerceIn(0, 2)
        favOnly = prefs.getBoolean("favOnly", false)
        favorites = prefs.getStringSet("favorites", emptySet())
            ?.mapNotNull { it.toLongOrNull() }?.toSet() ?: emptySet()

        rootLayout = findViewById(R.id.rootLayout)
        ambientBackdrop = findViewById(R.id.ambientBackdrop)
        headerLayout = findViewById(R.id.headerLayout)
        brandText = findViewById(R.id.brandText)
        searchInput = findViewById(R.id.searchInput)
        summaryText = findViewById(R.id.summaryText)
        settingsPanel = findViewById(R.id.settingsPanel)
        appearanceLabel = findViewById(R.id.appearanceLabel)
        visualLabel = findViewById(R.id.visualLabel)
        themeChips = findViewById(R.id.themeChips)
        vizChips = findViewById(R.id.vizChips)
        headerDivider = findViewById(R.id.headerDivider)
        visualizerDivider = findViewById(R.id.visualizerDivider)
        sortBtn = findViewById(R.id.sortBtn)
        favFilterBtn = findViewById(R.id.favFilterBtn)
        playerCard = findViewById(R.id.playerCard)
        artworkView = findViewById(R.id.artworkView)
        nowTitle = findViewById(R.id.nowTitle)
        nowArtist = findViewById(R.id.nowArtist)
        nowAlbum = findViewById(R.id.nowAlbum)
        favBtn = findViewById(R.id.favBtn)
        vizView = findViewById(R.id.vizView)
        vizCycleBtn = findViewById(R.id.vizCycleBtn)
        expandedPlayer = findViewById(R.id.expandedPlayer)
        expandedArtwork = findViewById(R.id.expandedArtwork)
        expandedTitle = findViewById(R.id.expandedTitle)
        expandedArtist = findViewById(R.id.expandedArtist)
        expandedAlbum = findViewById(R.id.expandedAlbum)
        vizViewBig = findViewById(R.id.vizViewBig)
        expandedSeek = findViewById(R.id.expandedSeek)
        expandedCur = findViewById(R.id.expandedCur)
        expandedTotal = findViewById(R.id.expandedTotal)
        expandedPlay = findViewById(R.id.expandedPlay)
        expandedFav = findViewById(R.id.expandedFav)
        expandedVizCycle = findViewById(R.id.expandedVizCycle)
        queueSheet = findViewById(R.id.queueSheet)
        queuePanel = findViewById(R.id.queuePanel)
        queueTitle = findViewById(R.id.queueTitle)
        queueRows = findViewById(R.id.queueRows)
        playBtn = findViewById(R.id.playBtn)
        shuffleBtn = findViewById(R.id.shuffleBtn)
        repeatBtn = findViewById(R.id.repeatBtn)
        seekBar = findViewById(R.id.seekBar)
        curTimeText = findViewById(R.id.curTimeText)
        totalTimeText = findViewById(R.id.totalTimeText)

        adapter = TrackAdapter(
            onClick = { track -> playTrack(track) },
            onFavToggle = { track -> toggleFavorite(track.id) },
        )
        val list = findViewById<RecyclerView>(R.id.trackList)
        list.layoutManager = LinearLayoutManager(this)
        list.adapter = adapter

        findViewById<Button>(R.id.refreshBtn).setOnClickListener { loadLibrary() }
        findViewById<Button>(R.id.onlineBtn).text = if (NativeAuthClient.hasSession(this)) "Sign out" else "Connect IslamicLib"
        findViewById<Button>(R.id.onlineBtn).setOnClickListener {
            if (NativeAuthClient.hasSession(this)) {
                NativeAuthClient.logout(this) { message ->
                    findViewById<Button>(R.id.onlineBtn).text = "Connect IslamicLib"
                    Toast.makeText(this, message, Toast.LENGTH_SHORT).show()
                }
            } else {
                try {
                    NativeAuthClient.beginLogin(this)
                } catch (error: Exception) {
                    Toast.makeText(this, error.message ?: "Could not start sign-in", Toast.LENGTH_LONG).show()
                }
            }
        }
        findViewById<Button>(R.id.prevBtn).setOnClickListener {
            controller?.seekToPreviousMediaItem()
        }
        findViewById<Button>(R.id.nextBtn).setOnClickListener {
            controller?.seekToNextMediaItem()
        }
        playBtn.setOnClickListener { togglePlay() }
        shuffleBtn.setOnClickListener {
            val c = controller ?: return@setOnClickListener
            c.shuffleModeEnabled = !c.shuffleModeEnabled
            updateModeButtons()
        }
        repeatBtn.setOnClickListener {
            val c = controller ?: return@setOnClickListener
            c.repeatMode = when (c.repeatMode) {
                Player.REPEAT_MODE_OFF -> Player.REPEAT_MODE_ALL
                Player.REPEAT_MODE_ALL -> Player.REPEAT_MODE_ONE
                else -> Player.REPEAT_MODE_OFF
            }
            updateModeButtons()
        }
        favBtn.setOnClickListener { toggleCurrentFavorite() }
        vizCycleBtn.setOnClickListener { cycleVizMode() }

        // Expanded immersive player + queue sheet
        artworkView.setOnClickListener { openExpanded() }
        nowTitle.setOnClickListener { openExpanded() }
        findViewById<Button>(R.id.queueBtn).setOnClickListener { openQueue() }
        findViewById<Button>(R.id.expandedCloseBtn).setOnClickListener { closeExpanded() }
        findViewById<Button>(R.id.expandedQueueBtn).setOnClickListener { openQueue() }
        expandedPlay.setOnClickListener { togglePlay() }
        findViewById<Button>(R.id.expandedPrev).setOnClickListener {
            controller?.seekToPreviousMediaItem()
        }
        findViewById<Button>(R.id.expandedNext).setOnClickListener {
            controller?.seekToNextMediaItem()
        }
        expandedFav.setOnClickListener { toggleCurrentFavorite() }
        expandedVizCycle.setOnClickListener { cycleVizMode() }
        findViewById<Button>(R.id.queueCloseBtn).setOnClickListener {
            queueSheet.visibility = View.GONE
        }
        queueSheet.setOnClickListener { queueSheet.visibility = View.GONE }
        expandedSeek.setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
            override fun onProgressChanged(bar: SeekBar?, progress: Int, fromUser: Boolean) {
                if (fromUser) expandedCur.text = formatTime(progress * 1000L)
            }
            override fun onStartTrackingTouch(bar: SeekBar?) = Unit
            override fun onStopTrackingTouch(bar: SeekBar?) {
                controller?.seekTo(bar?.progress?.times(1000L) ?: 0L)
            }
        })

        findViewById<Button>(R.id.settingsBtn).setOnClickListener {
            settingsPanel.visibility =
                if (settingsPanel.visibility == View.VISIBLE) View.GONE else View.VISIBLE
        }
        sortBtn.setOnClickListener {
            sortMode = (sortMode + 1) % 3
            prefs.edit().putInt("sort", sortMode).apply()
            updateSortBtn()
            applyFilter(searchInput.text.toString())
        }
        favFilterBtn.setOnClickListener {
            favOnly = !favOnly
            prefs.edit().putBoolean("favOnly", favOnly).apply()
            updateFavFilterBtn()
            applyFilter(searchInput.text.toString())
        }

        seekBar.setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
            override fun onProgressChanged(bar: SeekBar?, progress: Int, fromUser: Boolean) {
                if (fromUser) curTimeText.text = formatTime(progress * 1000L)
            }
            override fun onStartTrackingTouch(bar: SeekBar?) = Unit
            override fun onStopTrackingTouch(bar: SeekBar?) {
                controller?.seekTo(bar?.progress?.times(1000L) ?: 0L)
            }
        })

        searchInput.addTextChangedListener(object : TextWatcher {
            override fun afterTextChanged(s: Editable?) = applyFilter(s?.toString().orEmpty())
            override fun beforeTextChanged(s: CharSequence?, a: Int, b: Int, c: Int) = Unit
            override fun onTextChanged(s: CharSequence?, a: Int, b: Int, c: Int) = Unit
        })

        applyTheme(themeIndex, persist = false)
        connectController()
        if (hasPermissions()) {
            loadLibrary()
        } else {
            requestPermissions(requiredPermissions(), PERMISSION_REQUEST)
            summaryText.text = "Allow music permission to see the nasheeds on this device."
        }
        handleDeepLink(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleDeepLink(intent)
    }

    private fun handleDeepLink(source: Intent?) {
        val uri = source?.data ?: return
        if (source.action != Intent.ACTION_VIEW) return
        if (uri.scheme == "islamiclib-player") {
            NativeAuthClient.handleCallback(this, uri) { success, message ->
                Toast.makeText(this, message, if (success) Toast.LENGTH_SHORT else Toast.LENGTH_LONG).show()
                findViewById<Button>(R.id.onlineBtn).text = if (success) "Sign out" else "Connect IslamicLib"
            }
        } else if (uri.scheme == "https") {
            openOnline(uri.toString())
        }
    }

    private fun openOnline(url: String?) {
        val intent = Intent(this, OnlineActivity::class.java)
        if (url != null) intent.putExtra("url", url)
        startActivity(intent)
    }

    // -- Appearance ----------------------------------------------------------

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()

    private fun glassBackground(radiusDp: Int): GradientDrawable {
        val base = palette.surface
        val top = mixColor(base, palette.accent, if (themeIndex == 0) 0.035f else 0.06f)
        val bottom = mixColor(base, palette.bg, 0.04f)
        return GradientDrawable(
            GradientDrawable.Orientation.TL_BR,
            intArrayOf(withAlpha(top, 238), withAlpha(bottom, 218)),
        ).apply {
            shape = GradientDrawable.RECTANGLE
            cornerRadius = dp(radiusDp).toFloat()
            setStroke(dp(1), withAlpha(palette.surface2, 210))
        }
    }

    private fun tintButton(btn: Button, filled: Boolean) {
        val fill = if (filled) palette.accent else palette.surface
        val top = mixColor(fill, Color.WHITE, if (filled) 0.12f else 0.065f)
        val bottom = mixColor(fill, palette.bg, 0.035f)
        val content = GradientDrawable(
            GradientDrawable.Orientation.TOP_BOTTOM,
            intArrayOf(withAlpha(top, 248), withAlpha(bottom, 236)),
        ).apply {
            shape = GradientDrawable.RECTANGLE
            cornerRadius = dp(10).toFloat()
            setStroke(dp(1), withAlpha(if (filled) palette.accent else palette.surface2, 230))
        }
        btn.backgroundTintList = null
        btn.background = RippleDrawable(
            ColorStateList.valueOf(if (filled) palette.onAccent else palette.surface2),
            content,
            null,
        )
        btn.setTextColor(if (filled) palette.onAccent else palette.text)
        btn.textAllCaps = false
        btn.elevation = dp(if (filled) 3 else 1).toFloat()
        btn.stateListAnimator = null
        btn.minHeight = dp(36)
        btn.setPadding(dp(12), dp(6), dp(12), dp(6))
    }

    @Suppress("DEPRECATION")
    private fun applyTheme(index: Int, persist: Boolean = true) {
        themeIndex = index.coerceIn(0, THEMES.size - 1)
        palette = THEMES[themeIndex]
        if (persist) prefs.edit().putInt("theme", themeIndex).apply()

        rootLayout.setBackgroundColor(palette.bg)
        ambientBackdrop.setPalette(palette.bg, palette.accent, palette.surface2)
        window.statusBarColor = palette.header
        window.navigationBarColor = palette.bg
        window.decorView.systemUiVisibility = if (themeIndex == 4) {
            View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR or View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
        } else {
            0
        }
        vizView.accentColor = palette.accent
        vizView.mode = vizMode
        vizCycleBtn.text = "${VisualizerView.MODE_NAMES[vizMode]}"
        vizViewBig.accentColor = palette.accent
        vizViewBig.mode = vizMode
        expandedVizCycle.text = "${VisualizerView.MODE_NAMES[vizMode]}"
        expandedPlayer.background = glassBackground(0)
        queueTitle.setTextColor(palette.text)
        expandedTitle.setTextColor(palette.text)
        expandedArtist.setTextColor(palette.muted)
        expandedAlbum.setTextColor(palette.muted)
        expandedCur.setTextColor(palette.muted)
        expandedTotal.setTextColor(palette.muted)

        headerLayout.background = glassBackground(0)
        brandText.setTextColor(palette.headerText)
        searchInput.setTextColor(palette.headerText)
        searchInput.setHintTextColor(palette.headerMuted)
        summaryText.setTextColor(palette.muted)
        settingsPanel.background = glassBackground(18)
        searchInput.background = glassBackground(10)
        appearanceLabel.setTextColor(palette.muted)
        visualLabel.setTextColor(palette.muted)

        playerCard.background = glassBackground(20)
        playerCard.elevation = dp(5).toFloat()
        artworkView.elevation = dp(4).toFloat()
        expandedArtwork.elevation = dp(6).toFloat()
        queuePanel.background = glassBackground(24)
        queuePanel.elevation = dp(12).toFloat()
        headerDivider.setBackgroundColor(palette.surface2)
        visualizerDivider.setBackgroundColor(palette.surface2)

        nowTitle.setTextColor(palette.text)
        nowArtist.setTextColor(palette.muted)
        nowAlbum.setTextColor(palette.muted)
        curTimeText.setTextColor(palette.muted)
        totalTimeText.setTextColor(palette.muted)

        seekBar.progressTintList = ColorStateList.valueOf(palette.accent)
        seekBar.thumbTintList = ColorStateList.valueOf(palette.accent)
        seekBar.progressBackgroundTintList = ColorStateList.valueOf(palette.surface2)

        tintButton(playBtn, true)
        tintButton(findViewById<Button>(R.id.onlineBtn), true)
        tintButton(findViewById<Button>(R.id.refreshBtn), false)
        tintButton(findViewById<Button>(R.id.settingsBtn), false)
        tintButton(findViewById<Button>(R.id.prevBtn), false)
        tintButton(findViewById<Button>(R.id.nextBtn), false)
        tintButton(shuffleBtn, false)
        tintButton(repeatBtn, false)
        tintButton(favBtn, false)
        tintButton(vizCycleBtn, false)
        tintButton(expandedPlay, true)
        tintButton(findViewById<Button>(R.id.expandedPrev), false)
        tintButton(findViewById<Button>(R.id.expandedNext), false)
        tintButton(expandedFav, false)
        tintButton(expandedVizCycle, false)
        tintButton(findViewById<Button>(R.id.queueBtn), false)
        tintButton(findViewById<Button>(R.id.expandedQueueBtn), false)
        tintButton(findViewById<Button>(R.id.expandedCloseBtn), false)
        tintButton(findViewById<Button>(R.id.queueCloseBtn), false)
        expandedSeek.progressTintList = ColorStateList.valueOf(palette.accent)
        expandedSeek.thumbTintList = ColorStateList.valueOf(palette.accent)
        expandedSeek.progressBackgroundTintList = ColorStateList.valueOf(palette.surface2)

        buildThemeChips()
        buildVizChips()
        updateSortBtn()
        updateFavFilterBtn()
        adapter.setPalette(
            palette,
            favorites,
            resources.displayMetrics.density,
        )
        updateNowPlaying()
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
            tintButton(btn, sel)
            btn.setOnClickListener { onPick(i) }
            container.addView(btn)
        }
    }

    private fun buildThemeChips() {
        buildChips(themeChips, THEMES.map { it.name }, themeIndex) { idx ->
            applyTheme(idx)
        }
    }

    private fun buildVizChips() {
        buildChips(vizChips, VisualizerView.MODE_NAMES, vizMode) { idx ->
            setVizMode(idx)
        }
    }

    private fun setVizMode(mode: Int) {
        vizMode = mode.coerceIn(0, VisualizerView.MODE_NAMES.size - 1)
        vizView.mode = vizMode
        vizViewBig.mode = vizMode
        vizCycleBtn.text = "${VisualizerView.MODE_NAMES[vizMode]}"
        expandedVizCycle.text = "${VisualizerView.MODE_NAMES[vizMode]}"
        prefs.edit().putInt("viz", vizMode).apply()
        buildVizChips()
    }

    private fun updateSortBtn() {
        val label = listOf("Title", "Artist", "Length")[sortMode]
        sortBtn.text = "Sort: $label"
        tintButton(sortBtn, false)
    }

    private fun updateFavFilterBtn() {
        favFilterBtn.text = if (favOnly) "Favorites" else "All tracks"
        tintButton(favFilterBtn, favOnly)
    }

    private fun toggleCurrentFavorite() {
        val current = currentTrack()
        if (current == null) {
            Toast.makeText(this, "Play a track first, then favorite it.", Toast.LENGTH_SHORT).show()
        } else {
            toggleFavorite(current.id)
        }
    }

    private fun cycleVizMode() {
        setVizMode((vizMode + 1) % VisualizerView.MODE_NAMES.size)
        Toast.makeText(
            this,
            "Visualizer: ${VisualizerView.MODE_NAMES[vizMode]}",
            Toast.LENGTH_SHORT,
        ).show()
    }

    private fun openExpanded() {
        expandedPlayer.visibility = View.VISIBLE
        updateNowPlaying()
        updateSeek()
    }

    private fun closeExpanded() {
        expandedPlayer.visibility = View.GONE
    }

    private fun openQueue() {
        val c = controller
        queueRows.removeAllViews()
        if (c == null || c.mediaItemCount == 0) {
            val empty = TextView(this)
            empty.text = "Nothing queued yet — play a track first."
            empty.setTextColor(palette.muted)
            empty.setPadding(0, dp(12), 0, dp(12))
            queueRows.addView(empty)
        } else {
            val currentIndex = c.currentMediaItemIndex
            for (i in 0 until c.mediaItemCount) {
                val item = c.getMediaItemAt(i)
                val title = item.mediaMetadata.title?.toString()
                    ?: tracks.getOrNull(i)?.title ?: "Track ${i + 1}"
                val artist = item.mediaMetadata.artist?.toString() ?: ""
                val row = TextView(this)
                row.text = if (i == currentIndex) "Playing — $title · $artist" else "$title — $artist"
                row.textSize = 15f
                row.setTextColor(if (i == currentIndex) palette.accent else palette.text)
                if (i == currentIndex) row.setTypeface(Typeface.DEFAULT, Typeface.BOLD)
                row.setPadding(dp(6), dp(10), dp(6), dp(10))
                row.setOnClickListener {
                    c.seekTo(i, 0L)
                    c.play()
                    queueSheet.visibility = View.GONE
                }
                queueRows.addView(row)
            }
        }
        queueSheet.visibility = View.VISIBLE
    }

    override fun onBackPressed() {
        when {
            queueSheet.visibility == View.VISIBLE -> queueSheet.visibility = View.GONE
            expandedPlayer.visibility == View.VISIBLE -> closeExpanded()
            else -> super.onBackPressed()
        }
    }

    private fun toggleFavorite(trackId: Long) {
        favorites = if (favorites.contains(trackId)) {
            favorites - trackId
        } else {
            favorites + trackId
        }
        prefs.edit()
            .putStringSet("favorites", favorites.map { it.toString() }.toSet())
            .apply()
        adapter.setFavorites(favorites)
        if (favOnly) applyFilter(searchInput.text.toString())
        updateNowPlaying()
    }

    // -- Permissions ---------------------------------------------------------

    private fun requiredPermissions(): Array<String> {
        val permissions = mutableListOf<String>()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            permissions += Manifest.permission.READ_MEDIA_AUDIO
            permissions += Manifest.permission.POST_NOTIFICATIONS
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
        if (requestCode == PERMISSION_REQUEST && hasPermissions()) {
            loadLibrary()
        } else if (requestCode == PERMISSION_REQUEST) {
            summaryText.text =
                "Music permission is needed to build your offline library. Tap Rescan after allowing it in Settings."
        }
    }

    // -- Library -------------------------------------------------------------

    private fun loadLibrary() {
        summaryText.text = "Scanning your device library…"
        Thread {
            val loaded = try {
                TrackLoader.load(this)
            } catch (e: Exception) {
                emptyList()
            }
            runOnUiThread {
                tracks = loaded
                applyFilter(searchInput.text.toString())
                if (loaded.isEmpty()) {
                    summaryText.text =
                        "No music files found on this device yet. Download or copy nasheeds here, then tap Rescan."
                }
                updateNowPlaying()
            }
        }.start()
    }

    private fun applyFilter(query: String) {
        var filtered = tracks
        if (favOnly) filtered = filtered.filter { favorites.contains(it.id) }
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
            summaryText.text = if (favOnly) {
                "${filtered.size} favorites · ${tracks.size} tracks"
            } else {
                "${tracks.size} tracks on this device"
            }
        }
        highlightCurrent()
    }

    // -- Playback ------------------------------------------------------------

    private fun connectController() {
        val token = SessionToken(this, ComponentName(this, PlayerService::class.java))
        val future = MediaController.Builder(this, token).buildAsync()
        controllerFuture = future
        val mainExecutor = Executor { runnable ->
            Handler(Looper.getMainLooper()).post(runnable)
        }
        future.addListener({
            val c = try {
                future.get()
            } catch (e: Exception) {
                null
            }
            controller = c
            c?.addListener(object : Player.Listener {
                override fun onMediaItemTransition(mediaItem: MediaItem?, reason: Int) {
                    highlightCurrent()
                    updateNowPlaying()
                }

                override fun onIsPlayingChanged(isPlaying: Boolean) {
                    playBtn.text = if (isPlaying) "Pause" else "Play"
                    expandedPlay.text = if (isPlaying) "Pause" else "Play"
                    vizView.playing = isPlaying
                    vizViewBig.playing = isPlaying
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
        c.prepare()
        c.play()
    }

    private fun togglePlay() {
        val c = controller ?: return
        if (c.isPlaying) {
            c.pause()
        } else if (c.mediaItemCount == 0) {
            tracks.firstOrNull()?.let { playTrack(it) }
        } else {
            c.play()
        }
    }

    private fun highlightCurrent() {
        val currentId = controller?.currentMediaItem?.mediaId?.toLongOrNull() ?: -1L
        adapter.setCurrentId(currentId)
    }

    private fun currentTrack(): Track? {
        val id = controller?.currentMediaItem?.mediaId?.toLongOrNull() ?: return null
        return tracks.firstOrNull { it.id == id }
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
            intArrayOf(mixColor(base, Color.WHITE, 0.12f), mixColor(base, palette.bg, 0.06f)),
        ).apply {
            shape = GradientDrawable.RECTANGLE
            cornerRadius = dp(14).toFloat()
            setStroke(dp(1), withAlpha(Color.WHITE, 64))
        }
    }

    private fun updateNowPlaying() {
        val c = controller
        val item = c?.currentMediaItem
        val track = currentTrack()
        if (item == null) {
            nowTitle.text = "Nothing playing"
            nowArtist.text = if (tracks.isEmpty()) {
                "No tracks on this device yet"
            } else {
                "Pick a track to start listening offline"
            }
            nowAlbum.text = ""
            artworkView.background = artworkGradient(null)
            artworkView.text = "N"
            favBtn.text = "Favorite"
            favBtn.setTextColor(palette.muted)
            vizView.playing = false
            playerCard.elevation = dp(3).toFloat()
            expandedTitle.text = "Nothing playing"
            expandedArtist.text = nowArtist.text
            expandedAlbum.text = ""
            expandedArtwork.background = artworkGradient(null)
            expandedArtwork.text = "N"
            expandedFav.text = "Favorite"
            expandedFav.setTextColor(palette.muted)
            expandedPlay.text = "Play"
            vizViewBig.playing = false
            return
        }
        nowTitle.text = item.mediaMetadata.title?.toString() ?: track?.title ?: "Unknown title"
        nowArtist.text = item.mediaMetadata.artist?.toString() ?: track?.artist ?: ""
        nowAlbum.text = item.mediaMetadata.albumTitle?.toString() ?: track?.album ?: ""
        artworkView.background = artworkGradient(track)
        val letter = (track?.title ?: nowTitle.text.toString()).trim().firstOrNull()
        artworkView.text = letter?.uppercaseChar()?.toString() ?: "N"
        val isFav = track != null && favorites.contains(track.id)
        favBtn.text = if (isFav) "Saved" else "Save"
        favBtn.setTextColor(if (isFav) palette.accent else palette.muted)
        vizView.playing = c.isPlaying
        playerCard.elevation = dp(if (c.isPlaying) 10 else 5).toFloat()
        expandedTitle.text = nowTitle.text
        expandedArtist.text = nowArtist.text
        expandedAlbum.text = nowAlbum.text
        expandedArtwork.background = artworkGradient(track)
        expandedArtwork.text = artworkView.text
        expandedFav.text = if (isFav) "Saved" else "Save"
        expandedFav.setTextColor(if (isFav) palette.accent else palette.muted)
        expandedPlay.text = if (c.isPlaying) "Pause" else "Play"
        vizViewBig.playing = c.isPlaying
    }

    private fun updateModeButtons() {
        val c = controller
        shuffleBtn.alpha = if (c?.shuffleModeEnabled == true) 1.0f else 0.55f
        repeatBtn.alpha = if (c != null && c.repeatMode != Player.REPEAT_MODE_OFF) 1.0f else 0.55f
        repeatBtn.text = if (c?.repeatMode == Player.REPEAT_MODE_ONE) "Repeat one" else "Repeat"
    }

    private fun updateSeek() {
        val c = controller ?: return
        val duration = c.duration
        if (duration > 0) {
            seekBar.max = (duration / 1000).toInt()
            seekBar.progress = (c.currentPosition / 1000).toInt()
            totalTimeText.text = formatTime(duration)
        }
        curTimeText.text = formatTime(c.currentPosition)
        vizView.playing = c.isPlaying
        if (duration > 0) {
            expandedSeek.max = (duration / 1000).toInt()
            expandedSeek.progress = (c.currentPosition / 1000).toInt()
            expandedTotal.text = formatTime(duration)
        }
        expandedCur.text = formatTime(c.currentPosition)
        vizViewBig.playing = c.isPlaying
    }

    override fun onDestroy() {
        seekHandler.removeCallbacks(seekUpdater)
        controllerFuture?.let { MediaController.releaseFuture(it) }
        controller = null
        super.onDestroy()
    }

    companion object {
        private const val PERMISSION_REQUEST = 1001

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
    }
}

/** Track list rows: indicator, title/artist, duration, favorite star. */
class TrackAdapter(
    private val onClick: (Track) -> Unit,
    private val onFavToggle: (Track) -> Unit,
) : ListAdapter<Track, TrackAdapter.ViewHolder>(DIFF) {
    private var currentId: Long = -1L
    private var palette: ThemeDef = THEMES[0]
    private var favorites: Set<Long> = emptySet()
    private var bgNormal: Drawable? = null
    private var bgCurrent: Drawable? = null

    fun setCurrentId(id: Long) {
        if (currentId == id) return
        currentId = id
        notifyDataSetChanged()
    }

    fun setPalette(palette: ThemeDef, favorites: Set<Long>, density: Float) {
        this.palette = palette
        this.favorites = favorites
        bgNormal = rounded(withAlpha(palette.surface, 218), withAlpha(palette.surface2, 185), 1f, density)
        bgCurrent = rounded(withAlpha(mixColor(palette.surface, palette.accent, 0.1f), 236), palette.accent, 1f, density)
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
        val track = getItem(position)
        val isCurrent = track.id == currentId
        holder.bind(
            track = track,
            position = position,
            isCurrent = isCurrent,
            palette = palette,
            isFav = favorites.contains(track.id),
            background = if (isCurrent) bgCurrent else bgNormal,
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
            palette: ThemeDef,
            isFav: Boolean,
            background: Drawable?,
            onClick: (Track) -> Unit,
            onFavToggle: (Track) -> Unit,
        ) {
            itemView.background = background
            itemView.elevation = if (isCurrent) 3f else 1f
            title.text = track.title
            title.setTextColor(if (isCurrent) palette.accent else palette.text)
            title.setTypeface(
                Typeface.DEFAULT,
                if (isCurrent) Typeface.BOLD else Typeface.NORMAL,
            )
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
