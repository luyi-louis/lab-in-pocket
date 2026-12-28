package fr.labtools.app.ui

import kotlin.math.*

data class FiberArrow(val ray: FigureRay, val returning: Boolean)

/** A schematic folded fibre. Its screen length never acts as a measured physical length. */
data class FiberGeometry(
    val width: Float, val height: Float, val path: List<FigurePoint>,
    val edges: List<List<FigurePoint>>, val arrows: List<FiberArrow>,
    val anchors: List<FigurePoint>, val interior: FigureRectangle,
) {
    val strokes get() = (listOf(path) + edges).flatMap { it.zipWithNext() }

    fun inputAt(point: FigurePoint, tolerance: Float): Int? = when {
        point.distance(path.last()) <= tolerance * 1.5f -> 1
        path.zipWithNext().any { (a, b) -> segmentDistance(point, a, b) <= tolerance } -> 0
        interior.contains(point) -> 2
        else -> null
    }

    fun placeAnnotations(sizes: Map<Int, Pair<Float, Float>>, gap: Float,
        overlay: FigureRectangle? = null, controls: List<FigureRectangle> = emptyList()): Map<Int, FigureRectangle> {
        val placed = linkedMapOf<Int, FigureRectangle>()
        for(index in listOf(0, 1, 2).filter(sizes::containsKey)) {
            val (requestedWidth, requestedHeight) = sizes.getValue(index)
            val w = requestedWidth.coerceAtMost(width - gap * 2)
            val h = requestedHeight.coerceAtMost(height / 3)
            val anchor = anchors[index]
            val desired = FigureRectangle((anchor.x - w / 2).coerceIn(gap, width - w - gap),
                (anchor.y - h / 2).coerceIn(gap, height - h - gap), w, h)
            val candidates = buildList {
                add(desired)
                val horizontal = (0..24).map { gap + (width - w - gap * 2) * it / 24 } + desired.left
                val obstacles = controls + placed.values + listOfNotNull(overlay)
                val vertical = (0..48).map { gap + (height - h - gap * 2) * it / 48 } + desired.top +
                    obstacles.flatMap { listOf(it.top - h - gap, it.bottom + gap) } +
                    (listOf(path) + edges).flatMap { listOf(it.first().y, it.last().y) }
                        .flatMap { listOf(it - h - gap, it + gap) }
                for(x in horizontal) for(y in vertical.filter { it >= gap && it + h <= height - gap })
                    add(FigureRectangle(x, y, w, h))
            }
            fun fits(rect: FigureRectangle): Boolean {
                val ink = FigureRectangle(rect.left - gap / 2, rect.top - gap / 2, rect.width + gap, rect.height + gap)
                return (overlay == null || !ink.overlaps(overlay)) && controls.none(ink::overlaps) &&
                    placed.values.none(ink::overlaps) && strokes.none { (a, b) -> segmentIntersectsRectangle(a, b, ink) }
            }
            placed[index] = candidates.filter(::fits).minByOrNull { it.center.distance(anchor) } ?: desired
        }
        return placed
    }

    companion object {
        fun create(width: Float, height: Float, roundTrip: Boolean, inset: Float = 12f, tubeRadius: Float = 7f): FiberGeometry {
            require(width > inset * 4 && height > inset * 4)
            val upper = height * .36f; val lower = height * .76f
            val radius = (lower - upper) / 2
            val center = FigurePoint(width - inset - radius - tubeRadius, (upper + lower) / 2)
            fun foldedPath(r: Float) = buildList {
                add(FigurePoint(inset, center.y - r))
                for(step in 0..40) {
                    val angle = -PI / 2 + PI * step / 40
                    add(FigurePoint(center.x + cos(angle).toFloat() * r, center.y + sin(angle).toFloat() * r))
                }
                add(FigurePoint(inset, center.y + r))
            }
            val arrowLength = min(inset * 34f / 12f, (center.x - inset) * .23f)
            fun arrow(fraction: Float, y: Float, right: Boolean, returning: Boolean): FiberArrow {
                val mid = inset + (center.x - inset) * fraction
                val offset = if(right) arrowLength / 2 else -arrowLength / 2
                return FiberArrow(FigureRay(FigurePoint(mid - offset, y), FigurePoint(mid + offset, y), 0), returning)
            }
            return FiberGeometry(width, height, foldedPath(radius), listOf(foldedPath(radius - tubeRadius), foldedPath(radius + tubeRadius)),
                buildList {
                    add(arrow(.32f, upper, true, false)); add(arrow(.32f, lower, false, false))
                    if(roundTrip) { add(arrow(.72f, lower, true, true)); add(arrow(.72f, upper, false, true)) }
                }, listOf(FigurePoint(width * .4f, height * .22f), FigurePoint(width * .3f, height * .9f),
                    FigurePoint((inset + center.x) / 2, center.y)),
                FigureRectangle(inset, upper + tubeRadius, center.x - inset, lower - upper - tubeRadius * 2))
        }
    }
}
