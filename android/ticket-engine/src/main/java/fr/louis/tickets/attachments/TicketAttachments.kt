package fr.louis.tickets.attachments

import android.app.Activity
import android.content.ClipboardManager
import android.content.Context
import android.content.ContextWrapper
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.view.PixelCopy
import androidx.core.graphics.createBitmap
import fr.louis.tickets.core.TicketImages
import fr.louis.tickets.core.TicketRefusal
import fr.louis.tickets.core.refuseUnless
import fr.louis.tickets.storage.TicketFiles
import java.io.ByteArrayOutputStream
import java.io.File
import java.util.UUID
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import kotlin.coroutines.resume

private const val EMPTY_CLIPBOARD_FR = "Le presse-papiers ne contient plus d’image."
private const val EMPTY_CLIPBOARD_EN = "The clipboard no longer holds an image."

/** VSB ui/Phone.kt (ℓouis): explicit attachments, bounded reads, independent pending files. */
class TicketAttachments(private val folder: File) {
    fun pending(name: String): File {
        require(Regex("[0-9a-f]{32}\\.(png|jpg|gif|webp)").matches(name)) { "Nom d’image invalide." }
        return File(folder, name)
    }

    fun keep(bytes: ByteArray): String {
        val type = TicketImages.check(bytes)
        val name = UUID.randomUUID().toString().replace("-", "") + "." + type
        TicketFiles.atomic(pending(name), bytes)
        return name
    }

    fun keep(context: Context, uri: Uri): String {
        refuseUnless(uri.scheme == "content", "Image illisible.", "Unreadable image.")
        val bytes = context.contentResolver.openInputStream(uri)?.use { TicketFiles.read(it, TicketImages.MAX_SIZE) }
            ?: throw TicketRefusal("Image illisible.", "Unreadable image.")
        if (TicketImages.type(bytes) != null) return keep(bytes)
        // VSB's conversion for images Android understands, notably HEIF. Input remains bounded.
        val bitmap = decode(bytes, 4096) ?: throw TicketRefusal("Format d’image illisible.", "Unreadable image format.")
        return try {
            val jpeg = ByteArrayOutputStream().also { bitmap.compress(Bitmap.CompressFormat.JPEG, 92, it) }.toByteArray()
            keep(jpeg)
        } finally { bitmap.recycle() }
    }

    fun keepClipboard(context: Context): String {
        val manager = context.getSystemService(ClipboardManager::class.java)
        // The content is accessed only by the explicit join action; observation reads the description.
        val clip = manager?.primaryClip ?: throw TicketRefusal(EMPTY_CLIPBOARD_FR, EMPTY_CLIPBOARD_EN)
        val uri = (0 until clip.itemCount).firstNotNullOfOrNull { clip.getItemAt(it)?.uri }
            ?: throw TicketRefusal(EMPTY_CLIPBOARD_FR, EMPTY_CLIPBOARD_EN)
        return keep(context, uri)
    }

    companion object {
        fun clipboardImage(context: Context): Long? = runCatching {
            context.getSystemService(ClipboardManager::class.java)?.primaryClipDescription
                ?.takeIf { it.hasMimeType("image/*") }?.timestamp
        }.getOrNull()

        private fun sample(width: Int, height: Int, side: Int): Int {
            var sample = 1
            while (maxOf(width, height) / sample > side) sample *= 2
            return sample
        }

        fun decode(bytes: ByteArray, side: Int): Bitmap? = try {
            val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
            BitmapFactory.decodeByteArray(bytes, 0, bytes.size, bounds)
            if (bounds.outWidth <= 0 || bounds.outHeight <= 0) null else BitmapFactory.decodeByteArray(
                bytes, 0, bytes.size,
                BitmapFactory.Options().apply { inSampleSize = sample(bounds.outWidth, bounds.outHeight, side) },
            )
        } catch (_: OutOfMemoryError) { null }

        fun thumbnail(file: File, side: Int): Bitmap? = try {
            if (!file.isFile || file.length() > TicketImages.MAX_SIZE) null else {
                val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
                BitmapFactory.decodeFile(file.path, bounds)
                if (bounds.outWidth <= 0 || bounds.outHeight <= 0) null else BitmapFactory.decodeFile(
                    file.path, BitmapFactory.Options().apply { inSampleSize = sample(bounds.outWidth, bounds.outHeight, side) },
                )
            }
        } catch (_: OutOfMemoryError) { null }
    }
}

/** VSB PixelCopy capture, supplied by the host BEFORE it opens the reporting window. */
object TicketCapture {
    suspend fun capture(context: Context): ByteArray? {
        val activity = generateSequence(context) { (it as? ContextWrapper)?.baseContext }
            .filterIsInstance<Activity>().firstOrNull() ?: return null
        val window = activity.window
        val view = window.decorView
        if (view.width <= 0 || view.height <= 0) return null
        val bitmap = try { createBitmap(view.width, view.height) }
            catch (_: OutOfMemoryError) { return null }
        return try {
            // PixelCopy cannot be cancelled: let its callback finish before recycling the destination.
            val copied = withContext(NonCancellable) {
                suspendCancellableCoroutine { continuation ->
                    try {
                        PixelCopy.request(window, bitmap, { result ->
                            continuation.resume(result == PixelCopy.SUCCESS)
                        }, Handler(Looper.getMainLooper()))
                    } catch (_: IllegalArgumentException) { continuation.resume(false) }
                }
            }
            if (!copied) null else withContext(Dispatchers.IO) {
                val output = ByteArrayOutputStream()
                if (!bitmap.compress(Bitmap.CompressFormat.PNG, 100, output)) null
                else output.toByteArray().takeIf { it.isNotEmpty() && it.size <= TicketImages.MAX_SIZE }
            }
        } catch (cancelled: CancellationException) { throw cancelled }
        catch (_: Exception) { null }
        catch (_: OutOfMemoryError) { null }
        finally { bitmap.recycle() }
    }
}
