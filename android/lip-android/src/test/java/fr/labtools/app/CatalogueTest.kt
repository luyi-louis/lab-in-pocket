package fr.labtools.app

import fr.labtools.app.fields.Optics
import fr.labtools.app.ui.ToolRegistry
import java.text.Collator
import java.util.Locale
import org.junit.Assert.*
import org.junit.Test

class CatalogueTest {
    /** The catalogue as a French screen reads it, and as an English one does. */
    private val french = ResourceStrings.catalogue(shownInFrench = true)
    private val english = ResourceStrings.catalogue(shownInFrench = false)

    @Test fun favoritesSurviveConsolidationWithoutDuplicates() {
        val migrated = ToolRegistry.canonicalFavorites(setOf("suite-power", "power", "suite-loss", "suite-converter", "suite-coupler"))
        assertEquals(setOf("converter", "suite-coupler"), migrated)
        assertEquals(migrated, ToolRegistry.canonicalFavorites(migrated))
        assertTrue(migrated.all { id -> ToolRegistry.tools.any { it.id == id } })
    }
    @Test fun eachConversionHasOneEntryWhileSpecializedToolsRemain() {
        for (text in listOf(french, english)) {
            assertEquals(listOf("converter"), ToolRegistry.matching("dBm", text).map { it.id })
            assertEquals(setOf("converter", "snell"), ToolRegistry.matching("transmission", text).map { it.id }.toSet())
            assertEquals(listOf("converter"), ToolRegistry.matching("fréquence", text).map { it.id })
            assertEquals(listOf("snell"), ToolRegistry.matching("Fresnel", text).map { it.id })
        }
        assertTrue(ToolRegistry.tools.any { it.id == "suite-proptime" })
    }
    @Test fun everyConversionTheConverterHoldsCanBeSearchedFor() {
        // A conversion nobody can search for is a conversion nobody has. The two added
        // on 22 November were reachable by scrolling alone: « pouce », « inch » and even
        // « pied » found nothing, because the keywords named none of their quantities.
        for (text in listOf(french, english)) for (query in listOf("pouce", "pouces", "inch", "pied", "feet", "impérial",
                "métrique", "centimètre", "néper", "dB/m")) {
            assertEquals("« $query » must find the converter",
                listOf("converter"), ToolRegistry.matching(query, text).map { it.id })
        }
        // « absorption » rightly reaches the pump absorption too: both tools are about
        // it, and a search is not a routing table.
        assertTrue("« absorption » must reach the converter among others",
            "converter" in ToolRegistry.matching("absorption", french).map { it.id })
        // …and the subtitle says so too, in the language shown, since that is what the
        // catalogue shows.
        val converter = ToolRegistry.tools.single { it.id == "converter" }
        assertTrue("the French subtitle names the imperial conversion: ${french.subtitle(converter)}",
            "pouce" in french.subtitle(converter))
        assertTrue("the English subtitle names the imperial conversion: ${english.subtitle(converter)}",
            "inch" in english.subtitle(converter))
    }
    @Test fun historicalInterfaceFavoritesConvergeAndTransitRemainsSeparateFromModalSpread() {
        assertEquals(setOf("snell", "fiber"), ToolRegistry.canonicalFavorites(setOf("suite-snell", "snell", "fiber")))
        assertEquals(listOf("fiber"), ToolRegistry.matching("parcours fibre", french).map { it.id })
        val fiber = ToolRegistry.tools.single { it.id == "fiber" }
        assertEquals("Délai de propagation", french.title(fiber))
        assertEquals("Propagation delay", english.title(fiber))
        assertEquals(18, ToolRegistry.tools.size)
    }
    @Test fun restoredNavigationKeepsTheConversionKind() {
        listOf("power", "suite-power").forEach { assertEquals(1, Optics.conversionFor(it)) }
        listOf("attenuation", "suite-loss").forEach { assertEquals(2, Optics.conversionFor(it)) }
        listOf("converter", "wavelength", "suite-converter").forEach { assertEquals(0, Optics.conversionFor(it)) }
    }

    /** ℓouis's ticket of 22 November: the language switch. A search finds a tool by the words
     * of EITHER language — a French reader who types an English word, or the reverse, is not
     * told the tool does not exist — while the titles shown and their order are those of the
     * language shown. */
    @Test fun aSearchFindsToolsByTheWordsOfBothLanguages() {
        val pairs = listOf(
            "inch" to "converter", "pouce" to "converter",
            "Gaussian beam" to "suite-gbeam", "faisceau gaussien" to "suite-gbeam",
            "thin lens" to "suite-lens", "lentille mince" to "suite-lens",
            "modal spread" to "suite-proptime", "étalement modal" to "suite-proptime",
            "pump absorption" to "suite-pumpabs", "absorption de pompe" to "suite-pumpabs",
            "glossary" to "suite-glossary", "glossaire" to "suite-glossary",
            "photonics" to "suite-coupler", "photonique" to "suite-coupler",
        )
        for ((label, text) in listOf("français" to french, "anglais" to english)) for ((query, id) in pairs) {
            assertTrue("écran en $label : « $query » doit trouver $id, trouvé ${ToolRegistry.matching(query, text).map { it.id }}",
                id in ToolRegistry.matching(query, text).map { it.id })
        }
        // Identifiers are words of no language, searched as they are written.
        assertEquals(listOf("snell"), ToolRegistry.matching("suite-snell", english).map { it.id })
        // A word of neither language finds nothing, in either.
        assertTrue(ToolRegistry.matching("zzz-nothing", french).isEmpty())
        assertTrue(ToolRegistry.matching("zzz-nothing", english).isEmpty())
    }

    @Test fun titlesAreSortedInTheLanguageShownWithItsCollation() {
        for ((text, locale) in listOf(french to Locale.FRENCH, english to Locale.ENGLISH)) {
            val shown = ToolRegistry.matching("", text).map { text.title(it) }
            assertEquals(ToolRegistry.tools.size, shown.size)
            assertEquals(shown.sortedWith(Collator.getInstance(locale)), shown)
        }
        // The same tools, two orders: the order follows the words, not the registration.
        val frenchOrder = ToolRegistry.matching("", french).map { it.id }
        val englishOrder = ToolRegistry.matching("", english).map { it.id }
        assertEquals(frenchOrder.toSet(), englishOrder.toSet())
        assertNotEquals(frenchOrder, englishOrder)
        // « Étalement » sorts among the E in French, not after Z as a raw comparison would.
        val spread = frenchOrder.indexOf("suite-proptime")
        assertTrue("Étalement modal mal rangé : $frenchOrder", spread < frenchOrder.indexOf("suite-gbeam"))
    }

    @Test fun everyToolHasItsTextsInBothLanguages() {
        for (tool in ToolRegistry.tools) {
            for (text in listOf(french, english)) {
                assertTrue(tool.id, text.title(tool).isNotBlank())
                assertTrue(tool.id, text.subtitle(tool).isNotBlank())
            }
        }
        // The identifiers never moved with the language: favourites and tickets hold them.
        assertEquals(listOf("converter", "snell", "fiber", "suite-gbeam", "suite-lens", "suite-fibre", "suite-coupler",
            "suite-proptime", "suite-pulsedmg", "suite-dispersion", "suite-energy", "suite-pumpabs", "suite-satpower",
            "suite-sbs", "suite-srs", "suite-linewidth", "suite-glossary", "suite-cross_sections"),
            ToolRegistry.tools.map { it.id })
    }
}
