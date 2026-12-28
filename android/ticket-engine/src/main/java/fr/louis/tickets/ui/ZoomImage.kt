/*
════════════════════════════════════════════════════════════════════════════════
ZOOMIMAGE — an image enlarged: two fingers zoom it, it never leaves the screen
════════════════════════════════════════════════════════════════════════════════

METADATA
──────────────────────────────────────────────────────────────────────────────
Author  : ℓouis
Version : 0.5.0 (new file; app is at 0.5.0)
Date    : 2026-11-15
Layer   : ui

SUMMARY
──────────────────────────────────────────────────────────────────────────────
The viewer of an enlarged image, shared since 0.5.0 (ticket 45, written on
the phone) by the tickets (their images, maxScale 6, a touch closes, as
since 0.3.0) and the figures of the essay (FigureDialog of
ProseScreen.kt, maxScale 8, buttons + and −):
- the image fitted in its box (ContentScale.Fit);
- two fingers zoom it about the point between them, from 1 to maxScale,
  and move it; one finger moves it once it is enlarged;
- a double touch goes from 1 to 2.5 about the point touched, and back
  to 1 from any other scale;
- the move is bounded (clampOffset): an image larger than its box always
  covers it, a smaller one stays centred: it never leaves the screen.
ZoomState holds the scale and the move, so that buttons outside the image
(+ and − of a figure) change them too; Zoom holds the arithmetic, pure,
for the JVM tests (ZoomImageTest).

SAFETY
──────────────────────────────────────────────────────────────────────────────
· Only a transformation of what is drawn (graphicsLayer): the bitmap is
  never decoded again at another size here (the caller gives the image at
  its best: figureInTurn at full size for a figure).

DEPENDENCIES
──────────────────────────────────────────────────────────────────────────────
Uses    : Compose foundation (detectTransformGestures, detectTapGestures)
Used by : TicketsScreen.kt (ImageViewer), ProseScreen.kt (FigureDialog)
Tests   : ZoomImageTest.kt (clampOffset, about, doubleTap, fitted)

UPCOMING
──────────────────────────────────────────────────────────────────────────────
· nothing planned

CHANGELOG
──────────────────────────────────────────────────────────────────────────────
0.5.0  2026-11-15  (ticket 45, written on the phone)
- First version, from the private viewer of TicketsScreen.kt (0.3.0): the
  zoom now about the fingers, the move bounded, the double touch.

REFERENCES
──────────────────────────────────────────────────────────────────────────────
../static/workshop.js (showImage, fitImage, zoomImage: the image viewer of
the workshop's tickets, ticket 20, reused for the figures, ticket 45).
════════════════════════════════════════════════════════════════════════════════
*/
package fr.louis.tickets.ui

import androidx.compose.foundation.Image
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.gestures.detectTransformGestures
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.unit.toSize

/** The arithmetic of an enlarged image (ticket 45), pure: sizes and offsets in pixels of the screen. */
object Zoom {
    /** The scale a double touch gives to an image at its fitted size. */
    const val DOUBLE_TAP = 2.5f

    /** The image of [image] size fitted in [box] (ContentScale.Fit); zero when either has no size. */
    fun fitted(image: Size, box: Size): Size {
        if (image.width <= 0f || image.height <= 0f || box.width <= 0f || box.height <= 0f) return Size.Zero
        val fit = minOf(box.width / image.width, box.height / image.height)
        return Size(image.width * fit, image.height * fit)
    }

    /**
     * The move of an image [content] large (fitted in [box]) shown at [scale] about the centre of the box, bounded so
     * that it never leaves the box: on each axis where the enlarged image is larger than the box, at most the half of
     * the difference (an edge of the image never comes inside the box); where it is smaller, none (centred).
     */
    fun clampOffset(offset: Offset, scale: Float, box: Size, content: Size): Offset {
        val limitX = maxOf(0f, (content.width * scale - box.width) / 2f)
        val limitY = maxOf(0f, (content.height * scale - box.height) / 2f)
        return Offset(offset.x.coerceIn(-limitX, limitX), offset.y.coerceIn(-limitY, limitY))
    }

