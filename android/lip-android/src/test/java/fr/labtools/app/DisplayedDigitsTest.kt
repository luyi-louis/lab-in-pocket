package fr.labtools.app

import fr.labtools.app.core.*
import fr.labtools.app.tools.attenuation.AttenuationConverterState
import fr.labtools.app.tools.fiber.FiberMath
import fr.labtools.app.tools.pairs.PairConversion
import fr.labtools.app.tools.pairs.PairConverterState
import fr.labtools.app.tools.pairs.feetToMetres
import fr.labtools.app.tools.pairs.linearAbsorption
import fr.labtools.app.tools.power.PowerConverterState
import fr.labtools.app.tools.power.PowerDisplayUnit
import fr.labtools.app.tools.wavelength.WavelengthConverterState
import fr.labtools.app.ui.LinkedInputs
import fr.labtools.app.ui.linkedInputsSaver
import androidx.compose.runtime.saveable.SaverScope
import org.junit.Assert.*
import org.junit.Test
import java.io.File
import java.math.BigDecimal
import kotlin.math.abs

/** THE FOUR PROPERTIES OF THE 22 NOVEMBER, MEASURED ON THE FOUR STATES THAT HOLD A
 * FIELD'S TEXT, over one sweep of 210 values spread across twenty-one decades.
 *
 *  1. the user READS at most four significant digits, in every field;
 *  2. no display rounding goes back down into a solver;
 *  3. what the user typed is not reformatted behind him;
 *  4. and a DETOUR through another unit does not take his digits either: coming back,
 *     he finds the characters he wrote and goes on typing where he stopped
 *     ([aUnitRoundTripHandsHisOwnDigitsBack]).
 *
 * The web layer reached all three at once with labtoolsDisplayMemory (field-adapters.js):
 * show the SHORT text and remember beside it the exact quantity that text renders, so
 * that a text handed back unchanged returns that quantity and not a re-parse of the
 * rounding. The native layer holds the same pair — [LinkedInputs.text] beside
 * [LinkedInputs.values], raw beside canonical in the three converters — and the recall
 * is [isRendering]. This test is the measurement of the pair, and it fails as soon as
 * one half of it is dropped: a layer that rendered every digit to stay exact would fail
 * property 1 on its first value, and a layer that re-parsed its own reading would fail
 * property 2.
 *
 * Property 1 is measured, never assumed: beside each rendering the test also measures
 * the EXACT spelling of the same quantity, and requires it to be longer than the rule
 * allows somewhere in the sweep. Without that, a layer showing nothing at all would
 * pass. The numbers of a run are written beside the build outputs, so the before and
 * after of a change are comparable figures and not an opinion.
 *
 * TWO ERRORS ARE MEASURED, NEVER ONE, and the distinction is the whole point of the
 * pair: the error of the QUANTITY HELD beside the text, which is nil and must stay nil,
 * and the error of the NUMBER READ, which is the rounding to four digits itself and is
 * therefore NOT nil — the test requires it to be large enough to prove the first
 * comparison has something to compare. A number copied off the screen into a
 * spreadsheet carries the second, not the first. */
class DisplayedDigitsTest {
    /** The ten worst-case mantissas of the project, over twenty-one decades: 210 values
     * from 1e-10 to 1e10, none of them on the rounding grid. */
    private val mantissas = listOf(1.0005, 1.2345, 1.5499999999999998, 3.3333333, 5.55555,
        6.62607015, 7.0004999, 9.99949, 9.9999999, 1.234567890123)
    private val sweep = (-10..10).flatMap { decade -> mantissas.map { it * Math.pow(10.0, decade.toDouble()) } }

    /** Significant digits of a rendered text, read as a decimal and not as characters:
     * "123500" carries four, not six. Leading and trailing zeros carry no information. */
    private fun digitsOf(text: String): Int =
        BigDecimal(text.replace(',', '.')).stripTrailingZeros().let { if (it.unscaledValue().signum() == 0) 1 else it.precision() }

