/*
════════════════════════════════════════════════════════════════════════════════
ZOOMIMAGETEST — an enlarged image never leaves its box
════════════════════════════════════════════════════════════════════════════════

METADATA
──────────────────────────────────────────────────────────────────────────────
Author  : ℓouis
Version : 0.5.0 (new file; app is at 0.5.0)
Date    : 2026-11-15
Layer   : test

SUMMARY
──────────────────────────────────────────────────────────────────────────────
Ticket 45, written on the phone: the arithmetic of ZoomImage.kt, the
viewer of the tickets' images and of the essay's figures:
- fitted: the image fitted in its box, as ContentScale.Fit;
- clampOffset: an image larger than its box always covers it on that
  axis, a smaller one stays centred;
- about: the point under the fingers stays under them while the scale
  changes;
- doubleTap: from 1 to 2.5 (at most maxScale), back to 1 from any other;
- ZoomState: two fingers, a double touch and the buttons + and − keep the
  scale between 1 and maxScale and the image in its box.

SAFETY
──────────────────────────────────────────────────────────────────────────────
· No image: sizes only.

DEPENDENCIES
──────────────────────────────────────────────────────────────────────────────
Uses    : ui/ZoomImage.kt (Zoom, ZoomState)
Used by : ./gradlew testDebugUnitTest
Tests   : this file

UPCOMING
──────────────────────────────────────────────────────────────────────────────
· nothing planned

CHANGELOG
──────────────────────────────────────────────────────────────────────────────
0.5.0  2026-11-15  (ticket 45, written on the phone)
- First version.

REFERENCES
──────────────────────────────────────────────────────────────────────────────
../static/workshop.js (fitImage, zoomImage).
════════════════════════════════════════════════════════════════════════════════
*/
package fr.louis.tickets.ui

