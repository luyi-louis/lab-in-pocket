package fr.labtools.app.core

/** The two languages lab-in-pocket speaks — ℓouis's ticket of 22 November: a global switch
 * between French and English, followed by every element of the interface.
 *
 * The engine knows no Android locale: a host maps its own configuration here, through
 * [Language.of], and asks each text for that language. */
enum class Language {
    FRENCH, ENGLISH;

    companion object {
        /** French for a language tag of French (fr, fr-FR, fr_CA), English for any other — the
         * same rule Android applies between res/values-fr and res/values. */
        fun of(tag: String?): Language {
            val lower = tag?.trim()?.lowercase().orEmpty()
            return if (lower == "fr" || lower.startsWith("fr-") || lower.startsWith("fr_")) FRENCH else ENGLISH
        }
    }
}

/** One text in both languages. French is the text this engine has always written, and it
 * stays word for word what a caller that knows nothing of languages reads. */
data class Bilingual(val fr: String, val en: String) {
    fun text(language: Language): String = if (language == Language.FRENCH) fr else en
}

/** An invalid argument explained in both languages. Its [message] is the French sentence,
 * unchanged, so every caller written before the switch — and every test that reads a
 * message — sees the same text; a screen asks [explanation] for the language in effect. */
class BilingualArgumentException(val explanation: Bilingual) : IllegalArgumentException(explanation.fr)

/** Throw a [BilingualArgumentException] when [condition] fails: require(), in two languages. */
inline fun requireThat(condition: Boolean, explanation: () -> Bilingual) {
    if (!condition) throw BilingualArgumentException(explanation())
}

/** What [failure] says, in both languages when the engine wrote it, and otherwise its plain
 * message in both slots — a text nobody translated is still better shown than hidden. */
fun explanationOf(failure: Throwable): Bilingual? =
    (failure as? BilingualArgumentException)?.explanation ?: failure.message?.let { Bilingual(it, it) }
