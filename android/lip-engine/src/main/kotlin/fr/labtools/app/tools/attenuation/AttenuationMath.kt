package fr.labtools.app.tools.attenuation

import fr.labtools.app.core.*
import kotlin.math.*

data class Attenuation(val db: Double, val lostPercent: Double, val transmittedPercent: Double)

object AttenuationMath {
    private val PERCENTAGE = Bilingual("Le pourcentage", "The percentage")
    private fun percent(value: Double) {
        finite(value, PERCENTAGE)
        requireThat(value in 0.0..100.0) {
            Bilingual("Le pourcentage doit être compris entre 0 et 100 %.", "The percentage must lie between 0 and 100 %.")
        }
    }
    fun fromLoss(loss: Double): Attenuation {
        percent(loss)
        val db = if (loss == 100.0) Double.POSITIVE_INFINITY else -10.0 * ln1p(-loss / 100.0) / ln(10.0)
        return Attenuation(db, loss, 100.0 - loss)
    }
    fun fromTransmission(transmission: Double): Attenuation {
        percent(transmission)
        val db = if (transmission == 0.0) Double.POSITIVE_INFINITY else 10.0 * (2.0 - log10(transmission))
        return Attenuation(db, 100.0 - transmission, transmission)
    }
    fun fromDb(db: Double): Attenuation {
        nonNegative(db, Bilingual("L’atténuation", "The attenuation"))
        val exponent = -db * (ln(10.0) / 10.0)
        val transmitted = representable(100.0 * exp(exponent), allowZero = false)
        return Attenuation(db, -100.0 * expm1(exponent), transmitted)
    }
}
