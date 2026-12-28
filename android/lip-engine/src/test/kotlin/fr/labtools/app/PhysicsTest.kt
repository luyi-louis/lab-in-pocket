package fr.labtools.app

import fr.labtools.app.core.*
import fr.labtools.app.tools.attenuation.AttenuationMath
import fr.labtools.app.tools.fiber.FiberMath
import fr.labtools.app.tools.power.PowerMath
import fr.labtools.app.tools.snell.SnellMath
import fr.labtools.app.tools.wavelength.WavelengthMath
import org.junit.Assert.*
import org.junit.Test
import kotlin.math.abs

/** Numerical reference cases are test fixtures only; no presets enter the app. */
class PhysicsTest {
    private fun close(expected: Double, actual: Double, relative: Double = 1e-12) =
        assertEquals(expected, actual, maxOf(abs(expected) * relative, 1e-15))
    private fun rejects(block: () -> Unit) { assertThrows(IllegalArgumentException::class.java, block) }

    @Test fun decimalCommaAndScientificNotation() {
        close(1.468, parseNumber(" 1,468 ")!!)
        close(-0.001, parseNumber("−1e-3")!!)
        close(0.5, parseNumber(".5")!!)
        close(1000.0, parseNumber("1E+3")!!)
    }
    @Test fun malformedAndUnrepresentableInputsAreNotCoerced() {
        listOf("", "-", ".", "1,2.3", "1 000", "NaN", "Infinity", "∞", "0x1.0p1", "1e999", "1e-999", "1e-999999999999").forEach {
            assertNull(it, parseNumber(it))
        }
        close(0.0, parseNumber("0e-999")!!)
    }
    @Test fun formatSupportsLimitsAndSmallValues() {
        assertEquals("0", valueText(-0.0)); assertEquals("0", displayText(-0.0))
        assertEquals("−∞", valueText(Double.NEGATIVE_INFINITY))
        assertEquals("−∞", displayText(Double.NEGATIVE_INFINITY))
        assertEquals("+∞", valueText(Double.POSITIVE_INFINITY))
        assertEquals("+∞", displayText(Double.POSITIVE_INFINITY))
        // The two spellings of the one rule: a point in a field, a comma in a text.
        assertEquals("1.468", valueText(1.468)); assertEquals("1,468", displayText(1.468))
        // A number that is not one: empty in a field, a word in a text.
        assertEquals("", valueText(Double.NaN)); assertEquals("indéfini", displayText(Double.NaN))
        assertTrue(valueText(1e-12).contains("e-12"))
    }
    @Test fun powerReferenceLevels() {
        close(0.0, PowerMath.toDbm(1.0))
        close(30.0, PowerMath.toDbm(1000.0))
        close(-30.0, PowerMath.toDbm(0.001))
        close(1.0, PowerMath.toMilliwatts(0.0))
        close(0.1, PowerMath.toMilliwatts(-10.0))
    }
    @Test fun zeroPowerIsAnExplicitLimit() { assertEquals(Double.NEGATIVE_INFINITY, PowerMath.toDbm(0.0), 0.0) }
    @Test fun powerRoundTripsAcrossOrdersOfMagnitude() {
        listOf(1e-100, 1e-9, 0.2, 1.0, 1e6, 1e100).forEach {
            close(it, PowerMath.toMilliwatts(PowerMath.toDbm(it)))
        }
    }
    @Test fun powerRejectsNegativeAndNonFiniteValues() {
        rejects { PowerMath.toDbm(-1.0) }
        rejects { PowerMath.toDbm(Double.NaN) }
        rejects { PowerMath.toDbm(Double.POSITIVE_INFINITY) }
        rejects { PowerMath.toMilliwatts(Double.NEGATIVE_INFINITY) }
    }
    @Test fun powerDoesNotReportOverflowOrUnderflowAsAValidMeasurement() {
        rejects { PowerMath.toMilliwatts(4000.0) }
        rejects { PowerMath.toMilliwatts(-4000.0) }
    }
    @Test fun halfPowerIsThreePointZeroOneDb() {
        val value = AttenuationMath.fromLoss(50.0)
        close(3.010299956639812, value.db)
        close(50.0, value.transmittedPercent)
    }
    @Test fun lossAndTransmissionAreNotConfused() {
        close(10.0, AttenuationMath.fromLoss(90.0).db)
        close(10.0, AttenuationMath.fromTransmission(10.0).db)
        val value = AttenuationMath.fromDb(10.0)
        close(90.0, value.lostPercent)
        close(10.0, value.transmittedPercent)
    }
    @Test fun attenuationZeroAndTotalLossLimits() {
        close(0.0, AttenuationMath.fromLoss(0.0).db)
        close(0.0, AttenuationMath.fromTransmission(100.0).db)
        close(100.0, AttenuationMath.fromDb(0.0).transmittedPercent)
        assertEquals(Double.POSITIVE_INFINITY, AttenuationMath.fromLoss(100.0).db, 0.0)
        assertEquals(Double.POSITIVE_INFINITY, AttenuationMath.fromTransmission(0.0).db, 0.0)
    }
    @Test fun tinyAttenuationsDoNotDisappearThroughSubtraction() {
        assertTrue(AttenuationMath.fromLoss(1e-14).db > 0.0)
        assertTrue(AttenuationMath.fromDb(1e-14).lostPercent > 0.0)
    }
    @Test fun attenuationRoundTrips() {
        listOf(0.0, 0.001, 1.0, 3.0, 20.0, 50.0).forEach { db ->
            val value = AttenuationMath.fromDb(db)
            close(db, AttenuationMath.fromTransmission(value.transmittedPercent).db)
            close(100.0, value.transmittedPercent + value.lostPercent)
        }
    }
    @Test fun attenuationInvalidRanges() {
        listOf(-1.0, 101.0, Double.NaN, Double.POSITIVE_INFINITY).forEach {
            rejects { AttenuationMath.fromLoss(it) }; rejects { AttenuationMath.fromTransmission(it) }
        }
        rejects { AttenuationMath.fromDb(-1.0) }
        rejects { AttenuationMath.fromDb(10000.0) }
    }
    @Test fun wavelengthVacuumReference() {
        close(193.414489032258e12, WavelengthMath.frequencyHz(1550e-9))
        close(299792.458e-9, WavelengthMath.wavelengthMetres(1e12))
    }
    @Test fun wavelengthFrequencyAreReciprocal() {
        listOf(1e-10, 532e-9, 1.0, 100.0).forEach {
            close(it, WavelengthMath.wavelengthMetres(WavelengthMath.frequencyHz(it)))
        }
    }
    @Test fun wavelengthInvalidInputs() {
        listOf(0.0, -1.0, Double.NaN, Double.POSITIVE_INFINITY).forEach {
            rejects { WavelengthMath.frequencyHz(it) }; rejects { WavelengthMath.wavelengthMetres(it) }
        }
        rejects { WavelengthMath.frequencyHz(Double.MIN_VALUE) }
    }
    // Pinned by SYMBOL: the same five quantities as before — nm, THz, km, ps, ns —
    // now named, so shortening or reordering a menu cannot silently test another unit.
    @Test fun unitsConvertToSi() {
        close(1550e-9, inSi(1550.0, wavelengthScales.unit("nm")))
        close(1e12, inSi(1.0, frequencyScales.unit("THz")))
        close(1e3, inSi(1.0, lengthScales.unit("km")))
        close(1e-12, inSi(1.0, timeScales.unit("ps")))
        close(1e9, fromSi(1.0, timeScales.unit("ns")))
        rejects { inSi(Double.MAX_VALUE, frequencyScales.unit("THz")) }
        rejects { inSi(Double.MIN_VALUE, timeScales.unit("ps")) }
    }
    @Test fun everyDisplayedUnitKeepsItsScaleAndItsDocumentedDefault() {
        listOf(wavelengthUnits to wavelengthScales, frequencyUnits to frequencyScales,
            lengthUnits to lengthScales, timeUnits to timeScales).forEach { (menu, table) ->
            assertTrue(menu.isNotEmpty())
            menu.forEach { assertEquals(it.symbol, it.scale, table.unit(it.symbol).scale, 0.0) }
        }
        // The DOCUMENTED default, which since 22 November is named and not placed: the
        // menus are shown from the largest unit down, so three of these four defaults
        // are no longer the first row. UnitMenuTest measures the sort itself.
        assertEquals("nm", wavelengthUnits.defaultUnit.symbol)
        assertEquals("THz", frequencyUnits.defaultUnit.symbol)
        assertEquals("m", lengthUnits.defaultUnit.symbol)
        assertEquals("ns", timeUnits.defaultUnit.symbol)
        // …and the imperial converter ℓouis asked for on 22 November.
        assertEquals("in", imperialLengthUnits.defaultUnit.symbol)
        assertEquals("cm", metricLengthUnits.defaultUnit.symbol)
        for (menu in listOf(imperialLengthUnits, metricLengthUnits))
            menu.forEach { assertEquals(it.symbol, it.scale, lengthScales.unit(it.symbol).scale, 0.0) }
    }
    @Test fun aUnitThatLeftAMenuStaysConvertible() {
        listOf(wavelengthScales to "mm", wavelengthScales to "m", frequencyScales to "Hz",
            lengthScales to "cm", lengthScales to "mm", timeScales to "s").forEach { (table, symbol) ->
            assertNotNull(symbol, table.unitOrNull(symbol))
        }
        close(1e-3, inSi(1.0, wavelengthScales.unit("mm")))
        close(1e-2, inSi(1.0, lengthScales.unit("cm")))
        close(1.0, inSi(1.0, timeScales.unit("s")))
        listOf(wavelengthUnits.unitOrNull("mm"), lengthUnits.unitOrNull("cm"),
            timeUnits.unitOrNull("s"), frequencyUnits.unitOrNull("Hz")).forEach { assertNull(it) }
    }
    @Test fun fourSignificantDigitsAreWrittenSoTheyCanBeReadBack() {
        assertEquals("12350", valueText(12350.0))
        assertEquals("1.235e+7", valueText(12345678.0))
        assertEquals("0.0001", valueText(9.9996e-5))
        assertEquals("9.999e-5", valueText(9.9994e-5))
        assertEquals("1e+6", valueText(1e6))
        assertEquals("999900", valueText(999949.0))
        // The plain/scientific choice is made on the ROUNDED quantity: 999 999,4 rounds
        // to 1 000 000, which is outside the plain window, so it is written "1e+6".
        assertEquals("1e+6", valueText(999999.4))
        listOf(12350.0, 99999.0, 1.2345678, 0.00012345, 123456.0, -4.56789e9, 1e-12).forEach { value ->
            val shown = valueText(value)
            assertFalse(shown, shown.any { it == ' ' || it == ' ' || it == ' ' })
            close(value, parseNumber(shown)!!, 1e-3)
            // What is written for the eye reads back the same quantity, comma included.
            close(value, parseNumber(displayText(value))!!, 1e-3)
        }
    }

