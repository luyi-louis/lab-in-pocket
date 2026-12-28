package fr.louis.tickets.core

/** A refusal the user meets by an ordinary action — an image too large or of another kind, a
 * clipboard emptied meanwhile, a file that is not a ticket history of this application — said
 * in both languages, so the tickets screen shows it in the language in effect (ℓouis's ticket
 * of 22 November, the language switch). Its message is the French sentence, as before.
 *
 * Refusals only a damaged or forged file, or a broken storage invariant, can provoke keep
 * their French sentence alone: the screen shows them as a detail. */
class TicketRefusal(val fr: String, val en: String) : IllegalArgumentException(fr) {
    fun text(english: Boolean): String = if (english) en else fr
}

internal fun refuseUnless(condition: Boolean, fr: String, en: String) {
    if (!condition) throw TicketRefusal(fr, en)
}
