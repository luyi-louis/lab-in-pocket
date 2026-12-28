package fr.labtools.app

import androidx.compose.runtime.saveable.SaverScope
import fr.labtools.app.core.editText
import fr.labtools.app.core.parseNumber
import fr.labtools.app.core.valueText
import fr.labtools.app.tools.power.*
import org.junit.Assert.*
import org.junit.Test
import kotlin.math.abs

class PowerDisplayTest {
    @Test fun everyLinearUnitAndDbmRepresentTheSamePower() {
        val examples = mapOf(PowerDisplayUnit.KILOWATT to 1e-6, PowerDisplayUnit.WATT to .001, PowerDisplayUnit.MILLIWATT to 1.0,
            PowerDisplayUnit.MICROWATT to 1000.0, PowerDisplayUnit.NANOWATT to 1e6, PowerDisplayUnit.PICOWATT to 1e9, PowerDisplayUnit.DBM to 0.0)
        examples.forEach { (unit, value) ->
            assertEquals(1.0, unit.toMilliwatts(value), 1e-12)
            assertEquals(value, unit.fromMilliwatts(1.0), kotlin.math.max(1e-12, value * 1e-14))
        }
    }

    @Test fun bothFieldsAcceptNegativeDbmAndReverseTheConversion() {
        val s = PowerConverterState()
        s.edit(1, "-10")
        // A field is editable, so it is written with the machine-readable spelling:
        // a decimal POINT, which parseNumber and the web fields both read back.
        assertEquals(.1, s.milliwatts!!, 1e-12); assertEquals("0.1", s.text(0))
        s.unit(0, PowerDisplayUnit.DBM); s.unit(1, PowerDisplayUnit.MICROWATT)
        s.edit(0, "-30")
        assertEquals(.001, s.milliwatts!!, 1e-12); assertEquals("1", s.text(1))
        s.edit(1, "1000")
        assertEquals(1.0, s.milliwatts!!, 1e-12); assertEquals("0", s.text(0))
    }

    @Test fun menuChangesNeverFeedRoundedTextBackIntoCanonicalPower() {
        val s = PowerConverterState(); s.edit(0, "1.2345678912345")
        val before = s.milliwatts!!
        repeat(10) { PowerDisplayUnit.entries.forEach { unit -> s.unit(0, unit); s.unit(1, unit) } }
        assertEquals(before, s.milliwatts!!, 0.0)
        // And the text of the edited side is a READING of four digits under every unit
        // BUT THE ONE HE TYPED IN: a power he typed to thirteen decimals reads 0,001235
        // in watts, while the converter goes on holding all thirteen — which is what
        // touching the field again proves — and reads his own thirteen decimals again
        // the moment the menu comes back to the milliwatt (own(), ported in 0.12.3).
        s.unit(0, PowerDisplayUnit.MILLIWATT)
        assertEquals("1.2345678912345", s.text(0))
        s.unit(0, PowerDisplayUnit.WATT)
        assertEquals("0.001235", s.text(0))
        s.edit(0, s.text(0))
        assertEquals(before, s.milliwatts!!, 0.0)
        // A unit that has NOT moved rewrites nothing at all: re-picking the unit in
        // effect leaves his decimal comma, and his characters, exactly where they are.
        val comma = PowerConverterState(); comma.edit(0, "2,5")
        repeat(3) { comma.unit(0, PowerDisplayUnit.MILLIWATT) }
        assertEquals("2,5", comma.text(0))
        assertEquals(2.5, comma.milliwatts!!, 0.0)
    }

    /** DEFECT A, NATIVE HALF, and the worst case of the whole application: on a field
     * set to dBm the four digits are four digits OF DECIBELS, so a tenth of a decibel
     * swallowed by the rounding is 2,3 % of power. Measured over the ordinary range of a
     * bench, −40 to +60 dBm: re-parsing that readout cost up to 1,13e-3 of relative
     * error IN POWER, against 4,998e-4 for a linear field — twice the worst linear case
     * (android/build/agent-probes/2026-11-22_native-engine-path-error.txt). Neither
     * contre-lecteur reported this path, because the rounding there bears on decibels
     * and not on the power. */
    @Test fun aDbmReadoutNeverBecomesThePowerTheConverterHolds() {
        val mantissas = listOf(1.0005, 1.2345, 1.5499999999999998, 3.3333333, 5.55555,
            6.62607015, 7.0004999, 9.99949, 9.9999999, 1.234567890123)
        val sweep = (-4..6).flatMap { decade -> mantissas.map { it * Math.pow(10.0, decade.toDouble()) } }
        assertTrue("balayage trop court : ${sweep.size} valeurs", sweep.size >= 100)
        var worstKept = 0.0; var costOfAReparse = 0.0
        sweep.forEach { milliwatts ->
            // The other side is read in dBm, at four digits...
            val s = PowerConverterState()
            s.edit(0, editText(milliwatts))
            val exact = s.milliwatts!!
            assertEquals(PowerDisplayUnit.DBM, s.selected[1])
            val readout = s.text(1)
            val reparsed = PowerDisplayUnit.DBM.toMilliwatts(parseNumber(readout)!!)
            costOfAReparse = maxOf(costOfAReparse, abs(reparsed - exact) / exact)
            // ... and handing that readout back unchanged leaves the power untouched.
            s.edit(1, readout)
            worstKept = maxOf(worstKept, abs(s.milliwatts!! - exact) / exact)

            // His own entry, rewritten in dBm by the menu, is a reading of four
            // DECIBELS, and touching it afterwards still hands back the power he typed:
            // the exact power stays beside the text, so the rounding never descends.
            val own = PowerConverterState()
            own.edit(0, editText(milliwatts))
            own.unit(0, PowerDisplayUnit.DBM)
            assertEquals(valueText(PowerMath.toDbm(exact)), own.text(0))
            own.edit(0, own.text(0))
            assertEquals(exact, own.milliwatts!!, 0.0)
        }
        assertEquals("un relevé dBm arrondi a atteint le convertisseur", 0.0, worstKept, 0.0)
        // The readout really is rounded, so the comparison above is not vacuous: this is
        // what re-parsing it used to cost, in POWER.
        assertTrue("le relevé dBm ne serait plus un arrondi : $costOfAReparse", costOfAReparse > 1e-4)
    }

