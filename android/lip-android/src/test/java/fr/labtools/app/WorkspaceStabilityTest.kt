package fr.labtools.app

import androidx.compose.ui.text.style.BaselineShift
import androidx.compose.ui.unit.dp
import fr.labtools.app.ui.plainSymbol
import fr.labtools.app.ui.symbolText
import fr.labtools.app.ui.workspacePlotHeight
import fr.labtools.app.ui.workspaceRowHeight
import fr.labtools.app.ui.workspaceWindowed
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** Third 22 November series: the figure keeps its size while typing, and n_g is a subscript. */
class WorkspaceStabilityTest {
    @Test fun thePlotHeightDependsOnTheWidthAlone() {
        // Snell's plot shrank to 36 % of what the keyboard left, 82 to 168 dp. The height is
        // now a function of the width only: no editing height enters it.
        for (width in listOf(320.dp, 360.dp, 411.dp)) {
            val resting = workspacePlotHeight(width)
            assertEquals((width * .75f).coerceIn(144.dp, 280.dp), resting)
            assertTrue("$width: the figure must keep at least the height it had before 0.16.0", resting >= 240.dp)
        }
    }

    @Test fun theListScrollsOnlyWhenOneRowStillFitsUnderTheWholeFigure() {
        val plot = workspacePlotHeight(360.dp)
        assertFalse(workspaceWindowed(null, plot, 1f))
        val enough = 48.dp + plot + workspaceRowHeight(1f)
        assertTrue(workspaceWindowed(enough, plot, 1f))
        assertFalse(workspaceWindowed(enough - 1.dp, plot, 1f))
        // At twice the text size a row is twice as tall: the same window no longer holds one.
        assertFalse(workspaceWindowed(enough, plot, 2f))
    }

    @Test fun aQualifyingLetterIsASubscript() {
        val text = symbolText("Indice de groupe n_{g}")
        assertEquals("Indice de groupe ng", text.text)
        val span = text.spanStyles.single()
        assertEquals(BaselineShift.Subscript, span.item.baselineShift)
        assertEquals("g", text.text.substring(span.start, span.end))
        assertEquals("t = n g L / c", plainSymbol("t = n_{g} L / c"))
        assertEquals("Longueur L", symbolText("Longueur L").text)
        assertTrue(symbolText("Longueur L").spanStyles.isEmpty())
    }
}
