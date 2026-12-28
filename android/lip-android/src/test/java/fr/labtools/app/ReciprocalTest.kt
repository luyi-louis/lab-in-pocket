package fr.labtools.app

import androidx.compose.runtime.saveable.SaverScope
import org.junit.Assert.*
import org.junit.Test
import fr.labtools.app.core.*
import fr.labtools.app.ui.LinkedInputs
import fr.labtools.app.ui.QuantityOrigin
import fr.labtools.app.ui.linkedInputsSaver
import kotlin.math.abs
import fr.labtools.app.tools.fiber.FiberMath
import fr.labtools.app.tools.snell.SnellMath
import fr.labtools.app.tools.power.PowerMath

class ReciprocalTest {
    @Test fun groupIndexFromMeasuredTimeAndLength() {
        assertEquals(1.5, FiberMath.groupIndex(299.792458, 1.5e-6), 1e-12)
        assertEquals(1.5, FiberMath.groupIndex(299.792458, 3e-6, true), 1e-12)
    }
    @Test(expected = IllegalArgumentException::class) fun zeroLengthDoesNotDetermineIndex() {
        FiberMath.groupIndex(0.0, 0.0)
    }
    @Test fun snellAllDirections() {
        val values = listOf(1.0, 2.0, 90.0, 30.0)
        values.indices.forEach { assertEquals(values[it], SnellMath.solve(it, values), 1e-6) }
    }
    @Test(expected = IllegalArgumentException::class) fun normalIncidenceDoesNotDetermineIndex() {
        SnellMath.solve(0, listOf(1.0, 1.5, 0.0, 0.0))
    }
    private fun snellState() = LinkedInputs(listOf("n1", "n2", "a", "b"),
        List(4) { listOf(MeasureUnit("1", 1.0)) }, listOf(1.0, 1.5, 45.0, null), SnellMath::solve).apply {
        restrictCalculationTo(2, 3)
        recalculate(2)
    }
    @Test fun snellAngleEditsPreserveIndicesAndReverseTheOtherAngle() {
        val s = snellState()
        s.edit(2, "60")
        assertEquals(35.264389682754654, s.values[3]!!, 1e-10)
        assertEquals(1.0, s.values[0]!!, 0.0)
        assertEquals(1.5, s.values[1]!!, 0.0)
        s.edit(3, "35.264389682754654")
        assertEquals(60.0, s.values[2]!!, 1e-10)
        assertEquals(1.0, s.values[0]!!, 0.0)
        assertEquals(1.5, s.values[1]!!, 0.0)
        assertEquals(2, s.calculated)
    }
    @Test fun snellIndexEditsKeepTheLastEnteredAngle() {
        val s = snellState()
        s.edit(2, "60")
        s.edit(1, "2")
        assertEquals(60.0, s.values[2]!!, 0.0)
        assertEquals(25.65890627325528, s.values[3]!!, 1e-10)
        s.edit(3, "30")
        s.edit(1, "1.5")
        assertEquals(30.0, s.values[3]!!, 0.0)
        assertEquals(48.59037789072914, s.values[2]!!, 1e-10)
    }
    @Test fun snellTotalReflectionClearsTransmissionAndCanRecover() {
        val s = snellState()
        s.edit(2, "60"); s.edit(0, "1.5"); s.edit(1, "1")
        assertEquals(60.0, s.values[2]!!, 0.0)
        assertNull(s.values[3]); assertEquals("", s.text[3])
        assertTrue(s.error!!.contains("Réflexion totale"))
        s.edit(1, "1.5")
        assertNull(s.error); assertEquals(60.0, s.values[3]!!, 1e-10)
    }
    @Test fun snellAngleBoundsAndErasureNeverInventTheOtherAngle() {
        val s = snellState()
        s.edit(2, "90"); assertEquals(41.810314895778596, s.values[3]!!, 1e-10)
        s.edit(2, "0"); assertEquals(0.0, s.values[3]!!, 0.0)
        s.edit(2, "-1"); assertNotNull(s.error); assertNull(s.values[3])
        s.edit(2, "91"); assertNotNull(s.error); assertNull(s.values[3])
        s.edit(2, ""); assertNull(s.values[2]); assertNull(s.values[3])
        assertEquals(1.0, s.values[0]!!, 0.0); assertEquals(1.5, s.values[1]!!, 0.0)
        s.edit(3, "0"); assertEquals(0.0, s.values[2]!!, 0.0)
    }
    @Test fun snellImpossibleInverseIsNotReportedAsForwardTotalReflection() {
        val s = snellState(); s.edit(3, "60")
        assertNull(s.values[2]); assertEquals(60.0, s.values[3]!!, 0.0)
        assertTrue(s.error!!.contains("angle incident"))
        assertFalse(s.error!!.contains("Réflexion totale"))
        s.edit(3, "35.264389682754654")
        assertNull(s.error); assertEquals(60.0, s.values[2]!!, 1e-10)
    }
    private fun state() = LinkedInputs(listOf("L", "t", "n"), listOf(lengthUnits, timeUnits, listOf(MeasureUnit("1", 1.0))),
        listOf(null, null, 1.468)) { target, v -> when(target) {
            0 -> FiberMath.lengthMetres(v[1], v[2])
            1 -> FiberMath.transitSeconds(v[0], v[2])
            else -> FiberMath.groupIndex(v[0], v[1])
        } }
    @Test fun latestInputAndOutputRecoverOtherInput() {
        val s = state()
        s.edit(0, "299.792458")
        assertEquals(1468.0, s.values[1]!! * 1e9, 1e-9)
        s.edit(1, "1500")
        assertEquals(1.5, s.values[2]!!, 1e-12)
        assertEquals(299.792458, s.values[0]!!, 0.0)
        assertEquals("1500", s.text[1])
    }
    @Test fun unitChangeDoesNotFeedRoundedTextBack() {
        val s = state()
        s.edit(0, "123.123456789123")
        val before = s.values[0]!!
        repeat(10) { s.unit(0, "km"); s.unit(0, "m") }
        assertEquals(before, s.values[0]!!, 0.0)
        // And ten round trips leave the characters he typed exactly where he typed them:
        // under the metre he chose they still render this length, so they are his —
        // own(), on the page, which 0.12.3 brought over. The kilometre is another
        // rendering of the same length, and there he reads four digits.
        assertEquals("123.123456789123", s.text[0])
        s.unit(0, "km")
        assertEquals("0.1231", s.text[0])
        s.edit(0, s.text[0])
        assertEquals(before, s.values[0]!!, 0.0)
        // A unit that has NOT moved rewrites nothing at all: re-picking the metre from
        // the menu leaves his decimal comma, and his characters, exactly where they are.
        val comma = state()
        comma.edit(0, "2,5")
        repeat(3) { comma.unit(0, "m") }
        assertEquals("2,5", comma.text[0])
        assertEquals(2.5, comma.values[0]!!, 0.0)
    }

