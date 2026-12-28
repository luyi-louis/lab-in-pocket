package fr.louis.tickets.storage

import fr.louis.tickets.core.*
import java.io.*
import java.util.zip.*

/** Ticket-only counterpart of VSB PhoneBundle: no poem, server or synchronisation dependency. */
object TicketArchive {
    const val MAX_ARCHIVE=256L*1024*1024
    const val MAX_ENTRIES=1000
    data class Checked(val file:File,val tickets:List<Ticket>,val images:Map<String,TicketImage>)
    private fun Map<String,Any?>.need(key:String)=requireNotNull(this[key] as? String){"Champ $key absent."}
    private fun safe(path:String)=path=="manifest.json"||path=="tickets.json"||Regex("images/[0-9a-f]{64}/\\d{2}-[0-9a-f]{12}\\.(png|jpg|gif|webp)").matches(path)
    private fun central(file:File):Set<String> {
        refuseUnless(file.length() in 22..MAX_ARCHIVE,"Archive trop volumineuse ou invalide.","Archive too large or invalid.")
        RandomAccessFile(file,"r").use { input ->
            val tail=ByteArray(minOf(65557L,input.length()).toInt());input.seek(input.length()-tail.size);input.readFully(tail)
            fun u16(b:ByteArray,i:Int)=(b[i].toInt() and 255)or((b[i+1].toInt() and 255)shl 8)
            fun u32(b:ByteArray,i:Int)=u16(b,i).toLong()or(u16(b,i+2).toLong()shl 16)
            val end=(tail.size-22 downTo 0).firstOrNull{u32(tail,it)==0x06054b50L&&it+22+u16(tail,it+20)==tail.size}?:error("Fin ZIP invalide.")
            require(u16(tail,end+4)==0&&u16(tail,end+6)==0){"Archive multi-volume refusée."}
            val count=u16(tail,end+10);require(count in 2..MAX_ENTRIES&&u16(tail,end+8)==count){"Nombre d’entrées ZIP invalide."}
            val offset=u32(tail,end+16);val size=u32(tail,end+12)
            require(offset+size==input.length()-tail.size+end){"Répertoire ZIP invalide."};input.seek(offset)
            val names=mutableSetOf<String>()
            repeat(count){
                val h=ByteArray(46);input.readFully(h);require(u32(h,0)==0x02014b50L){"Entrée ZIP invalide."}
                require(u16(h,8) and 1==0){"Archive chiffrée refusée."}
                val mode=(u32(h,38) shr 16).toInt() and 0xf000
                require(mode==0||mode==0x8000){"Lien ou fichier spécial ZIP refusé."}
                require(u32(h,38) and 0x10L==0L){"Répertoire ZIP superflu."}
                val bytes=ByteArray(u16(h,28));input.readFully(bytes);val path=bytes.toString(Charsets.UTF_8)
                require(safe(path)&&names.add(path)){"Chemin ZIP interdit ou répété : $path."}
                input.skipBytes(u16(h,30)+u16(h,32))
            }
            require(input.filePointer==offset+size){"Répertoire ZIP incomplet."}
            return names
        }
    }
    fun check(file:File,appKey:String):Checked {
        val names=central(file)
        ZipFile(file).use { zip ->
            fun bytes(path:String,limit:Int)=zip.getInputStream(requireNotNull(zip.getEntry(path)){"Entrée manquante : $path."}).use{TicketFiles.read(it,limit)}
            val manifest=requireNotNull(Json.parse(TicketFiles.utf8(bytes("manifest.json",TicketJson.MAX_JSON))).obj())
            refuseUnless(manifest["format"]=="ticket-engine-archive"&&manifest["format_version"]==1L&&manifest["app"]==appKey,"Archive d’un format ou d’une application incompatible.","Archive of an incompatible format or application.")
            val declared=requireNotNull(manifest["files"] as? List<*>).map{requireNotNull(it.obj())}
            val paths=declared.map{it.need("path")}
            require(paths.size==paths.distinct().size&&paths.toSet()==names-"manifest.json"){"Liste des fichiers incohérente."}
            var total=0L
            for(entry in declared){
                val path=entry.need("path");require(path!="manifest.json"&&safe(path))
                val size=(entry["size"] as? Long)?:error("Taille ZIP invalide.");val limit=if(path=="tickets.json")TicketJson.MAX_JSON.toLong()else TicketImages.MAX_SIZE.toLong()
                require(size in 0..limit);total+=size;require(total<=MAX_ARCHIVE){"Contenu ZIP trop volumineux."}
                val actual=zip.getInputStream(requireNotNull(zip.getEntry(path))).use{TicketFiles.digest(it,limit)}
                require(actual.first==size&&actual.second==entry.need("sha256")){"Empreinte ZIP différente : $path."}
            }
            val tickets=TicketJson.decode(TicketFiles.utf8(bytes("tickets.json",TicketJson.MAX_JSON)),appKey)
            val images=tickets.flatMap{t->t.images.map{TicketImages.relativePath(t.id,it) to it}}.toMap()
            require(images.keys+"tickets.json"==paths.toSet()){"Images manquantes ou non référencées."}
            for((path,image)in images)zip.getInputStream(requireNotNull(zip.getEntry(path))).use{TicketFiles.verify(image,it)}
            return Checked(file,tickets,images)
        }
    }
    fun write(file:File,tickets:List<Ticket>,appKey:String,imageFile:(String,TicketImage)->File){
        val json=TicketJson.encode(tickets,appKey).toByteArray(Charsets.UTF_8)
        val images=tickets.flatMap{t->t.images.map{Triple(TicketImages.relativePath(t.id,it),it,imageFile(t.id,it))}}
        refuseUnless(images.size+2<=MAX_ENTRIES,"Trop d’images pour un seul export.","Too many images for one export.")
        refuseUnless(json.size.toLong()+images.sumOf{it.second.size}+4*1024*1024<=MAX_ARCHIVE,"Export trop volumineux.","Export too large.")
        images.forEach{(_,image,path)->path.inputStream().use{TicketFiles.verify(image,it)}}
        val files=listOf(mapOf("path" to "tickets.json","size" to json.size,"sha256" to TicketImages.sha256(json)))+
            images.map{(path,image,_)->mapOf("path" to path,"size" to image.size,"sha256" to image.sha256)}
        val manifest=Json.write(mapOf("format" to "ticket-engine-archive","format_version" to 1,"app" to appKey,"files" to files)).toByteArray(Charsets.UTF_8)
        file.parentFile?.mkdirs()
        ZipOutputStream(FileOutputStream(file)).use{zip->
            zip.putNextEntry(ZipEntry("manifest.json"));zip.write(manifest);zip.closeEntry()
            zip.putNextEntry(ZipEntry("tickets.json"));zip.write(json);zip.closeEntry()
            images.forEach{(path,image,source)->zip.putNextEntry(ZipEntry(path));val actual=source.inputStream().use{TicketFiles.digest(it,TicketImages.MAX_SIZE.toLong(),zip)};require(actual.first==image.size&&actual.second==image.sha256);zip.closeEntry()}
        }
        check(file,appKey)
    }
}
