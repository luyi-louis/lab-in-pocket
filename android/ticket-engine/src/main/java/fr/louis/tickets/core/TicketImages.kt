package fr.louis.tickets.core

import java.security.MessageDigest
import java.util.Locale

/** Extracted from VSB phone/PhoneBundle.kt, TicketImages, ℓouis. Same signatures, limits and filenames. */
object TicketImages {
    const val MAX_SIZE=10*1024*1024
    const val MAX_IMAGES=12
    val TYPES=mapOf("png" to "image/png","jpg" to "image/jpeg","gif" to "image/gif","webp" to "image/webp")
    val NAME=Regex("""\d{2}-[0-9a-f]{12}\.(?:png|jpg|gif|webp)""")
    fun type(data:ByteArray):String? {
        fun starts(vararg bytes:Int)=data.size>=bytes.size&&bytes.indices.all{data[it]==bytes[it].toByte()}
        fun ascii(at:Int,text:String)=data.size>=at+text.length&&text.indices.all{data[at+it]==text[it].code.toByte()}
        return when {
            starts(0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a)->"png"
            starts(0xff,0xd8,0xff)->"jpg"
            ascii(0,"GIF87a")||ascii(0,"GIF89a")->"gif"
            ascii(0,"RIFF")&&ascii(8,"WEBP")->"webp"
            else->null
        }
    }
    fun check(data:ByteArray):String {
        refuseUnless(data.size<=MAX_SIZE,"Image trop lourde : 10 Mio au plus.","Image too large: 10 MiB at most.")
        return type(data) ?: throw TicketRefusal("Images PNG, JPEG, GIF ou WebP uniquement.","PNG, JPEG, GIF or WebP images only.")
    }
    fun sha256(data:ByteArray)=MessageDigest.getInstance("SHA-256").digest(data).joinToString(""){"%02x".format(it)}
    fun metadata(index:Int,data:ByteArray):TicketImage {
        val ext=check(data);val hash=sha256(data)
        return TicketImage("%02d-%s.%s".format(Locale.ROOT,index+1,hash.take(12),ext),TYPES.getValue(ext),data.size.toLong(),hash)
    }
    fun validate(image:TicketImage){
        require(NAME.matches(image.name)&&Regex("[0-9a-f]{64}").matches(image.sha256)&&image.name.substring(3,15)==image.sha256.take(12)) {"Nom ou empreinte d’image invalide."}
        require(image.size in 1..MAX_SIZE.toLong()&&TYPES[image.name.substringAfterLast('.')]==image.type){"Type ou taille d’image invalide."}
    }
    fun verify(image:TicketImage,bytes:ByteArray){
        validate(image)
        require(bytes.size.toLong()==image.size&&sha256(bytes)==image.sha256&&TYPES[check(bytes)]==image.type){"Image différente de son empreinte : ${image.name}."}
    }
    fun relativePath(id:String,image:TicketImage)="images/${sha256(id.toByteArray(Charsets.UTF_8))}/${image.name}"
}
