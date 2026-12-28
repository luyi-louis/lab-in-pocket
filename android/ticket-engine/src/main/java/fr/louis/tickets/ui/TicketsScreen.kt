package fr.louis.tickets.ui

import android.content.ClipboardManager
import android.graphics.Bitmap
import android.os.Build
import android.view.ViewTreeObserver
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalResources
import android.content.res.Resources
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.res.stringResource
import androidx.annotation.StringRes
import fr.louis.tickets.R
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import fr.louis.tickets.attachments.TicketAttachments
import fr.louis.tickets.core.*
import fr.louis.tickets.storage.*
import java.io.File
import java.text.Collator
import java.util.Locale
import java.util.UUID
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/** The host supplies application identity and vocabulary, never storage or UI dependencies from its tools.
 *
 * [tools] and [initialTool] are DATA — what a ticket records and what merges with the
 * histories already exported — and stay as they are written whatever the interface speaks.
 * [toolLabel] is how one of them is SHOWN in the language in effect; null shows it as written.
 * "Général" and "Catalogue", which this screen adds itself, are shown in its own language. */
data class TicketConfig(
    val appKey: String,
    val appLabel: String,
    val tools: List<String>,
    val initialTool: String = "Général",
    val toolLabel: (String) -> String? = { null },
)

/** A Dialog or a Popup opens a window whose composition provides LocalContext and
 * LocalConfiguration again, from that window — in the system language. A host that imposes
 * another language above this screen (by those two locals) would lose it there, so each
 * window this screen opens is given back the locals in effect where it was opened. */
@Composable
private fun keepLanguage(): @Composable (@Composable () -> Unit) -> Unit {
    val context = LocalContext.current
    val configuration = LocalConfiguration.current
    return remember(context, configuration) {
        { content -> CompositionLocalProvider(LocalContext provides context, LocalConfiguration provides configuration, content = content) }
    }
}

/** A refusal written by this screen, already in the language shown. */
private class ShownRefusal(message: String) : IllegalArgumentException(message)
private fun refuse(message: String): Nothing = throw ShownRefusal(message)

/** A failure in the language shown. A refusal the user can provoke by an ordinary action is
 * said in it — one written here, or a [TicketRefusal] of the engine. Any other, which only a
 * damaged or forged file or a broken storage invariant provokes, keeps the engine's French
 * sentence: unchanged on a French screen, introduced as a detail on an English one. */
private fun explain(failure: Exception, resources: Resources, @StringRes fallback: Int): String {
    val english = resources.getString(R.string.tickets_language) != "fr"
    val detail = failure.message
    return when {
        failure is TicketRefusal -> failure.text(english)
        detail == null -> resources.getString(fallback)
        failure is ShownRefusal || !english -> detail
        else -> resources.getString(R.string.tickets_refused_detail, detail)
    }
}

/** Display names of the statuses, which are stored as keys (open, progress, review, closed). */
@StringRes private fun statusLabel(status: String): Int = when (status) {
    "progress" -> R.string.tickets_status_progress
    "review" -> R.string.tickets_status_review
    "closed" -> R.string.tickets_status_closed
    else -> R.string.tickets_status_open
}

/**
 * Adapted from VSB ui/TicketsScreen.kt (ℓouis): open form, independent history, explicit images.
 * No subject, automatic clipboard read, transport, or deletion. The host owns its theme and capture.
 */
