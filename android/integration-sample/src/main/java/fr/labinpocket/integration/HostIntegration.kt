package fr.labinpocket.integration

import android.content.Context
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import fr.labinpocket.android.LipTools
import java.util.Locale

/** A consumer compiling against the library only; no app-shell imports or sample data. */
@Composable
fun NativeTool(modifier: Modifier = Modifier, dark: Boolean) {
    LipTools.Theme(dark) {
        LipTools.Tool("power", modifier)
    }
}

/** The same contract embeds a local HTML tool; the host owns navigation and orientation. */
@Composable
fun WebTool(modifier: Modifier = Modifier, dark: Boolean) {
    LipTools.Theme(dark) {
        LipTools.Tool("suite-coupler", modifier)
    }
}

/** A host that imposes a language below it, whatever the system speaks: labels, numbers,
 * engine messages and the embedded page follow it. */
@Composable
fun FrenchTool(modifier: Modifier = Modifier, dark: Boolean) {
    LipTools.Theme(dark) {
        LipTools.Localized(Locale.FRENCH) { LipTools.Tool("suite-coupler", modifier) }
    }
}

/** The catalogue read in the host's own language; identifiers do not depend on it. */
fun catalogueTitles(context: Context): Map<String, String> = LipTools.catalogue.associate { it.id to it.title(context) }