    @Test fun zeroIsPreservedWhileItsDbmReadoutIsAnExplicitLimit() {
        val s = PowerConverterState(); s.edit(0, "0")
        assertEquals("−∞", s.text(1)); assertNull(s.error)
        s.unit(0, PowerDisplayUnit.DBM); assertEquals("−∞", s.text(0))
        s.unit(0, PowerDisplayUnit.WATT); assertEquals("0", s.text(0))
        assertEquals(0.0, s.milliwatts!!, 0.0)
        s.edit(1, "−∞"); assertEquals(0.0, s.milliwatts!!, 0.0); assertEquals("0", s.text(0))
        s.unit(1, PowerDisplayUnit.MILLIWATT); assertEquals("0", s.text(1))
        s.edit(0, "−∞"); assertNull(s.milliwatts); assertNotNull(s.error)
        s.edit(1, "+∞"); assertNull(s.milliwatts); assertNotNull(s.error)
    }

    @Test fun invalidAndOutOfRangeInputsClearTheDerivedSideAndRecover() {
        val s = PowerConverterState(); s.edit(0, "-1")
        assertNotNull(s.error); assertNull(s.milliwatts)
        s.unit(0, PowerDisplayUnit.DBM)
        assertNull(s.error); assertEquals(Math.pow(10.0, -.1), s.milliwatts!!, 1e-12)
        for(raw in listOf("4000", "-4000")) {
            s.edit(0, raw); assertNull(s.milliwatts); assertNotNull(s.error); assertEquals("", s.text(1))
        }
        s.edit(0, "0"); assertEquals(1.0, s.milliwatts!!, 0.0); assertNull(s.error)
        for(raw in listOf("", "1e", "NaN")) { s.edit(0, raw); assertNull(s.milliwatts); assertEquals("", s.text(1)) }
    }

    @Test fun linearUnderflowAndOverflowCannotInventZeroOrInfinity() {
        for((unit, input) in listOf(PowerDisplayUnit.WATT to 1e308, PowerDisplayUnit.NANOWATT to Double.MIN_VALUE)) {
            try { unit.toMilliwatts(input); fail("must reject $unit $input") }
            catch(_: IllegalArgumentException) { }
        }
    }

    @Test fun anUnrepresentableDisplayDoesNotLoseTheStoredPower() {
        val s = PowerConverterState(); s.edit(0, "1e300")
        val before = s.milliwatts!!
        s.unit(0, PowerDisplayUnit.PICOWATT)
        assertNotNull(s.error); assertEquals(before, s.milliwatts!!, 0.0)
        s.unit(0, PowerDisplayUnit.WATT)
        assertNull(s.error); assertEquals(before, s.milliwatts!!, 0.0)
        assertTrue(s.text(0).isNotBlank())
    }

    @Test fun theOfferedMenusDropNanowattAndPicowattWhileKeepingDbmEverywhere() {
        // SHOWN FROM THE LARGEST UNIT DOWN since ℓouis's ticket of 22 November, dBm last
        // because a logarithmic level has no magnitude to sort by. These menus carry no
        // default — each screen names the unit it opens on, and PowerConverterState
        // opens on mW and dBm — so sorting them moved nothing but their order.
        assertEquals(listOf("kW", "W", "mW", "dBm"), PowerDisplayUnit.averageMenu.map { it.symbol })
        assertEquals(listOf("W", "mW", "µW", "dBm"), PowerDisplayUnit.measuredLevelMenu.map { it.symbol })
        assertEquals(listOf("kW", "W", "mW", "µW", "dBm"), PowerDisplayUnit.converterMenu.map { it.symbol })
        assertEquals(listOf(PowerDisplayUnit.MILLIWATT, PowerDisplayUnit.DBM), PowerConverterState().selected)
        listOf(PowerDisplayUnit.averageMenu, PowerDisplayUnit.measuredLevelMenu, PowerDisplayUnit.converterMenu)
            .forEach { menu ->
                assertTrue(PowerDisplayUnit.DBM in menu)
                assertFalse(PowerDisplayUnit.NANOWATT in menu)
                assertFalse(PowerDisplayUnit.PICOWATT in menu)
            }
        // µW is the floor of a measured level, not an average or peak power.
        assertFalse(PowerDisplayUnit.MICROWATT in PowerDisplayUnit.averageMenu)
        assertTrue(PowerDisplayUnit.MICROWATT in PowerDisplayUnit.measuredLevelMenu)
    }