    /** One measurement campaign: the longest and widest thing the user was shown, the
     * worst quantity lost on the way back, and what the exact spelling would have cost. */
    private class Measure(val name: String) {
        var digits = 0; var length = 0; var error = 0.0; var readError = 0.0
        var exactDigits = 0; var exactLength = 0
        var widest = ""; var longest = ""; var worst = ""; var worstRead = ""
        fun shown(text: String, exact: String, where: String, digitsOf: (String) -> Int) {
            if (text.isEmpty() || text == "+∞" || text == "−∞") return
            digitsOf(text).let { if (it > digits) { digits = it; widest = "$where « $text »" } }
            if (text.length > length) { length = text.length; longest = "$where « $text »" }
            if (exact.isNotEmpty() && exact != "+∞" && exact != "−∞") {
                exactDigits = maxOf(exactDigits, digitsOf(exact)); exactLength = maxOf(exactLength, exact.length)
            }
        }
        fun kept(expected: Double, held: Double?, where: String) {
            val relative = if (held == null) 1.0 else if (expected == held) 0.0
                else if (expected == 0.0) abs(held) else abs(held - expected) / abs(expected)
            if (relative > error) { error = relative; worst = "$where (attendu $expected, retenu $held)" }
        }
        /** THE OTHER ERROR: what the NUMBER ON SCREEN is worth, read back through the
         * conversion its unit declares — the error a reader copying it into a
         * spreadsheet carries away. It is the rounding to four digits itself, so it is
         * not nil and must not be: that is what the rule asks for. Measuring it beside
         * [kept] is what keeps the two from being taken for one another. */
        fun read(expected: Double, text: String, where: String, back: (Double) -> Double) {
            val number = parseNumber(text) ?: return
            val reading = runCatching { back(number) }.getOrNull() ?: return
            val relative = if (reading == expected) 0.0
                else if (expected == 0.0) abs(reading) else abs(reading - expected) / abs(expected)
            if (relative > readError) { readError = relative; worstRead = "$where « $text »" }
        }
        override fun toString() = ("%-26s chiffres lus %2d (%s) · longueur lue %2d (%s) · erreur de la grandeur retenue %.3e %s" +
            " · erreur du nombre lu %.3e (%s) · spelling exact %d chiffres, %d caractères")
            .format(name, digits, widest.ifEmpty { "—" }, length, longest.ifEmpty { "—" },
                error, worst.ifEmpty { "aucune perte" }, readError, worstRead.ifEmpty { "—" }, exactDigits, exactLength)
    }

    /** One round-trip campaign: how many returns handed his characters back, how many
     * swallowed them, and what the quantity was worth on the way home. */
    private class RoundTrip(val name: String) {
        var returned = 0; var swallowed = 0; var error = 0.0
        var example = ""; var worst = ""
        fun step(typed: String, back: String, expected: Double, held: Double?, where: String) {
            if (back == typed) returned++
            else { swallowed++; if (example.isEmpty()) example = "$where a tapé « $typed », retrouve « $back »" }
            val relative = if (held == null) 1.0 else if (held == expected) 0.0
                else abs(held - expected) / abs(expected)
            if (relative > error) { error = relative; worst = "$where (attendu $expected, retenu $held)" }
        }
        override fun toString() = "%-26s retours rendus %3d · retours avalés %3d (%s) · erreur de la grandeur %.3e %s"
            .format(name, returned, swallowed, example.ifEmpty { "—" }, error, worst.ifEmpty { "aucune perte" })
    }

    private fun fibreState() = LinkedInputs(listOf("L", "t", "n"),
        listOf(lengthUnits, timeUnits, listOf(MeasureUnit("1", 1.0))), listOf(null, null, 1.468)) { target, v ->
        when (target) {
            0 -> FiberMath.lengthMetres(v[1], v[2])
            1 -> FiberMath.transitSeconds(v[0], v[2])
            else -> FiberMath.groupIndex(v[0], v[1])
        }
    }

