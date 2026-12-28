package fr.labtools.app.core

import java.math.BigDecimal
import java.math.MathContext
import java.math.RoundingMode

const val LIGHT_SPEED = 299_792_458.0 // Exact SI value, m/s.

/** Decimal comma or point, optional scientific exponent; no ambiguous grouping. */
fun parseNumber(text: String): Double? {
    val normalized = text.trim().replace('−', '-').replace(',', '.')
    if (!Regex("[+-]?(?:[0-9]+(?:\\.[0-9]*)?|\\.[0-9]+)(?:[eE][+-]?[0-9]+)?").matches(normalized)) return null
    val value = normalized.toDoubleOrNull()?.takeIf { it.isFinite() } ?: return null
    // Do not silently turn a nonzero, unrepresentable input into zero.
    if (value == 0.0 && normalized.substringBefore('e').substringBefore('E').any { it in '1'..'9' }) return null
    return value
}

/* Domain checks. [label] names the quantity in both languages — « La puissance », "The
 * power" — and each check composes its sentence in both. The French sentence is the one
 * these checks have always written, word for word, and it stays the exception's message
 * (BilingualArgumentException); the English one is what a screen shows in English. */

fun finite(value: Double, label: Bilingual): Double {
    requireThat(value.isFinite()) { Bilingual("${label.fr} doit être un nombre fini.", "${label.en} must be a finite number.") }
    return value
}

fun positive(value: Double, label: Bilingual): Double {
    finite(value, label)
    requireThat(value > 0.0) { Bilingual("${label.fr} doit être strictement positif.", "${label.en} must be strictly positive.") }
    return value
}

fun nonNegative(value: Double, label: Bilingual): Double {
    finite(value, label)
    requireThat(value >= 0.0) { Bilingual("${label.fr} doit être positif ou nul.", "${label.en} must be zero or positive.") }
    return value
}

/** The sentence [representable] throws, exposed so a screen and a test can name it. */
val OUT_OF_RANGE = Bilingual("Résultat hors de la plage numérique. Changez d’unité ou de valeur.",
    "Result outside the numerical range. Change the unit or the value.")

fun representable(value: Double, allowZero: Boolean = true): Double {
    requireThat(value.isFinite() && (allowZero || value != 0.0)) { OUT_OF_RANGE }
    return value
}

/** Four significant digits, once, for the whole application. */
const val DISPLAYED_DIGITS = 4
/** HALF_UP applied to the EXACT binary value of the Double. That is what JavaScript's
 * Number.prototype.toPrecision specifies, so it is what the web layer rounds with, and
 * the web layer is the reference because it carries most of the calculators.
 * BigDecimal.valueOf would instead round the shortest decimal that prints the Double,
 * and the two disagree on an apparent tie: 1,2345 W read "1,235" here and "1,234" on
 * the page. BigDecimal(value) reads the binary expansion 1,2344999999999999307…, so
 * both now answer 1,234. */
private val SIGNIFICANT = MathContext(DISPLAYED_DIGITS, RoundingMode.HALF_UP)
/** A plain decimal is written inside [1e-4, 1e6[; outside it, a scientific form. */
private val SMALLEST_PLAIN = BigDecimal("0.0001")
private val LARGEST_PLAIN = BigDecimal("1000000")

/** ONE rounding rule with two spellings of its result — the same division the web layer
 * draws between labtoolsValueText (field-adapters.js) and labtoolsDisplayText
 * (interactive-figure.js).
 *
 * THE FOUR DIGITS ARE A RULE OF READING. Both spellings below round, so neither may be
 * the text a field hands back to the engine; [editText] is the spelling for that, and
 * the three of them are the only number-to-text transforms in this layer.
 *
 * [valueText] is the machine-readable spelling of a READING, which is what every field
 * of this layer shows, and is read back by [parseNumber] or by code.
 * Decimal POINT, no thousands separator, four significant digits, a plain decimal inside
 * [1e-4, 1e6[ and outside it a scientific form whose exponent carries its sign,
 * "1.235e+6".
 *
 * [displayText] is the spelling meant for the eye of a reader: the same digits and the
 * same exponent, with a decimal COMMA in French and a decimal POINT in English — the only
 * thing the language changes in a number.
 *
 * No prefix is ever chosen here: the prefix is the unit the user picked in the declared
 * menu, which is why an already logarithmic quantity (dB, dBm) — whose menus hold no
 * prefixed entry — can never receive one.
 *
 * A saved bundle is not a reading and is not a third rule: it stores the canonical
 * quantity through Double.toString, which loses nothing and is never shown.
 *
 * Two differences from the web layer remain, both on values that are not finite
 * numbers, and both deliberate. An infinity is written "+∞" or "−∞" here where the page
 * writes "∞" or "−∞": the native dB fields show the two limits side by side, so the
 * sign is read, not inferred. A NaN gives "" in a field, as on the page, but a word —
 * "indéfini", "undefined" — in a text, where an empty line would say nothing. */
