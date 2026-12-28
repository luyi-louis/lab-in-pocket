package fr.labtools.app

import androidx.compose.runtime.saveable.SaverScope
import fr.labtools.app.core.*
import fr.labtools.app.tools.attenuation.AttenuationConverterState
import fr.labtools.app.tools.attenuation.AttenuationMath
import fr.labtools.app.tools.wavelength.WavelengthConverterState
import fr.labtools.app.tools.wavelength.WavelengthMath
import fr.labtools.app.ui.QuantityOrigin
import org.junit.Assert.*
import org.junit.Test
import kotlin.math.abs

/** DEFECT A, NATIVE HALF, on the two converters whose state used to live inside their
 * screen — where no test could reach it. The three rules of the 22 November:
 *
 * 1. four significant digits for what the user READS;
 * 2. precision intact for every value that goes back to the engine;
 * 3. what the user typed is not reformatted behind his back.
 *
 * Each sweep measures, beside the exact comparison, what re-parsing the reading WOULD
 * cost, so the comparison can never pass for want of anything to compare. */
class ConverterEntryTest {
    private fun <T : Any> saved(saver: androidx.compose.runtime.saveable.Saver<T, Any>, state: T): List<String> {
        @Suppress("UNCHECKED_CAST")
        return with(SaverScope { true }) { with(saver) { save(state) } } as List<String>
    }

    // --- λ₀ / ν / E ---------------------------------------------------------------

    private val mantissas = listOf(1.0005, 1.2345, 1.5499999999999998, 3.3333333, 5.55555,
        6.62607015, 7.0004999, 9.99949, 9.9999999, 1.234567890123)

    @Test fun noPhotonReadingEverBecomesTheQuantityTheConversionUses() {
        // Wavelengths from 1 pm to 100 µm, nine decades either side of the fibre window.
        val sweep = (-12..-4).flatMap { decade -> mantissas.map { it * Math.pow(10.0, decade.toDouble()) } }
        assertTrue("balayage trop court : ${sweep.size} valeurs", sweep.size >= 90)
        var worstKept = 0.0; var worstTyped = 0.0; var costOfAReparse = 0.0
        sweep.forEach { metres ->
            val s = WavelengthConverterState()
            // He types a wavelength in metres: nm is the default unit, so pick the metre.
            s.unit(0, s.menus[0].indexOfFirst { it.symbol == "µm" })
            s.edit(0, editText(metres / 1e-6))
            val exact = s.canonical!!
            assertEquals(QuantityOrigin.CALCULATED, s.origin(1))

            // (a) The frequency is READ at four digits; handing that reading back
            // unchanged hands the conversion the exact frequency, not the rounded one.
            val reading = parseNumber(s.text(1))!! * s.unitAt(1).scale
            val exactFrequency = s.values!![1]
            costOfAReparse = maxOf(costOfAReparse, abs(reading - exactFrequency) / exactFrequency)
            s.edit(1, s.text(1))
            worstKept = maxOf(worstKept, abs(s.canonical!! - exactFrequency) / exactFrequency)

            // (b) A unit change makes his entry this layer's text again, so he reads
            // four digits — and the quantity behind them is still the one he typed.
            val own = WavelengthConverterState()
            own.unit(0, own.menus[0].indexOfFirst { it.symbol == "µm" })
            own.edit(0, editText(metres / 1e-6))
            own.unit(0, own.menus[0].indexOfFirst { it.symbol == "nm" })
            assertEquals(valueText(own.canonical!! / 1e-9), own.raw)
            own.edit(0, own.text(0))
            worstTyped = maxOf(worstTyped, abs(own.canonical!! - exact) / exact)
        }
        assertEquals("un relevé arrondi a atteint la conversion", 0.0, worstKept, 0.0)
        assertEquals("une saisie reformatée a perdu des chiffres", 0.0, worstTyped, 0.0)
        assertTrue("le relevé ne serait plus un arrondi : $costOfAReparse", costOfAReparse > 1e-5)
    }