    @Test fun aUnitRetiredFromTheMenusStaysDeclaredAndExact() {
        assertEquals(7, PowerDisplayUnit.entries.size)
        assertEquals(PowerDisplayUnit.NANOWATT, PowerDisplayUnit.valueOf("NANOWATT"))
        assertEquals(PowerDisplayUnit.PICOWATT, PowerDisplayUnit.valueOf("PICOWATT"))
        assertEquals(1e-3, PowerDisplayUnit.NANOWATT.toMilliwatts(1000.0), 0.0)
        assertEquals(1e9, PowerDisplayUnit.PICOWATT.fromMilliwatts(1.0), 1.0)
    }

    @Test fun aRotationRestoresTheUnitByNameEvenWhenItLeftTheMenu() {
        val before = PowerConverterState()
        before.unit(0, PowerDisplayUnit.PICOWATT)
        before.edit(0, "5000")
        val saver = PowerConverterState.Saver
        val bundle = with(SaverScope { true }) { with(saver) { save(before) } }!!
        val after = saver.restore(bundle)!!
        assertEquals(PowerDisplayUnit.PICOWATT, after.selected[0])
        assertEquals(before.milliwatts!!, after.milliwatts!!, 0.0)
        assertEquals(before.source, after.source)
        assertEquals(before.raw, after.raw)
    }

    /** The behaviour the 22 November review flagged as unpinned, and which is wanted:
     * the screen offers the declared menu PLUS the unit in effect when that unit has
     * left the menu, so a quantity the user has not touched is never requalified. The
     * retired unit comes last, is offered only to the field that already holds it, and
     * disappears from the menu as soon as the user chooses another unit. */
    @Test fun aUnitInEffectOutsideTheMenuStaysOfferedWithoutRequalifyingTheQuantity() {
        val declared = PowerDisplayUnit.converterMenu
        // Unchanged for a unit the menu declares: no entry is added, none moves.
        PowerDisplayUnit.converterMenu.forEach { assertEquals(declared, PowerDisplayUnit.offered(declared, it)) }
        // pW left the menus; a field that holds it still gets it, AT ITS PLACE IN THE
        // ORDER rather than tacked on at the end: since 22 November the menu is sorted,
        // so the smallest linear unit belongs below the others and above dBm. What
        // matters is unchanged — the unit in effect is always offered, and the quantity
        // is never requalified.
        val restored = PowerDisplayUnit.offered(declared, PowerDisplayUnit.PICOWATT)
        assertEquals(listOf("kW", "W", "mW", "µW", "pW", "dBm"), restored.map { it.symbol })
        assertTrue(PowerDisplayUnit.PICOWATT in restored)
        assertEquals(declared.size + 1, restored.size)
        assertEquals(declared.toSet() + PowerDisplayUnit.PICOWATT, restored.toSet())
        assertEquals(PowerDisplayUnit.DBM, restored.last())
        // And the other field, which holds a declared unit, is not offered pW.
        assertFalse(PowerDisplayUnit.PICOWATT in PowerDisplayUnit.offered(declared, PowerDisplayUnit.MILLIWATT))

        // End to end: 5000 pW saved and restored stays 5000 pW, shown in pW and still
        // selectable in the menu the screen builds for that field.
        val before = PowerConverterState()
        before.unit(0, PowerDisplayUnit.PICOWATT); before.edit(0, "5000")
        val after = PowerConverterState.Saver.restore(
            with(SaverScope { true }) { with(PowerConverterState.Saver) { save(before) } }!!)!!
        val offered = PowerDisplayUnit.offered(declared, after.selected[0])
        assertTrue(PowerDisplayUnit.PICOWATT in offered)
        // pW now sits at its place in the sorted menu — below µW, above dBm — rather
        // than last. What this line really guards is that the restored unit is OFFERED,
        // so it is said that way instead of by a position the sort owns.
        assertTrue(after.selected[0] in offered)
        assertEquals(PowerDisplayUnit.PICOWATT, after.selected[0])
        assertEquals("5000", after.text(0))
        assertEquals(5e-6, after.milliwatts!!, 0.0)
        // Choosing a declared unit converts the quantity once and retires pW from the menu.
        after.unit(0, PowerDisplayUnit.MICROWATT)
        assertEquals(5e-6, after.milliwatts!!, 0.0)
        assertEquals("0.005", after.text(0))
        assertEquals(declared, PowerDisplayUnit.offered(declared, after.selected[0]))
    }
}