@Composable
fun TicketsScreen(
    config: TicketConfig,
    repository: TicketRepository,
    onClose: () -> Unit,
    modifier: Modifier = Modifier,
    capturedImage: ByteArray? = null,
) {
    require(config.appKey == repository.appKey)
    val context = LocalContext.current
    // Texts read outside composition (a refusal, a notice) come from the resources in effect,
    // which follow the language a host imposes above this screen.
    val resources = LocalResources.current
    val view = LocalView.current
    val scope = rememberCoroutineScope()
    val attachments = remember(repository.folder) { TicketAttachments(File(repository.folder, "pending")) }
    var tickets by remember { mutableStateOf(emptyList<Ticket>()) }
    var note by rememberSaveable { mutableStateOf("") }
    var tool by rememberSaveable { mutableStateOf(config.initialTool) }
    var kind by rememberSaveable { mutableStateOf("bug") }
    var priority by rememberSaveable { mutableStateOf("medium") }
    var pending by rememberSaveable { mutableStateOf<List<String>>(emptyList()) }
    var captureName by rememberSaveable { mutableStateOf<String?>(null) }
    var history by rememberSaveable { mutableStateOf(false) }
    var galleryTicket by rememberSaveable { mutableStateOf<String?>(null) }
    var busy by remember { mutableStateOf(true) }
    var notice by remember { mutableStateOf<String?>(null) }
    var error by remember { mutableStateOf<String?>(null) }
    var viewer by remember { mutableStateOf<File?>(null) }
    var clipboard by remember { mutableStateOf(TicketAttachments.clipboardImage(context)) }
    var exportMenu by remember { mutableStateOf(false) }
    val kept = keepLanguage()
    val general = stringResource(R.string.tickets_tool_general)
    val catalogue = stringResource(R.string.tickets_tool_catalogue)
    val locale = LocalConfiguration.current.locales[0] ?: Locale.ROOT
    /** How a recorded tool is shown; the recorded text itself never changes. */
    val toolName: (String) -> String = remember(config, general, catalogue) {
        { key -> config.toolLabel(key) ?: when (key) { "Général" -> general; "Catalogue" -> catalogue; else -> key } }
    }
    val tools = remember(config.tools, tool, toolName, locale) {
        (config.tools + listOf("Général", "Catalogue", tool)).distinct()
            .sortedWith(compareBy(Collator.getInstance(locale), toolName))
    }
    val exportName = remember(config.appLabel, config.appKey) {
        config.appLabel.replace(Regex("[^a-zA-Z0-9._-]"), "-").take(80).ifBlank { config.appKey }
    }

    fun perform(action: suspend () -> Unit) {
        if (busy) return
        busy = true; error = null; notice = null
        scope.launch {
            try { action() }
            catch (failure: Exception) { error = explain(failure, resources, R.string.tickets_action_failed) }
            finally { busy = false }
        }
    }

    fun addClipboard(id: String? = null) = perform {
        val name = withContext(Dispatchers.IO) { attachments.keepClipboard(context) }
        if (id == null) {
            if (pending.size >= TicketImages.MAX_IMAGES) refuse(resources.getString(R.string.tickets_max_images))
            pending = ArrayList(pending + name)
        } else tickets = withContext(Dispatchers.IO) { repository.addImages(id, listOf(attachments.pending(name))) }
    }

    LaunchedEffect(repository) {
        try { tickets = withContext(Dispatchers.IO) { repository.load() } }
        catch (failure: Exception) { error = explain(failure, resources, R.string.tickets_history_unreadable) }
        finally { busy = false }
    }
    DisposableEffect(context, view) {
        val manager = context.getSystemService(ClipboardManager::class.java)
        val listener = ClipboardManager.OnPrimaryClipChangedListener { clipboard = TicketAttachments.clipboardImage(context) }
        val focus = ViewTreeObserver.OnWindowFocusChangeListener { focused ->
            if (focused) clipboard = TicketAttachments.clipboardImage(context)
        }
        manager?.addPrimaryClipChangedListener(listener)
        view.viewTreeObserver.addOnWindowFocusChangeListener(focus)
        onDispose {
            manager?.removePrimaryClipChangedListener(listener)
            if (view.viewTreeObserver.isAlive) view.viewTreeObserver.removeOnWindowFocusChangeListener(focus)
        }
    }

    val gallery = rememberLauncherForActivityResult(ActivityResultContracts.PickMultipleVisualMedia(TicketImages.MAX_IMAGES)) { uris ->
        if (uris.isNotEmpty()) perform {
            val id = galleryTicket
            val count = if (id == null) pending.size else tickets.first { it.id == id }.images.size
            if (count + uris.size > TicketImages.MAX_IMAGES) refuse(resources.getString(R.string.tickets_max_images))
            val names = withContext(Dispatchers.IO) { uris.map { attachments.keep(context, it) } }
            if (id == null) pending = ArrayList(pending + names)
            else tickets = withContext(Dispatchers.IO) { repository.addImages(id, names.map(attachments::pending)) }
        }
    }
    fun openGallery(id: String? = null) {
        galleryTicket = id
        gallery.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))
    }

    val importer = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri != null) perform {
            tickets = withContext(Dispatchers.IO) {
                if (uri.scheme != "content") refuse(resources.getString(R.string.tickets_file_unreadable))
                val source = File(context.cacheDir, "ticket-import-${UUID.randomUUID()}")
                context.contentResolver.openInputStream(uri)?.use { input ->
                    source.outputStream().use { TicketFiles.digest(input, TicketArchive.MAX_ARCHIVE, it) }
                } ?: refuse(resources.getString(R.string.tickets_file_unreadable))
                repository.importFile(source)
            }
            notice = resources.getString(R.string.tickets_history_merged)
        }
    }
    val exporter = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/zip")) { uri ->
        if (uri != null) perform {
            withContext(Dispatchers.IO) {
                val source = File(context.cacheDir, "ticket-export-${UUID.randomUUID()}.zip")
                repository.export(source)
                context.contentResolver.openOutputStream(uri)?.use { output -> source.inputStream().use { it.copyTo(output) } }
                    ?: refuse(resources.getString(R.string.tickets_destination_unreadable))
            }
            notice = resources.getString(R.string.tickets_exported)
        }
    }
    val jsonExporter = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/json")) { uri ->
        if (uri != null) perform {
            withContext(Dispatchers.IO) {
                val records = repository.load()
                val content = TicketJson.encode(records, config.appKey,
                    legacy = config.appKey == "labtools" && records.none { t -> t.events.any { it.action != null } })
                context.contentResolver.openOutputStream(uri)?.bufferedWriter(Charsets.UTF_8)?.use { it.write(content) }
                    ?: refuse(resources.getString(R.string.tickets_destination_unreadable))
            }
            notice = resources.getString(R.string.tickets_json_exported)
        }
    }

    Column(modifier.fillMaxSize().systemBarsPadding().imePadding().padding(horizontal = 12.dp)) {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Text(stringResource(R.string.tickets_title), style = MaterialTheme.typography.titleLarge, modifier = Modifier.weight(1f))
            TextButton(onClick = { history = true }) { Text(stringResource(R.string.tickets_history_count, tickets.size)) }
            TextButton(onClick = onClose) { Text(stringResource(R.string.tickets_close)) }
        }
        Column(Modifier.weight(1f).verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            PlainField(note, { if (it.length <= 10000) note = it }, stringResource(R.string.tickets_describe), minLines = 3)
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                Choice(stringResource(R.string.tickets_type), kind, listOf("bug" to stringResource(R.string.tickets_kind_bug),
                    "suggestion" to stringResource(R.string.tickets_kind_suggestion)), { kind = it }, Modifier.weight(1f))
                Choice(stringResource(R.string.tickets_priority), priority, listOf("low" to stringResource(R.string.tickets_priority_low),
                    "medium" to stringResource(R.string.tickets_priority_medium), "high" to stringResource(R.string.tickets_priority_high)),
                    { priority = it }, Modifier.weight(1f))
            }
            Choice(stringResource(R.string.tickets_tool), tool, tools.map { it to toolName(it) }, { tool = it }, Modifier.fillMaxWidth())
            Text(stringResource(R.string.tickets_android_detected, Build.VERSION.RELEASE), style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant)
            Row(Modifier.fillMaxWidth().horizontalScrollCompat(), verticalAlignment = Alignment.CenterVertically) {
                if (clipboard != null) TextButton(onClick = { addClipboard() }, enabled = !busy && pending.size < TicketImages.MAX_IMAGES) { Text(stringResource(R.string.tickets_clipboard)) }
                if (capturedImage != null) TextButton(onClick = { perform {
                    if (pending.size >= TicketImages.MAX_IMAGES) refuse(resources.getString(R.string.tickets_max_images))
                    val name = withContext(Dispatchers.IO) { attachments.keep(capturedImage) }
                    pending = ArrayList(pending + name); captureName = name
                } }, enabled = !busy && captureName !in pending && pending.size < TicketImages.MAX_IMAGES) { Text(stringResource(R.string.tickets_previous_capture)) }
                TextButton(onClick = { openGallery() }, enabled = !busy && pending.size < TicketImages.MAX_IMAGES) { Text(stringResource(R.string.tickets_gallery)) }
                if (pending.isNotEmpty()) Text("${pending.size}/12", style = MaterialTheme.typography.labelSmall)
            }
            if (pending.isNotEmpty()) LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                items(pending, key = { it }) { name ->
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        Photo(attachments.pending(name), { viewer = attachments.pending(name) })
                        TextButton(onClick = { pending = ArrayList(pending - name) }, enabled = !busy) { Text(stringResource(R.string.tickets_remove)) }
                    }
                }
            }
            if (!history) Feedback(error, notice, busy)
            Button(onClick = { perform {
                val files = pending.map(attachments::pending)
                if (!files.all { it.isFile }) refuse(resources.getString(R.string.tickets_pending_image_missing))
                tickets = withContext(Dispatchers.IO) { repository.create(note, tool, kind, priority, files) }
                note = ""; pending = emptyList(); captureName = null; notice = resources.getString(R.string.tickets_saved)
            } }, enabled = !busy && note.isNotBlank(), modifier = Modifier.align(Alignment.End)) { Text(stringResource(R.string.tickets_save)) }
        }
    }

    if (history) Dialog(onDismissRequest = { history = false }, properties = DialogProperties(usePlatformDefaultWidth = false)) { kept {
        Surface(Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
            Column(Modifier.fillMaxSize().systemBarsPadding().imePadding().padding(horizontal = 12.dp)) {
                Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                    Text(stringResource(R.string.tickets_history), style = MaterialTheme.typography.titleLarge, modifier = Modifier.weight(1f))
                    TextButton(onClick = { history = false }) { Text(stringResource(R.string.tickets_close)) }
                }
                Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                    TextButton(onClick = { importer.launch(arrayOf("application/json", "application/zip", "application/octet-stream")) }, enabled = !busy) { Text(stringResource(R.string.tickets_import)) }
                    Box {
                        TextButton(onClick = { exportMenu = true }, enabled = !busy) { Text(stringResource(R.string.tickets_export)) }
                        // Resolved before the menu, whose popup window would read them in the system language.
                        val zipLabel = stringResource(R.string.tickets_export_zip)
                        val jsonLabel = stringResource(R.string.tickets_export_json)
                        DropdownMenu(expanded = exportMenu, onDismissRequest = { exportMenu = false }) {
                            DropdownMenuItem(text = { Text(zipLabel) }, onClick = { exportMenu = false; exporter.launch("$exportName-tickets.zip") })
                            DropdownMenuItem(text = { Text(jsonLabel) }, onClick = { exportMenu = false; jsonExporter.launch("$exportName-tickets.json") })
                        }
                    }
                }
                Feedback(error, notice, busy)
                if (tickets.isEmpty()) Text(stringResource(R.string.tickets_none), Modifier.padding(vertical = 12.dp))
                LazyColumn(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    items(tickets.sortedByDescending { it.created }, key = { it.id }) { ticket ->
                        HistoryTicket(ticket, tools, toolName, repository, busy, clipboard != null,
                            onTool = { value -> perform { tickets = withContext(Dispatchers.IO) { repository.setTool(ticket.id, value) } } },
                            onGallery = { openGallery(ticket.id) }, onClipboard = { addClipboard(ticket.id) },
                            onPhoto = { viewer = it },
                            onReply = { text, status -> perform { tickets = withContext(Dispatchers.IO) { repository.respond(ticket.id, text, status) } } },
                        )
                    }
                }
            }
        }
    } }
    viewer?.let { file ->
        Dialog(onDismissRequest = { viewer = null }, properties = DialogProperties(usePlatformDefaultWidth = false)) { kept {
            Surface(Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
                Column(Modifier.fillMaxSize().systemBarsPadding()) {
                    TextButton(onClick = { viewer = null }, modifier = Modifier.align(Alignment.End)) { Text(stringResource(R.string.tickets_close)) }
                    val bitmap by imageBitmap(file, 2400)
                    if (bitmap == null) Text(stringResource(R.string.tickets_image_unreadable), Modifier.padding(16.dp))
                    ZoomImage(bitmap?.asImageBitmap(), stringResource(R.string.tickets_attachment), 6f, { viewer = null }, Modifier.weight(1f).fillMaxWidth())
                }
            }
        } }
    }
}

