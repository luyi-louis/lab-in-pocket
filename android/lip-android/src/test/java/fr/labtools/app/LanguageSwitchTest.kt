package fr.labtools.app

import fr.labinpocket.android.LipTools
import fr.labtools.app.tools.legacy.ToolPresentation
import fr.labtools.app.tools.legacy.needsLoad
import fr.labtools.app.tools.legacy.pageQuery
import fr.labtools.app.ui.pageLanguage
import org.junit.Assert.*
import org.junit.Test

/** ℓouis's ticket of 22 November: a global switch between French and English. What a JVM test
 * can reach of it — the resources themselves, the language handed to an embedded page, and
 * when that page is loaded again. That the screen follows a change is not measured here. */
class LanguageSwitchTest {
    private val placeholder = Regex("""%(\d+\$)?[sdf]""")
    private val frenchLetters = Regex("[àâçéèêëîïôûùüÿœÀÂÇÉÈÊËÎÏÔÛÙÜŸŒ’]")

    @Test fun everyLabelHasItsFrenchAndBothTakeTheSameArguments() {
        val english = ResourceStrings.read("values")
        val french = ResourceStrings.read("values-fr")
        val translatable = ResourceStrings.translatable()
        assertEquals("traductions manquantes ou en trop",
            translatable.filterValues { it }.keys, french.keys)
        assertTrue("au moins cent libellés attendus, ${english.size} lus", english.size >= 100)
        for ((name, text) in french) {
            assertEquals("$name : arguments différents entre les deux langues",
                placeholder.findAll(english.getValue(name)).map { it.value }.sorted().toList(),
                placeholder.findAll(text).map { it.value }.sorted().toList())
        }
        // The default language is English: no French sentence left in it.
        english.filter { frenchLetters.containsMatchIn(it.value) }.let {
            assertTrue("français dans res/values : $it", it.isEmpty())
        }
        assertEquals("en", english["lip_language"])
        assertEquals("fr", french["lip_language"])
    }

    @Test fun anEmbeddedPageIsToldItsLanguageExactly() {
        assertEquals("fr", pageLanguage("fr"))
        assertEquals("fr", pageLanguage("fr-CA"))
        assertEquals("en", pageLanguage("en"))
        assertEquals("en", pageLanguage("en-GB"))
        // A language the pages do not speak reads them in English, the default.
        assertEquals("en", pageLanguage("de"))
        assertEquals("en", pageLanguage(null))

        val french = ToolPresentation("coupler", dark = false, background = 0, fontScale = 1.3f, language = "fr")
        assertEquals(listOf("tool" to "coupler", "theme" to "light", "textScale" to "1.3", "lang" to "fr"), pageQuery(french))
        val english = french.copy(dark = true, language = "en")
        assertEquals(listOf("tool" to "coupler", "theme" to "dark", "textScale" to "1.3", "lang" to "en"), pageQuery(english))
        // Exactly one `lang`, valued fr or en, whatever else the page is shown with.
        for (presentation in listOf(french, english)) {
            val lang = pageQuery(presentation).filter { it.first == "lang" }.map { it.second }
            assertEquals(1, lang.size)
            assertTrue(lang.single() in setOf("fr", "en"))
        }
    }

    @Test fun aPageIsLoadedAgainOnlyWhenItsLanguageChanges() {
        val shown = ToolPresentation("coupler", dark = false, background = 0, fontScale = 1f, language = "fr")
        assertTrue("première présentation", needsLoad(null, shown))
        assertFalse("rien n’a changé", needsLoad(shown, shown))
        // Theme, background and text size are applied in place: what was typed survives them.
        assertFalse(needsLoad(shown, shown.copy(dark = true)))
        assertFalse(needsLoad(shown, shown.copy(background = 0x112233)))
        assertFalse(needsLoad(shown, shown.copy(fontScale = 2f)))
        // A new language is a new load: the page reads `lang` once.
        assertTrue(needsLoad(shown, shown.copy(language = "en")))
        assertTrue(needsLoad(shown.copy(language = "en"), shown))
    }

    @Test fun aHostReadsEveryToolInEitherLanguageWithoutItsIdentifierMoving() {
        for (tool in LipTools.catalogue) {
            val english = ResourceStrings.english(tool.titleRes)
            val french = ResourceStrings.french(tool.titleRes)
            assertTrue(tool.id, english.isNotBlank() && french.isNotBlank())
            assertTrue(tool.id, ResourceStrings.english(tool.descriptionRes).isNotBlank())
            assertTrue(tool.id, ResourceStrings.french(tool.descriptionRes).isNotBlank())
        }
        assertEquals("Snell et Fresnel", ResourceStrings.french(LipTools.find("suite-snell")!!.titleRes))
        assertEquals("Snell and Fresnel", ResourceStrings.english(LipTools.find("suite-snell")!!.titleRes))
        assertEquals("snell", LipTools.find("suite-snell")!!.id)
    }
}
