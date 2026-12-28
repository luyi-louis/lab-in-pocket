package fr.labtools.app.tools.pairs

import androidx.compose.runtime.Composable
import androidx.compose.ui.res.stringResource
import fr.labinpocket.android.R
import fr.labtools.app.core.imperialLengthUnits
import fr.labtools.app.core.metricLengthUnits
import fr.labtools.app.ui.InputError
import fr.labtools.app.ui.LinkedField
import fr.labtools.app.ui.Method
import fr.labtools.app.ui.ToolPage
import fr.labtools.app.ui.rememberLinkedInputs

/**
 * Metric ↔ imperial lengths, each side with its own menu.
 *
 * ℓouis's ticket of 22 November: « ajouter les pouces (inches) », « ne pas limiter les
 * conversions aux mètres et aux pieds », « définir pouces ↔ centimètres comme conversion
 * par défaut », « conserver les pieds et les mètres comme unités alternatives ». The
 * reason is on his bench: optics catalogues are written in inches. No maker is named
 * here — this project carries no commercial catalogue, and the open-source review of
 * 22 November already lists the maker names the tooling mentions.
 *
 * It is a [fr.labtools.app.ui.LinkedInputs] and not a [PairConversion], because what he
 * asked for needs a MENU on each side, which LinkedInputs already carries along with the
 * whole four-digit discipline: the exact quantity beside the text, the characters he
 * typed given back under the unit he typed them in, the saver. Writing a second
 * mechanism for that would have been a copy that drifts.
 *
 * Both fields hold the SAME physical length, in metres, so the solver hands one over to
 * the other and the conversion is carried entirely by the two unit scales — 0,0254 m per
 * inch and 0,3048 m per foot, exact by definition since 1959. No factor is computed here,
 * so none can be wrong here.
 */
@Composable fun ImperialLengthScreen() {
    val state = rememberLinkedInputs(
        labels = listOf(stringResource(R.string.lip_imperial_imperial), stringResource(R.string.lip_imperial_metric)),
        units = listOf(imperialLengthUnits, metricLengthUnits),
    ) { target, given -> given[1 - target] }
    ToolPage {
        for (index in 0..1) LinkedField(state, index)
        InputError(state)
        Method(stringResource(R.string.lip_imperial_formula), stringResource(R.string.lip_imperial_method))
    }
}
