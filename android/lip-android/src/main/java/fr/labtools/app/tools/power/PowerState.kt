package fr.labtools.app.tools.power

import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.listSaver
import androidx.compose.runtime.saveable.rememberSaveable
import fr.labtools.app.core.*

/** Display units only: the scientific quantity is always stored in milliwatts.
 * dBm is logarithmic and deliberately does not masquerade as a MeasureUnit scale. */
enum class PowerDisplayUnit(val symbol: String, internal val milliwattsPerUnit: Double?) {
    KILOWATT("kW", 1e6), WATT("W", 1000.0), MILLIWATT("mW", 1.0), MICROWATT("µW", 1e-3),
    NANOWATT("nW", 1e-6), PICOWATT("pW", 1e-9), DBM("dBm", null);

    fun toMilliwatts(value: Double): Double = milliwattsPerUnit?.let {
        nonNegative(value, PowerMath.POWER)
        representable(value * it, value == 0.0)
    } ?: PowerMath.toMilliwatts(value)

    fun fromMilliwatts(value: Double): Double = milliwattsPerUnit?.let {
        nonNegative(value, PowerMath.POWER)
        representable(value / it, value == 0.0)
    } ?: PowerMath.toDbm(value)

    /** Menus offered to the user, distinct from [entries]. Every constant above stays
     * declared and convertible: a saved state restores its unit by name, and a value
     * held in a retired unit is still read. Only what a menu OFFERS is reduced.
     * dBm belongs to every absolute-power menu, as the project rule requires. */
    companion object {
        /** Every menu runs from the largest unit down — ℓouis's ticket of 22 November —
         * with dBm last, because a logarithmic level has no magnitude to sort by. These
         * menus carry no default: each screen names the unit it starts on (the power
         * converter opens on mW and dBm, PowerConverterState.selected), so the sort below
         * cannot move a default the way it would have in the embedded pages. */
        private fun menu(vararg units: PowerDisplayUnit): List<PowerDisplayUnit> =
            units.sortedWith(compareBy({ it.milliwattsPerUnit == null }, { -(it.milliwattsPerUnit ?: 0.0) }))
        /** Average and peak powers of a source: no µW, no nW, no pW. */
        val averageMenu = menu(MILLIWATT, WATT, KILOWATT, DBM)
        /** Optical level measured at a port, where −30 dBm = 1 µW is the usual floor. */
        val measuredLevelMenu = menu(MICROWATT, MILLIWATT, WATT, DBM)
        /** The generic power converter, which is not tied to one instrument. Being
         * generic, it offers every linear decade a converter is asked for, kW included,
         * so the same conversion is never typed differently from one screen to another. */
        val converterMenu = menu(MICROWATT, MILLIWATT, WATT, KILOWATT, DBM)

        /** What a field actually offers: [declared], plus the unit in effect when that
         * unit has left the menu. A quantity the user has not touched is never
         * requalified — a state restored in pW is still shown and edited in pW — while
         * a field that does not already hold the retired unit is never offered it.
         * Declared here, once, so the screens cannot drift from the rule or from the
         * test that pins it. */
        fun offered(declared: List<PowerDisplayUnit>, current: PowerDisplayUnit): List<PowerDisplayUnit> =
            if(current in declared) declared else menu(*(declared + current).toTypedArray())
    }
}

/** Both conversion sides are editable. The power is held in milliwatts beside the texts
 * and is the only thing converted, so no rounded text is ever re-parsed: changing a menu
 * reads the stored power and writes a reading of four digits, and an input event that
 * hands a reading back unchanged keeps that power exactly (see [edit]). Text and stored
 * power are the two halves of labtoolsDisplayMemory (field-adapters.js), which is how
 * the page shows four digits without losing any. The four digits of a reading matter
 * more here than anywhere else, because on a field set to dBm they are four digits OF
 * DECIBELS: a tenth of a dB is a 2,3 % change of power, so re-parsing a dBm readout
 * costs over twenty times what re-parsing a linear one costs. */
@Stable class PowerConverterState {
    var milliwatts by mutableStateOf<Double?>(null)
        private set
    var source by mutableIntStateOf(0)
        private set
    var raw by mutableStateOf("")
        private set
    val selected = mutableStateListOf(PowerDisplayUnit.MILLIWATT, PowerDisplayUnit.DBM)
    /** One [DisplayMemory] per side: own() of labtoolsDisplayMemory. Only the edited
     * side has characters of his on screen, so only its memory can be given back; one
     * per side is what the page holds, and what stops a text reaching the other side. */
    private val typed = List(selected.size) { DisplayMemory() }
    private var inputError by mutableStateOf<Bilingual?>(null)

    /** Why a side shows nothing, in both languages; a screen shows it in the language in
     * effect. [error] is its French text, the message this state always gave. */
    val problem: Bilingual? get() = inputError ?: milliwatts?.let { value ->
        selected.firstNotNullOfOrNull { unit -> runCatching { unit.fromMilliwatts(value) }.exceptionOrNull()?.let(::explanationOf) }
    }
    val error: String? get() = problem?.fr

