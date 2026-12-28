package fr.labtools.app.ui

import android.content.Context
import androidx.activity.SystemBarStyle
import androidx.activity.compose.BackHandler
import androidx.activity.enableEdgeToEdge
import androidx.activity.ComponentActivity
import androidx.core.content.edit
import androidx.compose.foundation.clickable
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.text.TextAutoSize
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.*
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import fr.labtools.app.BuildConfig
import fr.labtools.app.R
import fr.labtools.app.tickets.TicketsScreen
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import fr.labinpocket.android.LipTools
import fr.louis.tickets.attachments.TicketCapture
import kotlinx.coroutines.launch

@Composable fun LabtoolsApp() {
    // The activity itself, read BEFORE the language is imposed: what needs the activity — its
    // window for edge-to-edge and for the screen capture of a ticket — is handed this one.
    val activity = LocalContext.current
    val preferences = remember { activity.getSharedPreferences("appearance", Context.MODE_PRIVATE) }
    var language by rememberSaveable { mutableIntStateOf(AppLanguage.saved(preferences.getInt(AppLanguage.KEY, AppLanguage.SYSTEM))) }
    // The web session sits outside the language: a change reloads the open page in the new
    // language (LegacyDocument.present) without throwing away the other one.
    LipTools.Session {
        LipTools.Localized(AppLanguage.locale(language)) {
            LabtoolsAppContent(activity, language) {
                language = it
                preferences.edit { putInt(AppLanguage.KEY, it) }
            }
        }
    }
}

