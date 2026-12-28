package fr.labtools.app.tools.legacy

import androidx.annotation.StringRes
import fr.labinpocket.android.R
import fr.labtools.app.ui.ToolDefinition

/** Explicit per-tool registrations for the preserved Photonics Suite engines. */
object LegacyTools {
    /** [keywords] keeps a shortened title findable by the words it dropped. Every entry is
     * also found by « photonique » / "photonics" and by its identifier. */
    private fun tool(id: String, @StringRes title: Int, @StringRes subtitle: Int, symbol: String,
                     @StringRes category: Int, @StringRes keywords: Int = R.string.lip_keywords_suite) =
        ToolDefinition("suite-$id", title, subtitle, symbol, category, keywords, "$id suite", { LegacyScreen(id) })

    val entries = listOf(
        tool("gbeam", R.string.lip_tool_gbeam_title, R.string.lip_tool_gbeam_subtitle, "w", R.string.lip_category_beams),
        tool("lens", R.string.lip_tool_lens_title, R.string.lip_tool_lens_subtitle, "f", R.string.lip_category_beams),
        tool("fibre", R.string.lip_tool_fibre_title, R.string.lip_tool_fibre_subtitle, "V", R.string.lip_category_fibres,
            R.string.lip_tool_fibre_keywords),
        tool("coupler", R.string.lip_tool_coupler_title, R.string.lip_tool_coupler_subtitle, "η", R.string.lip_category_fibres),
        tool("proptime", R.string.lip_tool_proptime_title, R.string.lip_tool_proptime_subtitle, "t", R.string.lip_category_fibres),
        tool("pulsedmg", R.string.lip_tool_pulsedmg_title, R.string.lip_tool_pulsedmg_subtitle, "E", R.string.lip_category_lasers),
        tool("dispersion", R.string.lip_tool_dispersion_title, R.string.lip_tool_dispersion_subtitle, "β", R.string.lip_category_lasers),
        tool("energy", R.string.lip_tool_energy_title, R.string.lip_tool_energy_subtitle, "E", R.string.lip_category_lasers),
        tool("pumpabs", R.string.lip_tool_pumpabs_title, R.string.lip_tool_pumpabs_subtitle, "α", R.string.lip_category_amplifiers),
        tool("satpower", R.string.lip_tool_satpower_title, R.string.lip_tool_satpower_subtitle, "P", R.string.lip_category_amplifiers,
            R.string.lip_tool_satpower_keywords),
        tool("sbs", R.string.lip_tool_sbs_title, R.string.lip_tool_sbs_subtitle, "B", R.string.lip_category_nonlinear),
        tool("srs", R.string.lip_tool_srs_title, R.string.lip_tool_srs_subtitle, "R", R.string.lip_category_nonlinear),
        tool("linewidth", R.string.lip_tool_linewidth_title, R.string.lip_tool_linewidth_subtitle, "Δ", R.string.lip_category_advanced,
            R.string.lip_tool_linewidth_keywords),
        tool("glossary", R.string.lip_tool_glossary_title, R.string.lip_tool_glossary_subtitle, "A", R.string.lip_category_references),
        tool("cross_sections", R.string.lip_tool_cross_sections_title, R.string.lip_tool_cross_sections_subtitle, "σ",
            R.string.lip_category_references),
    )
}