    @Test fun noFieldOfTheNativeLayerShowsMoreThanFourDigitsNorLosesOneOnTheWayBack() {
        assertTrue("balayage trop court : ${sweep.size} valeurs", sweep.size >= 200)
        val measures = listOf(solverFields(), photonFields(), powerFields(), ratioFields(),
            pairFields(feetToMetres), pairFields(linearAbsorption))
        report(measures)
        measures.forEach { measure ->
            // 1. What he reads. The length bound is the one the page was measured at.
            assertEquals("${measure.name} : plus de $DISPLAYED_DIGITS chiffres affichés — ${measure.widest}",
                0, maxOf(0, measure.digits - DISPLAYED_DIGITS))
            assertTrue("${measure.name} : affichage de ${measure.length} caractères — ${measure.longest}",
                measure.length <= 10)
            // 2. What the solver receives. Bit for bit, or the rounding has ridden back down.
            assertEquals("${measure.name} : un affichage arrondi est redescendu — ${measure.worst}",
                0.0, measure.error, 0.0)
            // ... and the bound above is not met by showing nothing: the exact spelling of
            // the same quantities really is longer and wider than the rule allows.
            assertTrue("${measure.name} : le balayage ne mesure rien (spelling exact ${measure.exactDigits} chiffres)",
                measure.exactDigits > DISPLAYED_DIGITS && measure.exactLength > 10)
            // 3. What the READER carries away, which is NOT the same number and must not
            // be reported as if it were: the four digits really round, so a value copied
            // off the screen is worth about 1e-4, not the nil above. A nil here would
            // mean the rounding had stopped happening — the rule itself gone.
            assertTrue("${measure.name} : le nombre lu n’est plus un arrondi (${measure.readError})",
                measure.readError > 1e-5)
        }
    }

    /** The two gestures the 22 November counter-reading measured on 0.12.1, where the
     * field the user had typed in was rewritten with EVERY digit of the conversion as
     * soon as he picked another unit in the compact menu: 1550,0037 nm read
     * « 1.5500037000000002 » under the micrometre, and 1234,5678 mW read
     * « 30.915149455092013 » under the dBm. Both are renderings now, and both still hand
     * the exact quantity back. The second figure is the one the code answers — measured
     * by calling PowerMath.toDbm on the compiled jar of the delivered APK, not copied
     * from any prose: the KDoc of 0.12.2 cited « 30.915149450242018 », which no run of
     * this project ever produced
     * (android/build/agent-probes/2026-11-22_cited-dbm-figure.txt). The assertions below
     * read the four-digit text, so neither spelling was ever under measurement here;
     * that is exactly why the wrong one survived in the file presented as the measure. */
    @Test fun theTwoGesturesOfTheReviewAreReadAtFourDigitsAndStayExact() {
        val photon = WavelengthConverterState()
        photon.edit(0, "1550,0037")
        val metres = photon.canonical!!
        photon.unit(0, photon.menus[0].indexOfFirst { it.symbol == "µm" })
        assertEquals("1.55", photon.raw)
        photon.edit(0, photon.raw)
        assertEquals(metres, photon.canonical!!, 0.0)
        assertEquals(1550.0037e-9, metres, 0.0)

        val power = PowerConverterState()
        power.edit(0, "1234,5678")
        val milliwatts = power.milliwatts!!
        power.unit(0, PowerDisplayUnit.DBM)
        assertEquals("30.92", power.text(0))
        power.edit(0, power.text(0))
        assertEquals(milliwatts, power.milliwatts!!, 0.0)
        assertEquals(1234.5678, milliwatts, 0.0)
    }

