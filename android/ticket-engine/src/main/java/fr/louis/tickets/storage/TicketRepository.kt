package fr.louis.tickets.storage

import fr.louis.tickets.core.*
import java.io.File
import java.nio.file.Files
import java.util.zip.ZipFile

class TicketRepository(val folder:File,val appKey:String,val author:String="Utilisateur") {
    val file=File(folder,"history.json")
    init {require(Regex("[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}").matches(appKey))}
    @Synchronized fun load():List<Ticket> = if(!file.exists()) emptyList() else file.inputStream().use{TicketJson.decode(TicketFiles.utf8(TicketFiles.read(it,TicketJson.MAX_JSON)),appKey)}
    fun imageFile(id:String,image:TicketImage)=File(folder,TicketImages.relativePath(id,image))
    @Synchronized fun save(tickets:List<Ticket>){
        val bytes=TicketJson.encode(tickets,appKey).toByteArray(Charsets.UTF_8)
        tickets.forEach{t->t.images.forEach{i->imageFile(t.id,i).inputStream().use{TicketFiles.verify(i,it)}}}
        if(file.exists()){
            // A preceding unreadable revision is never silently replaced.
            val current=load()
            val byId=tickets.associateBy{it.id}
            current.forEach { held ->
                val next=requireNotNull(byId[held.id]) { "Une demande existante ne peut pas être supprimée." }
                require(held.copy(events=emptyList())==next.copy(events=emptyList())) { "Une demande existante ne peut pas être réécrite." }
                val events=next.events.associateBy{it.id}
                require(held.events.all { events[it.id]==it }) { "Un événement existant ne peut pas être supprimé ou réécrit." }
            }
            val old=file.readBytes();val backup=File(folder,"history-before-${System.currentTimeMillis()}-${java.util.UUID.randomUUID()}.json")
            Files.write(backup.toPath(),old);require(backup.readBytes().contentEquals(old)){"Sauvegarde non vérifiée."}
        }
        TicketFiles.atomic(file,bytes)
    }
    @Synchronized fun importFile(source:File):List<Ticket> {
        val zip=source.inputStream().use{val h=ByteArray(4);it.read(h);h[0]==0x50.toByte()&&h[1]==0x4b.toByte()}
        val checked=if(zip)TicketArchive.check(source,appKey)else null
        val incoming=checked?.tickets?:source.inputStream().use{TicketJson.decode(TicketFiles.utf8(TicketFiles.read(it,TicketJson.MAX_JSON)),appKey)}
        val merged=mergeTickets(load(),incoming)
        // Check every existing/colliding path before writing any image or history.
        merged.forEach{t->t.images.forEach{i->val target=imageFile(t.id,i);if(target.exists())target.inputStream().use{TicketFiles.verify(i,it)}else require(checked?.images?.get(TicketImages.relativePath(t.id,i))==i){"Image manquante : ${i.name}."}}}
        if(checked!=null)ZipFile(source).use{archive->incoming.forEach{t->t.images.forEach{i->val path=TicketImages.relativePath(t.id,i);TicketFiles.putImage(imageFile(t.id,i),i){archive.getInputStream(requireNotNull(archive.getEntry(path)))}}}}
        save(merged);return merged
    }
    @Synchronized fun create(request:String,origin:String,kind:String,priority:String,pending:List<File>):List<Ticket> {
        val old=load();var t=newTicket(request,origin,kind,priority,old.map{it.id}.toSet(),author)
        if(pending.isNotEmpty())t=attach(t,pending)
        return (old+t).also(::save)
    }
    private fun attach(ticket:Ticket,pending:List<File>):Ticket {
        refuseUnless(pending.isNotEmpty() && ticket.images.size+pending.size<=TicketImages.MAX_IMAGES,"Joindre entre 1 et 12 images par ticket.","Attach between 1 and 12 images per ticket.")
        val metadata=pending.mapIndexed { index,path -> path.inputStream().use { TicketImages.metadata(ticket.images.size+index,TicketFiles.read(it,TicketImages.MAX_SIZE)) } }
        val next=ticket.copy(events=ticket.events+eventFor(ticket,"${metadata.size} image(s) jointe(s).",action="images",images=metadata,author=author))
        validateTickets(listOf(next))
        metadata.zip(pending).forEach{(image,path)->TicketFiles.putImage(imageFile(ticket.id,image),image){path.inputStream()}}
        return next
    }
    private fun update(id:String,change:(Ticket)->Ticket):List<Ticket> {
        val current=load();require(current.any{it.id==id}){"Ticket introuvable."}
        return current.map{if(it.id==id)change(it)else it}.also(::save)
    }
    @Synchronized fun addImages(id:String,pending:List<File>):List<Ticket> = update(id){attach(it,pending)}
    @Synchronized fun setTool(id:String,tool:String):List<Ticket> = update(id){if(it.currentOrigin==tool)it else it.copy(events=it.events+eventFor(it,"Outil : $tool",action="tool",tool=tool,author=author))}
    @Synchronized fun respond(id:String,message:String,status:String):List<Ticket> = update(id){it.copy(events=it.events+eventFor(it,message.trim(),status,author=author))}
    @Synchronized fun export(file:File)=TicketArchive.write(file,load(),appKey,::imageFile)
}
