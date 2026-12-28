package fr.labtools.app.tools.power

import androidx.compose.runtime.Composable
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.ui.res.stringResource
import fr.labinpocket.android.R
import fr.labtools.app.ui.*

@Composable fun PowerScreen() {
    val state = rememberPowerConverterState()
    ToolPage {
        listOf(stringResource(R.string.lip_power_power), stringResource(R.string.lip_power_equivalent)).forEachIndexed { index, label ->
            val current = state.selected[index]
            // The unit in effect is always shown, so a value restored in a retired unit
            // is never relabelled; the retired symbol is simply never offered again.
            val units = PowerDisplayUnit.offered(PowerDisplayUnit.converterMenu, current)
            NumberField(label, state.text(index), { state.edit(index, it) },
                units = units.map { it.symbol }, selectedUnit = units.indexOf(current).coerceAtLeast(0),
                // Bounded read, as the three other screens do: a menu position reported
                // after the menu itself has changed is ignored, not applied to a neighbour.
                onUnitChange = { choice -> units.getOrNull(choice)?.let { state.unit(index, it) } },
                origin = if(index != state.source && state.milliwatts != null) QuantityOrigin.CALCULATED else QuantityOrigin.INPUT)
        }
        state.problem?.let { Text(it.shown(), color = MaterialTheme.colorScheme.error) }
        Method("P(dBm) = 10 log₁₀[P / (1 mW)]", stringResource(R.string.lip_power_method))
    }
}