@Composable private fun LabtoolsAppContent(activity: Context, language: Int, onLanguage: (Int) -> Unit) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val preferences = remember { context.getSharedPreferences("appearance", Context.MODE_PRIVATE) }
    var appearance by rememberSaveable { mutableIntStateOf(preferences.getInt("theme", 0).coerceIn(0, 2)) }
    val dark = when (appearance) { 1 -> false; 2 -> true; else -> isSystemInDarkTheme() }
    // Dialogs and menus open windows that would speak the system language: their texts are
    // resolved here, or their content is given this language back (LipTools.Localized).
    val kept = rememberKeptLanguage()
    val catalogue = rememberCatalogueText()
    val french = remember(context) { CatalogueText.french(context) }
    SideEffect {
        (activity as? ComponentActivity)?.enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.auto(android.graphics.Color.TRANSPARENT, android.graphics.Color.TRANSPARENT) { dark },
            navigationBarStyle = SystemBarStyle.auto(android.graphics.Color.TRANSPARENT, android.graphics.Color.TRANSPARENT) { dark })
    }
    LabtoolsTheme(dark) {
        var selected by rememberSaveable { mutableStateOf<String?>(null) }
        var settings by rememberSaveable { mutableStateOf(false) }
        var licenses by rememberSaveable { mutableStateOf(false) }
        var menu by remember { mutableStateOf(false) }
        var tickets by rememberSaveable { mutableStateOf(false) }
        var capturedImage by remember { mutableStateOf<ByteArray?>(null) }
        var capturing by remember { mutableStateOf(false) }
        // DATA, not a label: tickets merge with a history written in French, so the origin
        // is the French title whatever the interface speaks (CatalogueText.french).
        var ticketOrigin by rememberSaveable { mutableStateOf("Catalogue") }
        val states = rememberSaveableStateHolder()
        val tool = ToolRegistry.tools.firstOrNull { it.id == selected?.let(ToolRegistry::canonicalId) }
        BackHandler(enabled = tool != null) { selected = null }
        val ticketsLabel = stringResource(R.string.app_tickets_and_history)
        val settingsLabel = stringResource(R.string.app_settings)
        val backLabel = stringResource(R.string.app_back_to_tools)
        val menuLabel = stringResource(R.string.app_menu)
        Scaffold(containerColor = MaterialTheme.colorScheme.background,
            topBar = {
                Row(Modifier.fillMaxWidth().statusBarsPadding().padding(horizontal = 12.dp, vertical = 4.dp),
                    verticalAlignment = Alignment.CenterVertically) {
                    if (tool != null) IconButton(onClick = { selected = null }, modifier = Modifier.semantics { contentDescription = backLabel }) { Text("‹", fontSize = 28.sp) }
                    else Icon(painterResource(R.drawable.ic_labtools), null, tint = MaterialTheme.colorScheme.primary,
                        modifier = Modifier.size(48.dp))
                    // A proportional font makes a character budget meaningless: "Dispersion
                    // chromatique" fits at the default text size and wraps from scale 1.3 on.
                    // The title shrinks instead of taking a second line, at every text size.
                    BasicText(tool?.let(catalogue::title) ?: stringResource(R.string.app_name), maxLines = 1,
                        style = MaterialTheme.typography.titleLarge.copy(color = MaterialTheme.colorScheme.onBackground),
                        autoSize = TextAutoSize.StepBased(minFontSize = 13.sp, maxFontSize = 22.sp, stepSize = 0.5.sp),
                        modifier = Modifier.weight(1f).semantics { heading() })
                    Box {
                        IconButton(onClick = { menu = true }, modifier=Modifier.semantics{contentDescription=menuLabel}) { Text("⋮",fontSize=24.sp) }
                        DropdownMenu(menu,{menu=false}) {
                            DropdownMenuItem(text={Text(ticketsLabel)},onClick={
                                menu=false
                                if(!capturing) {
                                    capturing=true
                                    ticketOrigin=tool?.let(french::title)?:"Catalogue"
                                    scope.launch {
                                        try {
                                            withFrameNanos { }; withFrameNanos { }
                                            capturedImage=TicketCapture.capture(activity)
                                            tickets=true
                                        } finally { capturing=false }
                                    }
                                }
                            })
                            DropdownMenuItem(text={Text(settingsLabel)},onClick={settings=true;menu=false})
                        }
                    }
                }
            }) { padding ->
            Box(Modifier.fillMaxSize().padding(padding).imePadding(), contentAlignment = Alignment.TopCenter) {
                Column(Modifier.widthIn(max = 680.dp).fillMaxSize()) {
                    if (tool == null) states.SaveableStateProvider("catalogue") { Catalogue { selected = it } }
                    else {
                        Box(Modifier.weight(1f)) { states.SaveableStateProvider(tool.id) {
                            LipTools.Tool(selected ?: tool.id)
                        } }
                    }
                }
            }
        }
        if(tickets) Dialog(onDismissRequest={tickets=false;capturedImage=null},properties=DialogProperties(usePlatformDefaultWidth=false)) {
            kept.Provide { Surface(Modifier.fillMaxSize(),color=MaterialTheme.colorScheme.background) {
                TicketsScreen(origin=ticketOrigin,onClose={tickets=false;capturedImage=null},capturedImage=capturedImage)
            } }
        }
        if (settings) AlertDialog(onDismissRequest = { settings = false },
            title = { kept.Provide { Text(stringResource(R.string.app_settings)) } },
            text = { kept.Provide {
                Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Choices(stringResource(R.string.app_appearance), listOf(stringResource(R.string.app_system),
                        stringResource(R.string.app_light), stringResource(R.string.app_dark)), appearance) {
                        appearance = it
                        preferences.edit { putInt("theme", it) }
                    }
                    // Each language is named in itself; « Système » / "System" in the one shown.
                    Choices(stringResource(R.string.app_language), listOf(stringResource(R.string.app_system),
                        stringResource(R.string.app_language_french), stringResource(R.string.app_language_english)), language, onLanguage)
                    Text(stringResource(R.string.app_about),style=MaterialTheme.typography.titleMedium)
                    Text(stringResource(R.string.app_version, BuildConfig.VERSION_NAME, BuildConfig.RELEASE_DATE))
                    Text(stringResource(R.string.app_session_note))
                    Text(stringResource(R.string.app_credits), style = MaterialTheme.typography.bodySmall)
                    TextButton(onClick = { licenses = true }) { Text(stringResource(R.string.app_licences_button)) }
                }
            } }, confirmButton = { kept.Provide { TextButton(onClick = { settings = false }) { Text(stringResource(R.string.app_close)) } } })
        if (licenses) {
            val notices = remember {
                (ToolRegistry.field.licences + "licences/CMU-Bright-OFL.txt").joinToString("\n\n") { name ->
                    context.assets.open(name).bufferedReader().use { it.readText() }
                }
            }
            AlertDialog(onDismissRequest = { licenses = false }, title = { kept.Provide { Text(stringResource(R.string.app_licences_title)) } },
                text = { Text(notices, Modifier.verticalScroll(rememberScrollState()), style = MaterialTheme.typography.bodySmall) },
                confirmButton = { kept.Provide { TextButton(onClick = { licenses = false }) { Text(stringResource(R.string.app_close)) } } })
        }
    }
}