fun valueText(value: Double): String = when {
    value == Double.POSITIVE_INFINITY -> "+∞"
    value == Double.NEGATIVE_INFINITY -> "−∞"
    value.isNaN() -> ""
    value == 0.0 -> "0"
    else -> fourDigits(value)
}

/** The number [valueText] writes, spelled for a reader of [language]: a decimal comma in
 * French — the spelling every reading had before the language switch, and still the
 * default — and a decimal point in English. Rounding, window and exponent are [valueText]'s
 * and do not depend on the language; a field's own text stays [valueText], with its point,
 * whatever the language. */
fun displayText(value: Double, language: Language = Language.FRENCH): String = when {
    value.isNaN() -> if (language == Language.FRENCH) "indéfini" else "undefined"
    language == Language.FRENCH -> valueText(value).replace('.', ',')
    else -> valueText(value)
}

/** The spelling of a quantity written into a field that has NO quantity kept beside it,
 * so that the field's own re-parse hands the engine back what it was given. Every digit
 * is kept, so [parseNumber] reads the quantity itself back and nothing is lost on the
 * way: [editText] is to [valueText] what labtoolsEditText is to labtoolsValueText on the
 * page.
 *
 * NO SCREEN OF THIS APPLICATION NEEDS IT, and that is the whole point of the pair
 * described below. Every field here keeps its canonical quantity beside its text, so
 * every text a user reads is a reading of four digits — a solved answer, a proposed
 * parameter, and his own entry the moment a unit change makes it this layer's text
 * again — and nothing is lost, because the quantity does not move and [isRendering]
 * hands it back when the text returns unchanged. Writing every digit instead would buy
 * the same exactness at the price of the rule ℓouis asked for: 1550,0037 nm would read
 * 1,5500037000000002 µm. The page learned this first (labtoolsDisplayMemory,
 * field-adapters.js) and keeps labtoolsEditText for the one place where no memory can
 * follow the text — a converted number written straight into an engine's own input, and
 * a figure editor prefilled with a value it will re-read. [editText] is here for a host
 * of this engine in that same position; the test that pins its round trip is the measure
 * of it.
 *
 * The spelling itself is the shortest decimal that reads back as this exact Double, laid
 * out in the plain/scientific window and the exponent form of [valueText], so one field never
 * shows two notations and the native and web layers write the same characters — the web
 * layer's `exact` branch is String(number) inside the window and toExponential() outside
 * it. Zero and the values that are not finite numbers are spelled as [valueText] spells
 * them. Only the ROUNDING differs between the two spellings; nothing else. */
fun editText(value: Double): String =
    if (!value.isFinite() || value == 0.0) valueText(value) else everyDigit(value)

/** Double.toString is by specification the shortest decimal that reads back as this
 * Double, so no digit that carries information is dropped. BigDecimal then only
 * re-spells those digits — it never rounds here, which is the whole point. */
private fun everyDigit(value: Double): String {
    val shortest = BigDecimal(value.toString()).stripTrailingZeros()
    val magnitude = shortest.abs()
    return if (magnitude < SMALLEST_PLAIN || magnitude >= LARGEST_PLAIN) scientific(shortest)
    else shortest.toPlainString()
}

/** A RENDERING NEVER WRITES. [shown] is the text this layer last put in a field and
 * [typed] is what an input event hands back from it; true when the event carries no
 * change at all. An input event is not by itself a gesture: a recomposition by the
 * Android IME, an identical paste, an undo, a tap that re-emits the line all produce
 * one. When it carries nothing new, the field keeps the EXACT canonical quantity its
 * reading was drawn from, instead of replacing it with a re-parse of that reading — the
 * one way a four-digit display can reach the engine. Only a text the user really changed
 * is a new quantity. */
fun isRendering(shown: String, typed: String): Boolean = typed == shown