import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import kotlin.math.abs
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class ZoomImageTest {
    private val box = Size(1000f, 2000f)

    private fun near(expected: Offset, actual: Offset) {
        assertEquals(expected.x, actual.x, 0.001f)
        assertEquals(expected.y, actual.y, 0.001f)
    }

    @Test
    fun theImageIsFittedInItsBox() {
        assertEquals(Size(1000f, 500f), Zoom.fitted(Size(2000f, 1000f), box))  // A wide figure: the width.
        assertEquals(Size(800f, 2000f), Zoom.fitted(Size(400f, 1000f), box))  // A tall one: the height.
        assertEquals(Size(1000f, 2000f), Zoom.fitted(Size(10f, 20f), box))  // A small one is enlarged to fit.
        assertEquals(Size.Zero, Zoom.fitted(Size(0f, 10f), box))
        assertEquals(Size.Zero, Zoom.fitted(Size(10f, 10f), Size.Zero))
    }

    @Test
    fun anImageNeverLeavesItsBox() {
        val content = Size(1000f, 500f)
        // At its fitted size, centred: no move on either axis.
        near(Offset.Zero, Zoom.clampOffset(Offset(300f, -200f), 1f, box, content))
        // At 3: 3 000 × 1 500 in 1 000 × 2 000: up to 1 000 aside, still centred up and down (1 500 < 2 000).
        near(Offset(1000f, 0f), Zoom.clampOffset(Offset(5000f, 400f), 3f, box, content))
        near(Offset(-1000f, 0f), Zoom.clampOffset(Offset(-5000f, -400f), 3f, box, content))
        near(Offset(250f, 0f), Zoom.clampOffset(Offset(250f, 10f), 3f, box, content))
        // At 8: 8 000 × 4 000: 3 500 aside, 1 000 up and down.
        near(Offset(3500f, -1000f), Zoom.clampOffset(Offset(9000f, -9000f), 8f, box, content))
        // An edge of the enlarged image never comes inside the box.
        for (scale in listOf(1f, 1.5f, 2.5f, 6f, 8f)) {
            for (offset in listOf(Offset(-1e6f, 1e6f), Offset(1e6f, -1e6f), Offset(37f, -91f))) {
                val moved = Zoom.clampOffset(offset, scale, box, content)
                val half = Size(content.width * scale / 2f, content.height * scale / 2f)
                if (content.width * scale >= box.width) {
                    assertTrue(box.width / 2f + moved.x - half.width <= 0.001f)  // Its left edge at or left of the box's.
                    assertTrue(box.width / 2f + moved.x + half.width >= box.width - 0.001f)  // Its right edge, right of it.
                } else {
                    assertEquals(0f, moved.x, 0f)
                }
                if (content.height * scale >= box.height) {
                    assertTrue(box.height / 2f + moved.y - half.height <= 0.001f)
                    assertTrue(box.height / 2f + moved.y + half.height >= box.height - 0.001f)
                } else {
                    assertEquals(0f, moved.y, 0f)
                }
            }
        }
    }

    @Test
    fun thePointUnderTheFingersStaysThere() {
        // The image point under a screen point p, scaled about the centre c and moved by t: (p − c − t) / s.
        fun under(point: Offset, scale: Float, offset: Offset): Offset =
            (point - Offset(box.width / 2f, box.height / 2f) - offset) / scale
        val focus = Offset(800f, 300f)
        for ((scale, next) in listOf(1f to 2f, 2f to 5f, 5f to 1.5f, 3f to 3f)) {
            val offset = Offset(-120f, 60f)
            val moved = Zoom.about(offset, scale, next, focus, box)
            near(under(focus, scale, offset), under(focus, next, moved))
        }
        near(Offset(7f, 7f), Zoom.about(Offset(7f, 7f), 0f, 2f, focus, box))  // No scale: no move.
        near(Offset.Zero, Zoom.about(Offset.Zero, 1f, 2f, Offset(500f, 1000f), box))  // About the centre: none.
    }

    @Test
    fun aDoubleTouchGoesThereAndBack() {
        assertEquals(2.5f, Zoom.doubleTap(1f, 8f), 0f)
        assertEquals(2f, Zoom.doubleTap(1f, 2f), 0f)  // Never beyond maxScale.
        assertEquals(1f, Zoom.doubleTap(2.5f, 8f), 0f)
        assertEquals(1f, Zoom.doubleTap(7.9f, 8f), 0f)
        assertEquals(2.5f, Zoom.doubleTap(1.005f, 8f), 0f)  // Fitted, within a hair.
    }

    @Test
    fun theStateKeepsItsBounds() {
        val state = ZoomState(maxScale = 8f)
        state.measured(box, Zoom.fitted(Size(2000f, 1000f), box))
        assertEquals(1f, state.scale, 0f)
        // Two fingers can neither shrink it below its fitted size nor enlarge it beyond maxScale.
        state.transform(Offset(500f, 1000f), Offset(400f, 400f), 0.5f)
        assertEquals(1f, state.scale, 0f)
        near(Offset.Zero, state.offset)
        state.transform(Offset(500f, 1000f), Offset.Zero, 100f)
        assertEquals(8f, state.scale, 0f)
        // Moved far aside: held at the edge (3 500 aside, 1 000 up and down at 8).
        state.transform(Offset(500f, 1000f), Offset(1e6f, 1e6f), 1f)
        near(Offset(3500f, 1000f), state.offset)
        // The buttons: − four times from 8 by 1.5, about the centre, the move bounded again at each step.
        repeat(4) { state.step(1f / 1.5f) }
        assertEquals(8f / (1.5f * 1.5f * 1.5f * 1.5f), state.scale, 0.001f)
        assertTrue(abs(state.offset.x) <= (1000f * state.scale - 1000f) / 2f + 0.001f)
        assertTrue(abs(state.offset.y) <= maxOf(0f, (500f * state.scale - 2000f) / 2f) + 0.001f)
        repeat(10) { state.step(1f / 1.5f) }
        assertEquals(1f, state.scale, 0f)
        near(Offset.Zero, state.offset)
        // A double touch at a point: 2.5 there, then back to 1, centred.
        state.toggle(Offset(900f, 1000f))
        assertEquals(2.5f, state.scale, 0.001f)
        assertTrue(state.offset.x < 0f)  // The right of the image comes to the middle.
        state.toggle(Offset(100f, 100f))
        assertEquals(1f, state.scale, 0.001f)
        near(Offset.Zero, state.offset)
        // Another box (a rotation, a narrower window): the move bounded again in it.
        repeat(3) { state.step(1.5f) }
        assertEquals(3.375f, state.scale, 0.001f)
        state.transform(Offset(500f, 1000f), Offset(-1e6f, 0f), 1f)
        near(Offset(-1187.5f, 0f), state.offset)
        val narrow = Size(400f, 2000f)
        state.measured(narrow, Zoom.fitted(Size(2000f, 1000f), narrow))  // 400 × 200: 475 aside at most.
        near(Offset(-475f, 0f), state.offset)
    }
}