@Composable private fun Catalogue(onOpen: (String) -> Unit) {
    var query by rememberSaveable { mutableStateOf("") }
    val context = LocalContext.current
    val preferences = remember { context.getSharedPreferences("catalogue", Context.MODE_PRIVATE) }
    var favorites by remember { mutableStateOf(ToolRegistry.canonicalFavorites(preferences.getStringSet("favorites", emptySet()).orEmpty())) }
    LaunchedEffect(Unit) {
        if(preferences.getStringSet("favorites", emptySet()) != favorites) preferences.edit { putStringSet("favorites", favorites) }
    }
    val catalogue = rememberCatalogueText()
    val matching = ToolRegistry.matching(query, catalogue)
    val pinned = matching.filter { it.id in favorites }
    val others = matching.filter { it.id !in favorites }
    fun LazyListScope.toolRows(entries: List<ToolDefinition>) {
        items(entries, key = { it.id }) { tool ->
            val title = catalogue.title(tool)
            val favouriteLabel = stringResource(if(tool.id in favorites) R.string.app_remove_favourite else R.string.app_add_favourite, title)
            Row(Modifier.fillMaxWidth().clickable(role = Role.Button, onClickLabel = stringResource(R.string.app_open_tool, title)) { onOpen(tool.id) }
                .padding(horizontal = 20.dp, vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                Text(title, style = MaterialTheme.typography.titleMedium, modifier = Modifier.weight(1f).padding(vertical = 10.dp))
                IconToggleButton(checked = tool.id in favorites, onCheckedChange = { checked ->
                    favorites = if(checked) favorites + tool.id else favorites - tool.id
                    preferences.edit { putStringSet("favorites", favorites) }
                }, modifier = Modifier.semantics { contentDescription = favouriteLabel }) {
                    Text(if(tool.id in favorites) "★" else "☆", fontSize = 23.sp, color = MaterialTheme.colorScheme.primary)
                }
            }
            Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
                HorizontalDivider(Modifier.fillMaxWidth(.92f), thickness = .5.dp, color = MaterialTheme.colorScheme.outlineVariant)
            }
        }
    }
    val searchLabel = stringResource(R.string.app_search_tool)
    LazyColumn(Modifier.fillMaxSize()) {
        item {
            Row(Modifier.padding(horizontal = 20.dp), verticalAlignment = Alignment.CenterVertically) {
            TextField(query, { query = it.take(100) }, placeholder = { Text(stringResource(R.string.app_search)) },
                modifier = Modifier.weight(1f).semantics { contentDescription = searchLabel }, singleLine = true,
                colors = TextFieldDefaults.colors(focusedContainerColor = androidx.compose.ui.graphics.Color.Transparent, unfocusedContainerColor = androidx.compose.ui.graphics.Color.Transparent),
                trailingIcon = if (query.isEmpty()) null else { { TextButton(onClick = { query = "" }) { Text(stringResource(R.string.app_clear)) } } })
            }
        }
        if(pinned.isNotEmpty()) {
            item(key = "favorites-heading") {
                Text(stringResource(R.string.app_favourites), style = MaterialTheme.typography.labelMedium,
                    modifier = Modifier.padding(start = 20.dp, top = 12.dp).semantics { heading() })
            }
            toolRows(pinned)
        }
        if(pinned.isNotEmpty() && others.isNotEmpty()) item(key = "tools-divider") {
            HorizontalDivider(Modifier.fillMaxWidth().padding(top = 12.dp, bottom = 8.dp),
                thickness = 3.dp, color = MaterialTheme.colorScheme.outline)
            Text(stringResource(R.string.app_other_tools), style = MaterialTheme.typography.labelMedium,
                modifier = Modifier.padding(start = 20.dp, bottom = 4.dp).semantics { heading() })
        }
        toolRows(others)
        item {
            Spacer(Modifier.height(12.dp))
            if(matching.isEmpty()) Text(stringResource(R.string.app_no_tool), modifier = Modifier.padding(horizontal = 20.dp),
                color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.bodySmall)
            Spacer(Modifier.height(16.dp))
        }
    }
}
