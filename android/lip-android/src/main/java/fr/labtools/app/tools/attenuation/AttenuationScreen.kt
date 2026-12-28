package fr.labtools.app.tools.attenuation

import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.res.stringResource
import fr.labinpocket.android.R
import fr.labtools.app.ui.*

@Composable fun AttenuationScreen() {
    // The ratio is recomputed from the measurement held beside the text, so a reading
    // handed back unchanged never becomes that measurement while the field the user
    // touched does become the one he starts from: the rule lives in
    // AttenuationConverterState, with its test.
    val state = rememberAttenuationConverterState()
    ToolPage {
        state.labels.forEachIndexed { index, label ->
            NumberField(stringResource(label), state.text(index), { state.edit(index, it) },
                unit = state.unit(index), origin = state.origin(index))
        }
        state.problem?.let { Text(it.shown(), color = MaterialTheme.colorScheme.error) }
        Method(stringResource(R.string.lip_attenuation_formula), stringResource(R.string.lip_attenuation_method))
    }
}
