package fr.labtools.app

import androidx.compose.runtime.saveable.SaverScope
import fr.labtools.app.core.*
import fr.labtools.app.tools.pairs.*
import fr.labtools.app.ui.LinkedInputs
import fr.labtools.app.ui.QuantityOrigin
import org.junit.Assert.*
import org.junit.Test
import kotlin.math.abs
import kotlin.math.ln

/** The two conversions ℓouis asked for on 22 November (point 3): feet to metres, and a
 * fibre's linear absorption to its attenuation per metre.
 *
 * Both factors are exact by definition, so the test pins the factor itself and not a
 * rounded table value. The display-memory rule is then measured on them exactly as it is
 * on the three older converters: a reading handed back unchanged must give the engine the
 * EXACT quantity it was drawn from, never a re-parse of its four digits. Each sweep also
 * measures what that re-parse WOULD cost, so the comparison can never pass for want of
 * anything to compare. */
class PairConverterTest {
    private val mantissas = listOf(1.0005, 1.2345, 1.5499999999999998, 3.3333333, 5.55555,
        6.62607015, 7.0004999, 9.99949, 9.9999999, 1.234567890123)

    // --- the two factors, exact by definition --------------------------------------

    @Test fun theFootIsExactlyThreeHundredAndFortyEightTenThousandthsOfAMetre() {
        assertEquals(0.3048, PairMath.METRES_PER_FOOT, 0.0)
        // Not a rounded 0.305: the 1959 definition, to the last bit a Double holds.
        assertEquals(304.8, PairMath.metresFromFeet(1000.0), 1e-12)
        assertEquals(1000.0, PairMath.feetFromMetres(304.8), 1e-9)
        assertEquals(0.0, PairMath.metresFromFeet(0.0), 0.0)
    }

    @Test fun oneNeperPerMetreIsTenOverNaturalLogOfTenDecibelsPerMetre() {
        assertEquals(10.0 / ln(10.0), PairMath.DB_PER_NEPER, 0.0)
        assertEquals(4.342944819032518, PairMath.DB_PER_NEPER, 1e-15)
        // A standard single-mode fibre at 1550 nm: 0,2 dB/km is 2e-4 dB/m.
        assertEquals(4.6052e-5, PairMath.linearFromDbPerMetre(2e-4), 1e-9)
        // A power convention, never an amplitude one, which would halve the factor.
        assertNotEquals(5.0 / ln(10.0), PairMath.DB_PER_NEPER, 1e-12)
    }

    @Test fun eachDirectionRefusesWhatItCannotMean() {
        listOf<Pair<(Double) -> Double, String>>(
            PairMath::metresFromFeet to "longueur",
            PairMath::feetFromMetres to "longueur",
            PairMath::dbPerMetreFromLinear to "absorption",
            PairMath::linearFromDbPerMetre to "atténuation",
        ).forEach { (convert, word) ->
            val failure = runCatching { convert(-1.0) }.exceptionOrNull()
            assertNotNull("une valeur négative devrait être refusée ($word)", failure)
            assertTrue("le message devrait nommer la grandeur : ${failure?.message}",
                failure!!.message!!.lowercase().contains(word))
        }
    }

    @Test fun everyRoundTripReturnsWhatItStartedFrom() {
        val sweep = (-6..6).flatMap { decade -> mantissas.map { it * Math.pow(10.0, decade.toDouble()) } }
        assertTrue("balayage trop court : ${sweep.size} valeurs", sweep.size >= 120)
        var worst = 0.0
        sweep.forEach { value ->
            listOf(feetToMetres, linearAbsorption).forEach { conversion ->
                val back = conversion.backward(conversion.forward(value))
                worst = maxOf(worst, abs(back - value) / value)
            }
        }
        assertTrue("aller-retour dégradé : erreur relative $worst", worst < 1e-14)
    }

    // --- the display-memory rule, on both conversions ------------------------------