    /** DEFECT A, NATIVE HALF, on the state that carries most of the tools. The three
     * rules of the 22 November, exercised over 90 lengths spread across nine decades:
     *
     * 1. four significant digits for what the user READS — pinned by the last assertion,
     *    which measures what a re-parse of that reading WOULD cost (4,998e-4 at worst,
     *    the figure of android/build/agent-probes/2026-11-22_native-engine-path-error.txt);
     * 2. precision intact for every value that goes back to the solver — the two
     *    exact comparisons, which fail on the first length of the sweep if anybody
     *    rewires a rounded spelling onto the path of an editable field;
     * 3. what the user typed is not reformatted behind his back — his entry survives a
     *    neighbouring edit, a touch of his own field, and a DETOUR through another unit:
     *    under the kilometre he reads four digits, and back under the metre he typed in
     *    he finds his own characters, the quantity behind them being the one he typed,
     *    which the first comparison measures (own(), ported in 0.12.3; the round trip
     *    itself is measured by DisplayedDigitsTest).
     *
     * Both paths of the investigation of the 22 November are here: (a) a CALCULATED
     * value shown rounded and handed back, and (b) an ENTERED value rewritten by a unit
     * change and handed back. */
    @Test fun noFourDigitReadingEverBecomesTheQuantityTheSolverUses() {
        val mantissas = listOf(1.0005, 1.2345, 1.5499999999999998, 3.3333333, 5.55555,
            6.62607015, 7.0004999, 9.99949, 9.9999999, 1.234567890123)
        val sweep = (-3..5).flatMap { decade -> mantissas.map { it * Math.pow(10.0, decade.toDouble()) } }
        assertTrue("balayage trop court : ${sweep.size} valeurs", sweep.size >= 90)
        var worstTyped = 0.0; var worstCalculated = 0.0; var costOfAReparse = 0.0
        sweep.forEach { metres ->
            // (b) He types a length, edits ANOTHER field of the same tool, changes his
            // own unit twice, then touches his field without changing its text.
            val typed = state()
            typed.edit(0, editText(metres))
            typed.edit(2, "1.5")
            typed.unit(0, "km"); typed.unit(0, "m")
            assertEquals(editText(metres), typed.text[0])
            typed.edit(0, typed.text[0])
            worstTyped = maxOf(worstTyped, abs(typed.values[0]!! - metres) / metres)

            // (a) The solved transit time is READ at four digits while its exact value
            // is kept beside the text; touching that field hands the solver the exact
            // time, not the time he was shown.
            val solvedState = state()
            solvedState.edit(0, editText(metres))
            val solved = solvedState.values[1]!!
            assertEquals(QuantityOrigin.CALCULATED, solvedState.origin(1))
            val reading = parseNumber(solvedState.text[1])!! * solvedState.unitAt(1).scale
            costOfAReparse = maxOf(costOfAReparse, abs(reading - solved) / solved)
            solvedState.edit(1, solvedState.text[1])
            worstCalculated = maxOf(worstCalculated, abs(solvedState.values[1]!! - solved) / solved)
        }
        assertEquals("une saisie reformatée a perdu des chiffres", 0.0, worstTyped, 0.0)
        assertEquals("un affichage arrondi a atteint le solveur", 0.0, worstCalculated, 0.0)
        // The reading really is rounded, so the two comparisons above are not vacuous:
        // this is what re-parsing it used to cost, and what it would cost again.
        assertTrue("l’affichage ne serait plus un arrondi : $costOfAReparse", costOfAReparse > 1e-5)
    }

