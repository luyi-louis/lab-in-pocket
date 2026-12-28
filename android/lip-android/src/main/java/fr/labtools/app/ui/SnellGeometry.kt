package fr.labtools.app.ui

import kotlin.math.*

/** Presentation geometry only. Angles enter here after the scientific solver has resolved them. */
data class FigurePoint(val x: Float, val y: Float) {
    operator fun plus(other: FigurePoint) = FigurePoint(x + other.x, y + other.y)
    operator fun minus(other: FigurePoint) = FigurePoint(x - other.x, y - other.y)
    operator fun times(factor: Float) = FigurePoint(x * factor, y * factor)
    fun distance(other: FigurePoint) = hypot(x - other.x, y - other.y)
}
data class FigureRay(val from: FigurePoint, val to: FigurePoint, val input: Int)
data class FigureArc(val center: FigurePoint, val radius: Float, val start: Float, val sweep: Float, val input: Int) {
    fun point(fraction: Float = .5f): FigurePoint {
        val angle = Math.toRadians((start + sweep * fraction).toDouble())
        return center + FigurePoint(cos(angle).toFloat(), sin(angle).toFloat()) * radius
    }
}
data class FigureRectangle(val left: Float, val top: Float, val width: Float, val height: Float) {
    val right get() = left + width
    val bottom get() = top + height
    val center get() = FigurePoint(left + width / 2, top + height / 2)
    fun contains(point: FigurePoint) = point.x in left..right && point.y in top..bottom
    fun overlaps(other: FigureRectangle) = left < other.right && right > other.left && top < other.bottom && bottom > other.top
}

data class SnellGeometry(
    val width: Float, val height: Float, val center: FigurePoint,
    val incident: FigureRay?, val reflected: FigureRay?, val transmitted: FigureRay?,
    val arcs: List<FigureArc>, val anchors: Map<String, FigurePoint>,
) {
    val rays get() = listOfNotNull(incident, reflected, transmitted)

    /** The generous invisible touch corridor is independent of the visible stroke. */
    fun inputAt(point: FigurePoint, tolerance: Float): Int? {
        if(point.distance(center) < tolerance * .65f) return null
        val ray = rays.minByOrNull { segmentDistance(point, it.from, it.to) }
        if(ray != null && segmentDistance(point, ray.from, ray.to) <= tolerance) return ray.input
        return arcs.firstOrNull { arc ->
            abs(point.distance(arc.center) - arc.radius) <= tolerance &&
                (0..32).any { point.distance(arc.point(it / 32f)) <= tolerance }
        }?.input
    }

    companion object {
        fun create(width: Float, height: Float, incidentDegrees: Double?, transmittedDegrees: Double?, inset: Float = 12f, cornerControl: Float = 0f): SnellGeometry {
            require(width > inset * 2 && height > inset * 2)
            val center = FigurePoint(width / 2, height / 2)
            fun valid(value: Double?) = value?.takeIf { it.isFinite() && it in 0.0..90.0 }
            fun endpoint(degrees: Double, upper: Boolean, left: Boolean): FigurePoint {
                val angle = Math.toRadians(degrees)
                val dx = sin(angle).toFloat() * if(left) -1 else 1
                val dy = cos(angle).toFloat() * if(upper) -1 else 1
                val reachX = if(abs(dx) < 1e-7f) Float.POSITIVE_INFINITY else (width / 2 - inset) / abs(dx)
                val reachY = if(abs(dy) < 1e-7f) Float.POSITIVE_INFINITY else (height / 2 - inset) / abs(dy)
                var reach = min(reachX, reachY)
                if(upper && cornerControl > 0 && abs(dx) > 1e-7f && abs(dy) > 1e-7f) {
                    // Mirror the reserved upper corners so reflection remains geometrically symmetric.
                    val enterCorner = max((width / 2 - cornerControl) / abs(dx), (height / 2 - cornerControl) / abs(dy))
                    if(enterCorner > 0 && enterCorner < reach) reach = enterCorner
                }
                return center + FigurePoint(dx, dy) * reach
            }
            val a = valid(incidentDegrees); val b = valid(transmittedDegrees)
            val radius = min(width, height) * .205f
            val arcs = buildList {
                if(a != null) {
                    add(FigureArc(center, radius, -90f, -a.toFloat(), 2))
                    add(FigureArc(center, radius, -90f, a.toFloat(), 2))
                }
                if(b != null) add(FigureArc(center, radius * 1.12f, 90f, -b.toFloat(), 3))
            }
            fun anchor(start: Float, sweep: Float, r: Float) = FigureArc(center, r, start, sweep, 0).point()
            return SnellGeometry(width, height, center,
                a?.let { FigureRay(endpoint(it, true, true), center, 2) },
                a?.let { FigureRay(center, endpoint(it, true, false), 2) },
                b?.let { FigureRay(center, endpoint(it, false, false), 3) }, arcs,
                mapOf("n1" to FigurePoint(inset, inset), "n2" to FigurePoint(inset, height - inset),
                    "theta1" to anchor(-90f, -(a ?: 0.0).toFloat(), radius * 1.65f),
                    "reflected" to anchor(-90f, (a ?: 0.0).toFloat(), radius * 1.65f),
                    "theta2" to anchor(90f, -(b ?: 0.0).toFloat(), radius * 1.7f)))
        }
    }
}

fun segmentDistance(point: FigurePoint, a: FigurePoint, b: FigurePoint): Float {
    val dx = b.x - a.x; val dy = b.y - a.y
    val length2 = dx * dx + dy * dy
    if(length2 == 0f) return point.distance(a)
    val t = (((point.x - a.x) * dx + (point.y - a.y) * dy) / length2).coerceIn(0f, 1f)
    return point.distance(FigurePoint(a.x + t * dx, a.y + t * dy))
}

