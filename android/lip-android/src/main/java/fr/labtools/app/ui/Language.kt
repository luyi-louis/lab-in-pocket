package fr.labtools.app.ui

import android.content.Context
import android.content.ContextWrapper
import android.content.res.Configuration
import android.content.res.Resources
import android.os.LocaleList
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Stable
import androidx.compose.runtime.remember
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import fr.labinpocket.android.R
import fr.labtools.app.core.Bilingual
import fr.labtools.app.core.Language
import java.util.Locale

/*
 * THE LANGUAGE SWITCH — ℓouis's ticket of 22 November: « a global switch to change the
 * application language between French and English », followed by every element.
 *
 * Labels live in res/values (English, the default) and res/values-fr (French, the texts of
 * 0.16.0 word for word). Which of the two a screen reads is decided by the Configuration
 * and the Context in composition; the shell overrides both at its root (LipTools.Localized),
 * so a change applies at once, without recreating the activity.
 *
 * WHAT A ROOT OVERRIDE DOES NOT REACH: a Dialog or a Popup (DropdownMenu, AlertDialog) opens
 * its own window, whose composition provides LocalContext and LocalConfiguration AGAIN from
 * that window — the activity's, in the system language (ComposeViewContext.ProvideComposition
 * Locals, measured in compose-ui 1.12.1). So a text shown inside one is either resolved
 * BEFORE the window, in the caller's composition, and handed in as a String, or the window's
 * content is wrapped in [KeptLanguage.Provide].
 */

/** The language the labels in effect resolved to — read from the resources themselves, so
 * that numbers, engine messages and the embedded pages follow exactly what the screen shows,
 * even where Android fell back along a list of system locales. */
@Composable fun currentLanguage(): Language = Language.of(stringResource(R.string.lip_language))

/** The `lang` an embedded page is loaded with: exactly "fr" or "en". */
fun pageLanguage(tag: String?): String = if (Language.of(tag) == Language.FRENCH) "fr" else "en"

/** An engine message in the language in effect. */
@Composable fun Bilingual.shown(): String = text(currentLanguage())

/** The host's context with its resources resolved in another locale. A ContextWrapper and not
 * the context createConfigurationContext returns, so that code looking for the activity behind
 * it — a screen capture, an activity-result registry — still finds it. */
internal class LocalizedContext(base: Context, private val localized: Resources) : ContextWrapper(base) {
    override fun getResources(): Resources = localized
}

/** The context and configuration to provide for [locale]; null keeps the host's own. */
internal fun localize(base: Context, configuration: Configuration, locale: Locale?): Pair<Context, Configuration> {
    if (locale == null) return base to configuration
    val chosen = Configuration(configuration).apply { setLocales(LocaleList(locale)) }
    return LocalizedContext(base, base.createConfigurationContext(chosen).resources) to chosen
}

/** Resources of [base] read in [locale] — the French titles a ticket records whatever the
 * interface language, or the other language a search also looks in. */
fun resourcesIn(base: Context, locale: Locale): Resources =
    base.createConfigurationContext(Configuration(base.resources.configuration).apply { setLocales(LocaleList(locale)) }).resources

/** The language in effect where it was remembered, to be given back inside a Dialog or a
 * Popup, whose window would otherwise speak the system language (see the note above). */
@Stable class KeptLanguage internal constructor(private val context: Context, private val configuration: Configuration) {
    @Composable fun Provide(content: @Composable () -> Unit) =
        CompositionLocalProvider(LocalContext provides context, LocalConfiguration provides configuration, content = content)
}

@Composable fun rememberKeptLanguage(): KeptLanguage {
    val context = LocalContext.current
    val configuration = LocalConfiguration.current
    return remember(context, configuration) { KeptLanguage(context, configuration) }
}
