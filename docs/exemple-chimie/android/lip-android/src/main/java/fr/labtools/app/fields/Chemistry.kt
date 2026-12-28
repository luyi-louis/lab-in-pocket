package fr.labtools.app.fields

import fr.labinpocket.android.R
import fr.labtools.app.tools.dilution.DilutionScreen
import fr.labtools.app.ui.ToolDefinition

/** Chemistry, with a first tool. One line per tool: identifier (never changed afterwards,
 * favourites hold it), title, subtitle, symbol, category, search words, screen. */
object Chemistry : Field() {
    override val tools = listOf(
        ToolDefinition("dilution", R.string.lip_tool_dilution_title, R.string.lip_tool_dilution_subtitle, "C",
            R.string.lip_category_solutions, R.string.lip_tool_dilution_keywords, "C1V1", { DilutionScreen() }),
    )
}
