package fr.labtools.app.ui

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.clickable
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.Alignment
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalResources
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.res.stringResource
import fr.labinpocket.android.R
import androidx.compose.ui.semantics.*
import androidx.compose.ui.unit.dp
import fr.labtools.app.core.*

enum class QuantityOrigin { INPUT, DEFAULT, CALCULATED }

@Composable fun ToolPage(footer: @Composable () -> Unit = {}, content: @Composable ColumnScope.() -> Unit) {
    Column(Modifier.fillMaxSize()) {
        Column(Modifier.weight(1f).fillMaxWidth().verticalScroll(rememberScrollState())
            .padding(horizontal = 24.dp, vertical = 8.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp), content = content)
        footer()
    }
}

/** [label] and [options] arrive as resolved text: the menu opens in a popup window, whose
 * composition would otherwise read its labels in the system language (see Language.kt). */
@Composable fun Choices(label: String, options: List<String>, selected: Int, onSelect: (Int) -> Unit) {
    var open by remember { mutableStateOf(false) }
    val description = stringResource(R.string.lip_label_value, label, options[selected])
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        Text(label, style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Spacer(Modifier.weight(1f))
        Box {
            Text(options[selected] + " ▾", Modifier.sizeIn(minHeight = 48.dp).clickable { open = true }
                .wrapContentHeight(Alignment.CenterVertically).padding(horizontal = 12.dp)
                .semantics { contentDescription = description }, color = MaterialTheme.colorScheme.primary)
            DropdownMenu(open, { open = false }) { options.forEachIndexed { i, title -> DropdownMenuItem(text = { Text(title) }, onClick = { onSelect(i); open = false }) } }
        }
    }
}

@Composable fun NumberField(label: String, value: String, onValueChange: (String) -> Unit, modifier: Modifier = Modifier, unit: String? = null,
    units: List<String> = listOf(unit ?: "1"), selectedUnit: Int = 0, onUnitChange: (Int) -> Unit = {},
    origin: QuantityOrigin = QuantityOrigin.INPUT) {
    InlineQuantity(DiagramEntry(label, value, onValueChange, units, selectedUnit, onUnitChange, origin = origin),
        remember { FocusRequester() }, modifier.fillMaxWidth())
}

data class ResultLine(val label: String, val value: String)

@Composable fun Calculation(inputs: List<String>, compute: (List<Double>) -> List<ResultLine>) {
    var error: String? = null
    val values = inputs.map(::parseNumber)
    val language = currentLanguage()
    val fallback = stringResource(R.string.lip_calculation_impossible)
    val lines = if (inputs.any { it.isBlank() } || values.any { it == null }) null else {
        try { compute(values.filterNotNull()) } catch (failure: IllegalArgumentException) {
            error = explanationOf(failure)?.text(language) ?: fallback
            null
        }
    }
    when {
        error != null -> Text(error, color = MaterialTheme.colorScheme.error,
            modifier = Modifier.semantics { liveRegion = LiveRegionMode.Polite })
        lines != null -> ResultPanel(lines)
        else -> Unit
    }
}

@Composable fun ResultPanel(lines: List<ResultLine>) {
    val context = LocalContext.current
    val resources = LocalResources.current
    Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        HorizontalDivider(Modifier.fillMaxWidth(.92f).align(Alignment.CenterHorizontally), thickness = .5.dp)
        Column(Modifier.fillMaxWidth().padding(vertical = 8.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Text(stringResource(R.string.lip_result_heading), style = MaterialTheme.typography.labelMedium,
                color = MaterialTheme.colorScheme.onPrimaryContainer)
            SelectionContainer {
                Column(verticalArrangement = Arrangement.spacedBy(12.dp),
                    modifier = Modifier.semantics { liveRegion = LiveRegionMode.Polite }) {
                    lines.forEachIndexed { index, line ->
                        Column {
                            Text(line.label, style = MaterialTheme.typography.labelLarge)
                            Text(line.value, style = if (index == 0) MaterialTheme.typography.headlineMedium else MaterialTheme.typography.titleMedium)
                        }
                    }
                }
            }
            TextButton(onClick = {
                val text = lines.joinToString("\n") { resources.getString(R.string.lip_label_value, it.label, it.value) }
                (context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager)
                    .setPrimaryClip(ClipData.newPlainText("labtools", text))
            }) { Text(stringResource(R.string.lip_copy_result)) }
        }
    }
}

@Composable fun Method(formula: String, explanation: String) {
    var open by remember { mutableStateOf(false) }
    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant, thickness = .5.dp)
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Text((if(open) "▾" else "▸") + " " + stringResource(R.string.lip_formula_and_assumptions), Modifier.clickable { open = !open }.padding(vertical = 8.dp), style = MaterialTheme.typography.labelLarge)
        if (open) {
        Text(symbolText(formula), style = MaterialTheme.typography.titleMedium)
        Text(symbolText(explanation), style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
    Spacer(Modifier.height(12.dp))
}

/** A result line, its number read with the decimal separator of [language]. */
fun result(label: String, value: Double, unit: String, language: Language = Language.FRENCH) =
    ResultLine(label, "${displayText(value, language)} $unit".trim())
