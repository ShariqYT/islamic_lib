package app.islamiclib.player

import android.content.ContentResolver
import android.content.Context
import android.database.Cursor
import android.net.Uri
import android.provider.DocumentsContract
import android.provider.OpenableColumns
import java.io.File
import java.io.FileOutputStream

/**
 * Imports audio files and whole folders into the app's private storage
 * (`filesDir/imports`) — no permissions, works on every Android version,
 * survives MediaStore's quirks, and pairs with Mumu's shared-folder drag
 * & drop.
 *
 * Duplicate policy: a file is considered already imported when a file with
 * the same (case-insensitive) name and size exists in the imports directory
 * — so re-adding the same folder does NOT pile up `name (2).mp3` copies.
 * Genuine name collisions (same name, different size) keep the classic
 * `name (2).mp3` suffix.
 */
object AudioImporter {

    /** Result of an import run. */
    data class ImportOutcome(val imported: Int, val duplicates: Int)

    private enum class CopyResult { IMPORTED, DUPLICATE, FAILED }

    /** Fingerprint set for one import run — built from the imports dir once. */
    private class ImportSession(dir: File) {
        private val fingerprints = HashSet<String>()

        init {
            dir.listFiles()?.filter { it.isFile }?.forEach { file ->
                fingerprints.add(fingerprint(file.name, file.length()))
            }
        }

        fun isDuplicate(name: String, size: Long): Boolean {
            if (size < 0L) return false
            return fingerprint(name, size) in fingerprints
        }

        fun remember(name: String, size: Long) {
            if (size >= 0L) fingerprints.add(fingerprint(name, size))
        }

        private fun fingerprint(name: String, size: Long): String =
            "${name.lowercase()}|$size"
    }

    fun importsDir(context: Context): File
        = File(context.filesDir, "imports").apply { mkdirs() }

    /** Copy [uris] into the imports directory. */
    fun importUris(context: Context, uris: List<Uri>): ImportOutcome {
        val dir = importsDir(context)
        val session = ImportSession(dir)
        var imported = 0
        var duplicates = 0
        for (uri in uris) {
            when (copyIntoImports(context, uri, dir, null, -1L, session)) {
                CopyResult.IMPORTED -> imported++
                CopyResult.DUPLICATE -> duplicates++
                CopyResult.FAILED -> Unit
            }
        }
        return ImportOutcome(imported, duplicates)
    }

    /** Recursively copy every audio document under the chosen tree. */
    fun importTree(context: Context, treeUri: Uri): ImportOutcome {
        val dir = importsDir(context)
        val session = ImportSession(dir)
        var imported = 0
        var duplicates = 0
        val resolver = context.contentResolver
        val rootId = DocumentsContract.getTreeDocumentId(treeUri)
        fun walk(documentId: String, depth: Int) {
            if (depth > 8) return
            val children = DocumentsContract.buildChildDocumentsUriUsingTree(treeUri, documentId)
            val cursor: Cursor = resolver.query(
                children,
                arrayOf(
                    DocumentsContract.Document.COLUMN_DOCUMENT_ID,
                    DocumentsContract.Document.COLUMN_MIME_TYPE,
                    DocumentsContract.Document.COLUMN_DISPLAY_NAME,
                    DocumentsContract.Document.COLUMN_SIZE,
                ),
                null, null, null,
            ) ?: return
            cursor.use { c ->
                val idCol = c.getColumnIndexOrThrow(DocumentsContract.Document.COLUMN_DOCUMENT_ID)
                val mimeCol = c.getColumnIndexOrThrow(DocumentsContract.Document.COLUMN_MIME_TYPE)
                val nameCol = c.getColumnIndexOrThrow(DocumentsContract.Document.COLUMN_DISPLAY_NAME)
                // getColumnIndex (not OrThrow): a provider that omits _size must
                // not fail the whole import — fall back to plain copies.
                val sizeCol = c.getColumnIndex(DocumentsContract.Document.COLUMN_SIZE)
                while (c.moveToNext()) {
                    val id = c.getString(idCol)
                    val mime = c.getString(mimeCol) ?: ""
                    val name = c.getString(nameCol) ?: "audio"
                    val size = if (sizeCol >= 0) c.getLong(sizeCol) else -1L
                    if (mime == DocumentsContract.Document.MIME_TYPE_DIR) {
                        walk(id, depth + 1)
                    } else if (mime.startsWith("audio/") || hasAudioExtension(name)) {
                        val child = DocumentsContract.buildDocumentUriUsingTree(treeUri, id)
                        when (copyIntoImports(context, child, dir, name, size, session)) {
                            CopyResult.IMPORTED -> imported++
                            CopyResult.DUPLICATE -> duplicates++
                            CopyResult.FAILED -> Unit
                        }
                    }
                }
            }
        }
        walk(rootId, 0)
        return ImportOutcome(imported, duplicates)
    }

