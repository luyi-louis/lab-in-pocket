package fr.labtools.app.tools.dilution

import androidx.compose.runtime.Composable
import androidx.compose.ui.res.stringResource
import fr.labinpocket.android.R
import fr.labtools.app.tools.dilution.DilutionMath.concentrationUnits
import fr.labtools.app.tools.dilution.DilutionMath.volumeUnits
import fr.labtools.app.ui.*

/** Four linked fields: three are typed, the fourth, the oldest, is worked out. */
@Composable fun DilutionScreen() {
    val state = rememberLinkedInputs(
        labels = listOf(stringResource(R.string.lip_dilution_c1), stringResource(R.string.lip_dilution_v1),
            stringResource(R.string.lip_dilution_c2), stringResource(R.string.lip_dilution_v2)),
        units = listOf(concentrationUnits, volumeUnits, concentrationUnits, volumeUnits),
        solve = DilutionMath::solve,
    )
    val taken = state.values[1]
    val total = state.values[3]
    ToolPage {
        for (index in 0..3) LinkedField(state, index)
        InputError(state)
        if (state.problem == null && taken != null && total != null) ResultPanel(listOf(result(
            stringResource(R.string.lip_dilution_solvent), DilutionMath.solventVolume(taken, total) / 1e-6, "mL", currentLanguage())))
        Method("C₁ V₁ = C₂ V₂", stringResource(R.string.lip_dilution_method))
    }
}
