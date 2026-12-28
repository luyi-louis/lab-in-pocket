package fr.labtools.app.tools.pairs

import fr.labtools.app.core.*
import kotlin.math.ln

/** Two quantities linked by one exact factor. Each direction declares its own domain.
 *
 * Both relations here are exact by definition, not measured: the international foot has
 * been exactly 0,3048 m since 1959, and the decibel per neper follows from the
 * definition of the decibel alone. So neither conversion carries an uncertainty, and
 * the four-digit reading rule applies to them as it does to every other quantity. */
object PairMath {
    /** International inch and foot, both exact since 1959, and both written as their
     * own definition rather than one from the other: 12 × 0,0254 is 0,30479999999999996
     * in binary, not the double 0,3048, so deriving the foot would have moved it by one
     * ulp and quietly changed every foot-to-metre answer. The twelve-inch relation is
     * checked in PairConverterTest, where a tolerance belongs. These are the scales
     * [fr.labtools.app.core.lengthScales] carries. */
    const val METRES_PER_INCH: Double = 0.0254
    const val METRES_PER_FOOT: Double = 0.3048
    private val LENGTH = Bilingual("La longueur", "The length")

    fun metresFromFeet(feet: Double): Double =
        representable(nonNegative(feet, LENGTH) * METRES_PER_FOOT)
    fun feetFromMetres(metres: Double): Double =
        representable(nonNegative(metres, LENGTH) / METRES_PER_FOOT)
    fun metresFromInches(inches: Double): Double =
        representable(nonNegative(inches, LENGTH) * METRES_PER_INCH)
    fun inchesFromMetres(metres: Double): Double =
        representable(nonNegative(metres, LENGTH) / METRES_PER_INCH)

    /** P(z) = P₀ exp(−αz) gives A = 10 log₁₀(P₀/P) = α z · 10/ln 10, so one neper per
     * metre is 10/ln 10 ≈ 4,343 dB/m. This is a POWER attenuation, never a field one:
     * an amplitude convention would halve it. */
    val DB_PER_NEPER: Double = 10.0 / ln(10.0)

    fun dbPerMetreFromLinear(alpha: Double): Double =
        representable(nonNegative(alpha, Bilingual("Le coefficient d’absorption", "The absorption coefficient")) * DB_PER_NEPER)
    fun linearFromDbPerMetre(attenuation: Double): Double =
        representable(nonNegative(attenuation, Bilingual("L’atténuation", "The attenuation")) / DB_PER_NEPER)
}
