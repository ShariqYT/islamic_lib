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
    val accent2: Int,
    val text: Int,
    val muted: Int,
    val headerText: Int,
    val headerMuted: Int,
    val onAccent: Int,
)

private fun parseColor(hex: String): Int = Color.parseColor(hex)

private val THEMES = listOf(
    ThemeDef(
        "Midnight", parseColor("#060a1c"), parseColor("#111834"), parseColor("#1b2450"),
        parseColor("#0d1433"), parseColor("#6ea8ff"), parseColor("#b18cff"),
        parseColor("#eef1ff"), parseColor("#9aa3c7"), parseColor("#ffffff"),
        parseColor("#aab4d8"), parseColor("#0a1030"),
    ),
    ThemeDef(
        "Emerald", parseColor("#03120c"), parseColor("#0a2118"), parseColor("#123324"),
        parseColor("#06231a"), parseColor("#2ee6a8"), parseColor("#ffd166"),
        parseColor("#eafff5"), parseColor("#8fb8a5"), parseColor("#eafff5"),
        parseColor("#93b8a7"), parseColor("#04241a"),
    ),
    ThemeDef(
        "Desert", parseColor("#170b03"), parseColor("#241307"), parseColor("#3a2010"),
        parseColor("#2b1608"), parseColor("#ffb454"), parseColor("#ff7a59"),
        parseColor("#fff3e6"), parseColor("#c7a98f"), parseColor("#fff3e6"),
        parseColor("#c9ab90"), parseColor("#331a02"),
    ),
    ThemeDef(
        "Rose Dusk", parseColor("#170612"), parseColor("#220a1a"), parseColor("#35122a"),
        parseColor("#2b0e22"), parseColor("#ff6fa5"), parseColor("#b18cff"),
        parseColor("#fff0f7"), parseColor("#c79fb4"), parseColor("#fff0f7"),
        parseColor("#c7a3b8"), parseColor("#33081e"),
    ),
    ThemeDef(
        "Arctic", parseColor("#e9eef7"), parseColor("#ffffff"), parseColor("#e3ebf8"),
        parseColor("#141b4d"), parseColor("#2563eb"), parseColor("#7c3aed"),
        parseColor("#101828"), parseColor("#5b657d"), parseColor("#ffffff"),
        parseColor("#aab4d8"), parseColor("#ffffff"),
    ),
)

/**
 * IslamicLib Player — offline-first nasheed player for Android.
 *
 * The track list comes from the device media library (MediaStore via
 * [TrackLoader]); playback runs in [PlayerService] (ExoPlayer +
 * MediaSessionService) so it continues in the background with lock-screen
 * and notification controls. The website lives in [OnlineActivity].
 * Appearance (themes, visualizer mode, glow, particles) is user
 * customizable and persisted in SharedPreferences.
 */
class MainActivity : Activity() {
    private lateinit var adapter: TrackAdapter
    private lateinit var prefs: SharedPreferences

    private lateinit var rootLayout: FrameLayout
    private lateinit var particleView: ParticleView
    private lateinit var headerLayout: View
    private lateinit var brandText: TextView
    private lateinit var searchInput: EditText
    private lateinit var summaryText: TextView
    private lateinit var settingsPanel: View
    private lateinit var appearanceLabel: TextView
    private lateinit var visualLabel: TextView
    private lateinit var themeChips: LinearLayout
    private lateinit var vizChips: LinearLayout
    private lateinit var glowBtn: Button
    private lateinit var particlesBtn: Button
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
    private var glowOn: Boolean = true
    private var particlesOn: Boolean = true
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
        glowOn = prefs.getBoolean("glow", true)
        particlesOn = prefs.getBoolean("particles", true)
        sortMode = prefs.getInt("sort", 0).coerceIn(0, 2)
        favOnly = prefs.getBoolean("favOnly", false)
        favorites = prefs.getStringSet("favorites", emptySet())
            ?.mapNotNull { it.toLongOrNull() }?.toSet() ?: emptySet()