    /** PROPERTY 4, AND THE LAST GAP BETWEEN THE TWO LAYERS, closed in 0.12.3: a DETOUR
     * through another unit does not take his digits.
     *
     * Until 0.12.2 the native layer and the page both wrote a reading of four digits
     * when a unit change made the user's own entry a text of theirs again — measured,
     * and right. But the page remembered his characters beside that reading and gave
     * them back when he came home to the unit he had typed in, and the native layer did
     * not: his digits were gone for good, with nothing left to ask them from. The
     * quantity survived ONE change in both layers; it was the SECOND that lost his
     * entry. The clause is labtoolsDisplayMemory's own() (field-adapters.js), ported
     * here as [fr.labtools.app.core.DisplayMemory] and used by the three states that
     * offer a unit menu.
     *
     * The two bounds of the clause are measured too, because a memory that gave his text
     * back for ever would be the rule of four digits abandoned, not held: under a unit he
     * did NOT type in he reads four digits, and as soon as his quantity moves or he
     * writes something else the field is a reading again. */
    @Test fun aUnitRoundTripHandsHisOwnDigitsBack() {
        // (a) The gesture of the counter-reading, exactly as it was written down: he
        // types in nanometres, picks the micrometre to read 1,55, comes back to the
        // nanometre to go on typing where he stopped.
        val photon = WavelengthConverterState()
        val nanometre = photon.menus[0].indexOfFirst { it.symbol == "nm" }
        val micrometre = photon.menus[0].indexOfFirst { it.symbol == "µm" }
        photon.edit(0, "1550,0037")
        photon.unit(0, micrometre)
        assertEquals("1.55", photon.raw)
        photon.unit(0, nanometre)
        assertEquals("ses quatre décimales ont été avalées au retour", "1550,0037", photon.raw)
        assertEquals(1550.0037 * 1e-9, photon.canonical!!, 0.0)
        // ... and the field really is his again: his next keystroke lands on his text.
        photon.edit(0, photon.raw + "5")
        assertEquals(1550.00375 * 1e-9, photon.canonical!!, 0.0)

        // (b) The same gesture on the power converter, where the four digits he would
        // have been given back instead are four digits OF DECIBELS.
        val power = PowerConverterState()
        power.edit(0, "1234,5678")
        power.unit(0, PowerDisplayUnit.DBM)
        assertEquals("30.92", power.text(0))
        power.unit(0, PowerDisplayUnit.MILLIWATT)
        assertEquals("ses quatre décimales ont été avalées au retour", "1234,5678", power.text(0))
        assertEquals(1234.5678, power.milliwatts!!, 0.0)

        // (c) And on the state that carries most of the tools.
        val fibre = fibreState()
        fibre.edit(0, "1234,5678")
        fibre.unit(0, "km")
        assertEquals("1.235", fibre.text[0])
        fibre.unit(0, "m")
        assertEquals("ses quatre décimales ont été avalées au retour", "1234,5678", fibre.text[0])
        assertEquals(1234.5678, fibre.values[0]!!, 0.0)

        // THE FIRST BOUND: a text he writes next is his, and the old one is gone.
        fibre.edit(0, "7")
        fibre.unit(0, "km"); fibre.unit(0, "m")
        assertEquals("7", fibre.text[0])
        assertEquals(7.0, fibre.values[0]!!, 0.0)

        // THE SECOND BOUND: a quantity that MOVES takes the claim with it. Two
        // neighbouring entries make his field the solved one, and it reads four digits.
        val moved = fibreState()
        moved.edit(0, "1234,5678")
        moved.edit(1, "1000"); moved.edit(2, "1,468")
        assertEquals(0, moved.calculated)
        assertEquals(valueText(moved.values[0]!!), moved.text[0])
        assertNotEquals("1234,5678", moved.text[0])

    }

