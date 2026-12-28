package fr.louis.tickets.core

import java.security.SecureRandom
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneOffset
import java.util.Locale

data class TicketImage(val name:String,val type:String,val size:Long,val sha256:String)
data class TicketEvent(val id:String,val date:String,val author:String,val status:String,val message:String,
    val action:String?=null,val tool:String?=null,val images:List<TicketImage> = emptyList(),val extra:Map<String,Any?> = emptyMap(),
    // Preserve the distinction between an explicit images:[] and an absent optional key in exchanged events.
    val emptyImagesPresent:Boolean=false)
data class Ticket(val id:String,val title:String,val request:String,val origin:String,val created:String,
    val kind:String,val priority:String,val events:List<TicketEvent>,val extra:Map<String,Any?> = emptyMap()) {
    val orderedEvents get()=events.sortedWith(compareBy<TicketEvent>{it.date}.thenBy{it.id})
    val status get()=orderedEvents.last().status
    val currentOrigin get()=orderedEvents.lastOrNull{it.action=="tool"}?.tool?:origin
    val images get()=orderedEvents.flatMap{it.images}.distinctBy{it.name}
}
val ticketStatuses=linkedMapOf("open" to "Ouvert","progress" to "En cours","review" to "À relire","closed" to "Fermé")

fun validateTickets(tickets:List<Ticket>):List<Ticket> {
    require(tickets.size<=1000 && tickets.map{it.id}.distinct().size==tickets.size){"Nombre ou identifiants de reports invalides."}
    fun text(value:String)=value.isNotBlank()&&value.length<=10000&&value==value.toByteArray(Charsets.UTF_8).toString(Charsets.UTF_8)
    tickets.forEach { t ->
        require(t.extra.keys.none { it in setOf("id","title","request","origin","created","kind","priority","events") }) { "Métadonnées réservées." }
        require(listOf(t.id,t.title,t.request,t.origin,t.created).all(::text)){"Report incomplet."}
        require(t.kind in listOf("bug","suggestion") && t.priority in listOf("low","medium","high")){"Type ou priorité invalide."}
        require(t.events.size in 1..500 && t.events.map{it.id}.distinct().size==t.events.size){"Historique invalide."}
        val known=mutableMapOf<String,TicketImage>()
        t.events.forEach { e ->
            require(!e.emptyImagesPresent || e.images.isEmpty()) { "Présence d’images incohérente." }
            require(e.extra.keys.none { it in setOf("id","date","author","status","message","action","tool","images") }) { "Métadonnées d’événement réservées." }
            require(e.status in ticketStatuses && listOf(e.id,e.date,e.author,e.message).all(::text)){"Événement invalide."}
            require(e.action in listOf(null,"tool","images")){"Action inconnue."}
            require(if(e.action=="tool") e.tool?.let(::text)==true && e.images.isEmpty() else e.tool==null){"Changement d’outil invalide."}
            require(if(e.action=="images") e.images.isNotEmpty() else e.images.isEmpty()){"Pièces jointes invalides."}
            require(e.images.map{it.name}.distinct().size==e.images.size){"Image répétée."}
            e.images.forEach { image ->
                TicketImages.validate(image)
                require(known[image.name]==null || known[image.name]==image){"Métadonnées divergentes pour ${image.name}."}
                known[image.name]=image
            }
        }
        require(known.size<=TicketImages.MAX_IMAGES){"12 images au plus par report."}
    }
    return tickets
}

/** Immutable original records, append-only event union, exactly like the historical labtools merge. */
fun mergeTickets(current:List<Ticket>,incoming:List<Ticket>):List<Ticket> {
    validateTickets(current);validateTickets(incoming)
    val merged=current.associateBy{it.id}.toMutableMap()
    incoming.forEach { fresh ->
        val held=merged[fresh.id]
        if(held==null)merged[fresh.id]=fresh else {
            require(held.copy(events=emptyList())==fresh.copy(events=emptyList())){"Conflit de demande pour ${fresh.id}."}
            val events=held.events.associateBy{it.id}.toMutableMap()
            fresh.events.forEach { event -> require(events[event.id]==null||events[event.id]==event){"Conflit d’historique pour ${fresh.id}."};events[event.id]=event }
            merged[fresh.id]=held.copy(events=events.values.sortedWith(compareBy<TicketEvent>{it.date}.thenBy{it.id}))
        }
    }
    return validateTickets(merged.values.toList())
}

/** Extracted from VSB phone/PhoneBundle.kt, TicketIds (ℓouis); no application dependency. */
object TicketIds {
    const val ALPHABET="0123456789ABCDEFGHJKLMNPQRSTUVWXYZ"
    fun make(day:LocalDate,kind:String,priority:String,taken:Set<String>,random:java.util.Random=SecureRandom()):String {
        val prefix="%04d%02d%02d-%s-%s-android-".format(Locale.ROOT,day.year,day.monthValue,day.dayOfMonth,if(kind=="suggestion")"sug" else kind,priority)
        while(true){val candidate=prefix+(1..4).map{ALPHABET[random.nextInt(ALPHABET.length)]}.joinToString("");if(candidate !in taken)return candidate}
    }
}
fun newTicket(request:String,origin:String,kind:String,priority:String,taken:Set<String> = emptySet(),author:String="Utilisateur"):Ticket {
    val instant=Instant.now();val now=instant.toString();val text=request.trim();val excerpt=text.replace(Regex("\\s+")," ")
    val title=excerpt.substring(0,excerpt.offsetByCodePoints(0,minOf(160,excerpt.codePointCount(0,excerpt.length))))
    return validateTickets(listOf(Ticket(TicketIds.make(instant.atZone(ZoneOffset.UTC).toLocalDate(),kind,priority,taken),title,text,origin.trim(),now,kind,priority,
        listOf(TicketEvent(java.util.UUID.randomUUID().toString(),now,author,"open","Créé sur Android."))))).single()
}
fun eventFor(ticket:Ticket,message:String,status:String=ticket.status,action:String?=null,tool:String?=null,images:List<TicketImage> = emptyList(),author:String="Utilisateur")=
    TicketEvent(java.util.UUID.randomUUID().toString(),Instant.now().toString(),author,status,message,action,tool,images)
