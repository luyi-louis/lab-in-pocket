package fr.labtools.app.tools.fiber

import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.ui.res.stringResource
import fr.labinpocket.android.R
import fr.labtools.app.core.*
import fr.labtools.app.ui.*

@Composable fun FiberScreen() {
    var trip by rememberSaveable { mutableIntStateOf(0) }
    val state = rememberLinkedInputs(listOf(stringResource(R.string.lip_fiber_length), stringResource(R.string.lip_fiber_time),
        stringResource(R.string.lip_fiber_group_index)),
        listOf(lengthUnits, timeUnits, listOf(MeasureUnit("1", 1.0))), listOf(null, null, 1.468)) { target, v ->
        when(target) {
            0 -> FiberMath.lengthMetres(v[1], v[2], trip == 1)
            1 -> FiberMath.transitSeconds(v[0], v[2], trip == 1)
            else -> FiberMath.groupIndex(v[0], v[1], trip == 1)
        }
    }
    LaunchedEffect(state) { state.recalculate() }
    LaunchedEffect(trip) { state.recalculate() }
    ToolPage {
        FiberPathDiagram(List(3) { state.entry(it) }, trip == 1, { trip = if(it) 1 else 0 })
        InputError(state)
        Text(stringResource(R.string.lip_fiber_touch_hint), style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant)
        Method("t = n_{g} L / c", stringResource(R.string.lip_fiber_method))
    }
}