/** THE SECOND HALF OF THE SAME MEMORY, and the clause this layer did not hold until
 * 0.12.3: WHAT HE REALLY TYPED STAYS HIS. [isRendering] above answers for a text handed
 * back at once; this answers for the same text after a detour. One instance per field,
 * exactly as labtoolsDisplayMemory is called once per field on the page
 * (field-adapters.js).
 *
 * The gesture it is for, measured by the counter-reading of the 22 November: he types
 * 1550,0037 nm, picks the micrometre to read 1,55, then comes back to the nanometre to
 * go on typing. Writing the reading of four digits there would hand him back 1550 and
 * his four decimals would be gone for good, with no way to ask for them; writing every
 * digit instead would show him 1,5500037000000002 under the micrometre, which is the
 * rule ℓouis asked to be rid of. The page answers both at once by REMEMBERING his
 * characters beside the quantity and the unit they rendered, and giving them back when —
 * and only when — they render that same quantity in that same unit again.
 *
 * [typed] is what he wrote and what it produced; it replaces the previous memory, so
 * once he has written something else the field is his new text's. [own] is his
 * characters back while they still render [value] in [unit], and null the moment his
 * quantity or his unit moves — then, and only then, the field becomes a reading of four
 * digits. A blank text is no entry of his and is remembered as none, so clearing a field
 * never arms this.
 *
 * Deliberately NOT snapshot state: it is read and written by the event handlers of its
 * state object, never by composition, and the texts it produces are themselves held in
 * snapshot state. A state object that saves its text and its quantity across a rotation
 * saves this too, or the rotation would quietly put the old behaviour back. */
class DisplayMemory {
    var text: String = ""
        private set
    var value: Double? = null
        private set
    var unit: String = ""
        private set

    /** Record the text the user really changed, the quantity it was read as, and the
     * unit it was read in. A quantity that could not be read is recorded as none, which
     * [own] can never match. */
    fun typed(text: String, value: Double?, unit: String) {
        this.text = text.takeUnless { it.isBlank() }.orEmpty()
        this.value = value
        this.unit = unit
    }

    /** His characters, while they still render [value] in [unit]; null otherwise. */
    fun own(value: Double?, unit: String): String? =
        text.takeIf { it.isNotEmpty() && value != null && this.value == value && this.unit == unit }

    /** The three fields of a saved bundle, and their way back. The quantity goes through
     * Double.toString, which loses nothing and is never shown. */
    fun saved(): List<String> = listOf(text, value?.toString().orEmpty(), unit)

    fun restore(text: String, value: String, unit: String) {
        this.text = text
        this.value = value.toDoubleOrNull()
        this.unit = unit
    }
}

/** The rounding both spellings share. The quantity is rounded once and the
 * plain/scientific choice is made on that rounded value, never on an already rounded
 * text, so 999 999,4 is written "1e+6" and not "999999,4" nor "1000000". */
private fun fourDigits(value: Double): String {
    val rounded = BigDecimal(value).round(SIGNIFICANT)
    val magnitude = rounded.abs()
    return if (magnitude < SMALLEST_PLAIN || magnitude >= LARGEST_PLAIN) scientific(rounded)
    else rounded.stripTrailingZeros().toPlainString()
}

/** Mantissa in [1, 10[ and a signed exponent, both read from the rounded quantity. */
private fun scientific(rounded: BigDecimal): String {
    val digits = rounded.stripTrailingZeros()
    val exponent = digits.precision() - digits.scale() - 1
    return digits.movePointLeft(exponent).toPlainString() +
        if (exponent < 0) "e-${-exponent}" else "e+$exponent"
}

data class MeasureUnit(val symbol: String, val scale: Double)

/** The unit of this menu or table carrying [symbol], or null when it is absent. */
fun List<MeasureUnit>.unitOrNull(symbol: String): MeasureUnit? = firstOrNull { it.symbol == symbol }
/** The same lookup for a symbol the caller names literally; absent is a programming error. */
fun List<MeasureUnit>.unit(symbol: String): MeasureUnit =
    unitOrNull(symbol) ?: error("Unité inconnue : $symbol")

// Complete conversion tables. No scale is ever removed from them, so a quantity saved
// in a unit that has left a menu stays convertible and a stored symbol stays readable.
val wavelengthScales = listOf(MeasureUnit("nm", 1e-9), MeasureUnit("µm", 1e-6), MeasureUnit("mm", 1e-3), MeasureUnit("m", 1.0))
val frequencyScales = listOf(MeasureUnit("THz", 1e12), MeasureUnit("GHz", 1e9), MeasureUnit("MHz", 1e6), MeasureUnit("Hz", 1.0))
/** Lengths, metric and imperial in ONE table: the inch has been exactly 25,4 mm and the
 * foot exactly 304,8 mm since 1959, so these two carry no uncertainty either and a
 * quantity converted between them is exact. Adding them here changes no existing menu —
 * [lengthUnits] still offers metres and kilometres alone — while a length saved in
 * inches stays readable wherever a length is read. */
val lengthScales = listOf(MeasureUnit("m", 1.0), MeasureUnit("cm", 1e-2), MeasureUnit("mm", 1e-3),
    MeasureUnit("km", 1e3), MeasureUnit("in", 0.0254), MeasureUnit("ft", 0.3048))
val timeScales = listOf(MeasureUnit("ns", 1e-9), MeasureUnit("ps", 1e-12), MeasureUnit("µs", 1e-6), MeasureUnit("ms", 1e-3), MeasureUnit("s", 1.0))