    /** THE SAME CLAUSE, MEASURED, over the same 210 values and twenty-one decades, on
     * the three states that offer a unit menu: every return hands his characters back
     * and the quantity does not move by one bit. Held apart from the named gestures
     * above so that the figures of a run are written even when an earlier assertion
     * fails — a campaign that stops before it measures leaves the last file behind and
     * it reads like a measurement of this run. */
    @Test fun theUnitRoundTripIsMeasuredOverTwentyOneDecades() {
        val photon = WavelengthConverterState()
        val nanometre = photon.menus[0].indexOfFirst { it.symbol == "nm" }
        val micrometre = photon.menus[0].indexOfFirst { it.symbol == "µm" }
        val trips = listOf(RoundTrip("LinkedInputs (m ⇄ km)"), RoundTrip("Longueur d’onde (nm ⇄ µm)"),
            RoundTrip("Puissance (mW ⇄ dBm)"))
        sweep.forEach { value ->
            val typedText = editText(value)

            val length = fibreState()
            length.edit(0, typedText)
            val metres = length.values[0]!!
            length.unit(0, "km"); length.unit(0, "m")
            trips[0].step(typedText, length.text[0], metres, length.values[0], "L")

            val wave = WavelengthConverterState()
            wave.edit(0, typedText)
            val exact = wave.canonical!!
            wave.unit(0, micrometre); wave.unit(0, nanometre)
            trips[1].step(typedText, wave.raw, exact, wave.canonical, "λ")

            val level = PowerConverterState()
            level.edit(0, typedText)
            val milliwatts = level.milliwatts!!
            level.unit(0, PowerDisplayUnit.DBM); level.unit(0, PowerDisplayUnit.MILLIWATT)
            trips[2].step(typedText, level.text(0), milliwatts, level.milliwatts, "P")
        }
        report("2026-11-22_native-unit-roundtrip.txt", listOf(
            "lab-in-pocket — aller-retour d’unité : ce que l’utilisateur retrouve, couche native",
            "balayage : ${sweep.size} valeurs, mantisses ${mantissas.size}, décades -10..10",
            "règle : au retour sous l’unité de saisie, ses caractères, et la grandeur au bit") +
            trips.map(RoundTrip::toString))
        trips.forEach { trip ->
            assertEquals("${trip.name} : un aller-retour a avalé sa saisie — ${trip.example}",
                0, trip.swallowed)
            assertEquals("${trip.name} : la grandeur a bougé — ${trip.worst}", 0.0, trip.error, 0.0)
            assertEquals("${trip.name} : balayage trop court", sweep.size, trip.returned)
        }
        assertTrue("balayage trop court : ${sweep.size} valeurs", sweep.size >= 200)
    }

    /** A rotation saves whose characters each text is, so it cannot quietly put back the
     * behaviour of 0.12.2: the round trip measured above still hands his digits back on
     * the far side of a saver. */
    @Test fun aRotationKeepsTheRoundTripItsOwner() {
        val scope = SaverScope { true }

        val photon = WavelengthConverterState()
        photon.edit(0, "1550,0037")
        @Suppress("UNCHECKED_CAST")
        val photonBundle = with(scope) { with(WavelengthConverterState.Saver) { save(photon) } } as List<String>
        val photonBack = WavelengthConverterState.Saver.restore(photonBundle)!!
        photonBack.unit(0, photonBack.menus[0].indexOfFirst { it.symbol == "µm" })
        photonBack.unit(0, photonBack.menus[0].indexOfFirst { it.symbol == "nm" })
        assertEquals("1550,0037", photonBack.raw)
        assertEquals(1550.0037 * 1e-9, photonBack.canonical!!, 0.0)

        val power = PowerConverterState()
        power.edit(0, "1234,5678")
        @Suppress("UNCHECKED_CAST")
        val powerBundle = with(scope) { with(PowerConverterState.Saver) { save(power) } } as List<String>
        val powerBack = PowerConverterState.Saver.restore(powerBundle)!!
        powerBack.unit(0, PowerDisplayUnit.DBM); powerBack.unit(0, PowerDisplayUnit.MILLIWATT)
        assertEquals("1234,5678", powerBack.text(0))
        assertEquals(1234.5678, powerBack.milliwatts!!, 0.0)

        val labels = listOf("L", "t", "n")
        val menus = listOf(lengthUnits, timeUnits, listOf(MeasureUnit("1", 1.0)))
        val defaults = listOf<Double?>(null, null, 1.468)
        val solve: (Int, List<Double>) -> Double = { target, v -> when (target) {
            0 -> FiberMath.lengthMetres(v[1], v[2])
            1 -> FiberMath.transitSeconds(v[0], v[2])
            else -> FiberMath.groupIndex(v[0], v[1])
        } }
        val fibre = LinkedInputs(labels, menus, defaults, solve)
        fibre.edit(0, "1234,5678")
        val saver = linkedInputsSaver(labels, menus, defaults) { solve }
        @Suppress("UNCHECKED_CAST")
        val fibreBundle = with(scope) { with(saver) { save(fibre) } } as List<String>
        val fibreBack = linkedInputsSaver(labels, menus, defaults) { solve }.restore(fibreBundle)!!
        fibreBack.unit(0, "km"); fibreBack.unit(0, "m")
        assertEquals("1234,5678", fibreBack.text[0])
        assertEquals(1234.5678, fibreBack.values[0]!!, 0.0)

        // A bundle written before 0.12.3 carries no owner, so its text is a reading for
        // every purpose and the round trip writes four digits — never seventeen.
        val legacy = linkedInputsSaver(labels, menus, defaults) { solve }
            .restore(fibreBundle.take(2 + labels.size * 3 + 1))!!
        legacy.unit(0, "km"); legacy.unit(0, "m")
        assertEquals(valueText(1234.5678), legacy.text[0])
        assertEquals(1234.5678, legacy.values[0]!!, 0.0)
    }