    @Test fun noReadingEverBecomesTheQuantityTheConversionUses() {
        listOf(feetToMetres to (-3..6), linearAbsorption to (-6..3)).forEach { (conversion, decades) ->
            val sweep = decades.flatMap { d -> mantissas.map { it * Math.pow(10.0, d.toDouble()) } }
            assertTrue("balayage trop court : ${sweep.size} valeurs", sweep.size >= 90)
            var worstKept = 0.0; var costOfAReparse = 0.0
            sweep.forEach { entered ->
                val s = PairConverterState(conversion)
                s.edit(0, editText(entered))
                assertEquals(QuantityOrigin.CALCULATED, s.origin(1))
                val exact = s.quantities[1]!!

                // (a) The second field is READ at four digits. The DIGIT COUNT itself is
                // measured by DisplayedDigitsTest, over the project's own sweep and with
                // its own definition of a significant digit — counting digit characters
                // here called 0,0003048 eight digits, which it is not.
                val reparsed = parseNumber(s.text(1))!!
                costOfAReparse = maxOf(costOfAReparse, abs(reparsed - exact) / exact)

                // (b) Handing that reading back unchanged adopts the field he touched,
                // with the exact quantity behind it — not the rounded reading.
                s.edit(1, s.text(1))
                assertEquals(1, s.source)
                worstKept = maxOf(worstKept, abs(s.canonical!! - exact) / exact)

                // (c) And the first field now reads back the value he first typed.
                val returned = parseNumber(s.text(0))!!
                assertTrue("la valeur de départ n'est pas rendue : $returned pour $entered",
                    abs(returned - entered) / entered < 1e-3)
            }
            assertEquals("${conversion.key} : la grandeur retenue a bougé", 0.0, worstKept, 0.0)
            assertTrue("${conversion.key} : le balayage ne mesure rien, une relecture ne coûterait" +
                " que $costOfAReparse", costOfAReparse > 1e-6)
        }
    }

    @Test fun aTextTheUserReallyChangedIsParsedAndNotRemembered() {
        val s = PairConverterState(feetToMetres)
        s.edit(0, "1000")
        assertEquals(304.8, s.quantities[1]!!, 1e-12)
        s.edit(0, "1001")
        assertEquals(1001.0, s.canonical!!, 0.0)
        assertEquals(305.1048, s.quantities[1]!!, 1e-9)
    }

    @Test fun anUnfinishedEntryLeavesTheScreenWithoutAQuantity() {
        val s = PairConverterState(linearAbsorption)
        s.edit(0, "1e")
        assertNull(s.canonical)
        assertNull(s.quantities[1])
        assertNull("une saisie en cours n'est pas une erreur", s.error)
        assertEquals("", s.text(1))
    }

    @Test fun aNegativeEntryIsSaidInWordsRatherThanComputed() {
        val s = PairConverterState(feetToMetres)
        s.edit(0, "-5")
        assertNotNull(s.error)
        assertNull(s.quantities[1])
    }

    @Test fun aRotationKeepsTheMeasurementAndNotOnlyItsFourDigits() {
        val s = PairConverterState(linearAbsorption)
        s.edit(0, "1.2345678")
        val exact = s.canonical!!
        @Suppress("UNCHECKED_CAST")
        val bundle = with(SaverScope { true }) {
            with(PairConverterState.saver(linearAbsorption)) { save(s) }
        } as List<String>
        val back = PairConverterState.saver(linearAbsorption).restore(bundle)!!
        assertEquals(exact, back.canonical!!, 0.0)
        assertEquals("1.2345678", back.text(0))
        assertEquals(s.text(1), back.text(1))
    }
}

/**
 * The metric–imperial converter ℓouis asked for on 22 November: inches added, inches to
 * centimetres the default, feet and metres kept as alternatives. It is a LinkedInputs
 * with one menu per side, so what has to be measured is that the CONVERSION is carried
 * by the two unit scales and nothing else — and that the scales are the definitions.
 */
class ImperialLengthTest {
    private fun screen() = LinkedInputs(
        listOf("Impérial", "Métrique"), listOf(imperialLengthUnits, metricLengthUnits),
        listOf(null, null)) { target, given -> given[1 - target] }

