package fr.labtools.app

import fr.labinpocket.android.R
import fr.labtools.app.ui.CatalogueText
import java.io.File
import java.util.Locale
import javax.xml.parsers.DocumentBuilderFactory
import org.w3c.dom.Element

/** The module's string resources read from its own XML, for JVM tests, which have no Android
 * resources: an identifier of R.string is mapped back to its name by reflection, and the name
 * to its text in res/values (English) or res/values-fr (French). */
internal object ResourceStrings {
    private val res: File by lazy {
        listOf(File("src/main/res"), File("lip-android/src/main/res"), File("android/lip-android/src/main/res"))
            .firstOrNull { File(it, "values/strings.xml").isFile }
            ?: error("res/values/strings.xml de lip-android introuvable depuis ${File("").absolutePath}")
    }

    /** name of each R.string identifier; the identifiers of a library's test R are distinct. */
    val names: Map<Int, String> by lazy {
        val fields = R.string::class.java.fields
        fields.associate { it.getInt(null) to it.name }.also {
            check(it.size == fields.size) { "identifiants R.string non distincts : ${fields.size} champs, ${it.size} valeurs" }
        }
    }

    /** strings.xml, and one more file per field (optics.xml). */
    private fun files(directory: String): List<File> = File(res, directory).listFiles { file -> file.extension == "xml" }.orEmpty().sorted()

    /** name → text of one values directory, with the resource escapes undone. */
    fun read(directory: String): Map<String, String> = files(directory).map(::parse).fold(emptyMap()) { all, some -> all + some }

    /** name → `translatable` of the default directory. */
    fun translatable(): Map<String, Boolean> = files("values").flatMap(::elements)
        .associate { it.getAttribute("name") to (it.getAttribute("translatable") != "false") }

    private val english by lazy { read("values") }
    private val french by lazy { read("values") + read("values-fr") }

    fun english(id: Int): String = english.getValue(names.getValue(id))
    fun french(id: Int): String = french.getValue(names.getValue(id))

    /** The catalogue as a screen speaking French, or English, reads it. */
    fun catalogue(shownInFrench: Boolean): CatalogueText =
        if (shownInFrench) CatalogueText(::french, ::english, Locale.FRENCH)
        else CatalogueText(::english, ::french, Locale.ENGLISH)

    fun parse(file: File): Map<String, String> =
        elements(file).associate { it.getAttribute("name") to unescape(it.textContent) }

    private fun elements(file: File): List<Element> {
        val document = DocumentBuilderFactory.newInstance().newDocumentBuilder().parse(file)
        val nodes = document.getElementsByTagName("string")
        return (0 until nodes.length).map { nodes.item(it) as Element }
    }

    /** Android's escapes: a quoted value keeps its spaces; \' \" \\ \n \t \@ \? are literal. */
    private fun unescape(raw: String): String {
        val text = raw.trim().let { if (it.length >= 2 && it.startsWith('"') && it.endsWith('"')) it.substring(1, it.length - 1) else it }
        val out = StringBuilder()
        var i = 0
        while (i < text.length) {
            val c = text[i]
            if (c == '\\' && i + 1 < text.length) {
                out.append(when (val n = text[i + 1]) { 'n' -> '\n'; 't' -> '\t'; else -> n })
                i += 2
            } else { out.append(c); i++ }
        }
        return out.toString()
    }
}
