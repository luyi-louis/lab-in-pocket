package fr.labtools.app

import fr.labtools.app.ui.*
import org.junit.Assert.*
import org.junit.Test

class FiberGeometryTest {
    @Test fun longFoldedRouteAndItsEndsOccupyTheScene() {
        for((w, h) in listOf(360f to 366f, 840f to 400f)) {
            val g = FiberGeometry.create(w, h, false)
            assertTrue(g.path.maxOf { it.x } - g.path.minOf { it.x } > w * .85f)
            assertEquals(h * .4f, g.path.last().y - g.path.first().y, .001f)
            assertEquals(g.path.first().x, g.path.last().x, 0f)
            assertTrue(g.path.zipWithNext().sumOf { (a, b) -> a.distance(b).toDouble() } > w * 1.5)
            g.strokes.forEach { (a, b) -> for(p in listOf(a, b)) assertTrue(p.x in 0f..w && p.y in 0f..h) }
        }
    }

    @Test fun roundTripAddsOppositeArrowsOnTheSamePhysicalFibre() {
        val one = FiberGeometry.create(360f, 366f, false)
        val both = FiberGeometry.create(360f, 366f, true)
        assertEquals(one.path, both.path); assertEquals(one.edges, both.edges)
        assertEquals(2, one.arrows.size); assertEquals(4, both.arrows.size)
        for(forward in both.arrows.filterNot { it.returning }) {
            val returning = both.arrows.first { it.returning && it.ray.from.y == forward.ray.from.y }
            assertTrue((forward.ray.to.x - forward.ray.from.x) * (returning.ray.to.x - returning.ray.from.x) < 0)
        }
    }

    @Test fun pathEndAndInteriorHaveDistinctTouchMeanings() {
        val g = FiberGeometry.create(360f, 366f, false)
        assertEquals(0, g.inputAt(g.path[g.path.size / 2], 24f))
        assertEquals(1, g.inputAt(g.path.last() + FigurePoint(-8f, 8f), 24f))
        assertEquals(2, g.inputAt(g.interior.center, 24f))
        assertNull(g.inputAt(FigurePoint(350f, 10f), 24f))
    }

    @Test fun measuredAnnotationsAvoidRoutesControlsAndEachOtherAtNormalAndLargeText() {
        for((w, h) in listOf(312f to 366f, 360f to 366f, 840f to 400f)) for(large in listOf(false, true)) {
            val g = FiberGeometry.create(w, h, false)
            val sizes = if(large) mapOf(0 to (220f to 64f), 1 to (248f to 64f), 2 to (198f to 64f))
                else mapOf(0 to (110f to 48f), 1 to (124f to 48f), 2 to (99f to 48f))
            val controls = listOf(FigureRectangle(0f, 0f, if(large) 240f else 150f, 48f), FigureRectangle(w - 48, 0f, 48f, 48f))
            val placed = g.placeAnnotations(sizes, 6f, controls = controls)
            assertPlacements(g, placed.values.toList(), controls)
        }
    }

    @Test fun aLocalEditorKeepsTheTwoOtherQuantitiesVisibleWithoutASecondResult() {
        for((w, h) in listOf(312f to 366f, 360f to 366f, 840f to 400f)) for(active in 0..2) {
            val g = FiberGeometry.create(w, h, true)
            val editor = anchoredEditorRectangle(w, h, g.anchors[active], 336f.coerceAtMost(w - 16), 64f, 12f)
            val sizes = mapOf(0 to (220f to 64f), 1 to (248f to 64f), 2 to (198f to 64f)).filterKeys { it != active }
            val controls = listOf(FigureRectangle(0f, 0f, 240f, 48f), FigureRectangle(w - 48, 0f, 48f, 48f))
            val placed = g.placeAnnotations(sizes, 6f, editor, controls)
            assertEquals(2, placed.size)
            assertPlacements(g, placed.values.toList(), controls + editor)
        }
    }

    private fun assertPlacements(g: FiberGeometry, rectangles: List<FigureRectangle>, forbidden: List<FigureRectangle>) {
        rectangles.forEach { r ->
            assertTrue("outside frame $r", r.left >= 0 && r.top >= 0 && r.right <= g.width && r.bottom <= g.height)
            assertTrue("overlaps control/editor $r", forbidden.none(r::overlaps))
            assertTrue("route crosses $r", g.strokes.none { (a, b) -> segmentIntersectsRectangle(a, b, r) })
        }
        rectangles.forEachIndexed { i, a -> rectangles.drop(i + 1).forEach { b -> assertFalse("$a overlaps $b", a.overlaps(b)) } }
    }
}