    /** Rule 1 in the other direction: a reading stays a reading. Changing the unit of
     * the solved field shows the user four digits, not seventeen, while the solver goes
     * on holding the exact answer. */
    @Test fun aUnitChangeOnTheSolvedFieldKeepsItAReadingOfFourDigits() {
        val s = state()
        s.edit(0, "1000")
        val solved = s.values[1]!!
        s.unit(1, "µs")
        assertEquals(QuantityOrigin.CALCULATED, s.origin(1))
        assertEquals(valueText(solved / timeScales.unit("µs").scale), s.text[1])
        assertEquals("4.897", s.text[1])
        assertNotEquals(editText(solved / timeScales.unit("µs").scale), s.text[1])
        assertEquals(solved, s.values[1]!!, 0.0)
    }
    @Test fun proposedEnteredAndCalculatedValuesRemainDistinct() {
        val s = state()
        assertEquals(QuantityOrigin.DEFAULT, s.origin(2))
        s.unit(2, "1")
        assertEquals(QuantityOrigin.DEFAULT, s.origin(2))
        s.edit(0, "10")
        assertEquals(QuantityOrigin.INPUT, s.origin(0))
        assertEquals(QuantityOrigin.CALCULATED, s.origin(1))
        assertEquals(QuantityOrigin.DEFAULT, s.origin(2))
        s.edit(2, "1.468")
        assertEquals(QuantityOrigin.INPUT, s.origin(2))
        assertEquals(s.values[0], s.entry(0).canonicalValue)
    }
    @Test fun invalidAndEmptyInputClearDerivedOutput() {
        val s = state(); s.edit(0, "10"); assertNotNull(s.values[1])
        s.edit(0, "1e"); assertNull(s.values[1]); assertEquals("", s.text[1])
        s.edit(0, ""); assertNull(s.values[1])
    }
    @Test fun reciprocalPowerRetainsNegativeDbmAndZeroLimit() {
        val s = LinkedInputs(listOf("mW", "dBm"), List(2) { listOf(MeasureUnit("1", 1.0)) }, listOf(null, null)) { target, v ->
            if(target == 0) PowerMath.toMilliwatts(v[1]) else PowerMath.toDbm(v[0])
        }
        s.edit(1, "-10"); assertEquals(.1, s.values[0]!!, 1e-12)
        s.edit(0, "0"); assertEquals(Double.NEGATIVE_INFINITY, s.values[1]!!, 0.0)
    }

