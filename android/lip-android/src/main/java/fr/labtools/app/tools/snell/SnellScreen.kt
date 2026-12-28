package fr.labtools.app.tools.snell

import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.foundation.layout.*
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import fr.labinpocket.android.R
import fr.labinpocket.engine.FresnelResult
import fr.labinpocket.engine.LipEngine
import fr.labtools.app.core.MeasureUnit
import fr.labtools.app.core.unitMenu
import fr.labtools.app.core.displayText
import fr.labtools.app.core.Language
import fr.labtools.app.ui.*
import kotlin.math.PI

@Composable fun SnellScreen() {
    val index = listOf(MeasureUnit("1", 1.0))
    // Largest unit first, like every other menu since 22 November: one radian is 57
    // degrees, so rad leads and the degree stays the default this screen opens on.
    val angle = unitMenu(listOf(MeasureUnit("°", 1.0), MeasureUnit("rad", 180.0 / PI)), "°", "rad")
    val state = rememberLinkedInputs(listOf(stringResource(R.string.lip_snell_index_n1), stringResource(R.string.lip_snell_index_n2),
        stringResource(R.string.lip_snell_angle_1), stringResource(R.string.lip_snell_angle_2)),
        listOf(index, index, angle, angle), listOf(1.0, 1.5, 45.0, null), SnellMath::solve)
    state.restrictCalculationTo(2, 3)
    LaunchedEffect(state) { state.recalculate() }
    val (n1, n2, incident) = state.values
    val fresnel = if (n1 != null && n2 != null && incident != null) {
        runCatching { LipEngine.fresnel(n1, n2, incident) }.getOrNull()
    } else null
    val language = currentLanguage()
    BoxWithConstraints(Modifier.fillMaxSize()) {
        val editing = WindowInsets.ime.getBottom(LocalDensity.current) > 0
        val height = if (editing) (maxHeight - 16.dp).coerceAtLeast(1.dp) else null
        ToolPage {
            SnellRayWorkspace(state.labels.indices.map { state.entry(it) }, editingHeight = height) {
                CompactFresnelReadout(fresnel, state.problem?.text(language), language)
            }
            if (!editing) {
                if (fresnel?.totalInternalReflection == true) Text(stringResource(R.string.lip_snell_total_reflection), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.secondary)
                else InputError(state)
                FresnelReadout(fresnel, incident, state.unitAt(2).symbol == "rad", language)
            }
            if (!editing) {
                Text(stringResource(R.string.lip_snell_touch_hint), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Method("n₁ sin θ₁ = n₂ sin θ₂ · θᵣ = θ₁ · R + T = 1", stringResource(R.string.lip_snell_method))
            }
        }
    }
}

@Composable private fun CompactFresnelReadout(result: FresnelResult?, error: String?, language: Language) {
    // One rounding only: displayText already carries the four significant digits.
    fun percent(value: Double?): String = value?.let { displayText(it * 100, language) + " %" } ?: "—"
    val light = result?.unpolarized
    Column {
        Text(stringResource(if (result?.totalInternalReflection == true) R.string.lip_snell_unpolarised_total else R.string.lip_snell_unpolarised),
            style = MaterialTheme.typography.labelMedium)
        Text("R ${percent(light?.reflectance)}   T ${percent(light?.transmittance)}",
            style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.primary)
        if (error != null && result?.totalInternalReflection != true) {
            Text(error, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.error)
        }
    }
}

@Composable private fun FresnelReadout(result: FresnelResult?, incident: Double?, radians: Boolean, language: Language) {
    fun angle(degrees: Double) = if (radians) "${displayText(Math.toRadians(degrees), language)} rad"
        else "${displayText(degrees, language)}°"
    fun percent(value: Double?) = value?.let { "${displayText(it * 100, language)} %" } ?: "—"
    val style = MaterialTheme.typography.bodyMedium
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        listOf(stringResource(R.string.lip_snell_polarisation), stringResource(R.string.lip_snell_reflection_r),
            stringResource(R.string.lip_snell_transmission_t)).forEach {
            Text(it, Modifier.weight(1f), style = MaterialTheme.typography.labelMedium)
        }
    }
    for ((name, power) in listOf("s" to result?.s, "p" to result?.p, stringResource(R.string.lip_snell_unpolarised) to result?.unpolarized)) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(name, Modifier.weight(1f), style = style)
            Text(percent(power?.reflectance), Modifier.weight(1f), style = style)
            Text(percent(power?.transmittance), Modifier.weight(1f), style = style)
        }
    }
    if (result != null && incident != null) {
        Text(stringResource(R.string.lip_snell_reflection_value, angle(incident)), style = style)
        Text(result.brewsterDegrees?.let { stringResource(R.string.lip_snell_brewster_value, angle(it)) }
            ?: stringResource(R.string.lip_snell_equal_indices), style = style)
        result.criticalDegrees?.let { Text(stringResource(R.string.lip_snell_critical_value, angle(it)), style = style) }
    }
}