fun segmentIntersectsRectangle(a: FigurePoint, b: FigurePoint, rectangle: FigureRectangle): Boolean {
    var from = 0f; var to = 1f
    val dx = b.x - a.x; val dy = b.y - a.y
    for((p, q) in listOf(-dx to a.x - rectangle.left, dx to rectangle.right - a.x,
        -dy to a.y - rectangle.top, dy to rectangle.bottom - a.y)) {
        if(abs(p) < 1e-7f) { if(q < 0) return false }
        else { val ratio = q / p; if(p < 0) from = max(from, ratio) else to = min(to, ratio); if(from > to) return false }
    }
    return true
}

fun anchoredEditorRectangle(frameWidth: Float, frameHeight: Float, anchor: FigurePoint, width: Float, height: Float, gap: Float): FigureRectangle {
    val left = (anchor.x - width / 2).coerceIn(gap / 2, frameWidth - width - gap / 2)
    val center = FigurePoint(frameWidth / 2, frameHeight / 2)
    var top = (anchor.y - height / 2).coerceIn(gap / 2, frameHeight - height - gap / 2)
    // A large-text editor spans most of the width: leave the outer part of that medium for annotations.
    if(width > frameWidth * .75f || FigureRectangle(left, top, width, height).contains(center)) {
        top = if(anchor.y < center.y) center.y - height - gap else center.y + gap
    }
    return FigureRectangle(left, top, width, height)
}

/** Search near each physical anchor while excluding every stroke, other label and open editor. */
fun SnellGeometry.placeAnnotations(sizes: Map<String, Pair<Float, Float>>, gap: Float,
    overlay: FigureRectangle? = null, controlSize: Float = 0f): Map<String, FigureRectangle> {
    val placed = linkedMapOf<String, FigureRectangle>()
    val strokes = rays.map { it.from to it.to } + arcs.flatMap { arc -> (0 until 16).map { arc.point(it / 16f) to arc.point((it + 1) / 16f) } }
    val control = FigureRectangle(width - controlSize, 0f, controlSize, controlSize)
    for(key in listOf("theta1", "reflected", "theta2", "n1", "n2").filter(sizes::containsKey)) {
        val size = sizes.getValue(key)
        val original = annotationRectangle(key, size.first, size.second, gap)
        val upper = key in listOf("n1", "theta1", "reflected")
        val topMin = if(upper) 0f else center.y + gap
        val topMax = if(upper) center.y - original.height - gap else height - original.height
        val sides = if(key == "theta2") listOf(false, true) else listOf(key in listOf("n1", "n2", "theta1"))
        val candidates = mutableListOf(original)
        sides.forEach { leftSide ->
            val lowX = if(leftSide) gap else center.x + gap
            val highX = if(leftSide) center.x - original.width - gap else width - original.width - gap
            if(highX >= lowX && topMax >= topMin) for(x in 0..12) for(y in 0..16) {
                candidates.add(original.copy(left = lowX + (highX - lowX) * x / 12, top = topMin + (topMax - topMin) * y / 16))
            }
        }
        fun fits(rect: FigureRectangle): Boolean = rect.top >= topMin && rect.bottom <= topMax + original.height &&
            !rect.contains(center) && placed.values.none(rect::overlaps) &&
            (overlay == null || !rect.overlaps(overlay)) && (controlSize == 0f || !rect.overlaps(control)) &&
            strokes.none { (a, b) -> segmentIntersectsRectangle(a, b, rect) }
        val target = if(key == "theta2") arcs.firstOrNull { it.input == 3 }?.point() ?: anchors.getValue(key)
            else original.center
        placed[key] = candidates.filter(::fits).minByOrNull { it.center.distance(target) } ?: original
    }
    return placed
}

/** Compact labels stay in their medium, clear of the crossing and each other. */
fun SnellGeometry.annotationRectangle(key: String, measuredWidth: Float, measuredHeight: Float, gap: Float): FigureRectangle {
    val width = measuredWidth.coerceAtMost(this.width / 2 - gap * 2)
    val height = measuredHeight.coerceAtMost(this.height / 3)
    val anchor = anchors.getValue(key)
    val left = when(key) {
        "n1", "n2" -> gap
        "theta1" -> (anchor.x - width / 2).coerceIn(gap, center.x - width - gap)
        else -> (anchor.x - width / 2).coerceIn(center.x + gap, this.width - width - gap)
    }
    val top = when(key) {
        "n1" -> gap
        "n2" -> this.height - height - gap
        "theta1", "reflected" -> {
            val highest = (center.y - height - gap).coerceAtLeast(gap)
            (anchor.y - height / 2).coerceIn((height + gap * 2).coerceAtMost(highest), highest)
        }
        else -> (anchor.y - height / 2).coerceIn(center.y + gap * 2, this.height - height - gap)
    }
    var rectangle = FigureRectangle(left, top, width, height)
    if(key == "theta2" && transmitted != null) {
        fun crossesText(rect: FigureRectangle): Boolean {
            val ink = FigureRectangle(rect.left + gap / 2, rect.top + height * .15f, rect.width - gap, height * .7f)
            return (0..80).any { ink.contains(transmitted.from + (transmitted.to - transmitted.from) * (it / 80f)) }
        }
        if(crossesText(rectangle)) {
            val outside = rectangle.copy(left = this.width - width - gap)
            rectangle = if(!crossesText(outside)) outside else FigureRectangle(center.x - width - gap,
                top.coerceIn(center.y + gap, (this.height - height * 2 - gap * 3).coerceAtLeast(center.y + gap)), width, height)
        }
    }
    return rectangle
}

