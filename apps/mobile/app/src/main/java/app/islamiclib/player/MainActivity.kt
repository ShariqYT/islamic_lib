package app.islamiclib.player

import android.Manifest
import android.app.Activity
import android.content.ComponentName
import android.content.Intent
import android.content.pm.PackageManager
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
import java.util.concurrent.Executor
import java.util.Locale

/**
 * IslamicLib Player — offline-first nasheed player for Android.
 *
 * The track list comes from the device media library (MediaStore via
 * [TrackLoader]); playback runs in [PlayerService] (ExoPlayer +
 * MediaSessionService) so it continues in the background with lock-screen
 * and notification controls. The website lives in [OnlineActivity].
 */
class MainActivity : Activity() {
    private lateinit var adapter: TrackAdapter
    private lateinit var summaryText: TextView
    private lateinit var nowTitle: TextView
    private lateinit var nowArtist: TextView
    private lateinit var playBtn: Button
    private lateinit var shuffleBtn: Button
    private lateinit var repeatBtn: Button
    private lateinit var seekBar: SeekBar
    private lateinit var curTimeText: TextView
    private lateinit var totalTimeText: TextView

    private var tracks: List<Track> = emptyList()
    private var controller: MediaController? = null
    private var controllerFuture: ListenableFuture<MediaController>? = null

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

        summaryText = findViewById(R.id.summaryText)
        nowTitle = findViewById(R.id.nowTitle)
        nowArtist = findViewById(R.id.nowArtist)
        playBtn = findViewById(R.id.playBtn)
        shuffleBtn = findViewById(R.id.shuffleBtn)
        repeatBtn = findViewById(R.id.repeatBtn)
        seekBar = findViewById(R.id.seekBar)
        curTimeText = findViewById(R.id.curTimeText)
        totalTimeText = findViewById(R.id.totalTimeText)

        adapter = TrackAdapter { track -> playTrack(track) }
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

        seekBar.setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
            override fun onProgressChanged(bar: SeekBar?, progress: Int, fromUser: Boolean) {
                if (fromUser) curTimeText.text = formatTime(progress * 1000L)
            }
            override fun onStartTrackingTouch(bar: SeekBar?) = Unit
            override fun onStopTrackingTouch(bar: SeekBar?) {
                controller?.seekTo(bar?.progress?.times(1000L) ?: 0L)
            }
        })

        findViewById<EditText>(R.id.searchInput).addTextChangedListener(object : TextWatcher {
            override fun afterTextChanged(s: Editable?) = applyFilter(s?.toString().orEmpty())
            override fun beforeTextChanged(s: CharSequence?, a: Int, b: Int, c: Int) = Unit
            override fun onTextChanged(s: CharSequence?, a: Int, b: Int, c: Int) = Unit
        })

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
                applyFilter(findViewById<EditText>(R.id.searchInput).text.toString())
                summaryText.text = if (loaded.isEmpty()) {
                    "No music files found on this device yet. Download or copy nasheeds here, then tap Rescan."
                } else {
                    "${loaded.size} tracks on this device"
                }
            }
        }.start()
    }

    private fun applyFilter(query: String) {
        val q = query.trim().lowercase(Locale.ROOT)
        val filtered = if (q.isEmpty()) {
            tracks
        } else {
            tracks.filter {
                "${it.title} ${it.artist} ${it.album}".lowercase(Locale.ROOT).contains(q)
            }
        }
        adapter.submitList(filtered)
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

    private fun updateNowPlaying() {
        val c = controller
        val item = c?.currentMediaItem
        if (item == null) {
            nowTitle.text = "Nothing playing"
            nowArtist.text = if (tracks.isEmpty()) "No tracks on this device yet" else "Pick a track to start listening offline"
            return
        }
        nowTitle.text = item.mediaMetadata.title?.toString()
            ?: tracks.firstOrNull { it.id == item.mediaId.toLongOrNull() }?.title
            ?: "Unknown title"
        nowArtist.text = item.mediaMetadata.artist?.toString()
            ?: tracks.firstOrNull { it.id == item.mediaId.toLongOrNull() }?.artist
            ?: ""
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

/** Track list rows: indicator (number or ▶ when current), title/artist, duration. */
class TrackAdapter(
    private val onClick: (Track) -> Unit,
) : ListAdapter<Track, TrackAdapter.ViewHolder>(DIFF) {
    private var currentId: Long = -1L

    fun setCurrentId(id: Long) {
        if (currentId == id) return
        currentId = id
        notifyDataSetChanged()
    }

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): ViewHolder {
        val view = LayoutInflater.from(parent.context)
            .inflate(R.layout.item_track, parent, false)
        return ViewHolder(view)
    }

    override fun onBindViewHolder(holder: ViewHolder, position: Int) {
        holder.bind(getItem(position), position, currentId)
    }

    inner class ViewHolder(view: View) : RecyclerView.ViewHolder(view) {
        private val indicator: TextView = view.findViewById(R.id.rowIndicator)
        private val title: TextView = view.findViewById(R.id.rowTitle)
        private val artist: TextView = view.findViewById(R.id.rowArtist)
        private val duration: TextView = view.findViewById(R.id.rowDuration)

        fun bind(track: Track, position: Int, current: Long) {
            title.text = track.title
            artist.text = listOf(track.artist, track.album)
                .filter { it.isNotBlank() }
                .joinToString(" • ")
            duration.text = MainActivity.formatTime(track.durationMs)
            indicator.text = if (track.id == current) "▶" else (position + 1).toString()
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