@Composable
private fun HistoryTicket(
    ticket: Ticket, tools: List<String>, toolName: (String) -> String, repository: TicketRepository, busy: Boolean, clipboard: Boolean,
    onTool: (String) -> Unit, onGallery: () -> Unit, onClipboard: () -> Unit, onPhoto: (File) -> Unit,
    onReply: (String, String) -> Unit,
) {
    var expanded by rememberSaveable(ticket.id) { mutableStateOf(false) }
    var reply by rememberSaveable(ticket.id) { mutableStateOf("") }
    var status by rememberSaveable(ticket.id, ticket.status) { mutableStateOf(ticket.status) }
    LaunchedEffect(ticket.events.size) {
        if (reply.isNotBlank() && ticket.orderedEvents.last().message == reply.trim()) reply = ""
    }
    Column(Modifier.fillMaxWidth().padding(vertical = 6.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Text(ticket.request, Modifier.fillMaxWidth().clickable { expanded = !expanded },
            maxLines = if (expanded) Int.MAX_VALUE else 3, fontWeight = FontWeight.Medium)
        Text("${ticket.created.take(10)} · ${toolName(ticket.currentOrigin)} · ${stringResource(statusLabel(ticket.status))}",
            style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        TextButton(onClick = { expanded = !expanded }, contentPadding = PaddingValues(horizontal = 0.dp)) {
            Text(if (expanded) stringResource(R.string.tickets_collapse) else stringResource(R.string.tickets_open_events, ticket.events.size))
        }
        if (expanded) {
            val kind = stringResource(if (ticket.kind == "bug") R.string.tickets_kind_bug else R.string.tickets_kind_suggestion)
            Text(stringResource(when (ticket.priority) {
                "low" -> R.string.tickets_kind_and_priority_low
                "high" -> R.string.tickets_kind_and_priority_high
                else -> R.string.tickets_kind_and_priority_medium
            }, kind), style = MaterialTheme.typography.labelSmall)
            val locale = LocalConfiguration.current.locales[0] ?: Locale.ROOT
            Choice(stringResource(R.string.tickets_tool), ticket.currentOrigin, (tools + ticket.currentOrigin).distinct()
                .sortedWith(compareBy(Collator.getInstance(locale), toolName)).map { it to toolName(it) }, onTool, Modifier.fillMaxWidth(), !busy)
            if (ticket.images.isNotEmpty()) LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                items(ticket.images, key = { it.name }) { image ->
                    val file = repository.imageFile(ticket.id, image)
                    Photo(file, { onPhoto(file) })
                }
            }
            Row {
                if (clipboard) TextButton(onClick = onClipboard, enabled = !busy && ticket.images.size < TicketImages.MAX_IMAGES) { Text(stringResource(R.string.tickets_clipboard)) }
                TextButton(onClick = onGallery, enabled = !busy && ticket.images.size < TicketImages.MAX_IMAGES) { Text(stringResource(R.string.tickets_add_image)) }
            }
            ticket.orderedEvents.forEach { event ->
                Text("${event.date.take(10)} · ${event.author} · ${stringResource(statusLabel(event.status))}", style = MaterialTheme.typography.labelSmall)
                Text(event.message, style = MaterialTheme.typography.bodyMedium)
            }
            PlainField(reply, { if (it.length <= 10000) reply = it }, stringResource(R.string.tickets_reply), minLines = 2)
            Row(verticalAlignment = Alignment.CenterVertically) {
                Choice(stringResource(R.string.tickets_status), status, ticketStatuses.keys.map { it to stringResource(statusLabel(it)) },
                    { status = it }, Modifier.weight(1f), !busy)
                TextButton(onClick = { onReply(reply, status) }, enabled = !busy && reply.isNotBlank()) { Text(stringResource(R.string.tickets_add)) }
            }
        }
        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = .4f))
    }
}

