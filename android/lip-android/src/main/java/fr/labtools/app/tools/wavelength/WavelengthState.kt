package fr.labtools.app.tools.wavelength

import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.listSaver
import androidx.compose.runtime.saveable.rememberSaveable
import fr.labtools.app.core.*
import fr.labtools.app.ui.QuantityOrigin
import fr.labinpocket.android.R

/** λ₀, ν and E of one photon: one entry determines the three.
 *
 * The quantity is held in SI beside the texts and is the only thing ever converted, so
 * no four-digit reading is ever re-parsed. That pair — the short text and the exact
 * quantity it renders — is labtoolsDisplayMemory (field-adapters.js) in this layer:
 * changing a menu reads the stored quantity and writes a reading of four digits; an
 * input event that hands a reading back unchanged keeps that quantity exactly; and the
 * characters the user typed are left alone for as long as they render his quantity in
 * his unit. Held in a class of its own, beside its screen as PowerConverterState is, so
 * those three rules are exercised by a test and not only by reading the screen. */
@Stable class WavelengthConverterState {
    /** String resources: the state holds no language, the screen reads them in its own. */
    val labels = listOf(R.string.lip_wavelength_lambda, R.string.lip_wavelength_frequency, R.string.lip_wavelength_energy)
    /** The photon-energy menu is declared here because it belongs to this screen alone.
     * J is the largest and so is shown first, while eV stays the default: a photon is
     * read in eV, and a conversion table is not a preference. */
    private val energyScales = listOf(MeasureUnit("eV", WavelengthMath.ELECTRON_VOLT),
        MeasureUnit("meV", WavelengthMath.ELECTRON_VOLT * 1e-3), MeasureUnit("J", 1.0))
    val menus = listOf(wavelengthUnits, frequencyUnits,
        unitMenu(energyScales, "eV", "meV", "J"))

    /** The quantity the user last entered, in SI, and the text he entered it as. */
    var source by mutableIntStateOf(0)
        private set
    var raw by mutableStateOf("")
        private set
    var canonical by mutableStateOf<Double?>(null)
        private set
    /** The chosen display units, held by SYMBOL, never by position: a menu can lose an
     * entry or be reordered without a remembered choice turning into another unit. */
    private val selected = menus.map { it.defaultUnit.symbol }.toMutableStateList()
    /** One [DisplayMemory] per field: own() of labtoolsDisplayMemory. Only the source
     * field has characters of his on screen, so only its memory can ever be given back,
     * but one memory per field is what the page holds and what keeps a text from being
     * handed to the wrong field. */
    private val typed = labels.indices.map { DisplayMemory() }

    /** The unit in effect for quantity [index]; a symbol absent from the menu yields
     * the menu default rather than throwing. */
    fun unitAt(index: Int): MeasureUnit =
        menus[index].unitOrNull(selected.getOrNull(index).orEmpty()) ?: menus[index].defaultUnit
    /** Position of [unitAt] in the menu, for a menu widget that addresses by position. */
    fun selectedIndex(index: Int): Int =
        menus[index].indexOfFirst { it.symbol == unitAt(index).symbol }.coerceAtLeast(0)

    private val calculation: Result<List<Double>>?
        get() = canonical?.let { runCatching { WavelengthMath.quantities(source, it) } }
    /** The three quantities in SI, or null while no entry determines them. */
    val values: List<Double>? get() = calculation?.getOrNull()
    /** Why the quantities are missing, in both languages; [error] is its French text. */
    val problem: Bilingual? get() = calculation?.exceptionOrNull()?.let(::explanationOf)
    val error: String? get() = problem?.fr

    /** What field [index] shows: the edited field the user's own text, the two others
     * the four-digit READING of their quantity — four digits being a rule of reading. */
    fun text(index: Int): String =
        if (index == source) raw
        else values?.get(index)?.let { valueText(it / unitAt(index).scale) }.orEmpty()

