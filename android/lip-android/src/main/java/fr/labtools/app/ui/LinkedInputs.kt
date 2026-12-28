package fr.labtools.app.ui

import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.Saver
import androidx.compose.runtime.saveable.listSaver
import androidx.compose.runtime.saveable.rememberSaveable
import fr.labtools.app.core.*

/** Fallback menu of a quantity declared without one; never empty. */
private val dimensionless = listOf(MeasureUnit("1", 1.0))

/** Canonical quantities stay separate from rounded text and the selected display unit.
 * The last N−1 edited quantities are held; the oldest quantity is solved. */
@Stable class LinkedInputs(
    labels: List<String>, val units: List<List<MeasureUnit>>,
    defaults: List<Double?>, val solve: (Int, List<Double>) -> Double,
) {
    /** The names shown beside the fields, in the language in effect. Held as state and not
     * fixed at construction: this object outlives a language change (rememberSaveable), and
     * its names must follow it — [rememberLinkedInputs] hands it the current ones. Their
     * NUMBER never changes; everything here is indexed by it. */
    var labels: List<String> by mutableStateOf(labels)
    val values = defaults.toMutableStateList()
    /** The chosen display unit is held by SYMBOL, never by position: a menu can lose
     * an entry or be reordered without a remembered choice turning into another unit. */
    val selected = labels.indices.map { menu(it).defaultUnit.symbol }.toMutableStateList()
    /** THE DISPLAY MEMORY OF THIS LAYER, and the reason four digits cost no precision:
     * a text written HERE is a RENDERING of its quantity in the unit selected for it,
     * never the quantity itself, and it is written at four digits — a solved answer, a
     * proposed parameter, a quantity shown under a unit he did not type it in — while
     * the exact quantity stays in [values]. A text HE typed is not one of those: it is
     * his own characters, and [typed] keeps them.
     * The triple (text, values, selected) is what labtoolsDisplayMemory holds on the
     * page (field-adapters.js): its render() is each write below, its recall() is
     * [isRendering] in [edit], and its own() is [typed]. Both layers therefore answer
     * the same thing — four digits read, nothing lost, and his digits still his. */
    val text = defaults.map { it?.let(::valueText).orEmpty() }.toMutableStateList()
    /** One [DisplayMemory] per quantity: own() of labtoolsDisplayMemory, which this
     * layer did not hold until 0.12.3. A text he really typed is his for as long as it
     * renders his quantity in his unit — across a unit change and back, and across a
     * rotation, since the saver carries this too. Internal, not private, only because
     * [linkedInputsSaver] stands outside the class and must save and restore it. */
    internal val typed = labels.indices.map { DisplayMemory() }
    val order = defaults.indices.filter { defaults[it] != null }.toMutableStateList()
    val proposed = defaults.map { it != null }.toMutableStateList()
    /** Why the dependent quantity has no value, in both languages; a screen shows it in the
     * language in effect through [InputError]. [error] is its French text, the message this
     * state always held. */
    var problem by mutableStateOf<Bilingual?>(null)
    val error: String? get() = problem?.fr
    var calculated by mutableIntStateOf(-1)
    private var calculationTargets: Set<Int>? = null

    /** The menu offered for quantity [index]; always holds at least one unit. */
    fun menu(index: Int): List<MeasureUnit> = units.getOrNull(index)?.takeUnless { it.isEmpty() } ?: dimensionless

    /** The unit in effect for quantity [index]. A symbol absent from the menu — a
     * retired unit, a restored bundle, an out-of-range index — yields the default. */
    fun unitAt(index: Int): MeasureUnit = menu(index).let { options ->
        options.unitOrNull(selected.getOrNull(index).orEmpty()) ?: options.defaultUnit
    }

    /** Position of [unitAt] in the menu, for a menu widget that addresses by position. */
    fun selectedIndex(index: Int): Int =
        menu(index).indexOfFirst { it.symbol == unitAt(index).symbol }.coerceAtLeast(0)

    /** Restrict the dependent quantity while keeping the most recently edited
     * allowed quantity authoritative. Other values remain explicit parameters.
     * Reapply after saveable restoration; this is configuration, not user data. */
    fun restrictCalculationTo(vararg indices: Int) {
        require(indices.toSet().size >= 2 && indices.all { it in values.indices })
        calculationTargets = indices.toSet()
    }

    /** The ONE way a quantity of this model is written, so the four-digit reading of a
     * calculated or proposed value never becomes what the solver starts from: an input
     * event that hands back the field's own text, character for character, carries no
     * new quantity, and the EXACT quantity that text was read from stands. The field
     * still becomes the edited one — the user did touch it — and the solver then works
     * on 1234,5678 and not on the 1235 he was shown. Only a text he really changed is
     * parsed. See isRendering (Numbers.kt). */
    fun edit(index: Int, raw: String) {
        val unchanged = values[index].takeIf { isRendering(text[index], raw) }
        proposed[index] = false
        text[index] = raw
        values[index] = unchanged ?: parseNumber(raw)?.times(unitAt(index).scale)
            ?.takeIf { it.isFinite() }
        // A rendering handed back unchanged is no new text and leaves his characters
        // remembered as they were; a text he really changed BECOMES them, with the
        // quantity and the unit it was read as — typed(), then own(), on the page.
        if (unchanged == null) typed[index].typed(raw, values[index], unitAt(index).symbol)
        order.remove(index); order.add(index)
        recalculate(index)
    }
    fun recalculate(source: Int = order.lastOrNull() ?: 0) {
        val target = values.indices.filter { it != source && calculationTargets?.contains(it) != false }
            .minByOrNull { order.indexOf(it) } ?: return
        calculated = target
        proposed[target] = false
        problem = null
        values[target] = null; text[target] = ""
        if (values.indices.any { it != target && values[it] == null }) return
        try {
            val answer = solve(target, values.map { it ?: 0.0 })
            requireThat(!answer.isNaN()) { Bilingual("Valeurs incompatibles.", "Incompatible values.") }
            values[target] = answer
            // A reading: four digits for the eye, the exact answer kept in values —
            // unless the solver has just answered, to the bit, the very quantity he
            // typed in this field and in this unit, in which case his characters are
            // still his. refresh() consults own() on every engine write on the page.
            text[target] = typed[target].own(answer, unitAt(target).symbol)
                ?: valueText(answer / unitAt(target).scale)
        } catch (failure: IllegalArgumentException) { problem = explanationOf(failure) }
    }
    /** Choose by position, as a menu widget reports it; an absent position is ignored. */
    fun unit(index: Int, choice: Int) { menu(index).getOrNull(choice)?.let { unit(index, it.symbol) } }
    /** Choose by symbol. A symbol outside the menu is ignored: the canonical quantity
     * and the unit in effect are both left as they were. */
    fun unit(index: Int, symbol: String) {
        if (index !in selected.indices) return
        val chosen = menu(index).unitOrNull(symbol) ?: return
        // A unit that has not moved rewrites nothing: the characters the user chose are
        // his for as long as they render this quantity in this unit — own(), on the page.
        if (chosen.symbol == unitAt(index).symbol) return
        selected[index] = chosen.symbol
        // Under another unit his text no longer renders anything, so this layer writes
        // the reading of four digits the user should see. It costs no precision: the
        // quantity does not move, and a touch that changes nothing hands it back exactly
        // (see [edit]) — which is why the page shows "1,55" here and not
        // "1.5500037000000002", and why this layer shows the same thing.
        // AND THE WAY HOME COSTS NOTHING EITHER: back under the unit he typed in, his
        // own characters return whole, because [typed] still holds them for this
        // quantity — own(), on the page. Until 0.12.3 this line wrote the reading in
        // both directions, so 1550,0037 nm read in µm came back "1550".
        values[index]?.let { text[index] = typed[index].own(it, chosen.symbol) ?: valueText(it / chosen.scale) }
    }

    fun entry(index: Int, x: Float = 0f, y: Float = 0f) = DiagramEntry(
        labels[index], text[index], { edit(index, it) }, menu(index).map { it.symbol },
        selectedIndex(index), { unit(index, it) }, x, y, origin(index), values[index])

    fun origin(index: Int): QuantityOrigin = when {
        proposed[index] -> QuantityOrigin.DEFAULT
        calculated == index && values[index] != null -> QuantityOrigin.CALCULATED
        else -> QuantityOrigin.INPUT
    }
}