    @Test fun aPhotonUnitThatHasNotMovedRewritesNothing() {
        val s = WavelengthConverterState()
        s.edit(0, "1550,37")
        // The unit already in effect, addressed by its OWN position: since 22 November
        // the menu runs from the largest unit down, so nm is no longer row 0 — and a
        // test that said « row 0 » would from then on have been choosing µm, which is
        // exactly how this line caught the change (1550,37 came back 1.55).
        repeat(3) { s.unit(0, s.selectedIndex(0)) }
        assertEquals("1550,37", s.raw)
        assertEquals(1550.37e-9, s.canonical!!, 0.0)
        // Out-of-range positions are ignored rather than applied to a neighbour.
        s.unit(0, 9); s.unit(9, 0)
        assertEquals("nm", s.unitAt(0).symbol)
        assertEquals("1550,37", s.raw)
    }

    @Test fun aPhotonReadingKeepsItsFourDigitsWhileTheConversionStaysExact() {
        val s = WavelengthConverterState()
        s.edit(0, "1550")
        val frequency = s.values!![1]
        assertEquals("193.4", s.text(1))                 // THz, four digits, for the eye
        assertNotEquals(editText(frequency / 1e12), s.text(1))
        assertEquals(QuantityOrigin.CALCULATED, s.origin(1))
        // The conversion itself is untouched by what the field shows: the quantity is
        // the entry read in its unit, and the frequency is that quantity's own.
        assertEquals(1550 * 1e-9, s.canonical!!, 0.0)
        assertEquals(WavelengthMath.frequencyHz(s.canonical!!), frequency, 0.0)
    }

    @Test fun aPhotonRotationKeepsTheEntryTheUnitsAndTheQuantity() {
        val before = WavelengthConverterState()
        before.unit(0, before.menus[0].indexOfFirst { it.symbol == "µm" })
        before.edit(0, "1,55037")
        before.unit(2, before.menus[2].indexOfFirst { it.symbol == "meV" })
        val after = WavelengthConverterState.Saver.restore(saved(WavelengthConverterState.Saver, before))!!
        assertEquals("1,55037", after.raw)
        assertEquals(0, after.source)
        assertEquals("µm", after.unitAt(0).symbol)
        assertEquals("meV", after.unitAt(2).symbol)
        assertEquals(before.canonical!!, after.canonical!!, 0.0)
        assertEquals(before.text(1), after.text(1))
        // And the restored entry is still his: touching it changes nothing.
        after.edit(0, after.text(0))
        assertEquals(before.canonical!!, after.canonical!!, 0.0)
    }

    @Test fun anUnreadablePhotonEntryClearsTheOthersAndRecovers() {
        val s = WavelengthConverterState()
        s.edit(0, "1550"); assertNotNull(s.values)
        s.edit(0, "1e"); assertNull(s.values); assertEquals("", s.text(1)); assertNull(s.error)
        s.edit(0, "0"); assertNull(s.values); assertNotNull(s.error)
        s.edit(0, "1550"); assertNull(s.error); assertNotNull(s.values)
    }

    // --- loss / transmission / attenuation ----------------------------------------

    @Test fun noRatioReadingEverBecomesTheMeasurement() {
        // Transmissions from 1e-10 % to 100 %, i.e. 120 dB down to nothing. Spread over
        // the worst-case mantissas and NOT over a regular grid of decibels: a sweep
        // whose dB values all fall on the rounding grid measures nothing at all.
        val sweep = (-10..1).flatMap { decade -> mantissas.map { it * Math.pow(10.0, decade.toDouble()) } }
            .filter { it <= 100.0 }
        assertTrue("balayage trop court : ${sweep.size} valeurs", sweep.size >= 100)
        var costOfAReparse = 0.0; var worstKept = 0.0; var worstFollowed = 0.0
        sweep.forEach { transmitted ->
            val s = AttenuationConverterState()
            val typed = editText(transmitted)
            s.edit(1, typed)
            val db = s.quantities[2]!!
            // The decibel reading is rounded to four digits, and adopting it as the
            // measurement would replace his transmission by the one those decibels
            // imply — the same logarithmic amplification as a dBm field.
            val wouldBe = AttenuationMath.fromDb(parseNumber(s.text(2))!!).transmittedPercent
            costOfAReparse = maxOf(costOfAReparse, abs(wouldBe - transmitted) / transmitted)
            // ... and handing it back unchanged keeps the EXACT attenuation that reading
            // renders, while the field he touched does become the one the screen computes
            // from: LinkedInputs, the photon converter and labtoolsLinkedEdit on the page
            // all adopt it, and this screen used to be the only one that did not.
            s.edit(2, s.text(2))
            assertEquals(2, s.source)
            assertEquals(s.text(2), s.raw)
            worstKept = maxOf(worstKept, abs(s.quantities[2]!! - db) / db)
            // His transmission is now read FROM that attenuation, so it moves by one
            // exp(ln) round trip and by nothing else — four orders of magnitude below
            // what adopting the rounding would have cost.
            worstFollowed = maxOf(worstFollowed, abs(s.quantities[1]!! - transmitted) / transmitted)
            // A text he really changed is his measurement, as before. One digit added
            // to the reading, so the new text can never collide with it by accident.
            val changed = s.text(2) + "1"
            s.edit(2, changed)
            assertEquals(2, s.source); assertEquals(changed, s.raw)
        }
        assertEquals("un relevé en dB arrondi est devenu la mesure", 0.0, worstKept, 0.0)
        assertTrue("le relevé en dB ne serait plus un arrondi : $costOfAReparse", costOfAReparse > 1e-4)
        assertTrue("la transmission n’a pas suivi l’atténuation exacte : $worstFollowed",
            worstFollowed < 1e-12 && worstFollowed * 1e4 < costOfAReparse)
    }

