package fr.labtools.app.tools.pairs

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.listSaver
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.annotation.StringRes
import androidx.compose.ui.res.stringResource
import fr.labinpocket.android.R
import fr.labtools.app.core.*
import fr.labtools.app.ui.*

/** One exact relation between two quantities, each field with its own fixed unit. Its texts
 * are string resources — the formula too, whose decimal separator follows the language. */
data class PairConversion(
    val key: String,
    @StringRes val labels: List<Int>,
    val units: List<String>,
    @StringRes val formula: Int,
    @StringRes val explanation: Int,
    /** Quantity of the second field, from the first. */
    val forward: (Double) -> Double,
    /** Quantity of the first field, from the second. */
    val backward: (Double) -> Double,
)

/** Feet to metres, as an exact relation of this library.
 *
 * NO SCREEN SHOWS IT SINCE 22 NOVEMBER: ℓouis asked that the imperial conversion stop
 * being limited to feet and metres, so the converter's fourth entry is now
 * [ImperialLengthScreen], which offers inches and feet against millimetres, centimetres
 * and metres from one menu each. This value stays exposed because lip-android is an
 * embeddable library and a host may want the plain relation; it is also what the
 * four-digit tests exercise over the positive decades. */
val feetToMetres = PairConversion(
    key = "length-foot",
    labels = listOf(R.string.lip_feet_feet, R.string.lip_feet_metres),
    units = listOf("ft", "m"),
    formula = R.string.lip_feet_formula,
    explanation = R.string.lip_feet_method,
    forward = PairMath::metresFromFeet,
    backward = PairMath::feetFromMetres,
)

val linearAbsorption = PairConversion(
    key = "absorption-linear",
    labels = listOf(R.string.lip_absorption_linear, R.string.lip_absorption_attenuation),
    units = listOf("m⁻¹", "dB/m"),
    formula = R.string.lip_absorption_formula,
    explanation = R.string.lip_absorption_method,
    forward = PairMath::dbPerMetreFromLinear,
    backward = PairMath::linearFromDbPerMetre,
)

/** Two linked fields holding the same discipline as the three other converters: the
 * measurement lives beside the text, in the unit of the field it was entered in, and a
 * reading handed back unchanged never becomes that measurement. Kept out of the
 * @Composable so a test exercises it — lip-android has neither Robolectric nor
 * compose-ui-test, so a guard left inside a composable is measured by nothing. */
@Stable class PairConverterState(val conversion: PairConversion) {
    var source by mutableIntStateOf(0)
        private set
    var raw by mutableStateOf("")
        private set
    /** The measurement itself: the quantity of field [source], in that field's unit.
     * Never shown, so nothing rounds it. */
    var canonical by mutableStateOf<Double?>(null)
        private set

    private val attempt: Result<Double>?
        get() = canonical?.let { value ->
            runCatching { if (source == 0) conversion.forward(value) else conversion.backward(value) }
        }
    /** Why the other quantity has none, in both languages; [error] is its French text. */
    val problem: Bilingual? get() = attempt?.exceptionOrNull()?.let(::explanationOf)
    val error: String? get() = problem?.fr

    /** The two quantities, in the unit each field shows; null where none is known. */
    val quantities: List<Double?>
        get() = attempt?.getOrNull().let { other ->
            if (source == 0) listOf(canonical, other) else listOf(other, canonical)
        }

    fun unit(index: Int): String = conversion.units[index]

    /** The edited field shows the user's own text, the other the four-digit READING. */
    fun text(index: Int): String =
        if (index == source) raw else quantities[index]?.let(::valueText).orEmpty()

    fun origin(index: Int): QuantityOrigin =
        if (index != source && quantities[index] != null) QuantityOrigin.CALCULATED else QuantityOrigin.INPUT

    /** A rendering never writes, and the field the user touched is the one he starts
     * from: re-entering the value he reads in the metre field makes the screen compute
     * FROM metres, with the EXACT quantity that reading was drawn from rather than a
     * re-parse of its four digits. Only a text he really changed is parsed. */
    fun edit(index: Int, input: String) {
        val reading = (if (index == source) canonical else quantities[index])
            ?.takeIf { isRendering(text(index), input) }
        source = index; raw = input
        canonical = (reading ?: parseNumber(input))?.takeIf { it.isFinite() }
    }

    companion object {
        fun saver(conversion: PairConversion) = listSaver<PairConverterState, String>(
            save = { listOf(it.source.toString(), it.raw, it.canonical?.toString().orEmpty()) },
            restore = { saved -> PairConverterState(conversion).apply {
                source = saved[0].toIntOrNull()?.takeIf { it in conversion.labels.indices } ?: 0
                raw = saved[1]
                canonical = saved.getOrNull(2)?.toDoubleOrNull() ?: parseNumber(raw)
            } }
        )
    }
}

@Composable fun rememberPairConverterState(conversion: PairConversion) =
    rememberSaveable(key = "pair-${conversion.key}", saver = PairConverterState.saver(conversion)) {
        PairConverterState(conversion)
    }

@Composable fun PairConverterScreen(conversion: PairConversion) {
    val state = rememberPairConverterState(conversion)
    ToolPage {
        conversion.labels.forEachIndexed { index, label ->
            NumberField(stringResource(label), state.text(index), { state.edit(index, it) },
                unit = state.unit(index), origin = state.origin(index))
        }
        state.problem?.let { Text(it.shown(), color = MaterialTheme.colorScheme.error) }
        Method(stringResource(conversion.formula), stringResource(conversion.explanation))
    }
}
