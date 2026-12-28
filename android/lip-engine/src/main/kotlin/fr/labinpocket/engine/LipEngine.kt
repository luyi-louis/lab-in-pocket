package fr.labinpocket.engine

import fr.labtools.app.tools.attenuation.AttenuationMath
import fr.labtools.app.tools.fiber.FiberMath
import fr.labtools.app.tools.power.PowerMath
import fr.labtools.app.tools.snell.SnellMath
import fr.labtools.app.tools.wavelength.WavelengthMath

/** Units are part of each input name, never inferred from a formatted string. */
enum class PhotonInput { VACUUM_WAVELENGTH_METRES, FREQUENCY_HERTZ, ENERGY_JOULES }
enum class AttenuationInput { LOSS_PERCENT, TRANSMISSION_PERCENT, ATTENUATION_DB }
enum class FiberTrip { ONE_WAY, ROUND_TRIP }
enum class RefractionQuantity { INCIDENT_INDEX, TRANSMITTED_INDEX, INCIDENT_ANGLE_DEGREES, TRANSMITTED_ANGLE_DEGREES }

/** Fractions of incident normal power flux at a lossless dielectric interface. */
data class FresnelPower(val reflectance: Double, val transmittance: Double)
data class FresnelResult(val s: FresnelPower, val p: FresnelPower, val brewsterDegrees: Double?,
    val criticalDegrees: Double?, val totalInternalReflection: Boolean) {
    val unpolarized = FresnelPower((s.reflectance + p.reflectance) / 2, (s.transmittance + p.transmittance) / 2)
}

data class Photon(val wavelengthMetres: Double, val frequencyHertz: Double, val energyJoules: Double)
data class PowerTransfer(val attenuationDb: Double, val lostPercent: Double, val transmittedPercent: Double)
data class Refraction(val incidentDegrees: Double, val transmittedDegrees: Double?, val criticalDegrees: Double?) {
    val totalInternalReflection: Boolean get() = transmittedDegrees == null
}

/**
 * Stable Kotlin/Java entry point for lab-in-pocket's native calculations.
 * Uses the original math implementations, without Android, UI state, storage or networking.
 * Invalid or unrepresentable inputs throw IllegalArgumentException — a BilingualArgumentException,
 * whose message is the French sentence and whose explanation also carries the English one.
 * See the module contract.
 */
object LipEngine {
    const val VERSION = "0.14.0"
    const val LIGHT_SPEED_METRES_PER_SECOND = fr.labtools.app.core.LIGHT_SPEED
    const val PLANCK_JOULE_SECONDS = WavelengthMath.PLANCK
    const val ELECTRON_VOLT_JOULES = WavelengthMath.ELECTRON_VOLT

    /** Nonnegative mW to dBm relative to 1 mW. Zero returns negative infinity. */
    @JvmStatic fun powerDbm(milliwatts: Double): Double = PowerMath.toDbm(milliwatts)

    /** Finite dBm to strictly positive mW; overflow and underflow are rejected. */
    @JvmStatic fun powerMilliwatts(dbm: Double): Double = PowerMath.toMilliwatts(dbm)

    /** Percentages lie in [0, 100]; attenuation is nonnegative dB, for power ratios. */
    @JvmStatic fun attenuation(source: AttenuationInput, value: Double): PowerTransfer {
        val result = when (source) {
            AttenuationInput.LOSS_PERCENT -> AttenuationMath.fromLoss(value)
            AttenuationInput.TRANSMISSION_PERCENT -> AttenuationMath.fromTransmission(value)
            AttenuationInput.ATTENUATION_DB -> AttenuationMath.fromDb(value)
        }
        return PowerTransfer(result.db, result.lostPercent, result.transmittedPercent)
    }

    /** One strictly positive finite measurement determines vacuum wavelength, frequency and photon energy. */
    @JvmStatic fun photon(source: PhotonInput, value: Double): Photon {
        val position = when (source) {
            PhotonInput.VACUUM_WAVELENGTH_METRES -> 0
            PhotonInput.FREQUENCY_HERTZ -> 1
            PhotonInput.ENERGY_JOULES -> 2
        }
        val result = WavelengthMath.quantities(position, value)
        return Photon(result[0], result[1], result[2])
    }

    /** Positive indices; angle in [0, 90] degrees measured from the interface normal. */
    @JvmStatic fun refraction(incidentIndex: Double, transmittedIndex: Double, incidentDegrees: Double): Refraction {
        val result = SnellMath.refract(incidentIndex, transmittedIndex, incidentDegrees)
        return Refraction(result.incidentDegrees, result.transmittedDegrees, result.criticalDegrees)
    }

    /** Plane wave in nonmagnetic, transparent isotropic media. Grazing values are limits from below. */
    @JvmStatic fun fresnel(incidentIndex: Double, transmittedIndex: Double, incidentDegrees: Double): FresnelResult =
        SnellMath.fresnel(incidentIndex, transmittedIndex, incidentDegrees)

    /**
     * Solve one quantity from the other three. The argument corresponding to target is ignored.
     * Index inversions require two nonzero angles. Total reflection has no transmitted-angle solution.
     */
    @JvmStatic fun solveRefraction(target: RefractionQuantity, incidentIndex: Double, transmittedIndex: Double,
        incidentDegrees: Double, transmittedDegrees: Double): Double {
        val position = when (target) {
            RefractionQuantity.INCIDENT_INDEX -> 0
            RefractionQuantity.TRANSMITTED_INDEX -> 1
            RefractionQuantity.INCIDENT_ANGLE_DEGREES -> 2
            RefractionQuantity.TRANSMITTED_ANGLE_DEGREES -> 3
        }
        return SnellMath.solve(position, listOf(incidentIndex, transmittedIndex, incidentDegrees, transmittedDegrees))
    }

    /** Uniform positive group index; nonnegative one-way geometrical length, in metres. */
    @JvmStatic @JvmOverloads fun fiberTransitSeconds(lengthMetres: Double, groupIndex: Double, trip: FiberTrip = FiberTrip.ONE_WAY): Double =
        FiberMath.transitSeconds(lengthMetres, groupIndex, trip == FiberTrip.ROUND_TRIP)

    /** Returns the one-way geometrical length, even when the measured trip is a round trip. */
    @JvmStatic @JvmOverloads fun fiberLengthMetres(seconds: Double, groupIndex: Double, trip: FiberTrip = FiberTrip.ONE_WAY): Double =
        FiberMath.lengthMetres(seconds, groupIndex, trip == FiberTrip.ROUND_TRIP)

    /** Strictly positive length and time are required to determine a group index. */
    @JvmStatic @JvmOverloads fun fiberGroupIndex(lengthMetres: Double, seconds: Double, trip: FiberTrip = FiberTrip.ONE_WAY): Double =
        FiberMath.groupIndex(lengthMetres, seconds, trip == FiberTrip.ROUND_TRIP)
}
