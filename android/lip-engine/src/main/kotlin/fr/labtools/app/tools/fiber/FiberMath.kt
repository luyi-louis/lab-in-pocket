package fr.labtools.app.tools.fiber

import fr.labtools.app.core.*

/** Uniform group index, rigid pulse envelope, one-way geometrical length. */
object FiberMath {
    private val LENGTH = Bilingual("La longueur", "The length")
    private val GROUP_INDEX = Bilingual("L’indice de groupe", "The group index")
    fun groupIndex(lengthMetres: Double, seconds: Double, roundTrip: Boolean = false): Double {
        positive(lengthMetres, Bilingual("La longueur pour déterminer l’indice", "The length used to determine the index"))
        positive(seconds, Bilingual("Le temps pour déterminer l’indice", "The time used to determine the index"))
        return representable(seconds / lengthMetres * LIGHT_SPEED / if (roundTrip) 2.0 else 1.0, false)
    }
    fun transitSeconds(lengthMetres: Double, groupIndex: Double, roundTrip: Boolean = false): Double {
        nonNegative(lengthMetres, LENGTH)
        positive(groupIndex, GROUP_INDEX)
        return representable((lengthMetres / LIGHT_SPEED) * groupIndex * if (roundTrip) 2.0 else 1.0, lengthMetres == 0.0)
    }
    fun lengthMetres(seconds: Double, groupIndex: Double, roundTrip: Boolean = false): Double {
        nonNegative(seconds, Bilingual("Le délai", "The delay"))
        positive(groupIndex, GROUP_INDEX)
        return representable((seconds / groupIndex) * (LIGHT_SPEED / if (roundTrip) 2.0 else 1.0), seconds == 0.0)
    }
}