        rootLayout = findViewById(R.id.rootLayout)
        particleView = findViewById(R.id.particleView)
        headerLayout = findViewById(R.id.headerLayout)
        brandText = findViewById(R.id.brandText)
        searchInput = findViewById(R.id.searchInput)
        summaryText = findViewById(R.id.summaryText)
        settingsPanel = findViewById(R.id.settingsPanel)
        appearanceLabel = findViewById(R.id.appearanceLabel)
        visualLabel = findViewById(R.id.visualLabel)
        themeChips = findViewById(R.id.themeChips)
        vizChips = findViewById(R.id.vizChips)
        glowBtn = findViewById(R.id.glowBtn)
        particlesBtn = findViewById(R.id.particlesBtn)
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
        findViewById<Button>(R.id.onlineBtn).setOnClickListener { openOnline(null) }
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
        glowBtn.setOnClickListener {
            glowOn = !glowOn
            prefs.edit().putBoolean("glow", glowOn).apply()
            applyTheme(themeIndex, persist = false)
        }
        particlesBtn.setOnClickListener {
            particlesOn = !particlesOn
            prefs.edit().putBoolean("particles", particlesOn).apply()
            particleView.particlesEnabled = particlesOn
            particlesBtn.text = "Particles: ${if (particlesOn) "On" else "Off"}"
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
        if (source?.action == Intent.ACTION_VIEW && source.data != null) {
            openOnline(source.data.toString())
        }
    }

    private fun openOnline(url: String?) {
        val intent = Intent(this, OnlineActivity::class.java)
        if (url != null) intent.putExtra("url", url)
        startActivity(intent)
    }

    // -- Appearance ----------------------------------------------------------

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()

    private fun tintButton(btn: Button, filled: Boolean) {
        btn.backgroundTintList = ColorStateList.valueOf(
            if (filled) palette.accent else palette.surface2
        )
        btn.setTextColor(if (filled) palette.onAccent else palette.text)
    }

    private fun applyTheme(index: Int, persist: Boolean = true) {
        themeIndex = index.coerceIn(0, THEMES.size - 1)
        palette = THEMES[themeIndex]
        if (persist) prefs.edit().putInt("theme", themeIndex).apply()

        rootLayout.setBackgroundColor(palette.bg)
        particleView.particleColor = palette.accent
        particleView.particleColor2 = palette.accent2
        particleView.particlesEnabled = particlesOn
        particleView.density = 80

        vizView.accentColor = palette.accent
        vizView.accent2Color = palette.accent2
        vizView.mode = vizMode
        vizCycleBtn.text = "📊 ${VisualizerView.MODE_NAMES[vizMode]}"
        vizViewBig.accentColor = palette.accent
        vizViewBig.accent2Color = palette.accent2
        vizViewBig.mode = vizMode
        expandedVizCycle.text = "📊 ${VisualizerView.MODE_NAMES[vizMode]}"
        expandedPlayer.setBackgroundColor(palette.bg)
        queuePanel.setBackgroundColor(palette.surface)
        queueTitle.setTextColor(palette.text)
        expandedTitle.setTextColor(palette.text)
        expandedArtist.setTextColor(palette.muted)
        expandedAlbum.setTextColor(palette.muted)
        expandedCur.setTextColor(palette.muted)
        expandedTotal.setTextColor(palette.muted)

        headerLayout.setBackgroundColor(palette.header)
        brandText.setTextColor(palette.headerText)
        searchInput.setTextColor(palette.headerText)
        searchInput.setHintTextColor(palette.headerMuted)
        summaryText.setTextColor(palette.muted)
        settingsPanel.setBackgroundColor(palette.surface)
        appearanceLabel.setTextColor(palette.muted)
        visualLabel.setTextColor(palette.muted)

        val cardBg = GradientDrawable().apply {
            shape = GradientDrawable.RECTANGLE
            cornerRadius = dp(24).toFloat()
            setColor(palette.surface)
            if (glowOn) setStroke(dp(2), palette.accent)
        }
        playerCard.background = cardBg
        playerCard.elevation = if (glowOn) dp(18).toFloat() else dp(4).toFloat()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            playerCard.outlineAmbientShadowColor = palette.accent
            playerCard.outlineSpotShadowColor = palette.accent
        }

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
        tintButton(glowBtn, false)
        tintButton(particlesBtn, false)