/** Saveable form of [LinkedInputs]: the canonical quantities, the text exactly as it
 * was typed, and each display unit as a SYMBOL. [currentSolve] is read at restore time,
 * so a setting that changes the solver — the one-way/round-trip switch — stays in force.
 *
 * Reading back is deliberately tolerant. A symbol is matched first, so the dimensionless
 * symbol "1" is never taken for the position 1. A bundle written before units were
 * remembered by symbol held a position: it is still accepted, and because that position
 * may now designate another unit, the text of such a field is rewritten from its
 * canonical quantity, as a reading of four digits, so that no number is ever shown under
 * the wrong unit. A symbol or position that no longer exists falls back to the menu
 * default instead of throwing. */
fun linkedInputsSaver(labels: List<String>, units: List<List<MeasureUnit>>, defaults: List<Double?>,
    currentSolve: () -> (Int, List<Double>) -> Double): Saver<LinkedInputs, Any> =
    listSaver(
        save = { state -> listOf(state.order.joinToString(","), state.calculated.toString()) +
            state.labels.indices.flatMap { listOf(state.values[it]?.toString().orEmpty(), state.text[it], state.selected[it]) } +
            state.proposed.joinToString(",") +
            // Whose characters each text is, so a rotation does not quietly put back the
            // behaviour of 0.12.2, where a unit change destroyed his digits.
            state.labels.indices.flatMap { state.typed[it].saved() } },
        restore = { saved -> LinkedInputs(labels, units, defaults) { target, given -> currentSolve()(target, given) }.apply {
            order.clear()
            order.addAll(saved[0].split(',').mapNotNull(String::toIntOrNull).filter { it in values.indices })
            calculated = saved[1].toIntOrNull()?.takeIf { it in values.indices } ?: -1
            // Which quantities the user never typed himself, so that a restored screen
            // still tells a proposed parameter from his own entry (see [origin]).
            saved.getOrNull(2 + labels.size * 3)?.split(',')?.forEachIndexed { i, value ->
                if (i in proposed.indices) proposed[i] = value.toBoolean()
            }
            labels.indices.forEach { i ->
                values[i] = saved[2 + i * 3].toDoubleOrNull()
                text[i] = saved[3 + i * 3]
                val token = saved[4 + i * 3]
                val remembered = menu(i).unitOrNull(token)
                selected[i] = (remembered
                    // A POSITION IS READ IN THE DECLARED ORDER, not the shown one: a
                    // bundle old enough to hold a position was written before the menus
                    // were sorted on 22 November, so its position means what it meant
                    // then. Read in the shown order, a fibre length saved in kilometres
                    // came back in metres.
                    ?: token.toIntOrNull()?.let { menu(i).unitAtDeclaredPosition(it) }
                    ?: menu(i).defaultUnit).symbol
                if (remembered == null) values[i]?.let { text[i] = valueText(it / unitAt(i).scale) }
                // A bundle written before this memory existed simply has none, and the
                // texts it restores are then readings for every purpose. A symbol it did
                // hold is absent from the menu — that is the branch above — so the
                // restored memory can never match the unit now in effect.
                val own = 3 + labels.size * 3 + i * 3
                if (saved.size > own + 2) typed[i].restore(saved[own], saved[own + 1], saved[own + 2])
            }
        } }
    )

@Composable fun rememberLinkedInputs(labels: List<String>, units: List<List<MeasureUnit>>,
    defaults: List<Double?> = List(labels.size) { null }, solve: (Int, List<Double>) -> Double): LinkedInputs {
    // Keep the current solver, e.g. when the one-way/round-trip setting changes.
    val currentSolve = rememberUpdatedState(solve)
    val state = rememberSaveable(saver = linkedInputsSaver(labels, units, defaults) { currentSolve.value }) {
        LinkedInputs(labels, units, defaults) { target, given -> currentSolve.value(target, given) }
    }
    // The names follow the language in effect; the quantities, texts and units stay his.
    SideEffect { state.labels = labels }
    return state
}

@Composable fun LinkedField(state: LinkedInputs, index: Int) {
    NumberField(state.labels[index], state.text[index], { state.edit(index, it) },
        units = state.menu(index).map { it.symbol }, selectedUnit = state.selectedIndex(index),
        onUnitChange = { state.unit(index, it) }, origin = state.origin(index))
}

@Composable fun InputError(state: LinkedInputs) {
    state.problem?.let { androidx.compose.material3.Text(it.shown(), color = androidx.compose.material3.MaterialTheme.colorScheme.error) }
}