    private fun hasAudioExtension(name: String): Boolean {
        val ext = name.substringAfterLast('.', "").lowercase()
        return ext in listOf("mp3", "wav", "ogg", "oga", "opus", "flac", "m4a", "aac", "wma")
    }

    private fun queryDisplayName(resolver: ContentResolver, uri: Uri): String? {
        return runCatching {
            resolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)
                ?.use { c -> if (c.moveToFirst()) c.getString(0) else null }
        }.getOrNull()
    }

    private fun querySize(resolver: ContentResolver, uri: Uri): Long {
        return runCatching {
            resolver.query(uri, arrayOf(OpenableColumns.SIZE), null, null, null)
                ?.use { c -> if (c.moveToFirst()) c.getLong(0) else -1L } ?: -1L
        }.getOrDefault(-1L)
    }

    private fun copyIntoImports(
        context: Context,
        uri: Uri,
        dir: File,
        preferredName: String?,
        sizeHint: Long,
        session: ImportSession,
    ): CopyResult {
        val resolver = context.contentResolver
        val raw = preferredName ?: queryDisplayName(resolver, uri) ?: "audio-${System.currentTimeMillis()}.mp3"
        val safe = sanitize(raw)
        if (!hasAudioExtension(safe) && !(
                // still allow files without extension if the mime says audio
                resolver.getType(uri)?.startsWith("audio/") == true)
        ) return CopyResult.FAILED
        val size = if (sizeHint >= 0L) sizeHint else querySize(resolver, uri)
        if (session.isDuplicate(safe, size)) return CopyResult.DUPLICATE

        val dest = uniqueDestination(dir, safe)
        return try {
            resolver.openInputStream(uri)?.use { input ->
                FileOutputStream(dest).use { output ->
                    val buffer = ByteArray(64 * 1024)
                    var read: Int
                    while (input.read(buffer).also { read = it } != -1) {
                        output.write(buffer, 0, read)
                    }
                }
            } ?: return CopyResult.FAILED
            session.remember(dest.name, if (size >= 0L) size else dest.length())
            CopyResult.IMPORTED
        } catch (e: Exception) {
            dest.delete()
            CopyResult.FAILED
        }
    }

    private fun sanitize(name: String): String =
        name.replace(Regex("[^A-Za-z0-9._() -]"), "_")
            .trimStart('.', ' ')
            .ifBlank { "audio-${System.currentTimeMillis()}.mp3" }

    private fun uniqueDestination(dir: File, name: String): File {
        var candidate = File(dir, name)
        if (!candidate.exists()) return candidate
        val base = name.substringBeforeLast('.', name)
        val ext = name.substringAfterLast('.', "")
        var n = 2
        while (candidate.exists()) {
            candidate = File(dir, if (ext.isEmpty()) "$base ($n)" else "$base ($n).$ext")
            n++
        }
        return candidate
    }
}
