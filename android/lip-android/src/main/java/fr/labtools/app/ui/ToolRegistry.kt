package fr.labtools.app.ui

import android.content.Context
import android.content.res.Resources
import androidx.annotation.StringRes
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import fr.labinpocket.android.R
import fr.labtools.app.core.Language
import fr.labtools.app.fields.Field
import fr.labtools.app.fields.Optics
import java.text.Collator
import java.text.Normalizer
import java.util.Locale

/** One registration per feature. The shell has no knowledge of individual calculators.
 *
 * The identifier is data — favourites and exported tickets hold it — and never changes; every
 * text is a string resource, read in the language in effect by [CatalogueText]. */
data class ToolDefinition(
    val id: String,
    @StringRes val title: Int,
    @StringRes val subtitle: Int,
    val symbol: String,
    @StringRes val category: Int,
    /** Words a search finds this tool by, in the language of the resource; 0 when none. */
    @StringRes val keywords: Int,
    /** Words of no language — identifiers, symbols — searched as they are written. */
    val terms: String,
    val content: @Composable () -> Unit,
)

/** The catalogue's words, read from two sets of resources: [shown], the language the screen
 * speaks, and [other], the other one. A search looks in both — a French reader who types
 * « inch » and an English one who types « pouce » both find the converter — while titles,
 * subtitles and their alphabetical order are those of the language shown. */
class CatalogueText(private val shown: (Int) -> String, private val other: (Int) -> String, val locale: Locale) {
    fun title(tool: ToolDefinition): String = shown(tool.title)
    fun subtitle(tool: ToolDefinition): String = shown(tool.subtitle)

    internal fun searchable(tool: ToolDefinition): String =
        listOf(shown, other).joinToString(" ") { read ->
            listOf(tool.title, tool.subtitle, tool.category, tool.keywords).filter { it != 0 }.joinToString(" ") { read(it) }
        } + " " + tool.terms

    companion object {
        /** The words of [context], in the language its resources speak, and the other one. */
        fun of(context: Context): CatalogueText {
            val language = Language.of(context.getString(R.string.lip_language))
            val otherLocale = if (language == Language.FRENCH) Locale.ENGLISH else Locale.FRENCH
            val other = resourcesIn(context, otherLocale)
            val shown = context.resources
            return CatalogueText(shown::getString, other::getString,
                if (language == Language.FRENCH) Locale.FRENCH else Locale.ENGLISH)
        }

        /** The French words, whatever the interface speaks: a ticket records a French title,
         * because tickets merge with a history written in French. */
        fun french(context: Context): CatalogueText {
            val french: Resources = resourcesIn(context, Locale.FRENCH)
            return CatalogueText(french::getString, french::getString, Locale.FRENCH)
        }
    }
}

/** The catalogue's words for the language in effect here. */
@Composable fun rememberCatalogueText(): CatalogueText {
    val context = LocalContext.current
    val configuration = LocalConfiguration.current
    return remember(context, configuration) { CatalogueText.of(context) }
}

object ToolRegistry {
    /** THE ONE LINE THAT MAKES THIS APPLICATION ONE OF OPTICS (docs/ADAPTER.md). */
    val field: Field = Optics

    val tools = field.tools.also { entries -> require(entries.map { it.id }.distinct().size == entries.size) }

    /** Keep saved favorites and restored navigation valid after catalogue consolidation. */
    fun canonicalId(id: String): String = field.canonicalId(id)
    fun canonicalFavorites(ids: Set<String>): Set<String> = ids.map(::canonicalId).toSet()

    /** The tools whose words, in either language, hold every word of [query], sorted by
     * their title in the language shown — with that language's collation, no longer French
     * whatever the screen speaks. */
    fun matching(query: String, text: CatalogueText): List<ToolDefinition> {
        val words = normalize(query).split(Regex("\\s+")).filter { it.isNotEmpty() }
        val collator = Collator.getInstance(text.locale)
        return tools.filter { tool ->
            val searchable = normalize(text.searchable(tool))
            words.all { it in searchable }
        }.sortedWith(compareBy(collator) { text.title(it) })
    }
    private fun normalize(value: String) = Normalizer.normalize(value, Normalizer.Form.NFD)
        .replace(Regex("\\p{M}+"), "").lowercase(Locale.ROOT)
}
