package fr.louis.tickets.storage

import fr.louis.tickets.core.*

/** Keeps all historical fields, including unknown extension metadata, without rewriting old events. */
object TicketJson {
    const val MAX_JSON=4_000_000
    private const val OTHER_APP_FR="Historique d’une autre application."
    private const val OTHER_APP_EN="Ticket history from another application."
    private val recordKeys=setOf("id","title","request","origin","created","kind","priority","events")
    private val eventKeys=setOf("id","date","author","status","message","action","tool","images")
    private fun Map<String,Any?>.need(key:String)=requireNotNull(this[key] as? String){"Champ $key manquant."}
    private fun image(value:Any?):TicketImage {
        val map=requireNotNull(value.obj()){"Image invalide."}
        require(map.keys==setOf("name","type","size","sha256")) { "Métadonnées d’image inconnues." }
        return TicketImage(map.need("name"),map.need("type"),(map["size"] as? Long)?:error("Taille invalide."),map.need("sha256"))
    }
    fun decode(raw:String,appKey:String):List<Ticket> {
        refuseUnless(raw.toByteArray(Charsets.UTF_8).size<=MAX_JSON,"JSON trop volumineux.","JSON file too large.")
        val root=Json.parse(raw).obj()?:throw TicketRefusal("Historique invalide.","Invalid ticket history.")
        when(root["format"]){
            "labtools-tickets-1"->refuseUnless(appKey=="labtools" && ("app" !in root || root["app"]==appKey),OTHER_APP_FR,OTHER_APP_EN)
            "ticket-engine-1"->{refuseUnless(root["format_version"]==1L,"Version inconnue.","Unknown version.");refuseUnless(root["app"]==appKey,OTHER_APP_FR,OTHER_APP_EN)}
            else->throw TicketRefusal("Format de reports inconnu.","Unknown ticket format.")
        }
        val records=requireNotNull(root["tickets"] as? List<*>)
        refuseUnless(records.size<=1000,"Trop de reports.","Too many tickets.")
        return validateTickets(records.map { value ->
            val r=requireNotNull(value.obj())
            val sourceEvents=requireNotNull(r["events"] as? List<*>);require(sourceEvents.size<=500)
            Ticket(r.need("id"),r.need("title"),r.need("request"),r.need("origin"),r.need("created"),r.need("kind"),r.need("priority"),sourceEvents.map { e ->
                val m=requireNotNull(e.obj());val list=if("images" in m)requireNotNull(m["images"] as? List<*>)else emptyList<Any?>()
                require("action" !in m || m["action"] is String) { "Action invalide." }
                require("tool" !in m || m["tool"] is String) { "Outil invalide." }
                TicketEvent(m.need("id"),m.need("date"),m.need("author"),m.need("status"),m.need("message"),m["action"] as? String,m["tool"] as? String,list.map(::image),m.filterKeys{it !in eventKeys},"images" in m && list.isEmpty())
            },r.filterKeys{it !in recordKeys})
        })
    }
    fun imageMap(i:TicketImage)=linkedMapOf("name" to i.name,"type" to i.type,"size" to i.size,"sha256" to i.sha256)
    fun encode(tickets:List<Ticket>,appKey:String,legacy:Boolean=false):String {
        validateTickets(tickets)
        require(!legacy || appKey=="labtools") { "Format historique réservé à labtools." }
        require(!legacy||tickets.none{t->t.events.any{it.action!=null}}){"Les pièces jointes et changements d’outil exigent le format enrichi."}
        val root=linkedMapOf<String,Any?>("format" to if(legacy)"labtools-tickets-1" else "ticket-engine-1")
        if(!legacy){root["format_version"]=1;root["app"]=appKey}
        root["tickets"]=tickets.map { t ->
            linkedMapOf<String,Any?>("id" to t.id,"title" to t.title,"request" to t.request,"origin" to t.origin,"created" to t.created,"kind" to t.kind,"priority" to t.priority,"events" to t.events.map { e ->
                linkedMapOf<String,Any?>("id" to e.id,"date" to e.date,"author" to e.author,"status" to e.status,"message" to e.message).apply {
                    if(e.action!=null)put("action",e.action);if(e.tool!=null)put("tool",e.tool);if(e.images.isNotEmpty()||e.emptyImagesPresent)put("images",e.images.map(::imageMap));putAll(e.extra)
                }
            }).apply{putAll(t.extra)}
        }
        return (Json.write(root)+"\n").also{refuseUnless(it.toByteArray(Charsets.UTF_8).size<=MAX_JSON,"Historique trop volumineux.","Ticket history too large.")}
    }
}
