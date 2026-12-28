package fr.labtools.app.tickets

/** Source-compatible bridge for callers and historical tests; the implementation lives in ticket-engine. */
typealias Ticket = fr.louis.tickets.core.Ticket
typealias TicketEvent = fr.louis.tickets.core.TicketEvent
val ticketStatuses get() = fr.louis.tickets.core.ticketStatuses
fun validateTickets(tickets: List<Ticket>) = fr.louis.tickets.core.validateTickets(tickets)
fun mergeTickets(current: List<Ticket>, incoming: List<Ticket>) = fr.louis.tickets.core.mergeTickets(current, incoming)
fun newTicket(request: String, origin: String, kind: String, priority: String) =
    fr.louis.tickets.core.newTicket(request, origin, kind, priority)
