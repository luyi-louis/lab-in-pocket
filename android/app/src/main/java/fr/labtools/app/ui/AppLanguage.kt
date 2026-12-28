package fr.labtools.app.ui

import java.util.Locale

/** The language setting of the shell — ℓouis's ticket of 22 November, a global switch between
 * French and English. Stored as an Int under [KEY] in the "appearance" preferences, beside
 * "theme" and in the same way: 0 the system's, 1 French, 2 English. */
object AppLanguage {
    const val KEY = "language"
    const val SYSTEM = 0
    const val FRENCH = 1
    const val ENGLISH = 2

    /** The locale the shell imposes for [choice]; null keeps the system's, which Android then
     * resolves to values-fr for a French system and to the English default otherwise. An
     * unknown stored value is read as the system's. */
    fun locale(choice: Int): Locale? = when (choice) {
        FRENCH -> Locale.FRENCH
        ENGLISH -> Locale.ENGLISH
        else -> null
    }

    /** A stored value brought back into range, as the theme's is. */
    fun saved(value: Int): Int = value.coerceIn(SYSTEM, ENGLISH)
}
