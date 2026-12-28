package fr.labtools.app.tools.converter

import androidx.compose.foundation.layout.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.saveable.rememberSaveableStateHolder
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import fr.labinpocket.android.R
import fr.labtools.app.tools.attenuation.AttenuationScreen
import fr.labtools.app.tools.pairs.ImperialLengthScreen
import fr.labtools.app.tools.pairs.PairConverterScreen
import fr.labtools.app.tools.pairs.linearAbsorption
import fr.labtools.app.tools.power.PowerScreen
import fr.labtools.app.tools.wavelength.WavelengthScreen
import fr.labtools.app.ui.Choices

/** Only navigation is shared: each conversion retains its original engine and saved state.
 *
 * The order is frozen: [fr.labtools.app.fields.Optics.conversionFor] maps the three
 * historical tool identifiers onto indices 0 to 2, so a new conversion is appended and
 * never inserted. */
@Composable fun ConverterScreen(initialConversion: Int = 0) {
    var selected by rememberSaveable { mutableIntStateOf(initialConversion.coerceIn(0, conversions.lastIndex)) }
    val states = rememberSaveableStateHolder()
    Column(Modifier.fillMaxSize()) {
        Box(Modifier.padding(horizontal = 20.dp)) {
            Choices(stringResource(R.string.lip_conversion), conversions.map { stringResource(it) }, selected) { selected = it }
        }
        Box(Modifier.weight(1f)) {
            states.SaveableStateProvider(selected) {
                when (selected) {
                    1 -> PowerScreen()
                    2 -> AttenuationScreen()
                    3 -> ImperialLengthScreen()
                    4 -> PairConverterScreen(linearAbsorption)
                    else -> WavelengthScreen()
                }
            }
        }
    }
}

private val conversions = listOf(
    // Index 3 was « pied / m » until 22 November, when ℓouis asked that the imperial
    // conversion stop at feet and metres: it now carries inches and centimetres too,
    // with inches the default. The POSITION does not move — Optics.conversionFor
    // maps the three historical tool identifiers onto 0 to 2 and a new conversion is
    // appended, never inserted — so no exported favourite or ticket is disturbed.
    R.string.lip_conversion_photon, R.string.lip_conversion_power, R.string.lip_conversion_loss,
    R.string.lip_conversion_imperial, R.string.lip_conversion_absorption,
)
