package fr.labtools.app.tools.power

import fr.labtools.app.core.*
import kotlin.math.log10
import kotlin.math.pow

object PowerMath {
    /** Named here once: the power converter's own unit checks use it too. */
    val POWER = Bilingual("La puissance", "The power")
    fun toDbm(milliwatts: Double): Double {
        nonNegative(milliwatts, POWER)
        return if (milliwatts == 0.0) Double.NEGATIVE_INFINITY else 10.0 * log10(milliwatts)
    }
    fun toMilliwatts(dbm: Double): Double {
        finite(dbm, Bilingual("La puissance en dBm", "The power in dBm"))
        return representable(10.0.pow(dbm / 10.0), allowZero = false)
    }
}
