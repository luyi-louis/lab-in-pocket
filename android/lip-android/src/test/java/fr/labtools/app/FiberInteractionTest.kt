package fr.labtools.app

import fr.labtools.app.core.*
import fr.labtools.app.tools.fiber.FiberMath
import fr.labtools.app.ui.LinkedInputs
import org.junit.Assert.*
import org.junit.Test

class FiberInteractionTest {
    private var roundTrip = false
    private fun state() = LinkedInputs(listOf("L", "t", "n_{g}"),
        listOf(lengthUnits, timeUnits, listOf(MeasureUnit("1", 1.0))), listOf(null, null, 1.468)) { target, v ->
        when(target) {
            0 -> FiberMath.lengthMetres(v[1], v[2], roundTrip)
            1 -> FiberMath.transitSeconds(v[0], v[2], roundTrip)
            else -> FiberMath.groupIndex(v[0], v[1], roundTrip)
        }
    }

    @Test fun tripChangeImmediatelyDoublesTimeWhilePreservingPhysicalLength() {
        val s = state(); s.edit(0, "299.792458")
        assertEquals(1.468e-6, s.values[1]!!, 1e-18)
        roundTrip = true; s.recalculate()
        assertEquals(2.936e-6, s.values[1]!!, 1e-18)
        assertEquals(299.792458, s.values[0]!!, 0.0)
        roundTrip = false; s.recalculate()
        assertEquals(1.468e-6, s.values[1]!!, 1e-18)
    }

    @Test fun lastTwoInputsDetermineIndexThenLengthInBothDirections() {
        val s = state(); roundTrip = true
        s.edit(0, "299.792458"); s.edit(1, "3000")
        assertEquals(1.5, s.values[2]!!, 1e-12)
        s.edit(2, "1.468")
        assertEquals(3e-6 / 1.468 * LIGHT_SPEED / 2, s.values[0]!!, 1e-10)
        // Named units, the same two the positions 3 and 2 used to designate: the
        // display changes, the canonical quantity is not re-read from rounded text.
        s.unit(0, "km"); s.unit(1, "µs")
        assertEquals("km", s.unitAt(0).symbol); assertEquals("µs", s.unitAt(1).symbol)
        assertEquals(3e-6, s.values[1]!!, 1e-18)
        // A unit that is not in the menu leaves both the choice and the quantity alone.
        s.unit(0, "cm"); s.unit(0, 9)
        assertEquals("km", s.unitAt(0).symbol)
        assertEquals(3e-6, s.values[1]!!, 1e-18)
    }

    @Test fun emptyStateHasNoInventedMeasurementAndInvalidInputClearsResult() {
        val s = state(); s.recalculate()
        assertNull(s.values[0]); assertNull(s.values[1]); assertEquals(1.468, s.values[2]!!, 0.0)
        s.edit(0, "0"); assertEquals(0.0, s.values[1]!!, 0.0)
        s.edit(0, "-1"); assertNull(s.values[1]); assertNotNull(s.error)
        s.edit(0, ""); assertNull(s.values[0]); assertNull(s.values[1])
        s.edit(0, "1"); assertNull(s.error); assertNotNull(s.values[1])
    }
}
