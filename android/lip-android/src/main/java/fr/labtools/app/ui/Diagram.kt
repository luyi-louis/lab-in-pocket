package fr.labtools.app.ui

import android.content.res.Configuration
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.relocation.BringIntoViewRequester
import androidx.compose.foundation.relocation.bringIntoViewRequester
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.Alignment
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.semantics.*
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.Dp
import fr.labinpocket.android.R
import androidx.compose.ui.unit.dp
import fr.labtools.app.core.parseNumber
import kotlin.math.*

data class DiagramEntry(val label: String, val value: String, val change: (String) -> Unit,
    val units: List<String> = listOf("1"), val selected: Int = 0, val choose: (Int) -> Unit = {},
    val x: Float = 0f, val y: Float = 0f, val origin: QuantityOrigin = QuantityOrigin.INPUT,
    val canonicalValue: Double? = null)

/** The resting height of an instrument's plot, which editing never changes. */
internal fun workspacePlotHeight(width: Dp, landscape: Boolean = false): Dp =
    if (landscape) (width / 4).coerceIn(144.dp, 200.dp) else (width * .75f).coerceIn(144.dp, 280.dp)

/** One row of fields at this text scale, label, field and caption: what a window must keep. */
internal fun workspaceRowHeight(fontScale: Float): Dp = 96.dp * fontScale

/**
 * Whether the quantities become a scroller inside what the keyboard leaves. Only when the
 * toolbar, the plot AT ITS RESTING HEIGHT and one row of fields fit there; otherwise the
 * page itself scrolls the field into view and the figure stays whole, partly out of sight.
 */
internal fun workspaceWindowed(editingHeight: Dp?, plotHeight: Dp, fontScale: Float): Boolean =
    editingHeight != null && editingHeight >= 48.dp + plotHeight + workspaceRowHeight(fontScale)

/** Both diagrams keep the same fields mounted while a drawing gesture, IME or unit menu is active. */
@Composable internal fun InstrumentWorkspace(
    entries: List<DiagramEntry>,
    modifier: Modifier = Modifier,
    controls: @Composable RowScope.() -> Unit = {},
    editingHeight: Dp? = null,
    editingResult: @Composable () -> Unit = {},
    landscapeColumns: Boolean = false,
    plot: @Composable (Modifier, (Int) -> Unit) -> Unit,
) {
    val requesters = remember(entries.size) { List(entries.size) { FocusRequester() } }
    val locations = remember(entries.size) { List(entries.size) { BringIntoViewRequester() } }
    var active by remember { mutableIntStateOf(-1) }
    val quantityScroll = rememberScrollState()
    val keyboard = LocalSoftwareKeyboardController.current
    val focusEntry: (Int) -> Unit = { index ->
        requesters[index].requestFocus()
        keyboard?.show()
    }
    val landscape = LocalConfiguration.current.orientation == Configuration.ORIENTATION_LANDSCAPE
    val fontScale = LocalDensity.current.fontScale
    var width by remember { mutableStateOf(0.dp) }
    // Windowed: the frame takes what the keyboard leaves and the quantities scroll inside
    // it, under a plot of unchanged height — only while one row of fields still fits there.
    val windowed = workspaceWindowed(editingHeight, workspacePlotHeight(width, landscape), fontScale)
    LaunchedEffect(active, editingHeight) {
        if (editingHeight != null && active in entries.indices) {
            withFrameNanos { }
            locations[active].bringIntoView()
        }
    }
    val toolbar: @Composable () -> Unit = {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            controls()
            Box(Modifier.weight(1f)) { if (editingHeight != null) editingResult() }
        }
    }
    val quantities: @Composable (Modifier) -> Unit = { fields ->
        BoxWithConstraints(fields.fillMaxWidth()) {
            val columns = if (maxWidth >= 300.dp * LocalDensity.current.fontScale) 2 else 1
            val scroll = if (windowed) Modifier.verticalScroll(quantityScroll) else Modifier
            Column(scroll, verticalArrangement = Arrangement.spacedBy(6.dp)) {
                entries.indices.chunked(columns).forEach { row ->
                    Row(horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                        row.forEach { index ->
                            InlineQuantity(entries[index], requesters[index],
                                Modifier.weight(1f).bringIntoViewRequester(locations[index]),
                                onFocus = { active = index })
                        }
                        if (row.size < columns) Spacer(Modifier.weight(1f))
                    }
                }
            }
        }
    }
    val frame = if (windowed) modifier.height(editingHeight!!) else modifier
    BoxWithConstraints(frame.fillMaxWidth()) {
        val frameWidth = maxWidth
        if (width != frameWidth) SideEffect { width = frameWidth }
        if (landscapeColumns && landscape && maxWidth >= 520.dp) {
            // The editor can use the entire height above a landscape IME.
            // Use these columns before focus too, so that opening the IME
            // does not reparent or recreate the currently edited field.
            val normalPlotHeight = (maxWidth / 4).coerceIn(144.dp, 216.dp)
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                Column(Modifier.weight(1.2f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    toolbar()
                    val figure = Modifier.height(normalPlotHeight)
                    plot(figure.fillMaxWidth(), focusEntry)
                }
                quantities(Modifier.weight(1f))
            }
        } else {
            // THE FIGURE NEVER CHANGES SIZE — ℓouis's third 22 November series: « le dessin
            // continue de se rétrécir lors de la sélection des paramètres », « conserver une
            // taille et une échelle constantes ». The plot shrank to 36 % of what the keyboard
            // left, between 82 and 168 dp, as soon as a field took the focus. It keeps its
            // resting height now; only the list scrolls below it, and when not one row fits
            // there the page scrolls the field into view instead (see InstrumentWorkspace).
            Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                toolbar()
                plot(Modifier.fillMaxWidth().height(workspacePlotHeight(frameWidth, landscape)), focusEntry)
                quantities(if (windowed) Modifier.weight(1f) else Modifier)
            }
        }
    }
}