    /** THE THREE RULES OF THE 22 NOVEMBER, pinned where the spellings live.
     *
     * 1. Four significant digits for what the user READS.
     * 2. Precision intact for every value that goes back to the engine.
     * 3. What the user typed is not reformatted behind his back — so the layer has a
     *    spelling that loses nothing to rewrite his entry with.
     *
     * The sweep is the one measured by the probe
     * sandbox-disposable/2026-11-22_native-text-roundtrip-sweep.java, whose figures are
     * written to android/build/agent-probes/: over these 198 values a round trip through
     * valueText loses up to 4,998e-4 of relative precision, and a round trip through
     * editText loses nothing at all. Rewiring a rounded spelling onto the path of an
     * editable field — the regression this test exists for — fails the exact comparison
     * below on the first value of the sweep. */
    @Test fun theRoundingOfAReadingNeverReachesTheEngine() {
        val mantissas = listOf(1.0005, 1.2345, 1.5499999999999998, 2.00049, 3.3333333,
            5.55555, 6.62607015, 7.0004999, 9.99949, 9.9999999)
        val sweep = (-12..6).flatMap { decade -> mantissas.map { it * Math.pow(10.0, decade.toDouble()) } } +
            listOf(1234.5678, 1550.37, 1.0 / 3.0, 2.0 / 3.0, 100.0 / 3.0, -1234.5678, 1e300, 1e-300)
        assertTrue("balayage trop court : ${sweep.size} valeurs", sweep.size >= 100)

        var worstReading = 0.0
        sweep.forEach { value ->
            // 2. The spelling an editable field is prefilled with reads the quantity
            // itself back, bit for bit, in every decade of the sweep.
            val written = editText(value)
            val back = parseNumber(written)
            assertNotNull("editText($value) = « $written » illisible", back)
            assertEquals("editText($value) = « $written »", value, back!!, 0.0)
            // 1. ... while a reading is still rounded, and rounded to four digits only.
            val read = parseNumber(valueText(value))!!
            val error = abs(read - value) / abs(value)
            assertTrue("valueText($value) perd $error", error < 5e-4)
            worstReading = maxOf(worstReading, error)
        }
        // The two spellings stay DISTINCT. Making the reading exact would change what
        // the user reads; making the editable text rounded is the defect itself.
        assertTrue("valueText ne serait plus un arrondi d’affichage", worstReading > 1e-5)
        assertEquals("1235", valueText(1234.5678)); assertEquals("1234.5678", editText(1234.5678))
        assertEquals("1550", valueText(1550.37)); assertEquals("1550.37", editText(1550.37))
        assertEquals("0.3333", valueText(1.0 / 3.0))
        assertEquals("0.3333333333333333", editText(1.0 / 3.0))

        // One field never shows two notations: editText uses the plain/scientific window
        // and the exponent form of valueText, and spells zero and the values that are
        // not numbers exactly as valueText does. The boundaries of the window are pinned
        // because that is where the two layers could silently part company.
        assertEquals("1.2345678e+8", editText(1.2345678e8))
        assertEquals("1e-12", editText(1e-12))
        assertEquals("-1234.5678", editText(-1234.5678))
        assertEquals("0.0001", editText(1e-4)); assertEquals("1e-5", editText(1e-5))
        assertEquals("999999.9", editText(999999.9)); assertEquals("1e+6", editText(1e6))
        assertEquals("1.7976931348623157e+308", editText(Double.MAX_VALUE))
        assertEquals("4.9e-324", editText(Double.MIN_VALUE))
        assertEquals("0", editText(0.0)); assertEquals("0", editText(-0.0))
        assertEquals("+∞", editText(Double.POSITIVE_INFINITY))
        assertEquals("−∞", editText(Double.NEGATIVE_INFINITY))
        assertEquals("", editText(Double.NaN))

        // 3. A rendering never writes: of the two texts, only one the user really
        // changed is a new quantity. A blank field and a trailing space are changes.
        assertTrue(isRendering("1235", "1235"))
        assertTrue(isRendering("", ""))
        assertFalse(isRendering("1235", "1234"))
        assertFalse(isRendering("1235", "1235 "))
        assertFalse(isRendering("", "1"))
    }

