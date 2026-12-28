package fr.labtools.app

import fr.labinpocket.android.LipTools
import fr.labtools.app.tools.dilution.DilutionMath
import fr.labtools.app.ui.LinkedInputs
import fr.labtools.app.ui.ToolRegistry
import org.junit.Assert.*
import org.junit.Test

class FieldTest {
    @Test fun everyToolHasItsTextsAndIsFoundInBothLanguages() {
        for (text in listOf(ResourceStrings.catalogue(true), ResourceStrings.catalogue(false))) for (tool in ToolRegistry.tools) {
            assertTrue(tool.id, text.title(tool).isNotBlank() && text.subtitle(tool).isNotBlank())
            assertTrue(tool.id, tool in ToolRegistry.matching(text.title(tool), text))
        }
        assertNull(LipTools.find("unknown-tool"))
    }

    @Test fun everyLabelHasItsFrench() {
        val translated = ResourceStrings.translatable().filterValues { it }.keys
        assertEquals(emptySet<String>(), translated - ResourceStrings.read("values-fr").keys)
    }

    /** Typed on the screen: 1 mol/L, 0.1 mol/L, 100 mL; then the final volume in litres. */
    @Test fun theFourthFieldIsWorkedOutAndAUnitChangeKeepsTheQuantity() {
        val state = LinkedInputs(listOf("C1", "V1", "C2", "V2"), listOf(DilutionMath.concentrationUnits, DilutionMath.volumeUnits,
            DilutionMath.concentrationUnits, DilutionMath.volumeUnits), List(4) { null }, DilutionMath::solve)
        state.edit(0, "1"); state.edit(2, "0,1"); state.edit(3, "100")
        assertEquals("10", state.text[1])
        state.unit(3, "L")
        assertEquals("0.1", state.text[3].replace(',', '.'))
        assertEquals(10e-6, state.values[1]!!, 1e-18)
    }
}
