package app.islamiclib.player

import android.content.ContentUris
import android.content.ContentResolver
import android.content.Context
import android.database.Cursor
import android.net.Uri
import android.provider.DocumentsContract
import java.io.File
import java.io.FileOutputStream

/**
 * Imports audio files and whole folders into the app's private storage
 * (`filesDir/imports`) — no permissions, works on every Android version,
 * survives MediaStore's quirks, and pairs with Mumu's shared-folder drag
 * & drop.
 */
object AudioImporter {
    fun importsDir(context: Context): File
        = File(context.filesDir, "imports").apply { mkdirs() }

    /** Copy [uris] into the imports directory. Returns the number copied. */
    fun importUris(context: Context, uris: List<Uri>): Int {
        val dir = importsDir(context)
        var copied = 0
        for (uri in uris) {
            if (copyIntoImports(context, uri, dir)) copied++
        }
        return copied
    }

    /** Recursively copy every audio document under the chosen tree. */
    fun importTree(context: Context, treeUri: Uri): Int {
        val dir = importsDir(context)
        var copied = 0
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
                ),
                null, null, null,
            ) ?: return
            cursor.use { c ->
                val idCol = c.getColumnIndexOrThrow(DocumentsContract.Document.COLUMN_DOCUMENT_ID)
                val mimeCol = c.getColumnIndexOrThrow(DocumentsContract.Document.COLUMN_MIME_TYPE)
                val nameCol = c.getColumnIndexOrThrow(DocumentsContract.Document.COLUMN_DISPLAY_NAME)
                while (c.moveToNext()) {
                    val id = c.getString(idCol)
                    val mime = c.getString(mimeCol) ?: ""
                    val name = c.getString(nameCol) ?: "audio"
                    if (mime == DocumentsContract.Document.MIME_TYPE_DIR) {
                        walk(id, depth + 1)
                    } else if (mime.startsWith("audio/") || hasAudioExtension(name)) {
                        val child = DocumentsContract.buildDocumentUriUsingTree(treeUri, id)
                        if (copyIntoImports(context, child, dir, name)) copied++
                    }
                }
            }
        }
        walk(rootId, 0)
        return copied
    }

    private fun hasAudioExtension(name: String): Boolean {
        val ext = name.substringAfterLast('.', "").lowercase()
        return ext in listOf("mp3", "wav", "ogg", "oga", "opus", "flac", "m4a", "aac", "wma")
    }

    private fun queryDisplayName(resolver: ContentResolver, uri: Uri): String? {
        return runCatching {
            val cursor = resolver.query(uri, arrayOf(DocumentsContract.Document.COLUMN_DISPLAY_NAME), null, null, null)
            cursor?.use { c -> if (c.moveToFirst()) c.getString(0) else null }
        }.getOrNull()
    }

    private fun copyIntoImports(context: Context, uri: Uri, dir: File, preferredName: String? = null): Boolean {
        val resolver = context.contentResolver
        val raw = preferredName ?: queryDisplayName(resolver, uri) ?: "audio-${System.currentTimeMillis()}.mp3"
        val safe = sanitize(raw)
        if (!hasAudioExtension(safe) && !(
                // still allow files without extension if the mime says audio
                resolver.getType(uri)?.startsWith("audio/") == true)
        ) return false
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
            } ?: return false
            true
        } catch (e: Exception) {
            dest.delete()
            false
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
