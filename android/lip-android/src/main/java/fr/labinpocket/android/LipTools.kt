package fr.labinpocket.android

import android.content.Context
import androidx.annotation.StringRes
import androidx.compose.foundation.layout.Box
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.key
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import fr.labtools.app.ui.LabtoolsTheme
import fr.labtools.app.ui.ToolRegistry
import fr.labtools.app.ui.localize
import java.util.Collections
import java.util.Locale

/** Metadata only: no host navigation, data store or executable screen in a descriptor.
 *
 * Its texts are string resources, in English (res/values) and French (res/values-fr): a
 * descriptor holds no language, and a host reads them in its own through [title] and
 * [description]. The identifier never changes with the language. */
data class LipToolDescriptor(val id: String, @StringRes val titleRes: Int, @StringRes val descriptionRes: Int) {
    fun title(context: Context): String = context.getString(titleRes)
    fun description(context: Context): String = context.getString(descriptionRes)
}

/** Embedding surface shared by the standalone shell and independent Android hosts. */
object LipTools {
    /** Every tool, in registration order: sorting needs a language, which is the host's —
     * sort by [LipToolDescriptor.title] read in it. */
    val catalogue: List<LipToolDescriptor> = Collections.unmodifiableList(
        ToolRegistry.tools.map { LipToolDescriptor(it.id, it.title, it.subtitle) }
    )

    fun find(id: String): LipToolDescriptor? = catalogue.firstOrNull { it.id == ToolRegistry.canonicalId(id) }

    /** Wrap one navigation pane to keep what its tools hold in memory between visits until that pane closes. */
    @Composable
    fun Session(content: @Composable () -> Unit) = ToolRegistry.field.Session(content)

    /** Speak [locale] below this point — null keeps the host's own configuration — by
     * providing a localized LocalContext and LocalConfiguration, so every label, number,
     * engine message and embedded page follows a change at once, without the activity being
     * recreated. The context stays a wrapper of the host's, so whatever looks for the
     * activity behind it still finds it.
     *
     * A Dialog or a Popup opened below re-provides its own window's context: give the
     * language back inside it with [fr.labtools.app.ui.rememberKeptLanguage], or resolve its
     * texts before opening it. A host that sets its language for the whole activity needs
     * none of this. */
    @Composable
    fun Localized(locale: Locale?, content: @Composable () -> Unit) {
        val base = LocalContext.current
        val configuration = LocalConfiguration.current
        val (context, localized) = remember(base, configuration, locale) { localize(base, configuration, locale) }
        CompositionLocalProvider(LocalContext provides context, LocalConfiguration provides localized, content = content)
    }

    /** The host supplies bounded space, MaterialTheme and lifecycle. Orientation is its own. */
    @Composable
    fun Tool(id: String, modifier: Modifier = Modifier) {
        val tool = requireNotNull(ToolRegistry.tools.firstOrNull { it.id == ToolRegistry.canonicalId(id) }) {
            "Outil lab-in-pocket inconnu : $id"
        }
        key(id) {
            Box(modifier) { ToolRegistry.field.Screen(tool, id) }
        }
    }

    /** Optional brand theme; a host may instead provide its own MaterialTheme. */
    @Composable
    fun Theme(dark: Boolean, content: @Composable () -> Unit) = LabtoolsTheme(dark, content)
}