    fun origin(index: Int): QuantityOrigin =
        if (index != source && values != null) QuantityOrigin.CALCULATED else QuantityOrigin.INPUT

    /** The ONE way a quantity is written here. A rendering never writes: an input event
     * that hands back, character for character, the text the field already shows carries
     * no measurement, so the EXACT quantity that reading was drawn from stands and the
     * conversion goes on from it. Only a text the user really changed is parsed. */
    fun edit(index: Int, input: String) {
        // c/(c/λ) is not λ to the last bit, so the edited field's own quantity is the
        // source quantity itself, not what quantities() recomputes for its position.
        val unchanged = (if (index == source) canonical else values?.get(index))
            ?.takeIf { isRendering(text(index), input) }
        source = index; raw = input
        canonical = unchanged
            ?: parseNumber(input)?.let { runCatching { inSi(it, unitAt(index)) }.getOrNull() }
        // A text he really changed is his, with the quantity and the unit it was read
        // as; a rendering handed back unchanged leaves that memory as it was.
        if (unchanged == null) typed[index].typed(input, canonical, unitAt(index).symbol)
    }

    /** Choose by position, as a menu widget reports it. A position outside the menu, and
     * a unit that has not moved, both rewrite nothing: re-picking the unit in effect
     * never touches the characters the user chose. */
    fun unit(index: Int, choice: Int) {
        if (index !in selected.indices) return
        val unit = menus[index].getOrNull(choice)?.takeIf { it.symbol != unitAt(index).symbol } ?: return
        selected[index] = unit.symbol
        // Under another unit his characters render nothing, so the field becomes a
        // reading of four digits: 1550,0037 nm reads "1.55" µm and not
        // "1.5500037000000002". The quantity does not move, and handing that reading
        // back unchanged returns it whole (see [edit]) — render() then recall().
        // Back under the nanometre he typed in, his "1550,0037" returns whole as well,
        // because [typed] still holds it for this quantity — own(), on the page. Until
        // 0.12.3 the reading was written in both directions and his four decimals were
        // lost at the second menu change, with no way to ask for them back.
        if (index == source) canonical?.let {
            raw = typed[index].own(it, unit.symbol) ?: valueText(it / unit.scale)
        }
    }

    companion object {
        /** The canonical quantity through Double.toString, which loses nothing and is
         * never shown, the text exactly as it was typed, and each unit as a SYMBOL. */
        val Saver = listSaver<WavelengthConverterState, String>(
            save = { state -> listOf(state.source.toString(), state.raw, state.canonical?.toString().orEmpty()) +
                state.selected +
                // Whose characters the text is, so a rotation does not put back the
                // 0.12.2 behaviour, where a unit change destroyed his digits.
                state.labels.indices.flatMap { state.typed[it].saved() } },
            restore = { saved -> WavelengthConverterState().apply {
                source = saved[0].toIntOrNull()?.takeIf { it in labels.indices } ?: 0
                raw = saved[1]
                canonical = saved[2].toDoubleOrNull()
                // By SYMBOL only: an unknown or retired symbol keeps the field's own
                // default instead of designating whatever now sits at that position.
                selected.indices.forEach { i ->
                    menus[i].unitOrNull(saved.getOrElse(3 + i) { "" })?.let { selected[i] = it.symbol }
                    // A bundle written before this memory existed has none, and its text
                    // is then a reading for every purpose.
                    val own = 3 + labels.size + i * 3
                    if (saved.size > own + 2) typed[i].restore(saved[own], saved[own + 1], saved[own + 2])
                }
            } }
        )
    }
}

/** Under an explicit key, as the display units were before this state was gathered into
 * one object: a bundle written by an earlier shape of this screen can then never be
 * handed to this saver. */
@Composable fun rememberWavelengthConverterState() =
    rememberSaveable(key = "wavelength-converter", saver = WavelengthConverterState.Saver) {
        WavelengthConverterState()
    }
