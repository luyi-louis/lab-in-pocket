package fr.labtools.app.tools.attenuation

import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.listSaver
import androidx.compose.runtime.saveable.rememberSaveable
import fr.labtools.app.core.*
import fr.labtools.app.ui.QuantityOrigin
import fr.labinpocket.android.R

/** Loss, transmission and attenuation of one power ratio: one entry determines the three.
 *
 * The measurement is held beside the text, in the unit of the field it was entered in,
 * and the three quantities are recomputed from it. That pair is labtoolsDisplayMemory
 * (field-adapters.js) in this layer, and this screen needs it more than any other: the
 * decibel reading is rounded to four digits like every other reading, and adopting those
 * four digits as the measurement would replace the 100/3 % the ratio really is by the
 * 33,33 % on screen — in decibels, as in dBm, a tenth of a unit is 2,3 % of power. With
 * the quantity held beside the text, the field the user touches is adopted — as
 * [fr.labtools.app.ui.LinkedInputs], the two other converters and labtoolsLinkedEdit on
 * the page all do — and the quantity that reading renders stands whole. Held in a class
 * of its own so that rule is exercised by a test and not only by reading the screen. */
@Stable class AttenuationConverterState {
    /** String resources: the state holds no language, the screen reads them in its own. */
    val labels = listOf(R.string.lip_attenuation_loss, R.string.lip_attenuation_transmission, R.string.lip_attenuation_attenuation)

    var source by mutableIntStateOf(0)
        private set
    var raw by mutableStateOf("")
        private set
    /** The measurement itself: the quantity of field [source], in that field's own unit
     * (a percentage, or decibels). Never shown, so nothing rounds it. */
    var canonical by mutableStateOf<Double?>(null)
        private set

    private val attempt: Result<Attenuation>?
        get() = canonical?.let { value -> runCatching {
            when (source) {
                0 -> AttenuationMath.fromLoss(value)
                1 -> AttenuationMath.fromTransmission(value)
                else -> AttenuationMath.fromDb(value)
            }
        } }
    private val answer: Attenuation? get() = attempt?.getOrNull()
    /** Why the quantities are missing, in both languages; [error] is its French text. */
    val problem: Bilingual? get() = attempt?.exceptionOrNull()?.let(::explanationOf)
    val error: String? get() = problem?.fr
    /** The three quantities, in the unit each field shows; null where none is known. */
    val quantities: List<Double?>
        get() = answer.let { listOf(it?.lostPercent, it?.transmittedPercent, it?.db) }

    /** Fixed units: a ratio has no menu, so no quantity here is ever rescaled. */
    fun unit(index: Int): String = if (index == 2) "dB" else "%"

    /** What field [index] shows: the edited field the user's own text, the two others
     * the four-digit READING of their quantity. */
    fun text(index: Int): String =
        if (index == source) raw else quantities[index]?.let(::valueText).orEmpty()

    fun origin(index: Int): QuantityOrigin =
        if (index != source && answer != null) QuantityOrigin.CALCULATED else QuantityOrigin.INPUT

    /** A rendering never writes, and the field the user touched is the one he starts
     * from. An input event that hands back, character for character, the text the field
     * already shows — an IME recomposition, an identical paste, a tap that re-emits the
     * line — carries no measurement: the EXACT quantity that reading was drawn from
     * becomes the measurement, never a re-parse of its four digits. The field is adopted
     * all the same, because he did touch it, so re-entering the value he reads in the
     * attenuation field makes the screen compute FROM the attenuation. Only a text he
     * really changed is parsed.
     *
     * A reading that is not a finite number is no measurement to start from: an
     * attenuation of +∞ is a transmission of exactly zero, which no decibel entry can
     * express, so the field is adopted and left without a quantity until he types one.
     * The page answers the same way, through the finite check in its own setBase. */
    fun edit(index: Int, input: String) {
        val reading = (if (index == source) canonical else quantities[index])
            ?.takeIf { isRendering(text(index), input) }
        source = index; raw = input
        canonical = (reading ?: parseNumber(input))?.takeIf { it.isFinite() }
    }

    companion object {
        /** The measurement through Double.toString, which loses nothing and is never
         * shown, beside the text exactly as it was typed. A bundle written before the
         * measurement was held apart carries only the text: it is read back through
         * [parseNumber], which is what that shape of this screen did at every keystroke. */
        val Saver = listSaver<AttenuationConverterState, String>(
            save = { listOf(it.source.toString(), it.raw, it.canonical?.toString().orEmpty()) },
            restore = { saved -> AttenuationConverterState().apply {
                source = saved[0].toIntOrNull()?.takeIf { it in labels.indices } ?: 0
                raw = saved[1]
                canonical = saved.getOrNull(2)?.toDoubleOrNull() ?: parseNumber(raw)
            } }
        )
    }
}

/** Under an explicit key: a bundle written by an earlier shape of this screen can then
 * never be handed to this saver. */
@Composable fun rememberAttenuationConverterState() =
    rememberSaveable(key = "attenuation-converter", saver = AttenuationConverterState.Saver) {
        AttenuationConverterState()
    }