        glowBtn.text = "Glow: ${if (glowOn) "On" else "Off"}"
        particlesBtn.text = "Particles: ${if (particlesOn) "On" else "Off"}"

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
            btn.backgroundTintList = ColorStateList.valueOf(
                if (sel) palette.accent else palette.surface2
            )
            btn.setTextColor(if (sel) palette.onAccent else palette.text)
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
        vizCycleBtn.text = "📊 ${VisualizerView.MODE_NAMES[vizMode]}"
        expandedVizCycle.text = "📊 ${VisualizerView.MODE_NAMES[vizMode]}"
        prefs.edit().putInt("viz", vizMode).apply()
        buildVizChips()
    }

    private fun updateSortBtn() {
        val label = listOf("Title", "Artist", "Length")[sortMode]
        sortBtn.text = "Sort: $label"
        tintButton(sortBtn, false)
    }

    private fun updateFavFilterBtn() {
        favFilterBtn.text = if (favOnly) "★ Favs" else "☆ Favs"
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
                row.text = if (i == currentIndex) "▶ $title — $artist" else "$title — $artist"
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
                    playBtn.text = if (isPlaying) "❚❚" else "▶"
                    expandedPlay.text = if (isPlaying) "❚❚" else "▶"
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
        val colors = if (track != null) {
            val hue = abs((track.title + track.artist).hashCode() % 360).toFloat()
            intArrayOf(
                Color.HSVToColor(floatArrayOf(hue, 0.65f, 0.55f)),
                Color.HSVToColor(floatArrayOf((hue + 55f) % 360f, 0.7f, 0.62f)),
            )
        } else {
            intArrayOf(palette.accent, palette.accent2)
        }
        return GradientDrawable(
            GradientDrawable.Orientation.TL_BR,
            colors,
        ).apply {
            shape = GradientDrawable.RECTANGLE
            cornerRadius = dp(18).toFloat()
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
            artworkView.text = "☾"
            favBtn.text = "☆"
            favBtn.setTextColor(palette.muted)
            vizView.playing = false
            expandedTitle.text = "Nothing playing"
            expandedArtist.text = nowArtist.text
            expandedAlbum.text = ""
            expandedArtwork.background = artworkGradient(null)
            expandedArtwork.text = "☾"
            expandedFav.text = "☆"
            expandedFav.setTextColor(palette.muted)
            expandedPlay.text = "▶"
            vizViewBig.playing = false
            return
        }
        nowTitle.text = item.mediaMetadata.title?.toString() ?: track?.title ?: "Unknown title"
        nowArtist.text = item.mediaMetadata.artist?.toString() ?: track?.artist ?: ""
        nowAlbum.text = item.mediaMetadata.albumTitle?.toString() ?: track?.album ?: ""
        artworkView.background = artworkGradient(track)
        val letter = (track?.title ?: nowTitle.text.toString()).trim().firstOrNull()
        artworkView.text = letter?.uppercaseChar()?.toString() ?: "☾"
        val isFav = track != null && favorites.contains(track.id)
        favBtn.text = if (isFav) "★" else "☆"
        favBtn.setTextColor(if (isFav) palette.accent else palette.muted)
        vizView.playing = c.isPlaying
        expandedTitle.text = nowTitle.text
        expandedArtist.text = nowArtist.text
        expandedAlbum.text = nowAlbum.text
        expandedArtwork.background = artworkGradient(track)
        expandedArtwork.text = artworkView.text
        expandedFav.text = if (isFav) "★" else "☆"
        expandedFav.setTextColor(if (isFav) palette.accent else palette.muted)
        expandedPlay.text = if (c.isPlaying) "❚❚" else "▶"
        vizViewBig.playing = c.isPlaying
    }

    private fun updateModeButtons() {
        val c = controller
        shuffleBtn.alpha = if (c?.shuffleModeEnabled == true) 1.0f else 0.55f
        repeatBtn.alpha = if (c != null && c.repeatMode != Player.REPEAT_MODE_OFF) 1.0f else 0.55f
        repeatBtn.text = if (c?.repeatMode == Player.REPEAT_MODE_ONE) "🔂" else "🔁"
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
        bgNormal = rounded(palette.surface, 0, 0f, density)
        bgCurrent = rounded(palette.surface2, palette.accent, 2f, density)
        notifyDataSetChanged()
    }

    fun setFavorites(favorites: Set<Long>) {
        this.favorites = favorites
        notifyDataSetChanged()
    }

    private fun rounded(fill: Int, strokeColor: Int, strokeDp: Float, density: Float): GradientDrawable =
        GradientDrawable().apply {
            shape = GradientDrawable.RECTANGLE
            cornerRadius = 18f * density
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
            indicator.text = if (isCurrent) "▶" else (position + 1).toString()
            indicator.setTextColor(if (isCurrent) palette.accent else palette.muted)
            star.text = if (isFav) "★" else "☆"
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
