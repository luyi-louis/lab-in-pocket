package fr.labtools.app.ui

import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.style.BaselineShift
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.em

/**
 * A LETTER THAT QUALIFIES A QUANTITY IS WRITTEN AS A SUBSCRIPT — ℓouis's ticket of the third
 * 22 November series, « Délai de propagation : harmonisation des notations »: the group index
 * is n_g, not nᵍ, and the rule holds for every tool. Unicode has no subscript g (nor most
 * letters), so the symbol is written `n_{g}` — `_{…}` a subscript, `^{…}` a superscript — the
 * markup the pages already read with labtoolsSymbolParts, so one notation serves both layers.
 */
private val symbolPart = Regex("([_^])\\{([^}]*)\\}")

fun symbolText(text: String): AnnotatedString = buildAnnotatedString {
    var last = 0
    for (match in symbolPart.findAll(text)) {
        append(text.substring(last, match.range.first))
        val shift = if (match.groupValues[1] == "_") BaselineShift.Subscript else BaselineShift.Superscript
        withStyle(SpanStyle(baselineShift = shift, fontSize = 0.72.em)) { append(match.groupValues[2]) }
        last = match.range.last + 1
    }
    append(text.substring(last))
}

/** The same text for speech and plain readouts: the index follows its letter after a space. */
fun plainSymbol(text: String): String =
    symbolPart.replace(text) { " " + it.groupValues[2] }.replace(Regex("\\s+"), " ").trim()
