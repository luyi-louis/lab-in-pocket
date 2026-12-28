package fr.labtools.app.tools.wavelength

import androidx.compose.runtime.*
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.ui.res.stringResource
import fr.labinpocket.android.R
import fr.labtools.app.ui.*

@Composable fun WavelengthScreen() {
    // Never feed rounded presentation text back into the conversion: the rule, and the
    // quantity it protects, live in WavelengthConverterState, where a test exercises them.
    val state = rememberWavelengthConverterState()
    ToolPage {
        state.labels.indices.forEach { index ->
            NumberField(stringResource(state.labels[index]), state.text(index), { state.edit(index, it) },
                units = state.menus[index].map { it.symbol }, selectedUnit = state.selectedIndex(index),
                onUnitChange = { state.unit(index, it) }, origin = state.origin(index))
        }
        state.problem?.let { Text(it.shown(), color = MaterialTheme.colorScheme.error) }
        Method("λ₀ = c / ν · E = hν", stringResource(R.string.lip_wavelength_method))
    }
}
