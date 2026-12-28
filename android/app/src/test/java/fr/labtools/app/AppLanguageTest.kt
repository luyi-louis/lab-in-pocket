package fr.labtools.app

import fr.labtools.app.ui.AppLanguage
import java.io.File
import java.util.Locale
import javax.xml.parsers.DocumentBuilderFactory
import org.junit.Assert.*
import org.junit.Test
import org.w3c.dom.Element

/** The shell's half of the language switch (ℓouis's ticket of 22 November): the stored choice
 * and the shell's own labels. That the screen follows a change is not measured here. */
class AppLanguageTest {
    @Test fun theStoredChoiceNamesALocaleOrTheSystem() {
        assertNull(AppLanguage.locale(AppLanguage.SYSTEM))
        assertEquals("fr", AppLanguage.locale(AppLanguage.FRENCH)!!.language)
        assertEquals("en", AppLanguage.locale(AppLanguage.ENGLISH)!!.language)
        assertEquals(listOf(0, 1, 2), listOf(AppLanguage.SYSTEM, AppLanguage.FRENCH, AppLanguage.ENGLISH))
        assertEquals("language", AppLanguage.KEY)
        // A value from elsewhere is brought back into range, and an unknown one is the system's.
        assertEquals(AppLanguage.ENGLISH, AppLanguage.saved(7))
        assertEquals(AppLanguage.SYSTEM, AppLanguage.saved(-1))
        assertNull(AppLanguage.locale(9))
        assertEquals(Locale.FRENCH, AppLanguage.locale(1))
    }

    @Test fun everyShellLabelHasItsFrenchAndTheSameArguments() {
        val english = strings("values")
        val french = strings("values-fr")
        val translatable = english.filterValues { it.second }.keys
        assertEquals(translatable, french.keys)
        val placeholder = Regex("""%(\d+\$)?[sdf]""")
        for ((name, text) in french) assertEquals(name,
            placeholder.findAll(english.getValue(name).first).map { it.value }.sorted().toList(),
            placeholder.findAll(text.first).map { it.value }.sorted().toList())
        // The two language names are written in their own language, in both.
        assertEquals("Français", english.getValue("app_language_french").first)
        assertEquals("English", english.getValue("app_language_english").first)
        assertEquals("Langue", french.getValue("app_language").first)
        assertEquals("Language", english.getValue("app_language").first)
    }

    /** name → (text, translatable) of one values directory of this module. */
    private fun strings(directory: String): Map<String, Pair<String, Boolean>> {
        val file = listOf("src/main/res", "app/src/main/res", "android/app/src/main/res")
            .map { File(it, "$directory/strings.xml") }.first { it.isFile }
        val nodes = DocumentBuilderFactory.newInstance().newDocumentBuilder().parse(file).getElementsByTagName("string")
        return (0 until nodes.length).map { nodes.item(it) as Element }
            .associate { it.getAttribute("name") to (it.textContent to (it.getAttribute("translatable") != "false")) }
    }
}
