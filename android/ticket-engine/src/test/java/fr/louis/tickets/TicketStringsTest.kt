package fr.louis.tickets

import fr.louis.tickets.core.TicketImages
import fr.louis.tickets.core.TicketRefusal
import fr.louis.tickets.core.ticketStatuses
import fr.louis.tickets.storage.TicketJson
import java.io.File
import javax.xml.parsers.DocumentBuilderFactory
import org.junit.Assert.*
import org.junit.Test
import org.w3c.dom.Element

/** The tickets screen speaks the language shown, while what a ticket STORES stays as it was:
 * statuses are keys, the tool is the text the host recorded, and the history merges with
 * the files already exported (ℓouis's ticket of 22 November, the language switch). */
class TicketStringsTest {
    private val untranslated = mutableSetOf<String>()
    private val english = strings("values")
    private val french = strings("values-fr")

    @Test fun everyLabelHasItsTranslationAndTheSameArguments() {
        assertEquals(english.keys - untranslated, french.keys)
        assertEquals("en", english["tickets_language"])
        assertEquals("fr", french["tickets_language"])
        val placeholder = Regex("""%(\d+\$)?[sdf]""")
        for ((name, text) in french) assertEquals(name,
            placeholder.findAll(english.getValue(name)).map { it.value }.sorted().toList(),
            placeholder.findAll(text).map { it.value }.sorted().toList())
    }

    @Test fun theFrenchScreenShowsWhatTheFrenchHistoryStores() {
        // A status is stored by its key; the French shown is the French the core has always
        // written beside it — no word moved for a reader who keeps the French interface.
        for ((key, label) in ticketStatuses) assertEquals(key, label, french.getValue("tickets_status_$key"))
        assertEquals(setOf("open", "progress", "review", "closed"), ticketStatuses.keys)
        // The two tools the screen adds itself are stored in French and shown in the language.
        assertEquals("Général", french.getValue("tickets_tool_general"))
        assertEquals("Catalogue", french.getValue("tickets_tool_catalogue"))
        assertEquals("General", english.getValue("tickets_tool_general"))
    }

    /** A refusal the user provokes by an ordinary action is said in both languages; its
     * message — what a French screen shows, and what any caller already read — is unchanged. */
    @Test fun aRefusalTheUserProvokesIsSaidInBothLanguagesAndItsFrenchIsUnchanged() {
        val tooLarge = refusal { TicketImages.check(ByteArray(TicketImages.MAX_SIZE + 1)) }
        assertEquals("Image trop lourde : 10 Mio au plus.", tooLarge.message)
        assertEquals("Image trop lourde : 10 Mio au plus.", tooLarge.text(english = false))
        assertEquals("Image too large: 10 MiB at most.", tooLarge.text(english = true))
        val notAnImage = refusal { TicketImages.check(byteArrayOf(1, 2, 3)) }
        assertEquals("Images PNG, JPEG, GIF ou WebP uniquement.", notAnImage.message)
        assertEquals("PNG, JPEG, GIF or WebP images only.", notAnImage.en)
        val otherApplication = refusal { TicketJson.decode("""{"format":"ticket-engine-1","format_version":1,"app":"other","tickets":[]}""", "labtools") }
        assertEquals("Historique d’une autre application.", otherApplication.message)
        val unknownFormat = refusal { TicketJson.decode("""{"format":"autre","tickets":[]}""", "labtools") }
        assertEquals("Format de reports inconnu.", unknownFormat.message)
        for (r in listOf(tooLarge, notAnImage, otherApplication, unknownFormat)) {
            assertFalse("français dans « ${r.en} »", Regex("[àâçéèêëîïôûùüÿœ’]").containsMatchIn(r.en))
            // Still the exception every caller already caught.
            assertTrue(r is IllegalArgumentException)
        }
    }

    private fun refusal(action: () -> Unit): TicketRefusal {
        try { action() } catch (refused: TicketRefusal) { return refused }
        fail("l’action devait être refusée par une TicketRefusal"); throw AssertionError()
    }

    private fun strings(directory: String): Map<String, String> {
        val file = listOf("src/main/res", "ticket-engine/src/main/res", "android/ticket-engine/src/main/res")
            .map { File(it, "$directory/strings.xml") }.first { it.isFile }
        val nodes = DocumentBuilderFactory.newInstance().newDocumentBuilder().parse(file).getElementsByTagName("string")
        val elements = (0 until nodes.length).map { nodes.item(it) as Element }
        untranslated += elements.filter { it.getAttribute("translatable") == "false" }.map { it.getAttribute("name") }
        return elements.associate { it.getAttribute("name") to it.textContent }
    }
}
