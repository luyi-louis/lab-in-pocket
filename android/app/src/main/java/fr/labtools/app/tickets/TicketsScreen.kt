package fr.labtools.app.tickets

import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.platform.LocalContext
import fr.labtools.app.ui.CatalogueText
import fr.labtools.app.ui.ToolRegistry
import fr.labtools.app.ui.rememberCatalogueText
import fr.louis.tickets.ui.TicketConfig

/** Application vocabulary and storage only: the form, images and history are reusable.
 *
 * The tool a ticket names is DATA: tickets merge with a history whose titles are French, so
 * the French title is what is recorded, whatever the interface speaks. Only its label in the
 * menu follows the language shown. */
@Composable
fun TicketsScreen(origin: String, onClose: () -> Unit, capturedImage: ByteArray? = null) {
    val context = LocalContext.current
    val store = remember(context) { TicketStore(context) }
    val shown = rememberCatalogueText()
    val config = remember(origin, shown) {
        val french = CatalogueText.french(context)
        val labels = ToolRegistry.tools.associate { french.title(it) to shown.title(it) }
        TicketConfig(appKey = "labtools", appLabel = "lab-in-pocket",
            tools = ToolRegistry.tools.map(french::title), initialTool = origin, toolLabel = labels::get)
    }
    fr.louis.tickets.ui.TicketsScreen(config, store.repository, onClose, capturedImage = capturedImage)
}