    @Test fun aRatioReadingKeepsItsFourDigitsWhileTheMeasurementStaysExact() {
        val s = AttenuationConverterState()
        s.edit(1, editText(100.0 / 3.0))
        assertEquals("33.333333333333336", s.raw)
        assertEquals(100.0 / 3.0, s.quantities[1]!!, 0.0)
        assertEquals("66.67", s.text(0))                 // the loss, read at four digits
        assertEquals(QuantityOrigin.CALCULATED, s.origin(0))
        assertEquals("%", s.unit(0)); assertEquals("dB", s.unit(2))
        // Touching the loss field adopts it, with the EXACT loss its four digits render
        // — 100 − 100/3, never the 66,67 on screen, which would cost 5e-5 of the ratio.
        val loss = s.quantities[0]!!
        s.edit(0, s.text(0))
        assertEquals(0, s.source)
        assertEquals("66.67", s.raw)
        assertEquals(loss, s.quantities[0]!!, 0.0)
        assertEquals(100.0 - 100.0 / 3.0, loss, 0.0)
        // ... and his transmission is the complement of that loss, to the last bit the
        // subtraction can carry, instead of the 33,33 % the reading would have implied.
        assertEquals(100.0 / 3.0, s.quantities[1]!!, 1e-14)
        assertNotEquals(33.33, s.quantities[1]!!, 1e-3)
    }

    @Test fun aRatioRotationKeepsTheEntryAndWhichFieldItBelongsTo() {
        val before = AttenuationConverterState()
        before.edit(2, "0,2")
        val after = AttenuationConverterState.Saver.restore(saved(AttenuationConverterState.Saver, before))!!
        assertEquals(2, after.source)
        assertEquals("0,2", after.raw)
        assertEquals(before.quantities[1]!!, after.quantities[1]!!, 0.0)
        after.edit(2, after.text(2))
        assertEquals("0,2", after.raw)
    }

    @Test fun anUnreadableRatioEntryClearsTheReadingsAndRecovers() {
        val s = AttenuationConverterState()
        s.edit(0, "10"); assertNotNull(s.quantities[2])
        s.edit(0, "1e"); assertNull(s.quantities[2]); assertEquals("", s.text(2)); assertNull(s.error)
        s.edit(0, "101"); assertNull(s.quantities[2]); assertNotNull(s.error)
        s.edit(0, "100"); assertNull(s.error)
        assertEquals(Double.POSITIVE_INFINITY, s.quantities[2]!!, 0.0)
        assertEquals("+∞", s.text(2))
        // A limit is a reading too, and handing it back must not become a measurement:
        // +∞ dB is a transmission of exactly zero, which no decibel entry expresses. The
        // field he touched is adopted, as everywhere else, and waits for a number.
        s.edit(2, s.text(2))
        assertEquals(2, s.source); assertEquals("+∞", s.raw)
        assertNull(s.canonical); assertNull(s.quantities[1]); assertNull(s.error)
        s.edit(2, "120"); assertEquals(1e-10, s.quantities[1]!!, 1e-22)
    }
}
