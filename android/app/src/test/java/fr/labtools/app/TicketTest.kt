package fr.labtools.app

import fr.labtools.app.tickets.*
import fr.labtools.app.core.parseNumber
import fr.labtools.app.core.editText
import fr.labtools.app.core.valueText
import org.junit.Assert.*
import org.junit.Test

class TicketTest {
    private val first=TicketEvent("event-1","2026-01-01T00:00:00Z","Test","open","Demande de test")
    private val ticket=Ticket("test-id","Sujet","Texte initial","Test","2026-01-01","bug","high",listOf(first))
    @Test fun repeatedImportsKeepOneTicketAndOneEvent(){ assertEquals(listOf(ticket),mergeTickets(listOf(ticket),listOf(ticket))) }
    @Test fun updatesKeepTheInitialRequestAndAllReplies(){
        val reply=TicketEvent("event-2","2026-01-02T00:00:00Z","Test","review","Réponse")
        val merged=mergeTickets(listOf(ticket),listOf(ticket.copy(events=listOf(first,reply)))).single()
        assertEquals(ticket.request,merged.request);assertEquals(ticket.title,merged.title);assertEquals(listOf(first,reply),merged.events)
        assertEquals("review",merged.status)
    }
    @Test fun concurrentRepliesAreBothRetained(){
        val a=TicketEvent("a","2026-01-02T00:00:00Z","Test","progress","Premier")
        val b=TicketEvent("b","2026-01-03T00:00:00Z","Test","review","Deuxième")
        assertEquals(3,mergeTickets(listOf(ticket.copy(events=listOf(first,a))),listOf(ticket.copy(events=listOf(first,b)))).single().events.size)
    }
    @Test(expected=IllegalArgumentException::class) fun conflictingOriginalRequestIsRejected(){mergeTickets(listOf(ticket),listOf(ticket.copy(request="Autre texte")))}
    @Test(expected=IllegalArgumentException::class) fun conflictingEventIsRejected(){mergeTickets(listOf(ticket),listOf(ticket.copy(events=listOf(first.copy(message="Réécriture")))))}
    @Test(expected=IllegalArgumentException::class) fun duplicateTicketIsRejected(){validateTickets(listOf(ticket,ticket))}
    @Test fun creationNeedsOnlyRequestAndSelectedTool(){
        val created=newTicket("  Première ligne\nDétail à conserver.  ","Puissance","suggestion","medium")
        assertEquals("Première ligne\nDétail à conserver.",created.request)
        assertEquals("Première ligne Détail à conserver.",created.title)
        assertEquals("Puissance",created.origin)
        assertEquals("open",created.status)
        val merged=mergeTickets(listOf(ticket),listOf(created))
        assertEquals(ticket,merged.first())
        assertEquals(created,merged.last())
        assertEquals(merged,mergeTickets(merged,listOf(created)))
    }
    @Test fun generatedExchangeTitleDoesNotTruncateTheRequestOrSplitUnicode(){
        val request="🔬".repeat(170)+" suite du texte"
        val created=newTicket(request,"Catalogue","bug","high")
        assertEquals(request,created.request)
        assertEquals("🔬".repeat(160),created.title)
    }
    @Test(expected=IllegalArgumentException::class) fun emptyRequestCannotCreateTicket(){
        newTicket(" \n ","Catalogue","suggestion","medium")
    }
    /** Changing the unit of a field converts the QUANTITY and writes it once, as a
     * READING of four digits. The string-to-string converter that used to be checked
     * here, core.convertedInput, had no caller in the application and rounded with a
     * precision of its own; the same three cases now go through the rule that replaced
     * it, and answer the same three strings.
     *
     * The fourth case is the one the 22 November counter-reading measured, and the reason
     * the exact spelling is NOT what a field receives: 1550,0037 nm is 1,5500037000000002
     * µm in binary, so writing every digit to stay exact put eighteen characters in the
     * field the user had typed four significant figures into. He reads 1,55 now, and
     * nothing is lost, because the field keeps the exact quantity beside its text and
     * hands that quantity back when the text returns unchanged — labtoolsDisplayMemory on
     * the page (field-adapters.js), isRendering here, measured together by
     * DisplayedDigitsTest. [editText] stays the spelling for a text that must be
     * re-parsed with no quantity kept beside it, and its round trip is pinned below. */
    @Test fun changingUnitsPreservesThePhysicalQuantity(){
        val reread={text:String,from:Double,to:Double->parseNumber(text)?.let{valueText(it*from/to)} ?: ""}
        assertEquals("1.55",reread("1550",1e-9,1e-6))
        assertEquals("100",reread("0,1",1.0,1e-3))
        assertEquals("",reread("",1.0,1e-3))
        assertEquals("1.55",reread("1550.0037",1e-9,1e-6))
        val exact={text:String,from:Double,to:Double->parseNumber(text)?.let{editText(it*from/to)} ?: ""}
        assertEquals("1.5500037000000002",exact("1550.0037",1e-9,1e-6))
        assertEquals(1550.0037*1e-9/1e-6,parseNumber(exact("1550.0037",1e-9,1e-6))!!,0.0)
        assertEquals(4,valueText(1550.0037*1e-9/1e-6).length)
    }
}