/** A displayed unit menu: its [options] run from the largest unit down, and [default]
 * is the one a screen starts on — which the order does NOT carry.
 *
 * ℓouis's ticket of 22 November asks for both at once: « trier systématiquement les
 * unités par ordre décroissant de grandeur » and « conserver une unité sélectionnée par
 * défaut adaptée au contexte, indépendamment de sa position dans le menu ». Those cannot
 * be one datum, and the measurement says so plainly: of the 57 menus the embedded pages
 * declare, 49 would have changed DEFAULT had the sort moved it — every wavelength from
 * nm to µm, every mode diameter from µm to mm, every fibre length from m to km, the
 * pulse energy from µJ to J (sandbox-disposable/2026-11-22_unit-menu-order.py). So the
 * default is named here, never placed, and this type is a List so that every caller that
 * maps, indexes or searches a menu keeps working unchanged. */
class UnitMenu(val options: List<MeasureUnit>, val declared: List<MeasureUnit>) : List<MeasureUnit> by options {
    /** The unit a field of this menu opens on: the first DECLARED, which sorting never
     * moves. */
    val default: MeasureUnit get() = declared.first()
    override fun equals(other: Any?): Boolean = options == other
    override fun hashCode(): Int = options.hashCode()
    override fun toString(): String = options.toString()
}

/** The menu holding [symbols], shown from the largest unit down, starting on the first
 * symbol named. Sorting reads each unit's own [MeasureUnit.scale], so nothing is ordered
 * by name and no factor is invented. */
fun unitMenu(table: List<MeasureUnit>, vararg symbols: String): UnitMenu {
    val chosen = symbols.map(table::unit)
    return UnitMenu(chosen.sortedByDescending { it.scale }, chosen)
}

/** The unit a field of this menu starts on: its named default, or — for a plain list
 * that carries none — its first entry, which is where the default used to live. */
val List<MeasureUnit>.defaultUnit: MeasureUnit get() = (this as? UnitMenu)?.default ?: first()

/** The unit a POSITION written before this menu was sorted designates.
 *
 * A bundle old enough to hold a position rather than a symbol was written when the menu
 * was still in its declared order, so that is the order its position must be read in.
 * Reading it in the shown order instead would have restored a fibre length saved in
 * kilometres as metres — measured, in ReciprocalTest. The quantity itself was never at
 * risk, only the unit it is shown under, which is exactly the kind of silent change this
 * project has spent three turns removing. */
fun List<MeasureUnit>.unitAtDeclaredPosition(position: Int): MeasureUnit? =
    ((this as? UnitMenu)?.declared ?: this).getOrNull(position)

// Displayed menus, drawn from the tables above. The unit named FIRST is the default of
// every screen that uses the menu; the shown order is sorted and carries no default.
/** λ₀ in vacuum: nm covers the optical window, µm the mid-infrared. */
val wavelengthUnits = unitMenu(wavelengthScales, "nm", "µm")
/** Photon frequency: THz for the optical window, GHz for its low edge and for spacings. */
val frequencyUnits = unitMenu(frequencyScales, "THz", "GHz")
/** Physical length of a fibre: metres for a jumper, kilometres for a span. */
val lengthUnits = unitMenu(lengthScales, "m", "km")
/** Transit time of a pulse in a fibre: 1 ns ≈ 20 cm, 100 ms ≈ 20 000 km. */
val timeUnits = unitMenu(timeScales, "ns", "ps", "µs", "ms")
/** The imperial side of a metric–imperial conversion. Inches lead: ℓouis asked for them
 * on 22 November because optics catalogues are written in inches, and that is the side a
 * bench reads from. */
val imperialLengthUnits = unitMenu(lengthScales, "in", "ft")
/** Its metric side. Centimetres are the default, by the same request: an inch is 2,54 cm,
 * so centimetres are what the answer is read in. */
val metricLengthUnits = unitMenu(lengthScales, "cm", "mm", "m")

fun inSi(value: Double, unit: MeasureUnit): Double = representable(value * unit.scale, value == 0.0)
fun fromSi(value: Double, unit: MeasureUnit): Double = representable(value / unit.scale, value == 0.0)

// A unit menu changing its selection does NOT convert the text of the field. Every
// screen keeps the canonical quantity beside the text and rewrites the text from that
// quantity ([LinkedInputs.unit], WavelengthConverterState.unit, PowerConverterState.unit,
// AttenuationConverterState.edit), so the only number-to-text transforms are
// [valueText], [displayText] and [editText]. The former string-to-string converter that
// lived here, convertedInput, had no caller in the application: it rounded with its own
// precision, which made it a fourth rule, and converting a text into another text leaves
// nothing to come back to. It is gone; its test now exercises the rule that replaced it,
// which writes a reading of four digits and keeps the quantity it renders.