    /** [LinkedInputs], which carries most of the tools: a length typed in metres, read
     * in kilometres, and the transit time the solver answers. */
    private fun solverFields(): Measure {
        val measure = Measure("LinkedInputs (L, t)")
        sweep.forEach { metres ->
            val s = fibreState()
            val typed = editText(metres)
            s.edit(0, typed)
            // 3. His own text, while nothing moved: his characters, not a rendering.
            assertEquals("saisie reformatée derrière l’utilisateur", typed, s.text[0])
            val exact = s.values[0]!!
            val solved = s.values[1]!!

            // The solved time, read then handed back unchanged.
            measure.shown(s.text[1], editText(solved / s.unitAt(1).scale), "t", ::digitsOf)
            measure.read(solved, s.text[1], "t") { it * s.unitAt(1).scale }
            s.edit(1, s.text[1])
            measure.kept(solved, s.values[1], "t rendu")

            // His own field, re-rendered under the kilometre, read then handed back.
            val own = fibreState()
            own.edit(0, typed)
            own.unit(0, "km")
            measure.shown(own.text[0], editText(exact / lengthScales.unit("km").scale), "L en km", ::digitsOf)
            measure.read(exact, own.text[0], "L en km") { it * lengthScales.unit("km").scale }
            own.edit(0, own.text[0])
            measure.kept(exact, own.values[0], "L en km rendu")
        }
        return measure
    }

    /** λ₀ typed in nanometres, read in micrometres, and the frequency beside it. */
    private fun photonFields(): Measure {
        val measure = Measure("Longueur d’onde (λ, ν)")
        sweep.forEach { metres ->
            val s = WavelengthConverterState()
            val typed = editText(metres / 1e-9)
            s.edit(0, typed)
            assertEquals("saisie reformatée derrière l’utilisateur", typed, s.raw)
            val exact = s.canonical!!
            val frequency = s.values!![1]

            measure.shown(s.text(1), editText(frequency / s.unitAt(1).scale), "ν", ::digitsOf)
            measure.read(frequency, s.text(1), "ν") { it * s.unitAt(1).scale }
            s.edit(1, s.text(1))
            measure.kept(frequency, s.canonical, "ν rendue")

            val own = WavelengthConverterState()
            own.edit(0, typed)
            own.unit(0, own.menus[0].indexOfFirst { it.symbol == "µm" })
            measure.shown(own.raw, editText(exact / 1e-6), "λ en µm", ::digitsOf)
            measure.read(exact, own.raw, "λ en µm") { it * 1e-6 }
            own.edit(0, own.raw)
            measure.kept(exact, own.canonical, "λ en µm rendue")
        }
        return measure
    }

    /** The worst case of the application: on a field set to dBm the four digits are four
     * digits OF DECIBELS, so a tenth of a decibel is 2,3 % of power. */
    private fun powerFields(): Measure {
        val measure = Measure("Puissance (mW, dBm)")
        sweep.forEach { milliwatts ->
            val s = PowerConverterState()
            val typed = editText(milliwatts)
            s.edit(0, typed)
            assertEquals("saisie reformatée derrière l’utilisateur", typed, s.raw)
            val exact = s.milliwatts!!
            val dbm = PowerDisplayUnit.DBM.fromMilliwatts(exact)

            measure.shown(s.text(1), editText(dbm), "niveau dBm", ::digitsOf)
            measure.read(exact, s.text(1), "niveau dBm") { PowerDisplayUnit.DBM.toMilliwatts(it) }
            s.edit(1, s.text(1))
            measure.kept(exact, s.milliwatts, "niveau dBm rendu")

            val own = PowerConverterState()
            own.edit(0, typed)
            own.unit(0, PowerDisplayUnit.DBM)
            measure.shown(own.raw, editText(dbm), "sa puissance en dBm", ::digitsOf)
            measure.read(exact, own.raw, "sa puissance en dBm") { PowerDisplayUnit.DBM.toMilliwatts(it) }
            own.edit(0, own.raw)
            measure.kept(exact, own.milliwatts, "sa puissance en dBm rendue")
        }
        return measure
    }

