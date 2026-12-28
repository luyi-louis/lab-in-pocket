package fr.labtools.app

import fr.labtools.app.ui.*
import org.junit.Assert.*
import org.junit.Test
import kotlin.math.*

class SnellGeometryTest {
    @Test fun reflectedRayIsTheMirrorAndTransmittedRayUsesSolvedAngle() {
        val g = SnellGeometry.create(360f, 340f, 60.0, 35.264389682754654)
        val incident = g.incident!!; val reflected = g.reflected!!; val transmitted = g.transmitted!!
        assertEquals(360f - incident.from.x, reflected.to.x, 1e-4f)
        assertEquals(incident.from.y, reflected.to.y, 1e-4f)
        assertEquals(60.0, Math.toDegrees(atan2((g.center.x - incident.from.x).toDouble(), (g.center.y - incident.from.y).toDouble())), 1e-5)
        assertEquals(35.264389682754654, Math.toDegrees(atan2((transmitted.to.x - g.center.x).toDouble(), (transmitted.to.y - g.center.y).toDouble())), 1e-5)
        assertTrue(abs(transmitted.to.x - g.center.x) / abs(transmitted.to.y - g.center.y) < sqrt(3.0))
    }

    @Test fun raysReachTheFrameRatherThanAFixedSmallRadius() {
        for(a in listOf(0.0, 1.0, 45.0, 89.9, 90.0)) {
            val g = SnellGeometry.create(360f, 340f, a, a)
            for(endpoint in listOf(g.incident!!.from, g.reflected!!.to, g.transmitted!!.to)) {
                assertTrue("$a endpoint $endpoint", listOf(abs(endpoint.x - 12), abs(endpoint.x - 348), abs(endpoint.y - 12), abs(endpoint.y - 328)).min() < .001)
                assertTrue(endpoint.distance(g.center) >= 157.99f)
            }
        }
    }

    @Test fun angleArcsAreBetweenTheNormalAndTheirActualRay() {
        val g = SnellGeometry.create(360f, 340f, 60.0, 35.264389682754654)
        assertEquals(listOf(-90f, -90f, 90f), g.arcs.map { it.start })
        assertEquals(-60f, g.arcs[0].sweep, 0f); assertEquals(60f, g.arcs[1].sweep, 0f)
        assertEquals(-35.26439f, g.arcs[2].sweep, 1e-4f)
        listOf(g.incident!!, g.reflected!!, g.transmitted!!).zip(g.arcs).forEach { (ray, arc) ->
            assertEquals(0f, segmentDistance(arc.point(1f), ray.from, ray.to), 1e-4f)
            assertEquals(g.center.x, arc.point(0f).x, 1e-4f)
        }
    }

    @Test fun raysAndArcsHaveWideTouchCorridorsButCrossingDoesNotPickAnArbitraryAngle() {
        val g = SnellGeometry.create(360f, 340f, 60.0, 35.264389682754654)
        for(ray in g.rays) {
            val midpoint = (ray.from + ray.to) * .5f
            assertEquals(ray.input, g.inputAt(midpoint, 24f))
        }
        for(arc in g.arcs) assertEquals(arc.input, g.inputAt(arc.point(), 18f))
        assertNull(g.inputAt(g.center, 24f))
    }

    @Test fun totalReflectionHasReflectedRayButNoTransmittedRayOrArc() {
        val g = SnellGeometry.create(360f, 340f, 60.0, null)
        assertNotNull(g.incident); assertNotNull(g.reflected); assertNull(g.transmitted)
        assertEquals(2, g.arcs.size); assertTrue(g.arcs.all { it.input == 2 })
        assertNull(SnellGeometry.create(360f, 340f, 91.0, null).incident)
    }

