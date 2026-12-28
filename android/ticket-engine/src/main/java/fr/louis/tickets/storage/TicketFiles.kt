package fr.louis.tickets.storage

import fr.louis.tickets.core.*
import java.io.*
import java.nio.file.Files
import java.nio.file.StandardCopyOption
import java.nio.ByteBuffer
import java.nio.charset.CodingErrorAction
import java.security.MessageDigest

object TicketFiles {
    fun utf8(bytes:ByteArray):String = Charsets.UTF_8.newDecoder()
        .onMalformedInput(CodingErrorAction.REPORT).onUnmappableCharacter(CodingErrorAction.REPORT)
        .decode(ByteBuffer.wrap(bytes)).toString()
    fun read(input:InputStream,limit:Int):ByteArray {
        val out=ByteArrayOutputStream();val buffer=ByteArray(65536);var total=0
        while(true){val n=input.read(buffer);if(n<0)break;total+=n;require(total<=limit){"Fichier trop volumineux."};out.write(buffer,0,n)}
        return out.toByteArray()
    }
    fun digest(input:InputStream,limit:Long,output:OutputStream?=null):Pair<Long,String> {
        val hash=MessageDigest.getInstance("SHA-256");val buffer=ByteArray(65536);var total=0L
        while(true){val n=input.read(buffer);if(n<0)break;total+=n;require(total<=limit){"Fichier trop volumineux."};hash.update(buffer,0,n);output?.write(buffer,0,n)}
        return total to hash.digest().joinToString(""){"%02x".format(it)}
    }
    fun verify(image:TicketImage,input:InputStream){
        TicketImages.validate(image)
        val stream=BufferedInputStream(input);stream.mark(16);val header=ByteArray(16);val n=stream.read(header);stream.reset()
        require(n>0 && TicketImages.TYPES[TicketImages.type(header.copyOf(n))]==image.type){"Signature d’image invalide."}
        val (size,hash)=digest(stream,TicketImages.MAX_SIZE.toLong())
        require(size==image.size&&hash==image.sha256){"Image différente de son empreinte : ${image.name}."}
    }
    /** VSB's temporary + fsync + atomic rename; the caller owns preservation of preceding revisions. */
    fun atomic(file:File,bytes:ByteArray){
        file.parentFile?.mkdirs()
        val pending=File(file.parentFile,file.name+".pending-"+java.util.UUID.randomUUID())
        FileOutputStream(pending).use{it.write(bytes);it.fd.sync()}
        Files.move(pending.toPath(),file.toPath(),StandardCopyOption.REPLACE_EXISTING,StandardCopyOption.ATOMIC_MOVE)
    }
    fun putImage(file:File,image:TicketImage,open:()->InputStream){
        if(file.exists()){file.inputStream().use{verify(image,it)};return}
        file.parentFile?.mkdirs()
        val pending=File(file.parentFile,file.name+".pending-"+java.util.UUID.randomUUID())
        FileOutputStream(pending).use { output ->
            val (size,hash)=open().use{digest(it,TicketImages.MAX_SIZE.toLong(),output)}
            require(size==image.size&&hash==image.sha256){"L’image a changé pendant sa copie."};output.fd.sync()
        }
        pending.inputStream().use{verify(image,it)}
        Files.move(pending.toPath(),file.toPath(),StandardCopyOption.ATOMIC_MOVE)
    }
}