@Composable internal fun InlineQuantity(entry: DiagramEntry, requester: FocusRequester, modifier: Modifier,
    onFocus: () -> Unit = {}) {
    val colors = MaterialTheme.colorScheme
    val manager = LocalFocusManager.current
    var focused by remember { mutableStateOf(false) }
    var menu by remember { mutableStateOf(false) }
    val invalid = entry.value.isNotBlank() && entry.value !in listOf("+∞", "−∞") && parseNumber(entry.value) == null
    val ink = when (entry.origin) {
        QuantityOrigin.DEFAULT -> colors.onSurfaceVariant
        QuantityOrigin.CALCULATED -> colors.primary
        QuantityOrigin.INPUT -> colors.onSurface
    }
    val origin = stringResource(when (entry.origin) {
        QuantityOrigin.DEFAULT -> R.string.lip_origin_default
        QuantityOrigin.CALCULATED -> R.string.lip_origin_calculated
        QuantityOrigin.INPUT -> R.string.lip_origin_input
    })
    val invalidHint = stringResource(R.string.lip_number_expected_hint)
    Column(modifier) {
        Text(symbolText(entry.label), style = MaterialTheme.typography.labelMedium, color = colors.onSurfaceVariant)
        Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.heightIn(min = 48.dp)) {
            BasicTextField(entry.value, { if (it.length <= 100) entry.change(it) },
                modifier = Modifier.weight(1f).focusRequester(requester).onFocusChanged {
                    focused = it.isFocused
                    if (it.isFocused) onFocus()
                }
                    .semantics {
                        contentDescription = plainSymbol(entry.label)
                        stateDescription = origin
                        if (invalid) error(invalidHint)
                    },
                singleLine = true, cursorBrush = SolidColor(colors.primary),
                textStyle = MaterialTheme.typography.bodyLarge.copy(color = ink),
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal, imeAction = ImeAction.Done),
                keyboardActions = KeyboardActions(onDone = { manager.clearFocus() }),
                decorationBox = { inner ->
                    Box(Modifier.fillMaxWidth().heightIn(min = 48.dp), contentAlignment = Alignment.CenterStart) {
                        if (entry.value.isEmpty()) Text("…", color = colors.onSurfaceVariant)
                        inner()
                    }
                })
            Box {
                // Bounded read: a menu that lost an entry falls back to its first unit
                // rather than throwing while the figure is being drawn.
                val unit = entry.units.getOrNull(entry.selected) ?: entry.units.firstOrNull() ?: "1"
                val unitDescription = stringResource(R.string.lip_unit_of, plainSymbol(entry.label), unit)
                if (entry.units.size > 1) {
                    TextButton(onClick = { menu = true }, contentPadding = PaddingValues(horizontal = 4.dp),
                        modifier = Modifier.widthIn(min = 48.dp).semantics { contentDescription = unitDescription }) {
                        Text("$unit ▾")
                    }
                    DropdownMenu(menu, { menu = false }) {
                        entry.units.forEachIndexed { index, label ->
                            DropdownMenuItem(text = { Text(label) }, onClick = { entry.choose(index); menu = false })
                        }
                    }
                } else Text(unit, style = MaterialTheme.typography.bodyMedium, color = colors.onSurfaceVariant)
            }
        }
        HorizontalDivider(thickness = if (focused) 1.dp else .5.dp,
            color = when { invalid -> colors.error; focused -> colors.primary; else -> colors.outlineVariant })
        // A computed value says so by its colour and to the screen reader, never in
        // writing: ℓouis asked for the "calculé" caption off, and the word was the third
        // statement of the same fact. "Proposé" stays — a prefilled generic value is not
        // self-evident, and nothing else on screen distinguishes it from his own entry.
        val status = when {
            invalid -> stringResource(R.string.lip_number_expected)
            entry.origin == QuantityOrigin.DEFAULT -> stringResource(R.string.lip_proposed)
            else -> " "
        }
        // Reserve the same caption line during editing, including an incomplete exponent.
        Text(status, style = MaterialTheme.typography.labelSmall, maxLines = 1,
            color = if (invalid) colors.error else colors.onSurfaceVariant)
    }
}

/** Real text fields remain anchored in the figure, including while the keyboard is open. */
@Composable fun FigureQuantity(entry: DiagramEntry, modifier: Modifier = Modifier) {
    NumberField(entry.label, entry.value, entry.change, modifier = modifier,
        units = entry.units, selectedUnit = entry.selected, onUnitChange = entry.choose, origin = entry.origin)
}

/** A compact readout stays above the keyboard when enlarged annotations must scroll. */
@Composable fun FigureKeyboardResult(state: LinkedInputs) {
    val index = state.calculated
    if(WindowInsets.ime.getBottom(LocalDensity.current) > 0 && index >= 0 && state.values[index] != null) {
        val unit = state.unitAt(index).symbol.takeUnless { it == "1" }.orEmpty()
        val announced = plainSymbol(stringResource(R.string.lip_result_announce, "${state.labels[index]} = ${state.text[index]} $unit".trim()))
        Column(Modifier.fillMaxWidth().padding(horizontal = 24.dp, vertical = 6.dp)) {
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            Text(symbolText("${state.labels[index].substringAfterLast(' ')} = ${state.text[index]} $unit".trim()),
                modifier = Modifier.padding(vertical = 6.dp).semantics {
                    liveRegion = LiveRegionMode.Polite
                    contentDescription = announced
                }, style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.primary)
        }
    }
}