    @Test fun compactAnnotationsStayInFrameClearOfCrossingAndEachOther() {
        for(a in listOf(0.0, 1.0, 45.0, 89.9)) for(size in listOf(100f to 48f, 180f to 64f)) {
            val g = SnellGeometry.create(360f, 340f, a, a / 2)
            val rectangles = g.anchors.keys.map { g.annotationRectangle(it, size.first, size.second, 8f) }
            rectangles.forEach {
                assertTrue(it.left >= 0 && it.top >= 0 && it.right <= g.width && it.bottom <= g.height)
                assertFalse(it.contains(g.center))
            }
            rectangles.forEachIndexed { i, aRect -> rectangles.drop(i + 1).forEach { bRect -> assertFalse("$a $aRect $bRect", aRect.overlaps(bRect)) } }
        }
    }

    private fun labelSizes(large: Boolean) = if(large) mapOf("n1" to (84f to 48f), "n2" to (100f to 48f),
        "theta1" to (112f to 48f), "reflected" to (112f to 48f), "theta2" to (156f to 48f))
        else mapOf("n1" to (48f to 48f), "n2" to (58f to 48f), "theta1" to (64f to 48f),
            "reflected" to (64f to 48f), "theta2" to (82f to 48f))

    @Test fun measuredAnnotationRectanglesAreNeverCrossedByRaysAt45And60Degrees() {
        for(large in listOf(false, true)) for(a in listOf(45.0, 60.0)) {
            val b = Math.toDegrees(asin(sin(Math.toRadians(a)) / 1.5))
            val g = SnellGeometry.create(360f, 366f, a, b, cornerControl = 56f)
            val labels = g.placeAnnotations(labelSizes(large), 8f, controlSize = 48f)
            labels.forEach { (key, rectangle) ->
                g.rays.forEach { ray -> assertFalse("$large $a $key $rectangle", segmentIntersectsRectangle(ray.from, ray.to, rectangle)) }
                labels.filterKeys { it != key }.values.forEach { assertFalse("$large $a $key", rectangle.overlaps(it)) }
            }
            val control = FigureRectangle(312f, 0f, 48f, 48f)
            g.rays.forEach { assertFalse(segmentIntersectsRectangle(it.from, it.to, control)) }
            assertEquals(360f - g.incident!!.from.x, g.reflected!!.to.x, 1e-4f)
        }
    }

    @Test fun openingTheIncidentEditorMovesOtherAnnotationsOutOfItsWay() {
        for(large in listOf(false, true)) {
            val initial = SnellGeometry.create(360f, 366f, 45.0, 28.125505702, cornerControl = 56f)
            val anchor = initial.placeAnnotations(labelSizes(large), 8f, controlSize = 48f).getValue("theta1").center
            val width = if(large) 312f else 208f; val height = if(large) 72f else 56f
            val editor = anchoredEditorRectangle(360f, 366f, anchor, width, height, 12f)
            for(a in listOf(45.0, 60.0)) {
                val g = SnellGeometry.create(360f, 366f, a, Math.toDegrees(asin(sin(Math.toRadians(a)) / 1.5)), cornerControl = 56f)
                val labels = g.placeAnnotations(labelSizes(large) - "theta1", 8f, editor, 48f)
                labels.forEach { (key, rectangle) -> assertFalse("$large $a $key $rectangle editor $editor", rectangle.overlaps(editor)) }
            }
        }
    }

    @Test fun transmittedAnnotationStaysNearItsPhysicalArcInLandscapeWithLargeText() {
        for(frame in listOf(360f to 366f, 840f to 400f)) for(a in listOf(45.0, 60.0)) {
            val g = SnellGeometry.create(frame.first, frame.second, a, Math.toDegrees(asin(sin(Math.toRadians(a)) / 1.5)), cornerControl = 56f)
            val labels = g.placeAnnotations(labelSizes(true), 8f, controlSize = 48f)
            val label = labels.getValue("theta2"); val arc = g.arcs.first { it.input == 3 }.point()
            val dx = max(0f, abs(label.center.x - arc.x) - label.width / 2)
            val dy = max(0f, abs(label.center.y - arc.y) - label.height / 2)
            assertTrue("$frame $a label $label arc $arc", hypot(dx, dy) < 48f)
            g.rays.forEach { assertFalse(segmentIntersectsRectangle(it.from, it.to, label)) }
            labels.filterKeys { it != "theta2" }.values.forEach { assertFalse(label.overlaps(it)) }
        }
    }
}