    /** Loss, transmission and attenuation: fixed units, so the rounding of a reading is
     * all there is to lose — and in decibels it is amplified exactly as in dBm. */
    private fun ratioFields(): Measure {
        val measure = Measure("Rapport (%, dB)")
        val transmissions = sweep.filter { it <= 100.0 && it >= 1e-10 }
        assertTrue("balayage de rapports trop court : ${transmissions.size}", transmissions.size >= 100)
        transmissions.forEach { transmitted ->
            val s = AttenuationConverterState()
            val typed = editText(transmitted)
            s.edit(1, typed)
            assertEquals("saisie reformatée derrière l’utilisateur", typed, s.raw)
            listOf(0, 2).forEach { index ->
                val reread = AttenuationConverterState()
                reread.edit(1, typed)
                val exact = reread.quantities[index]!!
                measure.shown(reread.text(index), editText(exact), "champ $index", ::digitsOf)
                measure.read(exact, reread.text(index), "champ $index") { it }
                reread.edit(index, reread.text(index))
                measure.kept(exact, reread.quantities[index], "champ $index rendu")
            }
        }
        return measure
    }

    /** The two conversions added on 23 November (ℓouis's point 3). They hold a field's
     * text like the four states above, so the same four properties are measured on them
     * here rather than asserted again in their own test. Both domains are non-negative,
     * so the sweep is taken positive. */
    private fun pairFields(conversion: PairConversion): Measure {
        // Named by its units, which no language translates: its labels are now resources.
        val measure = Measure(conversion.units.joinToString(" / "))
        val values = sweep.filter { it > 0.0 }
        assertTrue("balayage trop court : ${values.size}", values.size >= 200)
        values.forEach { entered ->
            conversion.labels.indices.forEach { index ->
                val s = PairConverterState(conversion)
                val typed = editText(entered)
                s.edit(index, typed)
                assertEquals("saisie reformatée derrière l’utilisateur", typed, s.raw)
                val other = 1 - index
                val exact = s.quantities[other] ?: return@forEach
                measure.shown(s.text(other), editText(exact), "champ $other", ::digitsOf)
                measure.read(exact, s.text(other), "champ $other") { it }
                s.edit(other, s.text(other))
                measure.kept(exact, s.quantities[other], "champ $other rendu")
            }
        }
        return measure
    }

    /** Beside the build outputs, never in the sources: a figure of this run that the
     * next one can be compared with. A station where that directory cannot be written
     * still measures everything above. */
    private fun report(measures: List<Measure>) = report("2026-11-22_native-displayed-digits.txt", listOf(
        "lab-in-pocket — chiffres affichés et précision rendue, couche native",
        "balayage : ${sweep.size} valeurs, mantisses ${mantissas.size}, décades -10..10",
        "règle : au plus $DISPLAYED_DIGITS chiffres significatifs et 10 caractères lus ;",
        "        erreur NULLE sur la grandeur retenue à côté du texte, et NON NULLE sur le nombre lu,",
        "        qui est arrondi à $DISPLAYED_DIGITS chiffres — c’est le but, et les deux sont mesurées") +
        measures.map(Measure::toString))

    private fun report(name: String, lines: List<String>) {
        println(lines.joinToString("\n"))
        runCatching {
            var directory: File = File(System.getProperty("user.dir") ?: ".").absoluteFile
            while (directory.name != "android") directory = directory.parentFile ?: return@runCatching
            val output = File(directory, "build/agent-probes/" + name)
            output.parentFile?.mkdirs()
            output.writeText(lines.joinToString("\n") + "\n")
        }
    }
}
