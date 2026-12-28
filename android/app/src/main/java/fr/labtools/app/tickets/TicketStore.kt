package fr.labtools.app.tickets

import android.content.Context
import fr.louis.tickets.storage.TicketFiles
import fr.louis.tickets.storage.TicketJson
import fr.louis.tickets.storage.TicketRepository
import java.io.File
import java.io.InputStream

/** The old app location and exchange helpers remain compatible; storage belongs to the reusable engine. */
class TicketStore(context: Context) {
    val repository = TicketRepository(File(context.filesDir, "tickets"), "labtools")
    fun load(): List<Ticket> = repository.load()
    fun save(tickets: List<Ticket>) = repository.save(tickets)
    companion object {
        fun boundedText(input: InputStream): String = TicketFiles.utf8(TicketFiles.read(input, TicketJson.MAX_JSON))
        fun encode(tickets: List<Ticket>): String = TicketJson.encode(tickets, "labtools",
            legacy = tickets.none { t -> t.events.any { it.action != null } })
        fun decode(raw: String): List<Ticket> = TicketJson.decode(raw, "labtools")
    }
}