    fun text(index: Int): String = if(index == source) raw else milliwatts?.let { value ->
        runCatching { valueText(selected[index].fromMilliwatts(value)) }.getOrDefault("")
    }.orEmpty()

    /** A rendering never writes: an input event that hands back, character for
     * character, the text this field already shows carries no new power, so the EXACT
     * power that reading was drawn from stands and only the edited side changes. The
     * four-digit readout of the other side is therefore never what a conversion starts
     * from. Any text the user really changed is parsed, as before. */
    fun edit(index: Int, input: String) {
        val unchanged = milliwatts.takeIf { isRendering(text(index), input) }
        source = index; raw = input; inputError = null
        if(unchanged != null) { milliwatts = unchanged; return }
        parse(index, input)
        // A text he really changed is his, with the power and the unit it was read as.
        typed[index].typed(input, milliwatts, selected[index].symbol)
    }

    private fun parse(index: Int, input: String) {
        milliwatts = null
        // This explicit limiting token belongs to presentation, not the finite numerical solver.
        if(selected[index] == PowerDisplayUnit.DBM && input.trim().replace('−', '-') == "-∞") {
            milliwatts = 0.0
            return
        }
        val number = parseNumber(input) ?: run {
            if(input.isNotBlank()) inputError = FINITE_OR_MINUS_INFINITY
            return
        }
        try { milliwatts = selected[index].toMilliwatts(number) }
        catch(failure: IllegalArgumentException) { inputError = explanationOf(failure) }
    }

    fun unit(index: Int, unit: PowerDisplayUnit) {
        // A unit that has not moved rewrites nothing, so re-picking the unit in effect
        // never touches the characters the user chose.
        if(selected[index] == unit) return
        selected[index] = unit
        val canonical = milliwatts
        if(index == source) {
            // His characters rendered a power in the unit he had chosen; under another
            // unit they render nothing, so the field becomes a reading of four digits —
            // 1234,5678 mW reads "30.92" dBm and not "30.915149455092013". Those four
            // digits are DECIBELS, which is why nothing may re-parse them: the exact
            // power stays here and [edit] hands it back when the reading returns
            // unchanged. A text that could not be read is re-read under the new unit, so
            // −∞ in dBm still becomes zero power.
            // Back under the unit he typed in, his own characters return whole, because
            // [typed] still holds them for this power — own(), on the page. Until 0.12.3
            // the reading was written in both directions, so 1234,5678 mW read in dBm
            // came back "1234" and his four decimals were gone for good.
            if(canonical == null) {
                inputError = null; parse(index, raw)
                // His text is now read in the NEW unit, so that is what it renders.
                typed[index].typed(raw, milliwatts, unit.symbol)
            }
            else raw = typed[index].own(canonical, unit.symbol)
                ?: runCatching { valueText(unit.fromMilliwatts(canonical)) }.getOrDefault("")
        }
    }

    companion object {
        private val FINITE_OR_MINUS_INFINITY = Bilingual("Nombre fini attendu, ou −∞ en dBm.", "A finite number expected, or −∞ in dBm.")

        val Saver = listSaver<PowerConverterState, String>(
            save = { state -> listOf(state.milliwatts?.toString().orEmpty(), state.source.toString(), state.raw,
                state.selected[0].name, state.selected[1].name, state.inputError?.fr.orEmpty()) +
                // Whose characters the text is, so a rotation does not put back the
                // 0.12.2 behaviour, where a unit change destroyed his digits.
                state.selected.indices.flatMap { state.typed[it].saved() } },
            restore = { saved -> PowerConverterState().apply {
                milliwatts = saved[0].toDoubleOrNull()
                source = saved[1].toIntOrNull()?.takeIf { it in selected.indices } ?: 0
                raw = saved[2]
                // Restored by NAME, never by position, and an unknown name keeps the
                // field's own default instead of throwing on the way back from a rotation.
                selected.indices.forEach { index ->
                    selected[index] = PowerDisplayUnit.entries.firstOrNull { it.name == saved[3 + index] }
                        ?: selected[index]
                }
                // The bundle holds the French text of the error, as it always did; the error
                // itself is read again from the text and the unit, which is what produced it,
                // so it comes back in both languages.
                if(saved[5].isNotEmpty()) parse(source, raw)
                // A bundle written before this memory existed has none, and its text is
                // then a reading for every purpose.
                selected.indices.forEach { index ->
                    val own = 6 + index * 3
                    if(saved.size > own + 2) typed[index].restore(saved[own], saved[own + 1], saved[own + 2])
                }
            } }
        )
    }
}

@Composable fun rememberPowerConverterState() = rememberSaveable(saver = PowerConverterState.Saver) { PowerConverterState() }