    /**
     * The move that keeps the point under [focus] (in the box) where it is when the scale goes from [scale] to [next],
     * the image being scaled about the centre of [box]: t′ = (f − c)(1 − k) + k·t, k = next / scale.
     */
    fun about(offset: Offset, scale: Float, next: Float, focus: Offset, box: Size): Offset {
        if (scale <= 0f) return offset
        val k = next / scale
        val centre = Offset(box.width / 2f, box.height / 2f)
        return (focus - centre) * (1f - k) + offset * k
    }

    /** A double touch: from the fitted size (1) to DOUBLE_TAP, at most [maxScale]; from any other scale, back to 1. */
    fun doubleTap(scale: Float, maxScale: Float): Float = if (scale > 1.01f) 1f else minOf(DOUBLE_TAP, maxScale)
}

/** The scale (1 to [maxScale]) and the move of an enlarged image; changed by its gestures and by buttons outside it. */
@Stable
class ZoomState(val maxScale: Float) {
    var scale by mutableFloatStateOf(1f)
        private set
    var offset by mutableStateOf(Offset.Zero)
        private set

    /** The box the image is shown in, and the image fitted in it, in pixels (set by ZoomImage). */
    internal var box: Size = Size.Zero
    internal var content: Size = Size.Zero

    /** Two fingers: [zoom] about [centroid], then moved by [pan]; bounded. */
    fun transform(centroid: Offset, pan: Offset, zoom: Float) {
        val next = (scale * zoom).coerceIn(1f, maxScale)
        val moved = Zoom.about(offset, scale, next, centroid, box) + pan
        scale = next
        offset = Zoom.clampOffset(moved, next, box, content)
    }

    /** A double touch at [at]. */
    fun toggle(at: Offset) = transform(at, Offset.Zero, Zoom.doubleTap(scale, maxScale) / scale)

    /** A button: the scale times [factor], about the centre of the box. */
    fun step(factor: Float) = transform(Offset(box.width / 2f, box.height / 2f), Offset.Zero, factor)

    /** Its place changed (a rotation): the move bounded again. */
    internal fun measured(box: Size, content: Size) {
        this.box = box
        this.content = content
        offset = Zoom.clampOffset(offset, scale, box, content)
    }
}

/**
 * [bitmap] fitted in its box, zoomed and moved by [state] (two fingers, a double touch; ticket 45); [onTap], a single
 * touch (the tickets close their viewer), or nothing; [frame], a colour drawn right behind the image (the white of a
 * photo), or none. Nothing while [bitmap] is null.
 */
@Composable
fun ZoomImage(
    bitmap: ImageBitmap?,
    label: String,
    maxScale: Float,
    onTap: (() -> Unit)?,
    modifier: Modifier = Modifier,
    state: ZoomState = remember(maxScale) { ZoomState(maxScale) },
    frame: Color? = null,
) {
    val image = bitmap?.let { Size(it.width.toFloat(), it.height.toFloat()) } ?: Size.Zero
    Box(
        modifier
            .clipToBounds()
            .onSizeChanged { size ->
                val box = size.toSize()
                state.measured(box, Zoom.fitted(image, box))
            }
            .pointerInput(state) {
                detectTransformGestures { centroid, pan, zoom, _ -> state.transform(centroid, pan, zoom) }
            }
            .pointerInput(state, onTap) {
                detectTapGestures(onDoubleTap = { state.toggle(it) }, onTap = onTap?.let { tap -> { _: Offset -> tap() } })
            },
        contentAlignment = Alignment.Center,
    ) {
        if (bitmap != null) {
            // A new image (the full one after the column's): the same proportions, so the same fitted size.
            if (state.box != Size.Zero) state.content = Zoom.fitted(image, state.box)
            Box(
                Modifier
                    .fillMaxSize()
                    .graphicsLayer(scaleX = state.scale, scaleY = state.scale, translationX = state.offset.x, translationY = state.offset.y)
                    .drawBehind {
                        if (frame != null) {
                            val content = Zoom.fitted(image, size)
                            drawRect(frame, topLeft = Offset((size.width - content.width) / 2f, (size.height - content.height) / 2f), size = content)
                        }
                    },
            ) {
                Image(bitmap, contentDescription = label, contentScale = ContentScale.Fit, modifier = Modifier.fillMaxSize())
            }
        }
    }
}
