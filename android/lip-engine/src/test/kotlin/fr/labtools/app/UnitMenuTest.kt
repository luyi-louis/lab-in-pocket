package fr.labtools.app

import fr.labtools.app.core.*
import org.junit.Assert.*
import org.junit.Test

/**
 * ℓouis's ticket of 22 November asks two things of every unit menu at once: show the
 * units from the largest down, AND keep a default suited to the context « independently
 * of its position in the menu ». This test exists because those two cannot be one datum,
 * and the measurement said so before the code moved: of the 57 menus the embedded pages
 * declare, 49 would have changed DEFAULT had sorting moved it
 * (sandbox-disposable/2026-11-22_unit-menu-order.py). So the sort is measured on one
 * side and the default on the other, over the menus the application really ships.
 */
class UnitMenuTest {
    private val menus = mapOf(
        "longueur d’onde" to (wavelengthUnits to "nm"),
        "fréquence" to (frequencyUnits to "THz"),
        "longueur de fibre" to (lengthUnits to "m"),
        "durée de parcours" to (timeUnits to "ns"),
    )

    @Test fun `every shipped menu runs from the largest unit down`() {
        for ((name, pair) in menus) {
            val (menu, _) = pair
            val scales = menu.map { it.scale }
            assertEquals("$name is not sorted: ${menu.map { it.symbol }}",
                scales.sortedDescending(), scales)
            assertEquals("$name repeats a unit", menu.map { it.symbol }.toSet().size, menu.size)
        }
    }

    @Test fun `the default of a menu is named, not placed`() {
        for ((name, pair) in menus) {
            val (menu, expected) = pair
            assertEquals("$name must open on $expected", expected, menu.defaultUnit.symbol)
            assertTrue("$name must offer its own default", menu.any { it.symbol == expected })
        }
        // THE POINT OF THE WHOLE EXERCISE: three of these four defaults are NOT the first
        // row. Were the default read off the sorted menu again, a wavelength typed as
        // 1550 would come back as 1550 µm, a fibre length as 2 km instead of 2 m, and a
        // transit time in picoseconds. So this must stay false for them.
        val belowFirstRow = menus.filter { (_, pair) -> pair.first.defaultUnit != pair.first.first() }
        assertEquals("Menus whose default is not their first row: ${belowFirstRow.keys}",
            setOf("longueur d’onde", "longueur de fibre", "durée de parcours"), belowFirstRow.keys)
    }

    @Test fun `a plain list without a named default still answers its first entry`() {
        // Every caller reads defaultUnit now, and a menu declared as a bare list — the
        // dimensionless fallback of LinkedInputs, a one-unit suffix — must keep working.
        val plain = listOf(MeasureUnit("1", 1.0))
        assertEquals("1", plain.defaultUnit.symbol)
    }

    @Test fun `a menu is a list, so every existing caller is unchanged`() {
        assertEquals(2, wavelengthUnits.size)
        assertEquals("nm", wavelengthUnits.unit("nm").symbol)
        assertNull(wavelengthUnits.unitOrNull("km"))
        assertEquals(listOf("µm", "nm"), wavelengthUnits.map { it.symbol })
        // Structural equality with a plain list, so a test or a saver comparing menus
        // does not start failing on the type alone.
        assertEquals(listOf(wavelengthScales.unit("µm"), wavelengthScales.unit("nm")), wavelengthUnits)
    }

    @Test fun `sorting a menu never removes a scale from its conversion table`() {
        // The tables are what makes a quantity saved in a retired unit still readable.
        assertEquals(4, wavelengthScales.size)
        assertEquals(5, timeScales.size)
        for (symbol in listOf("mm", "m")) assertNotNull(wavelengthScales.unitOrNull(symbol))
        for (symbol in listOf("s")) assertNotNull(timeScales.unitOrNull(symbol))
        // …while the MENU offers only what was declared for it.
        assertNull(wavelengthUnits.unitOrNull("mm"))
        assertNull(timeUnits.unitOrNull("s"))
    }
}