@Composable
private fun PlainField(value: String, onValueChange: (String) -> Unit, label: String, minLines: Int = 1) {
    TextField(value, onValueChange, Modifier.fillMaxWidth(), label = { Text(label) }, minLines = minLines,
        colors = TextFieldDefaults.colors(focusedContainerColor = Color.Transparent, unfocusedContainerColor = Color.Transparent))
}

@Composable
private fun Choice(label: String, value: String, choices: List<Pair<String, String>>, onValue: (String) -> Unit,
    modifier: Modifier = Modifier, enabled: Boolean = true) {
    var expanded by remember { mutableStateOf(false) }
    Box(modifier) {
        TextButton(onClick = { expanded = true }, enabled = enabled, contentPadding = PaddingValues(horizontal = 4.dp)) {
            Text(stringResource(R.string.tickets_choice, label, choices.firstOrNull { it.first == value }?.second ?: value))
        }
        DropdownMenu(expanded, { expanded = false }) {
            choices.forEach { (key, text) -> DropdownMenuItem(text = { Text(text) }, onClick = { onValue(key); expanded = false }) }
        }
    }
}

@Composable
private fun Feedback(error: String?, notice: String?, busy: Boolean) {
    if (busy) LinearProgressIndicator(Modifier.fillMaxWidth())
    error?.let { Text(it, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodyMedium) }
    notice?.let { Text(it, style = MaterialTheme.typography.bodyMedium) }
}

@Composable
private fun imageBitmap(file: File, side: Int): State<Bitmap?> = produceState<Bitmap?>(null, file, side) {
    value = withContext(Dispatchers.IO) { TicketAttachments.thumbnail(file, side) }
}

@Composable
private fun Photo(file: File, onClick: () -> Unit) {
    val bitmap by imageBitmap(file, 240)
    Box(Modifier.size(80.dp).clickable(onClick = onClick), contentAlignment = Alignment.Center) {
        if (bitmap == null) Text(stringResource(R.string.tickets_image_unreadable_short), style = MaterialTheme.typography.labelSmall)
        else Image(bitmap!!.asImageBitmap(), stringResource(R.string.tickets_enlarge_attachment), Modifier.fillMaxSize(), contentScale = ContentScale.Crop)
    }
}

@Composable
private fun Modifier.horizontalScrollCompat() = this.then(Modifier.horizontalScroll(rememberScrollState()))
