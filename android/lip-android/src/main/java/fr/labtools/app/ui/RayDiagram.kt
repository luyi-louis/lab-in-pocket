package fr.labtools.app.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.*
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.*
import androidx.annotation.StringRes
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.rememberTextMeasurer
import fr.labinpocket.android.R
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import kotlin.math.abs
import kotlin.math.roundToInt

private data class RayAnnotation(val key: String, val input: Int, val symbol: String, @StringRes val description: Int)
private val rayAnnotations = listOf(
    RayAnnotation("n1", 0, "n₁", R.string.lip_snell_index_n1), RayAnnotation("n2", 1, "n₂", R.string.lip_snell_index_n2),
    RayAnnotation("theta1", 2, "θ₁", R.string.lip_snell_angle_1), RayAnnotation("reflected", 2, "θᵣ", R.string.lip_snell_reflected_angle),
    RayAnnotation("theta2", 3, "θ₂", R.string.lip_snell_angle_2),
)

/** The rays and their labels focus the matching persistent quantity below the canvas. */
@Composable fun SnellRayDiagram(entries: List<DiagramEntry>, modifier: Modifier = Modifier) {
    SnellRayWorkspace(entries, modifier)
}

@Composable internal fun SnellRayWorkspace(entries: List<DiagramEntry>, modifier: Modifier = Modifier,
    editingHeight: Dp? = null, editingResult: @Composable () -> Unit = {}) {
    require(entries.size == 4)
    val colors = MaterialTheme.colorScheme
    val style = MaterialTheme.typography.labelLarge
    val measurer = rememberTextMeasurer()
    val density = LocalDensity.current
    val descriptions = rayAnnotations.associate { it.key to stringResource(it.description) }
    val editLabels = rayAnnotations.associate { it.key to stringResource(R.string.lip_edit_quantity, stringResource(it.description)) }
    val figureDescription = stringResource(R.string.lip_snell_diagram)
    InstrumentWorkspace(entries, modifier, editingHeight = editingHeight, editingResult = editingResult,
        landscapeColumns = true) { frame, focus ->
        BoxWithConstraints(frame) {
            val width = with(density) { maxWidth.toPx() }
            val height = with(density) { maxHeight.toPx() }
            val inset = with(density) { 12.dp.toPx() }
            if (width <= 2 * inset || height <= 2 * inset) return@BoxWithConstraints
            val incident = entries[2].canonicalValue?.takeIf { it in 0.0..90.0 }
            val transmitted = entries[3].canonicalValue?.takeIf { incident != null && it in 0.0..90.0 }
            val geometry = remember(width, height, inset, incident, transmitted) {
                SnellGeometry.create(width, height, incident, transmitted, inset)
            }
            val tolerance = with(density) { 24.dp.toPx() }
            Canvas(Modifier.fillMaxSize().pointerInput(geometry, tolerance) {
                detectTapGestures { point -> geometry.inputAt(FigurePoint(point.x, point.y), tolerance)?.let(focus) }
            }.semantics {
                contentDescription = figureDescription
                customActions = rayAnnotations.map { annotation -> CustomAccessibilityAction(editLabels.getValue(annotation.key)) {
                    focus(annotation.input); true
                } }
            }) {
                fun FigurePoint.offset() = Offset(x, y)
                val center = geometry.center.offset()
                drawLine(colors.outline, Offset(0f, center.y), Offset(size.width, center.y), 1.3.dp.toPx())
                drawLine(colors.onSurfaceVariant, Offset(center.x, 0f), Offset(center.x, size.height), 1.dp.toPx(),
                    pathEffect = PathEffect.dashPathEffect(floatArrayOf(7.dp.toPx(), 6.dp.toPx())))
                fun arrow(ray: FigureRay, reflected: Boolean) {
                    val ink = if(reflected) colors.secondary else colors.primary
                    val a = ray.from.offset(); val b = ray.to.offset()
                    drawLine(ink, a, b, 2.3.dp.toPx())
                    val direction = (b - a).let { it / it.getDistance().coerceAtLeast(1f) }
                    val base = b - direction * 10.dp.toPx()
                    val side = Offset(-direction.y, direction.x) * 4.dp.toPx()
                    drawLine(ink, base + side, b, 2.dp.toPx()); drawLine(ink, base - side, b, 2.dp.toPx())
                }
                geometry.incident?.let { arrow(it, false) }
                geometry.reflected?.let { arrow(it, true) }
                geometry.transmitted?.let { arrow(it, false) }
                geometry.arcs.forEachIndexed { i, arc ->
                    if(abs(arc.sweep) > .01f) drawArc(if(i == 1) colors.secondary else colors.primary,
                        arc.start, arc.sweep, false, arc.center.offset() - Offset(arc.radius, arc.radius),
                        Size(arc.radius * 2, arc.radius * 2), style = Stroke(1.3.dp.toPx()))
                }
                drawCircle(colors.primary, 2.5.dp.toPx(), center)
            }
            val visible = rayAnnotations.filter { it.input < 2 || it.input == 2 && incident != null || it.input == 3 && transmitted != null }
            val measured = visible.associate { annotation ->
                val size = measurer.measure(annotation.symbol, style).size
                annotation.key to (size.width.toFloat() to size.height.toFloat())
            }
            val gap = minOf(with(density) { 4.dp.toPx() }, height / 20f)
            val placements = remember(geometry, measured, gap) { geometry.placeAnnotations(measured, gap) }
            visible.forEach { annotation ->
                val rect = placements.getValue(annotation.key)
                Text(annotation.symbol, Modifier.offset { IntOffset(rect.left.roundToInt(), rect.top.roundToInt()) }
                    .clickable { focus(annotation.input) }.semantics { contentDescription = descriptions.getValue(annotation.key) },
                    style = style, color = if(annotation.key == "reflected") colors.secondary else colors.onSurfaceVariant)
            }
        }
    }
}