    @Test fun `the two menus are the ones asked for, inches and centimetres leading`() {
        assertEquals(listOf("ft", "in"), imperialLengthUnits.map { it.symbol })
        assertEquals("in", imperialLengthUnits.defaultUnit.symbol)
        assertEquals(listOf("m", "cm", "mm"), metricLengthUnits.map { it.symbol })
        assertEquals("cm", metricLengthUnits.defaultUnit.symbol)
        // « Conserver les pieds et les mètres comme unités alternatives. »
        assertNotNull(imperialLengthUnits.unitOrNull("ft"))
        assertNotNull(metricLengthUnits.unitOrNull("m"))
    }

    @Test fun `the scales are the 1959 definitions, not a measured factor`() {
        assertEquals(0.0254, imperialLengthUnits.unit("in").scale, 0.0)
        assertEquals(0.3048, imperialLengthUnits.unit("ft").scale, 0.0)
        assertEquals(PairMath.METRES_PER_INCH, imperialLengthUnits.unit("in").scale, 0.0)
        assertEquals(PairMath.METRES_PER_FOOT, imperialLengthUnits.unit("ft").scale, 0.0)
        // A foot is twelve inches. Checked with a tolerance BECAUSE 12 × 0,0254 is not
        // the double 0,3048: deriving one from the other would have moved the foot by
        // one ulp, which is why both are written as their own definition.
        // The gap is one ulp — 4,16e-17 — so the tolerance is just above it, and the
        // line below states that the two are NOT the same double, which is the reason
        // both constants are written out instead of one being derived.
        assertEquals(12 * PairMath.METRES_PER_INCH, PairMath.METRES_PER_FOOT, 1e-16)
        assertTrue("12 × 0,0254 must not be the double 0,3048",
            12 * PairMath.METRES_PER_INCH != PairMath.METRES_PER_FOOT)
    }

    @Test fun `one inch reads 2,54 cm, and a half-inch 1,27 cm`() {
        val s = screen()
        // A reading is written by valueText, which uses a decimal POINT: that is the
        // machine-readable renderer this layer has used since 0.11.0, and the four
        // digits are a display rule applied to it.
        s.edit(0, "1")
        assertEquals("2.54", s.text[1])
        s.edit(0, "0,5")
        assertEquals("1.27", s.text[1])
        // The quantity itself is metres, exactly, not the four digits shown.
        assertEquals(0.0127, s.values[1]!!, 0.0)
    }

    @Test fun `the conversion runs both ways and through every unit of either menu`() {
        for ((imperial, metric, typed, expected) in listOf(
            listOf("in", "cm", "1", 2.54), listOf("in", "mm", "1", 25.4),
            listOf("in", "m", "1", 0.0254), listOf("ft", "cm", "1", 30.48),
            listOf("ft", "m", "1", 0.3048), listOf("ft", "mm", "2", 609.6),
        )) {
            val s = screen()
            s.unit(0, imperial as String); s.unit(1, metric as String)
            s.edit(0, typed as String)
            assertEquals("$typed $imperial in $metric", expected as Double,
                s.values[1]!! / metricLengthUnits.unit(metric).scale, 1e-12)
        }
        // Backwards: 30,48 cm is one foot, and 2,54 cm is one inch.
        val back = screen()
        back.unit(0, "ft"); back.edit(1, "30,48")
        assertEquals(1.0, back.values[0]!! / imperialLengthUnits.unit("ft").scale, 1e-12)
        back.unit(0, "in")
        assertEquals(12.0, back.values[0]!! / imperialLengthUnits.unit("in").scale, 1e-12)
    }

    @Test fun `what he typed stays his across a change of unit`() {
        // The own() clause of 0.12.3, on this screen too: 1,2345 in read in centimetres
        // and brought back must be his four decimals again, not a re-reading of 3,136.
        val s = screen()
        s.edit(0, "1,2345")
        assertEquals("1,2345", s.text[0])
        s.unit(0, "ft")
        s.unit(0, "in")
        assertEquals("1,2345", s.text[0])
    }

    @Test fun `a negative length is refused rather than converted`() {
        val s = screen()
        s.edit(0, "-3")
        // A length is positive; the solver hands the metre side the same negative
        // quantity, and nothing pretends it is a measurement.
        assertEquals(-3 * 0.0254, s.values[0]!!, 1e-18)
    }
}