    /** The reference strings below were MEASURED, value by value, by running the web
     * renderers labtoolsValueText and labtoolsDisplayText over this same list:
     * sandbox-disposable/2026-11-22_value-text-reference-table.js, whose table is kept
     * in android/build/agent-reviews/2026-11-22_value-text-reference-table.tsv.
     * They carry the arbitration of the 22 November review: the web layer holds most of
     * the calculators, so the native layer rounds the way toPrecision does, and the
     * apparent tie 1,2345 is written 1,234 on both sides. */
    @Test fun theTwoSpellingsMatchTheWebRendererMeasuredOnTheSameValues() {
        val measured = listOf(
            Triple(0.0, "0", "0"), Triple(-0.0, "0", "0"),
            Triple(1.0, "1", "1"), Triple(-1.0, "-1", "-1"),
            Triple(1.468, "1.468", "1,468"),
            // The rounding the two reviewers measured as divergent, now identical.
            Triple(1.2345, "1.234", "1,234"), Triple(2.3455, "2.345", "2,345"),
            Triple(1.0005, "1", "1"),
            Triple(12350.0, "12350", "12350"), Triple(12345678.0, "1.235e+7", "1,235e+7"),
            Triple(999949.0, "999900", "999900"), Triple(1e6, "1e+6", "1e+6"),
            Triple(999999.4, "1e+6", "1e+6"), Triple(9.9999e5, "1e+6", "1e+6"),
            Triple(1.0000001e6, "1e+6", "1e+6"),
            Triple(9.9996e-5, "0.0001", "0,0001"), Triple(9.9994e-5, "9.999e-5", "9,999e-5"),
            Triple(1e-4, "0.0001", "0,0001"), Triple(1e-5, "1e-5", "1e-5"),
            Triple(1e-12, "1e-12", "1e-12"),
            Triple(0.1, "0.1", "0,1"), Triple(100.00000000000001, "100", "100"),
            Triple(1.5499999999999998, "1.55", "1,55"), Triple(1234.5, "1235", "1235"),
            Triple(0.00012345, "0.0001234", "0,0001234"),
            Triple(123456.0, "123500", "123500"), Triple(-4.56789e9, "-4.568e+9", "-4,568e+9"),
            Triple(1.5, "1.5", "1,5"), Triple(0.125, "0.125", "0,125"), Triple(2.5, "2.5", "2,5"),
            Triple(1.0 / 3.0, "0.3333", "0,3333"), Triple(2.0 / 3.0, "0.6667", "0,6667"),
            Triple(6.62607015e-34, "6.626e-34", "6,626e-34"),
            Triple(299792458.0, "2.998e+8", "2,998e+8"), Triple(1e21, "1e+21", "1e+21"),
            Triple(Double.MIN_VALUE, "4.941e-324", "4,941e-324"),
            Triple(-0.5, "-0.5", "-0,5"), Triple(-1.2345, "-1.234", "-1,234"),
            Triple(0.0009999, "0.0009999", "0,0009999"), Triple(0.001, "0.001", "0,001"),
            Triple(1.9999999, "2", "2"),
        )
        measured.forEach { (value, machine, human) ->
            assertEquals("valeur $value", machine, valueText(value))
            assertEquals("valeur $value", human, displayText(value))
        }
        // The two layers now agree here as well: the page's own overflow guard writes
        // "1.798e+308" and "1,798e+308" like the lines below, and reads neither back.
        // Measured on the delivered page the 2026-11-22, so the divergence this test
        // used to record — JavaScript overflowing the rounded value back to Infinity and
        // printing "Infinityeundefined" — no longer exists. What remains, and is pinned
        // here, is that four digits of such a quantity cannot be read back at all:
        // 1.798e+308 is past the largest Double, which is why this value is left out of
        // the round-trip list above and why an editable field gets editText instead.
        assertEquals("1.798e+308", valueText(Double.MAX_VALUE))
        assertEquals("1,798e+308", displayText(Double.MAX_VALUE))
        assertNull(parseNumber(valueText(Double.MAX_VALUE)))
        assertEquals(Double.MAX_VALUE, parseNumber(editText(Double.MAX_VALUE))!!, 0.0)
    }
    @Test fun snellAirToGlassThirtyDegrees() {
        val value = SnellMath.refract(1.0, 1.5, 30.0)
        close(19.47122063449069, value.transmittedDegrees!!)
        assertFalse(value.totalInternalReflection)
        assertNull(value.criticalDegrees)
    }
    @Test fun snellNormalIncidenceAndEqualIndices() {
        close(0.0, SnellMath.refract(1.5, 1.0, 0.0).transmittedDegrees!!)
        close(60.0, SnellMath.refract(1.5, 1.5, 60.0).transmittedDegrees!!)
        close(90.0, SnellMath.refract(1.5, 1.5, 90.0).transmittedDegrees!!)
    }
    @Test fun snellCriticalAngleAndTotalReflection() {
        val critical = 41.810314895778596
        close(critical, SnellMath.refract(1.5, 1.0, 30.0).criticalDegrees!!)
        close(90.0, SnellMath.refract(1.5, 1.0, critical).transmittedDegrees!!)
        assertTrue(SnellMath.refract(1.5, 1.0, 42.0).totalInternalReflection)
        assertTrue(SnellMath.refract(1.5, 1.0, 90.0).totalInternalReflection)
        assertFalse(SnellMath.refract(1.0, 1.5, 90.0).totalInternalReflection)
    }
    @Test fun snellReversibility() {
        val transmitted = SnellMath.refract(1.0, 1.5, 60.0).transmittedDegrees!!
        close(60.0, SnellMath.refract(1.5, 1.0, transmitted).transmittedDegrees!!)
    }
    @Test fun snellInvalidInputs() {
        rejects { SnellMath.refract(0.0, 1.0, 0.0) }
        rejects { SnellMath.refract(1.0, -1.0, 0.0) }
        rejects { SnellMath.refract(1.0, 1.5, -1.0) }
        rejects { SnellMath.refract(1.0, 1.5, 90.1) }
        rejects { SnellMath.refract(1.0, 1.5, Double.NaN) }
    }
    @Test fun fibreOneMetreAndOneKilometre() {
        close(4.896720917508871e-9, FiberMath.transitSeconds(1.0, 1.468))
        close(4.896720917508871e-6, FiberMath.transitSeconds(1000.0, 1.468))
    }
    @Test fun fibreUsesGroupIndexAndRoundTrip() {
        close(1.0, FiberMath.transitSeconds(LIGHT_SPEED, 1.0))
        close(2.0, FiberMath.transitSeconds(LIGHT_SPEED, 1.0, true))
        close(LIGHT_SPEED / 2, FiberMath.lengthMetres(1.0, 1.0, true))
    }
    @Test fun fibreInverseAndZero() {
        for (roundTrip in listOf(false, true)) {
            close(1234.0, FiberMath.lengthMetres(FiberMath.transitSeconds(1234.0, 1.468, roundTrip), 1.468, roundTrip))
            close(0.0, FiberMath.transitSeconds(0.0, 1.468, roundTrip))
            close(0.0, FiberMath.lengthMetres(0.0, 1.468, roundTrip))
        }
    }
    @Test fun fibreInvalidInputs() {
        rejects { FiberMath.transitSeconds(-1.0, 1.0) }
        rejects { FiberMath.transitSeconds(1.0, 0.0) }
        rejects { FiberMath.lengthMetres(-1.0, 1.0) }
        rejects { FiberMath.lengthMetres(1.0, Double.NaN) }
        rejects { FiberMath.transitSeconds(Double.MAX_VALUE, Double.MAX_VALUE) }
        rejects { FiberMath.lengthMetres(Double.MAX_VALUE, 1.0) }
    }
}
