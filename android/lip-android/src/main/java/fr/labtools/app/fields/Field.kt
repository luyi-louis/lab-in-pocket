package fr.labtools.app.fields

import androidx.compose.runtime.Composable
import fr.labtools.app.ui.ToolDefinition

/** What one version of the application is about — optics here, chemistry or fluid mechanics
 * elsewhere. The shell, the tickets, the favourites, the search, the languages, the fields and
 * their units know nothing of it: they read this object, chosen by one line of
 * [fr.labtools.app.ui.ToolRegistry]. How to write another one: docs/ADAPTER.md. */
abstract class Field {
    /** The catalogue, in registration order; a screen sorts it by title. */
    abstract val tools: List<ToolDefinition>

    /** Licences to show in the settings: files of the assets, beyond those of the shell. */
    open val licences: List<String> = emptyList()

    /** An identifier saved by an older version (favourite, ticket, link) as it reads today. */
    open fun canonicalId(id: String): String = id

    /** What must outlive a visit to the catalogue; most fields have nothing to keep. */
    @Composable open fun Session(content: @Composable () -> Unit) { content() }

    /** The screen of [tool], opened under [requested], which may be an older identifier. */
    @Composable open fun Screen(tool: ToolDefinition, requested: String) { tool.content() }
}
