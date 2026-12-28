package fr.labtools.app

import fr.labtools.app.tools.dilution.DilutionMath
import org.junit.Assert.*
import org.junit.Test

class DilutionTest {
    // 10 mL of a 1 mol/L solution made up to 100 mL: 0.1 mol/L.
    private val known = listOf(1000.0, 10e-6, 100.0, 100e-6)

    @Test fun eachQuantityComesFromTheThreeOthers() {
        for (target in 0..3) assertEquals(known[target], DilutionMath.solve(target, known.toMutableList().also { it[target] = 0.0 }), known[target] * 1e-12)
    }
    @Test fun solventCompletesTheVolume() = assertEquals(90e-6, DilutionMath.solventVolume(known[1], known[3]), 1e-18)
    @Test(expected = IllegalArgumentException::class) fun concentratingIsRefused() { DilutionMath.solve(3, listOf(100.0, 10e-6, 1000.0, 0.0)) }
    @Test(expected = IllegalArgumentException::class) fun aNullConcentrationIsRefused() { DilutionMath.solve(1, listOf(0.0, 0.0, 1.0, 1e-6)) }
}
