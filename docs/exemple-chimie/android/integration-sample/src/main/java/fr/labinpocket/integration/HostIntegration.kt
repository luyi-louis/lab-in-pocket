package fr.labinpocket.integration

import android.content.Context
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import fr.labinpocket.android.LipTools

/** Another application showing one tool: it compiles against the library alone. */
@Composable
fun NativeTool(modifier: Modifier = Modifier, dark: Boolean) {
    LipTools.Theme(dark) { LipTools.Tool("dilution", modifier) }
}

fun catalogueTitles(context: Context): Map<String, String> = LipTools.catalogue.associate { it.id to it.title(context) }
