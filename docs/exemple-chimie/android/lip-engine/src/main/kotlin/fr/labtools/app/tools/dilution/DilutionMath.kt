package fr.labtools.app.tools.dilution

import fr.labtools.app.core.*

/** Diluting a solution: the amount of solute is kept, C₁V₁ = C₂V₂. SI units, mol/m³ and m³. */
object DilutionMath {
    private val STOCK = Bilingual("La concentration mère", "The stock concentration")
    private val TAKEN = Bilingual("Le volume prélevé", "The volume taken")
    private val FINAL = Bilingual("La concentration finale", "The final concentration")
    private val TOTAL = Bilingual("Le volume final", "The final volume")

    /** The quantity [target] from the three others: 0 C₁, 1 V₁, 2 C₂, 3 V₂. */
    fun solve(target: Int, given: List<Double>): Double {
        val (c1, v1, c2, v2) = given
        val labels = listOf(STOCK, TAKEN, FINAL, TOTAL)
        given.forEachIndexed { index, value -> if (index != target) positive(value, labels[index]) }
        val answer = when (target) {
            0 -> c2 * v2 / v1
            1 -> c2 * v2 / c1
            2 -> c1 * v1 / v2
            else -> c1 * v1 / c2
        }
        val all = given.toMutableList().also { it[target] = answer }
        requireThat(all[1] <= all[3] * (1 + 1e-12)) {
            Bilingual("Le volume prélevé dépasse le volume final : ce n’est pas une dilution.",
                "The volume taken exceeds the final volume: this is not a dilution.")
        }
        return representable(answer, false)
    }

    /** Solvent to add, volumes supposed additive. */
    fun solventVolume(taken: Double, total: Double): Double = (total - taken).coerceAtLeast(0.0)

    /** Menus: the first unit named is the one a field opens on. */
    val concentrationUnits = unitMenu(listOf(MeasureUnit("mol/L", 1e3), MeasureUnit("mmol/L", 1.0), MeasureUnit("µmol/L", 1e-3)),
        "mol/L", "mmol/L", "µmol/L")
    val volumeUnits = unitMenu(listOf(MeasureUnit("L", 1e-3), MeasureUnit("mL", 1e-6), MeasureUnit("µL", 1e-9)), "mL", "L", "µL")
}
