package app.islamiclib.player

import android.content.ContentUris
import android.content.Context
import android.net.Uri
import android.provider.MediaStore

/** One audio file from the device media library. */
data class Track(
    val id: Long,
    val title: String,
    val artist: String,
    val album: String,
    val durationMs: Long,
    val uri: Uri,
    val lyrics: String = "",
)

/**
 * Reads the device's music library through MediaStore — every music audio
 * file on the device (internal storage and SD card), with title, artist,
 * album and duration from its tags. No folder picking needed; the user
 * only grants the media permission.
 *
 * Lyrics are loaded best-effort: if a matching `.lrc` (timed) or `.txt`
 * sidecar file sits next to the audio, it is read so the lyrics viewer can
 * display it. On modern Android the audio file path is not reliably
 * available, so this is a graceful no-op when it cannot be resolved.
 */
object TrackLoader {
    private val AUDIO_EXT = listOf("mp3", "wav", "ogg", "oga", "opus", "flac", "m4a", "aac", "wma")

    fun load(context: Context): List<Track> {
        val collection = MediaStore.Audio.Media.EXTERNAL_CONTENT_URI
        val projection = arrayOf(
            MediaStore.Audio.Media._ID,
            MediaStore.Audio.Media.TITLE,
            MediaStore.Audio.Media.ARTIST,
            MediaStore.Audio.Media.ALBUM,
            MediaStore.Audio.Media.DURATION,
            MediaStore.Audio.Media.DATA,
        )
        val tracks = mutableListOf<Track>()
        context.contentResolver.query(
            collection,
            projection,
            "${MediaStore.Audio.Media.IS_MUSIC} != 0",
            null,
            "${MediaStore.Audio.Media.TITLE} ASC",
        )?.use { cursor ->
            val idCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media._ID)
            val titleCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.TITLE)
            val artistCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.ARTIST)
            val albumCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.ALBUM)
            val durationCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.DURATION)
            val dataCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.DATA)
            while (cursor.moveToNext()) {
                val id = cursor.getLong(idCol)
                val title = cursor.getString(titleCol)?.takeIf { it.isNotBlank() } ?: "Unknown title"
                val artist = cursor.getString(artistCol)?.takeIf { it.isNotBlank() } ?: "Unknown artist"
                val album = cursor.getString(albumCol) ?: ""
                val durationMs = cursor.getLong(durationCol)
                val uri = ContentUris.withAppendedId(collection, id)
                val lyrics = readSidecarLyrics(cursor.getString(dataCol), title, artist)
                tracks += Track(
                    id = id,
                    title = title,
                    artist = artist,
                    album = album,
                    durationMs = durationMs,
                    uri = uri,
                    lyrics = lyrics,
                )
            }
        }
        return tracks
    }

    /** Best-effort: read a `.lrc` or `.txt` sidecar next to the audio file. */
    private fun readSidecarLyrics(filePath: String?, title: String, artist: String): String {
        if (filePath.isNullOrBlank()) return ""
        val base = filePath.substringBeforeLast('.', missingDelimiterValue = filePath)
        for (ext in listOf("lrc", "txt")) {
            val sidecar = "$base.$ext"
            val text = runCatching {
                java.io.File(sidecar).readText()
            }.getOrNull() ?: continue
            if (text.isNotBlank()) return text
        }
        return ""
    }
}
