package fr.labtools.app.tools.wavelength

import fr.labtools.app.core.*

/** Vacuum wavelength only. Frequency is conserved at a stationary interface. */
object WavelengthMath {
    const val PLANCK = 6.62607015e-34 // Exact SI value, J·s.
    const val ELECTRON_VOLT = 1.602176634e-19 // Exact SI value, J.
    private val WAVELENGTH = Bilingual("La longueur d’onde", "The wavelength")
    private val FREQUENCY = Bilingual("La fréquence", "The frequency")
    fun frequencyHz(wavelengthMetres: Double): Double =
        representable(LIGHT_SPEED / positive(wavelengthMetres, WAVELENGTH), false)
    fun wavelengthMetres(frequencyHz: Double): Double =
        representable(LIGHT_SPEED / positive(frequencyHz, FREQUENCY), false)
    fun photonEnergyJoules(frequencyHz: Double): Double =
        representable(PLANCK * positive(frequencyHz, FREQUENCY), false)
    fun frequencyFromEnergy(energyJoules: Double): Double =
        representable(positive(energyJoules, Bilingual("L’énergie", "The energy")) / PLANCK, false)

    /** One independent measurement determines all three quantities, in SI units. */
    fun quantities(source: Int, value: Double): List<Double> {
        val frequency = when (source) {
            0 -> frequencyHz(value)
            1 -> positive(value, FREQUENCY)
            2 -> frequencyFromEnergy(value)
            else -> throw BilingualArgumentException(Bilingual("Grandeur inconnue.", "Unknown quantity."))
        }
        return listOf(wavelengthMetres(frequency), frequency, photonEnergyJoules(frequency))
    }
}
