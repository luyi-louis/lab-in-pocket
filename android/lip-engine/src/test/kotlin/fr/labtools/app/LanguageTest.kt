package fr.labtools.app

import fr.labinpocket.engine.LipEngine
import fr.labinpocket.engine.RefractionQuantity
import fr.labtools.app.core.*
import fr.labtools.app.tools.attenuation.AttenuationMath
import fr.labtools.app.tools.fiber.FiberMath
import fr.labtools.app.tools.pairs.PairMath
import fr.labtools.app.tools.power.PowerMath
import fr.labtools.app.tools.snell.SnellMath
import fr.labtools.app.tools.wavelength.WavelengthMath
import org.junit.Assert.*
import org.junit.Test

/** ℓouis's ticket of 22 November: a switch between French and English that every text
 * follows. The engine's messages exist in both languages, and the French one is the
 * sentence it always wrote — still the exception's message, word for word. */
class LanguageTest {
    private fun failure(block: () -> Any?): BilingualArgumentException {
        val thrown = runCatching(block).exceptionOrNull()
        assertTrue("a BilingualArgumentException was expected, got $thrown", thrown is BilingualArgumentException)
        return thrown as BilingualArgumentException
    }

    @Test fun theFrenchSentencesAreTheOnesTheEngineAlwaysWrote() {
        // Pinned verbatim: these are the texts of 0.16.0 and earlier.
        val pinned = mapOf<() -> Any?, String>(
            { PowerMath.toDbm(-1.0) } to "La puissance doit être positif ou nul.",
            { PowerMath.toMilliwatts(Double.NaN) } to "La puissance en dBm doit être un nombre fini.",
            { WavelengthMath.frequencyHz(0.0) } to "La longueur d’onde doit être strictement positif.",
            { WavelengthMath.quantities(7, 1.0) } to "Grandeur inconnue.",
            { AttenuationMath.fromLoss(120.0) } to "Le pourcentage doit être compris entre 0 et 100 %.",
            { AttenuationMath.fromDb(-1.0) } to "L’atténuation doit être positif ou nul.",
            { FiberMath.groupIndex(0.0, 1.0) } to "La longueur pour déterminer l’indice doit être strictement positif.",
            { FiberMath.lengthMetres(-1.0, 1.5) } to "Le délai doit être positif ou nul.",
            { PairMath.metresFromFeet(-1.0) } to "La longueur doit être positif ou nul.",
            { PairMath.dbPerMetreFromLinear(-1.0) } to "Le coefficient d’absorption doit être positif ou nul.",
            { SnellMath.solve(3, listOf(1.5, 1.0, 80.0, 0.0)) } to "Réflexion totale interne.",
            { SnellMath.refract(1.0, 1.5, 95.0) } to "L’angle doit être compris entre 0 et 90°, depuis la normale.",
            { representable(Double.POSITIVE_INFINITY) } to "Résultat hors de la plage numérique. Changez d’unité ou de valeur.",
        )
        pinned.forEach { (call, french) ->
            val thrown = failure(call)
            assertEquals(french, thrown.message)
            assertEquals(french, thrown.explanation.text(Language.FRENCH))
        }
    }

    @Test fun everyMessageHasItsEnglishSentence() {
        assertEquals("The power must be zero or positive.",
            failure { PowerMath.toDbm(-1.0) }.explanation.text(Language.ENGLISH))
        assertEquals("The wavelength must be strictly positive.",
            failure { WavelengthMath.frequencyHz(0.0) }.explanation.text(Language.ENGLISH))
        assertEquals("Total internal reflection.",
            failure { LipEngine.solveRefraction(RefractionQuantity.TRANSMITTED_ANGLE_DEGREES, 1.5, 1.0, 80.0, 0.0) }
                .explanation.text(Language.ENGLISH))
        assertEquals("Result outside the numerical range. Change the unit or the value.",
            failure { representable(0.0, allowZero = false) }.explanation.text(Language.ENGLISH))
        // No English sentence may still carry French: the accents a French sentence has.
        listOf<() -> Any?>({ AttenuationMath.fromLoss(-1.0) }, { FiberMath.transitSeconds(1.0, 0.0) },
            { SnellMath.solve(0, listOf(1.0, 1.5, 0.0, 0.0)) }, { PairMath.linearFromDbPerMetre(-1.0) },
            { WavelengthMath.frequencyFromEnergy(-1.0) }, { SnellMath.refract(0.0, 1.0, 10.0) }).forEach { call ->
            val english = failure(call).explanation.en
            assertFalse("French left in « $english »", Regex("[àâçéèêîôûœ’]").containsMatchIn(english))
            assertNotEquals(failure(call).explanation.fr, english)
        }
    }

    @Test fun aReadingChangesOnlyItsDecimalSeparatorWithTheLanguage() {
        for (value in listOf(1550.0037, 1.2345, 0.000123456, 1.5e7, -2.5, 0.0, 42.0)) {
            val french = displayText(value, Language.FRENCH)
            val english = displayText(value, Language.ENGLISH)
            assertEquals("the default reading stays French", displayText(value), french)
            assertEquals(valueText(value), english)
            assertEquals(english.replace('.', ','), french)
        }
        assertEquals("1550", displayText(1550.0037, Language.ENGLISH))
        assertEquals("1,234", displayText(1.2345, Language.FRENCH))
        assertEquals("1.234", displayText(1.2345, Language.ENGLISH))
        assertEquals("1.5e+7", displayText(1.5e7, Language.ENGLISH))
        assertEquals("indéfini", displayText(Double.NaN, Language.FRENCH))
        assertEquals("undefined", displayText(Double.NaN, Language.ENGLISH))
    }

    @Test fun aLanguageTagIsFrenchOnlyWhenItIsFrench() {
        listOf("fr", "FR", "fr-FR", "fr-CA", "fr_BE").forEach { assertEquals(it, Language.FRENCH, Language.of(it)) }
        listOf("en", "en-GB", "de", "", null, "frisian", "f").forEach { assertEquals("$it", Language.ENGLISH, Language.of(it)) }
    }

    @Test fun aForeignFailureIsShownAsItIs() {
        val plain = IllegalArgumentException("Message d’ailleurs.")
        assertEquals(Bilingual("Message d’ailleurs.", "Message d’ailleurs."), explanationOf(plain))
        assertNull(explanationOf(IllegalArgumentException()))
    }
}
