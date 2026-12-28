package fr.labtools.app.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.*
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.rememberTextMeasurer
import fr.labinpocket.android.R
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import kotlin.math.roundToInt

private val fiberSymbols = listOf("L", "t", "n_{g}")

@Composable fun FiberPathDiagram(entries: List<DiagramEntry>, roundTrip: Boolean, onRoundTrip: (Boolean) -> Unit,
    modifier: Modifier = Modifier) {
    require(entries.size == 3)
    val density = LocalDensity.current
    val colors = MaterialTheme.colorScheme
    val style = MaterialTheme.typography.labelLarge
    val measurer = rememberTextMeasurer()
    val trip = stringResource(if (roundTrip) R.string.lip_round_trip else R.string.lip_one_way)
    val tripDescription = stringResource(R.string.lip_trip_description, trip)
    val figureDescription = stringResource(if (roundTrip) R.string.lip_fiber_diagram_round_trip else R.string.lip_fiber_diagram_one_way)
    val editLabels = entries.map { stringResource(R.string.lip_edit_quantity, plainSymbol(it.label)) }
    InstrumentWorkspace(entries, modifier, controls = {
        TextButton(onClick = { onRoundTrip(!roundTrip) }, modifier = Modifier.semantics { contentDescription = tripDescription }) {
            Text((if (roundTrip) "↔ " else "→ ") + trip)
        }
    }) { frame, focus ->
        BoxWithConstraints(frame) {
            val width = with(density) { maxWidth.toPx() }
            val height = with(density) { maxHeight.toPx() }
            val inset = with(density) { 12.dp.toPx() }
            if (width <= 4 * inset) return@BoxWithConstraints
            val geometry = remember(width, height, roundTrip, density) {
                FiberGeometry.create(width, height, roundTrip, inset, with(density) { 7.dp.toPx() })
            }
            val tolerance = with(density) { 24.dp.toPx() }
            Canvas(Modifier.fillMaxSize().pointerInput(geometry, tolerance) {
                detectTapGestures { point -> geometry.inputAt(FigurePoint(point.x, point.y), tolerance)?.let(focus) }
            }.semantics {
                contentDescription = figureDescription
                customActions = entries.indices.map { index -> CustomAccessibilityAction(editLabels[index]) {
                    focus(index); true
                } }
            }) {
                fun FigurePoint.offset() = Offset(x, y)
                fun trace(points: List<FigurePoint>, edge: Boolean) {
                    val line = Path().apply { moveTo(points[0].x, points[0].y); points.drop(1).forEach { lineTo(it.x, it.y) } }
                    drawPath(line, if(edge) colors.outlineVariant else colors.primary, style = Stroke(if(edge) 1.dp.toPx() else 2.dp.toPx()))
                }
                geometry.edges.forEach { trace(it, true) }; trace(geometry.path, false)
                geometry.arrows.forEach { arrow ->
                    val a = arrow.ray.from.offset(); val b = arrow.ray.to.offset()
                    val ink = if(arrow.returning) colors.secondary else colors.primary
                    drawLine(ink, a, b, 2.dp.toPx())
                    val direction = (b - a).let { it / it.getDistance().coerceAtLeast(1f) }
                    val base = b - direction * 9.dp.toPx(); val side = Offset(-direction.y, direction.x) * 4.dp.toPx()
                    drawLine(ink, base + side, b, 2.dp.toPx()); drawLine(ink, base - side, b, 2.dp.toPx())
                }
                drawCircle(colors.primary, 3.dp.toPx(), geometry.path.first().offset())
                drawCircle(colors.secondary, 4.dp.toPx(), geometry.path.last().offset(), style = Stroke(1.5.dp.toPx()))
            }
            val measured = fiberSymbols.mapIndexed { index, symbol ->
                val size = measurer.measure(symbolText(symbol), style).size
                index to (size.width.toFloat() to size.height.toFloat())
            }.toMap()
            val gap = with(density) { 4.dp.toPx() }
            val placements = remember(geometry, measured, gap) { geometry.placeAnnotations(measured, gap) }
            fiberSymbols.forEachIndexed { index, symbol ->
                val rect = placements.getValue(index)
                Text(symbolText(symbol), Modifier.offset { IntOffset(rect.left.roundToInt(), rect.top.roundToInt()) }
                    .clickable { focus(index) }.semantics { contentDescription = plainSymbol(entries[index].label) },
                    color = colors.onSurfaceVariant, style = style)
            }
        }
    }
}
