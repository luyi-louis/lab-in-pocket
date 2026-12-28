package fr.labtools.app

import fr.labinpocket.engine.LipEngine
import kotlin.math.asin
import kotlin.math.atan
import org.junit.Assert.*
import org.junit.Test

class FresnelTest {
    @Test fun normalIncidenceAtAirGlassHasFourPercentReflectionForBothPolarizations() {
        val result = LipEngine.fresnel(1.0, 1.5, 0.0)
        assertEquals(0.04, result.s.reflectance, 1e-14)
        assertEquals(0.96, result.s.transmittance, 1e-14)
        assertEquals(result.s, result.p)
        assertEquals(result.s, result.unpolarized)
        assertNull(result.criticalDegrees)
    }

    @Test fun brewsterHasZeroPAndFiniteSReflection() {
        val angle = Math.toDegrees(atan(1.5))
        val result = LipEngine.fresnel(1.0, 1.5, angle)
        assertEquals(angle, result.brewsterDegrees!!, 1e-12)
        assertEquals(0.0, result.p.reflectance, 1e-28)
        assertEquals(25.0 / 169.0, result.s.reflectance, 1e-12)
        assertEquals(12.5 / 169.0, result.unpolarized.reflectance, 1e-12)
        assertEquals(1.0, result.unpolarized.reflectance + result.unpolarized.transmittance, 1e-12)
    }

    @Test fun criticalAngleStillHasAGrazingTransmittedRayButNoTransmittedFlux() {
        val critical = Math.toDegrees(asin(1 / 1.5))
        val at = LipEngine.fresnel(1.5, 1.0, critical)
        assertEquals(critical, at.criticalDegrees!!, 1e-12)
        assertFalse(at.totalInternalReflection)
        assertEquals(0.0, at.s.transmittance, 0.0)
        val above = LipEngine.fresnel(1.5, 1.0, 60.0)
        assertTrue(above.totalInternalReflection)
        assertEquals(1.0, above.s.reflectance, 0.0)
        assertEquals(1.0, above.p.reflectance, 0.0)
        assertEquals(0.0, above.unpolarized.transmittance, 0.0)
    }

    @Test fun equalIndicesAtGrazingHaveNoOpticalInterface() {
        val result = LipEngine.fresnel(1.5, 1.5, 90.0)
        assertNull(result.brewsterDegrees)
        assertFalse(result.totalInternalReflection)
        assertEquals(0.0, result.s.reflectance, 0.0)
        assertEquals(1.0, result.p.transmittance, 0.0)
        assertEquals(1.0, LipEngine.fresnel(1.0, 1.5, 90.0).p.reflectance, 0.0)
    }

    @Test fun enteredCriticalAngleSurvivesRoundingInBothDirections() {
        // sin(30°) = 1/2. For ratio 1/9, independently evaluating
        // atan(1/sqrt(80)) * 180/pi at 60 decimals gives 6.3793702084428038682841665… .
        // The two JVM arcsines round above and below the entered thresholds, respectively.
        for ((index, critical) in listOf(2.0 to 30.0, 9.0 to 6.379370208442804)) {
            val ray = LipEngine.refraction(index, 1.0, critical)
            assertFalse(ray.totalInternalReflection)
            assertEquals(90.0, ray.transmittedDegrees!!, 0.0)
            val tangent = LipEngine.fresnel(index, 1.0, critical)
            for (power in listOf(tangent.s, tangent.p, tangent.unpolarized)) {
                assertEquals(1.0, power.reflectance, 0.0)
                assertEquals(0.0, power.transmittance, 0.0)
            }
            val below = critical - 1e-10
            assertTrue(LipEngine.refraction(index, 1.0, below).transmittedDegrees!! < 90.0)
            assertTrue(LipEngine.fresnel(index, 1.0, below).p.transmittance > 0.0)
            assertTrue(LipEngine.fresnel(index, 1.0, critical + 1e-10).totalInternalReflection)
        }
    }

    @Test fun normalIncidenceRemainsNormalEvenWhenTheCriticalAngleUnderflows() {
        val ray = LipEngine.refraction(Double.MAX_VALUE, Double.MIN_VALUE, 0.0)
        assertFalse(ray.totalInternalReflection)
        assertEquals(0.0, ray.transmittedDegrees!!, 0.0)
    }

    @Test fun adjacentIndicesCloseToGrazingRetainTheNormalFluxInBothDirections() {
        // 85-decimal reference on the exact binary64 inputs, including the rounded
        // transmitted angle re-entered by a user to reverse the ray.
        val n1 = 1.0000000000000002
        val degrees = 89.9999987
        val transmitted = 89.99999951818977
        for (scale in listOf(Math.scalb(1.0, -1022), 1.0, Math.scalb(1.0, 1019))) {
            val ray = LipEngine.refraction(n1 * scale, scale, degrees)
            assertEquals(89.99999879258173, ray.criticalDegrees!!, 2e-14)
            assertEquals(transmitted, ray.transmittedDegrees!!, 2e-14)
            val forward = LipEngine.fresnel(n1 * scale, scale, degrees)
            assertEquals(.78914438172771335, forward.s.transmittance, 2e-14)
            assertEquals(.78914438172771351, forward.p.transmittance, 2e-14)
            assertEquals(1.0, forward.unpolarized.reflectance + forward.unpolarized.transmittance, 1e-14)
            val backward = LipEngine.fresnel(scale, n1 * scale, transmitted)
            assertEquals(.78914437784203455, backward.p.transmittance, 2e-14)
            assertEquals(degrees, LipEngine.refraction(scale, n1 * scale, transmitted).transmittedDegrees!!, 2e-14)
            val critical = ray.criticalDegrees!!
            assertTrue(LipEngine.fresnel(n1 * scale, scale, Math.nextDown(critical)).s.transmittance > 0)
            assertEquals(0.0, LipEngine.fresnel(n1 * scale, scale, critical).p.transmittance, 0.0)
            assertTrue(LipEngine.fresnel(n1 * scale, scale, Math.nextUp(critical)).totalInternalReflection)
        }
    }

    @Test fun smallButFiniteTransmissionPersistsJustBelowTheGrazingThreshold() {
        val n1 = 1.000001
        val incident = 89.91897156530919
        val result = LipEngine.fresnel(n1, 1.0, incident)
        assertFalse(result.totalInternalReflection)
        assertEquals(.00002696480240174741, result.s.transmittance, 5e-13)
        assertEquals(.00002696485633065207, result.p.transmittance, 5e-13)
        assertEquals(89.99999945376334, LipEngine.refraction(n1, 1.0, incident).transmittedDegrees!!, 3e-14)
        assertTrue(LipEngine.fresnel(n1, 1.0, incident + 1e-11).totalInternalReflection)
    }

    @Test fun reflectanceDependsOnlyOnRatioAndTinyTransmissionsRemainPositive() {
        val ref = LipEngine.fresnel(1.0, 2.0, 55.0)
        for (scale in listOf(Double.MIN_VALUE, 1e-200, Double.MAX_VALUE / 2)) {
            val sample = LipEngine.fresnel(scale, 2 * scale, 55.0)
            assertEquals(ref.s.reflectance, sample.s.reflectance, 1e-13)
            assertEquals(ref.p.reflectance, sample.p.reflectance, 1e-13)
        }
        assertTrue(LipEngine.fresnel(1.0, 1e25, 0.0).s.transmittance > 0.0)
        assertThrows(IllegalArgumentException::class.java) { LipEngine.fresnel(1.0, 0.0, 45.0) }
    }
}
