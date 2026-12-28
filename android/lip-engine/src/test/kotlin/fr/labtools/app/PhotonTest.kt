package fr.labtools.app

import fr.labtools.app.tools.wavelength.WavelengthMath
import org.junit.Assert.*
import org.junit.Test
import kotlin.math.abs

class PhotonTest {
    private fun close(expected: Double, actual: Double) = assertEquals(expected, actual, abs(expected) * 1e-12)

    @Test fun telecomPhotonReference() {
        val result = WavelengthMath.quantities(0, 1550e-9)
        close(1550e-9, result[0])
        close(193414489032258.06, result[1])
        close(1.2815779723541474e-19, result[2])
        close(.7998980544077436, result[2] / WavelengthMath.ELECTRON_VOLT)
    }
    @Test fun photonEnergyAloneDeterminesWavelengthAndFrequency() {
        val result = WavelengthMath.quantities(2, 1.602176634e-19)
        close(1239.8419843320026e-9, result[0])
        close(241798924208491.8, result[1])
        close(1.602176634e-19, result[2])
    }
    @Test fun anyOfTheThreeQuantitiesGivesTheSamePhoton() {
        for(wavelength in listOf(1e-10, 532e-9, 1.0, 100.0)) {
            val expected = WavelengthMath.quantities(0, wavelength)
            expected.indices.forEach { source ->
                val actual = WavelengthMath.quantities(source, expected[source])
                expected.indices.forEach { close(expected[it], actual[it]) }
            }
        }
    }
    @Test fun invalidAndUnrepresentableEnergiesAreRejected() {
        for(value in listOf(0.0, -1.0, Double.NaN, Double.POSITIVE_INFINITY, Double.MAX_VALUE)) {
            assertThrows(IllegalArgumentException::class.java) { WavelengthMath.quantities(2, value) }
        }
        assertThrows(IllegalArgumentException::class.java) { WavelengthMath.photonEnergyJoules(Double.MIN_VALUE) }
    }
}
