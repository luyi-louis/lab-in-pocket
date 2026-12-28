package fr.labtools.app.tools.legacy

import android.widget.FrameLayout
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.Alignment
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.semantics.*
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.stringResource
import fr.labinpocket.android.R
import fr.labtools.app.ui.pageLanguage
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import org.json.JSONTokener

@Composable fun LegacyScreen(tool: String) {
    val context = LocalContext.current
    val dark = MaterialTheme.colorScheme.background.luminance() < 0.5f
    val background = MaterialTheme.colorScheme.background.toArgb()
    val fontScale = LocalConfiguration.current.fontScale
    // The language the native labels resolved to, so the page and the screen around it
    // always speak the same one: exactly "fr" or "en".
    val language = pageLanguage(stringResource(R.string.lip_language))
    val editing = WindowInsets.ime.getBottom(LocalDensity.current) > 0
    var actions by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()
    /** A string resource, read when shown: a message stays in the language in effect. */
    var message by remember { mutableIntStateOf(0) }
    var pendingCsv by remember { mutableStateOf("") }
    val cross = tool == "cross_sections"
    val file = if (cross) "cross_sections.html" else "photonics_toolbox.html"
    val session = LocalLegacyWebSession.current ?: rememberLegacyWebSession()
    var webView by remember(session, file) { mutableStateOf<LegacyDocument?>(null) }
    val save = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("text/csv")) { uri ->
        if (uri != null) scope.launch {
            message = runCatching { withContext(Dispatchers.IO) {
                requireNotNull(context.contentResolver.openOutputStream(uri)).bufferedWriter().use { it.write(pendingCsv) }
            }; R.string.lip_csv_saved }.getOrElse { R.string.lip_csv_save_failed }
            pendingCsv = ""
        }
    }
    val open = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri != null) scope.launch {
            runCatching {
                val csv = withContext(Dispatchers.IO) {
                    requireNotNull(context.contentResolver.openInputStream(uri)).use { input ->
                        val buffer = ByteArray(1_000_001)
                        var count = 0
                        while (count < buffer.size) {
                            val read = input.read(buffer, count, buffer.size - count)
                            if (read < 0) break
                            count += read
                        }
                        require(count <= 1_000_000)
                        String(buffer, 0, count, Charsets.UTF_8)
                    }
                }
                webView?.evaluateJavascript("labtoolsImportCsv(${JSONObject.quote(csv)})", null)
            }.onFailure { message = R.string.lip_csv_read_failed }
        }
    }
    Box(Modifier.fillMaxSize()) {
        key(session, file) {
            AndroidView(
                modifier = Modifier.fillMaxSize(),
                factory = { ctx -> FrameLayout(ctx).apply { webView = session.attach(this, file) } },
                update = { host ->
                    (host.getChildAt(0) as? LegacyDocument)?.present(
                        ToolPresentation(tool, dark, background, fontScale, language))
                },
                onRelease = { host -> webView = null; session.detach(host) },
            )
        }
        // Resolved here, before the menu: its popup window would read them in the system language.
        val actionsLabel = stringResource(R.string.lip_tool_actions)
        val importLabel = stringResource(R.string.lip_import_csv)
        val exportLabel = stringResource(R.string.lip_export_csv)
        if(!editing) Row(Modifier.align(Alignment.TopEnd).padding(end = 4.dp)) {
            if(cross) Box {
                IconButton(onClick = { actions = true }, modifier = Modifier.semantics { contentDescription = actionsLabel }) { Text("⋮") }
                DropdownMenu(actions, { actions = false }) {
                    if(cross) DropdownMenuItem(text={Text(importLabel)},onClick={actions=false;open.launch(arrayOf("text/*","application/csv","application/octet-stream"))})
                    if(cross) DropdownMenuItem(text={Text(exportLabel)},onClick={
                        actions=false
                        val source = webView ?: return@DropdownMenuItem
                        source.evaluateJavascript("labtoolsExport()") { encoded ->
                            if (webView !== source || !source.isAttachedToWindow) return@evaluateJavascript
                            val csv=runCatching { JSONTokener(encoded).nextValue() as? String }.getOrNull().orEmpty()
                            if(csv.isEmpty())message=R.string.lip_nothing_to_export
                            else {pendingCsv=csv;save.launch("lab-in-pocket-$tool.csv")}
                        }
                    })
                }
            }
        }
        val status = if (webView?.preparationFailed == true) R.string.lip_tool_preparation_failed else message
        if(status != 0) Text(stringResource(status),Modifier.align(Alignment.BottomCenter).padding(20.dp),style=MaterialTheme.typography.bodySmall)
    }
}
