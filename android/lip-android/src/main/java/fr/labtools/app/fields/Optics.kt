package fr.labtools.app.fields

import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import fr.labinpocket.android.R
import fr.labtools.app.tools.converter.ConverterScreen
import fr.labtools.app.tools.fiber.FiberScreen
import fr.labtools.app.tools.legacy.LegacyTools
import fr.labtools.app.tools.legacy.LocalLegacyWebSession
import fr.labtools.app.tools.legacy.rememberLegacyWebSession
import fr.labtools.app.tools.snell.SnellScreen
import fr.labtools.app.ui.ToolDefinition

/** Optics and photonics: three native tools, and those of the two embedded pages. */
object Optics : Field() {
    override val tools = listOf(
        // The two conversions added on 22 November were reachable only by scrolling: the
        // keywords named none of their quantities, so searching « pouce », « inch » or
        // even « pied » found nothing. A conversion nobody can search for is a
        // conversion nobody has.
        ToolDefinition("converter", R.string.lip_tool_converter_title, R.string.lip_tool_converter_subtitle, "⇄",
            R.string.lip_category_conversions, R.string.lip_tool_converter_keywords, "", { ConverterScreen() }),
        ToolDefinition("snell", R.string.lip_tool_snell_title, R.string.lip_tool_snell_subtitle, "θ",
            R.string.lip_category_optics, R.string.lip_tool_snell_keywords, "suite-snell", { SnellScreen() }),
        ToolDefinition("fiber", R.string.lip_tool_fiber_title, R.string.lip_tool_fiber_subtitle, "t",
            R.string.lip_category_optics, R.string.lip_tool_fiber_keywords, "fiber", { FiberScreen() }),
    ) + LegacyTools.entries

    override val licences = listOf("photonics/vendor/LICENSE-MathJax.txt", "photonics/vendor/LICENSE-ChartJS.txt")

    override fun canonicalId(id: String): String = when (id) {
        "suite-power", "power", "suite-loss", "attenuation", "suite-converter", "wavelength" -> "converter"
        "suite-snell" -> "snell"
        else -> id
    }

    /** Old deep links still open the intended conversion inside the common screen. */
    fun conversionFor(id: String): Int = when (id) {
        "power", "suite-power" -> 1
        "attenuation", "suite-loss" -> 2
        else -> 0
    }

    /** The two embedded pages stay in memory between visits, until the navigation closes. */
    @Composable override fun Session(content: @Composable () -> Unit) {
        CompositionLocalProvider(LocalLegacyWebSession provides rememberLegacyWebSession(), content = content)
    }

    @Composable override fun Screen(tool: ToolDefinition, requested: String) {
        if (tool.id == "converter") ConverterScreen(conversionFor(requested)) else tool.content()
    }
}