    // --- The display unit is remembered by symbol, across a rotation ---
    private val labels = listOf("L", "t", "n")
    private val menus = listOf(lengthUnits, timeUnits, listOf(MeasureUnit("1", 1.0)))
    private val defaults = listOf<Double?>(null, null, 1.468)
    private val fibre: (Int, List<Double>) -> Double = { target, v -> when(target) {
        0 -> FiberMath.lengthMetres(v[1], v[2])
        1 -> FiberMath.transitSeconds(v[0], v[2])
        else -> FiberMath.groupIndex(v[0], v[1])
    } }
    private fun saved(state: LinkedInputs): List<String> {
        val saver = linkedInputsSaver(labels, menus, defaults) { fibre }
        @Suppress("UNCHECKED_CAST")
        return with(SaverScope { true }) { with(saver) { save(state) } } as List<String>
    }
    private fun restored(bundle: List<String>): LinkedInputs =
        linkedInputsSaver(labels, menus, defaults) { fibre }.restore(bundle)!!
    /** The invariant a rotation must never break: the number shown, read in the unit
     * shown next to it, is the canonical quantity the engine holds. */
    private fun assertTextMatchesItsUnit(state: LinkedInputs) {
        state.labels.indices.forEach { i ->
            val canonical = state.values[i] ?: return@forEach
            val shown = parseNumber(state.text[i])
            assertNotNull("quantité $i : « ${state.text[i]} » illisible", shown)
            assertEquals("quantité $i", canonical, shown!! * state.unitAt(i).scale,
                maxOf(abs(canonical) * 1e-3, 1e-18))
        }
    }

    @Test fun aRotationKeepsTheChosenUnitAndTheTextExactlyAsTyped() {
        val before = LinkedInputs(labels, menus, defaults, fibre)
        before.unit(0, "km"); before.edit(0, "2,5")
        val after = restored(saved(before))
        assertEquals("km", after.unitAt(0).symbol)
        assertEquals("2,5", after.text[0])
        assertEquals(2500.0, after.values[0]!!, 1e-9)
        assertEquals(before.values[1]!!, after.values[1]!!, 0.0)
        assertEquals(before.calculated, after.calculated)
        assertTextMatchesItsUnit(after)
    }

    @Test fun aBundleThatHeldUnitPositionsStillRestoresUnderTheRightUnit() {
        // Written before the display unit became a symbol: 200 cm of fibre, the
        // position 1 of the menu of that version (m, cm, mm, km).
        val legacy = listOf("2,0", "1",
            "2.0", "200", "1",
            "9.793470489021299E-9", "9,793470", "0",
            "1.468", "1,468", "0",
            "false,false,true")
        val after = restored(legacy)
        assertEquals(2.0, after.values[0]!!, 0.0)
        assertEquals("km", after.unitAt(0).symbol)
        assertEquals("ns", after.unitAt(1).symbol)
        assertEquals("1", after.unitAt(2).symbol)
        assertEquals(1, after.calculated)
        assertEquals(QuantityOrigin.DEFAULT, after.origin(2))
        // The position no longer designates centimetres, so the text follows the unit.
        assertTextMatchesItsUnit(after)
    }

    @Test fun aRememberedUnitThatLeftTheMenuFallsBackToTheDefault() {
        val legacy = listOf("2", "-1",
            "2.0", "200", "cm",
            "", "", "fs",
            "1.468", "1,468", "1",
            "false,false,true")
        val after = restored(legacy)
        assertEquals("m", after.unitAt(0).symbol)
        assertEquals("ns", after.unitAt(1).symbol)
        assertEquals("1", after.unitAt(2).symbol)
        assertEquals(2.0, after.values[0]!!, 0.0)
        assertTextMatchesItsUnit(after)
    }

    @Test fun anOutOfRangePositionOrSymbolNeverThrows() {
        val state = LinkedInputs(labels, menus, defaults, fibre)
        state.edit(0, "10")
        val canonical = state.values[0]!!
        listOf(-1, 7, 99).forEach { state.unit(0, it) }
        listOf("", "mm", "parsec").forEach { state.unit(0, it) }
        state.unit(9, "km"); state.unit(9, 0)
        assertEquals("m", state.unitAt(0).symbol)
        assertEquals(canonical, state.values[0]!!, 0.0)
        // The default's own row, which is no longer row 0: the menu runs from the
        // largest unit down since 22 November, so metres sit below kilometres.
        assertEquals(menus[0].indexOfFirst { it.symbol == "m" }, state.selectedIndex(0))
        assertEquals(1, state.selectedIndex(0))
        // A quantity that does not exist answers with the dimensionless fallback menu.
        assertEquals("1", state.unitAt(-1).symbol)
        assertEquals("1", state.unitAt(42).symbol)
        assertEquals(0, state.selectedIndex(42))
    }
}
