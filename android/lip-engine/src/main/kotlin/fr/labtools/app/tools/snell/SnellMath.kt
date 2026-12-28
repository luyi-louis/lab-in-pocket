package fr.labtools.app.tools.snell

import fr.labtools.app.core.*
import fr.labinpocket.engine.FresnelPower
import fr.labinpocket.engine.FresnelResult
import kotlin.math.*

data class Refraction(val incidentDegrees: Double, val transmittedDegrees: Double?, val criticalDegrees: Double?) {
    val totalInternalReflection: Boolean get() = transmittedDegrees == null
}

object SnellMath {
    val TOTAL_INTERNAL_REFLECTION = Bilingual("Réflexion totale interne.", "Total internal reflection.")
    private data class InterfaceSolution(val ray: Refraction, val incidentCosine: Double, val transmittedCosine: Double)

    fun fresnel(n1: Double, n2: Double, degrees: Double): FresnelResult {
        val solution = interfaceSolution(n1, n2, degrees)
        val refraction = solution.ray
        val brewster = if (n1 == n2) null else Math.toDegrees(atan2(n2, n1))
        fun result(s: FresnelPower, p: FresnelPower = s) =
            FresnelResult(s, p, brewster, refraction.criticalDegrees, refraction.totalInternalReflection)

        if (n1 == n2) return result(FresnelPower(0.0, 1.0))
        if (refraction.totalInternalReflection || solution.transmittedCosine == 0.0 || degrees == 90.0)
            return result(FresnelPower(1.0, 0.0))

        val normal1 = solution.incidentCosine
        val normal2 = solution.transmittedCosine
        fun power(a: Double, b: Double): FresnelPower {
            // Normalize the admittances before squaring. Compute T independently
            // so a small transmitted fraction survives when R rounds to one.
            val ratio = min(a, b) / max(a, b)
            val amplitude = (1.0 - ratio) / (1.0 + ratio)
            return FresnelPower(amplitude * amplitude, 4.0 * ratio / ((1.0 + ratio) * (1.0 + ratio)))
        }
        val scale = max(n1, n2)
        val first = n1 / scale
        val second = n2 / scale
        return result(power(first * normal1, second * normal2), power(second * normal1, first * normal2))
    }

    fun solve(target: Int, values: List<Double>): Double {
        val (n1, n2, a, b) = values
        if (target == 2 || target == 3) {
            val result = if (target == 3) refract(n1, n2, a) else refract(n2, n1, b)
            return result.transmittedDegrees ?: throw BilingualArgumentException(
                if (target == 3) TOTAL_INTERNAL_REFLECTION
                else Bilingual("Aucun angle incident réel pour ces indices et cet angle réfracté.",
                    "No real angle of incidence for these indices and this refracted angle."))
        }
        positive(if (target == 0) n2 else n1, Bilingual("L’indice connu", "The known index"))
        requireThat(a > 0 && a <= 90 && b > 0 && b <= 90) {
            Bilingual("Deux angles non nuls sont nécessaires pour déterminer un indice.", "Two nonzero angles are needed to determine an index.")
        }
        return representable(if (target == 0) n2 * sin(Math.toRadians(b)) / sin(Math.toRadians(a))
            else n1 * sin(Math.toRadians(a)) / sin(Math.toRadians(b)), false)
    }
    fun refract(n1: Double, n2: Double, degrees: Double): Refraction = interfaceSolution(n1, n2, degrees).ray

    private fun interfaceSolution(n1: Double, n2: Double, degrees: Double): InterfaceSolution {
        positive(n1, Bilingual("L’indice n₁", "The index n₁")); positive(n2, Bilingual("L’indice n₂", "The index n₂"))
        finite(degrees, Bilingual("L’angle", "The angle"))
        requireThat(degrees in 0.0..90.0) {
            Bilingual("L’angle doit être compris entre 0 et 90°, depuis la normale.", "The angle must lie between 0 and 90°, from the normal.")
        }
        val large = max(n1, n2)
        val small = min(n1, n2)
        val ratio = small / large
        // sqrt(1-ratio²) via the original index difference: even adjacent indices
        // retain their difference before the division rounds their ratio.
        val contrast = sqrt((large - small) / large * (1.0 + ratio))
        val critical = when {
            n1 <= n2 -> null
            ratio < 1e-100 -> (small * (180.0 / PI)) / large
            ratio > contrast -> 90.0 - Math.toDegrees(atan2(contrast, ratio))
            else -> Math.toDegrees(atan2(ratio, contrast))
        }
        val normal = sin(Math.toRadians(90.0 - degrees))
        fun result(transmitted: Double?, cosine: Double) =
            InterfaceSolution(Refraction(degrees, transmitted, critical), normal, cosine)
        if (degrees == 0.0) return result(0.0, 1.0)
        if (n1 == n2) return result(degrees, normal)
        if (critical != null) {
            // At grazing, the complement is resolved far more finely than 90°.
            // An adjacent input double can therefore have a measurable transmitted flux.
            val uncertainty = 2 * Math.ulp(min(critical, 90.0 - critical))
            if (critical > 0.0 && abs(degrees - critical) <= uncertainty)
                return result(90.0, 0.0)
            if (degrees > critical) return result(null, 0.0)
        }
        val incidentSine = sin(Math.toRadians(degrees))
        val sine = if (critical == null) incidentSine * ratio else if (ratio < 1e-100) degrees / critical
            else incidentSine / ratio
        val cosine = when {
            // In the denser transmitted medium, the two contributions add.
            critical == null -> hypot(normal * ratio, contrast)
            // Close to grazing use the normal components. The tangential sine can round to one.
            degrees > 45.0 -> sqrt((normal - contrast).coerceAtLeast(0.0) * (normal + contrast)) / ratio
            sine < .75 -> sqrt((1.0 - sine) * (1.0 + sine))
            // Near a shallower critical angle, sin²(c) - sin²(i) = sin(c+i) sin(c-i).
            // Normalizing before multiplication also works for tiny critical angles.
            else -> {
                val difference = critical - degrees
                val gap = if (ratio < 1e-100) difference / critical else sin(Math.toRadians(difference)) / ratio
                sqrt(gap * (normal + contrast * sine))
            }
        }
        return result(Math.toDegrees(atan2(sine, cosine)), cosine)
    }
}
