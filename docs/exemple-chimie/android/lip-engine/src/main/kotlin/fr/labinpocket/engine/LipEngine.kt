package fr.labinpocket.engine

import fr.labtools.app.tools.dilution.DilutionMath

/** Kotlin/Java entry point of the calculations, without Android. Units are in the names;
 * an input outside its domain throws IllegalArgumentException. */
object LipEngine {
    const val VERSION = "0.1.0"

    /** Volume of stock solution to take, in millilitres; concentrations in the same unit. */
    @JvmStatic fun volumeToTakeMillilitres(stock: Double, wanted: Double, totalMillilitres: Double): Double =
        DilutionMath.solve(1, listOf(stock, 0.0, wanted, totalMillilitres))
}
