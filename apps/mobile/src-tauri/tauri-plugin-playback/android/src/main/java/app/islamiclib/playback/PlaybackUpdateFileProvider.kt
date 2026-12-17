package app.islamiclib.playback

import androidx.core.content.FileProvider

/** Separate provider class so Android does not merge it with Tauri's provider. */
class PlaybackUpdateFileProvider : FileProvider()
