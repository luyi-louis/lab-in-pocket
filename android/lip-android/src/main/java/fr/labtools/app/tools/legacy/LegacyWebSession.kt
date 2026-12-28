package fr.labtools.app.tools.legacy

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.view.View
import android.view.ViewGroup
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.platform.LocalContext
import fr.labinpocket.android.BuildConfig
import org.json.JSONObject
import java.io.ByteArrayInputStream

internal val LocalLegacyWebSession = staticCompositionLocalOf<LegacyWebSession?> { null }

@Composable
internal fun rememberLegacyWebSession(): LegacyWebSession {
    val context = LocalContext.current
    val session = remember(context) { LegacyWebSession() }
    DisposableEffect(session) { onDispose { session.close() } }
    return session
}

/** At most two documents per navigation host, created on their first visit. */
internal class LegacyWebSession {
    private val documents = mutableMapOf<String, LegacyDocument>()

    fun attach(host: FrameLayout, file: String): LegacyDocument {
        if (documents[file]?.preparationFailed == true) documents.remove(file)?.close()
        val page = documents.getOrPut(file) { LegacyDocument(host.context, file) }
        // Compose can release the previous mount after constructing its replacement.
        (page.parent as? ViewGroup)?.removeView(page)
        host.addView(page, ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
        page.onResume()
        return page
    }

    fun detach(host: FrameLayout) {
        val page = host.getChildAt(0) as? LegacyDocument ?: return
        page.clearFocus()
        host.removeView(page)
        page.onPause()
    }

    fun close() {
        documents.values.forEach { it.close() }
        documents.clear()
    }
}

/** How a page is shown. [language] is exactly "fr" or "en" (see pageLanguage): the page reads
 * it once, from its `lang` URL parameter, and cannot change language while it is loaded. */
internal data class ToolPresentation(
    val tool: String, val dark: Boolean, val background: Int, val fontScale: Float, val language: String,
)

/** The URL parameters a page is loaded with, in this order. Pure, so a JVM test pins them. */
internal fun pageQuery(presentation: ToolPresentation): List<Pair<String, String>> = listOf(
    "tool" to presentation.tool,
    "theme" to if (presentation.dark) "dark" else "light",
    "textScale" to presentation.fontScale.toString(),
    "lang" to presentation.language,
)

/** A page is loaded on its first presentation, and loaded AGAIN when the language changes:
 * the page knows no way to change language in place, so what was typed in it is lost then —
 * accepted with the language switch of 22 November. Every other change is applied in place. */
internal fun needsLoad(previous: ToolPresentation?, next: ToolPresentation): Boolean =
    previous == null || previous.language != next.language

@SuppressLint("SetJavaScriptEnabled") // Only packaged, allowlisted code; no JavaScript-to-native interface.
internal class LegacyDocument(context: Context, private val file: String) : WebView(context) {
    var preparationFailed by mutableStateOf(false)
        private set
    private var requested: ToolPresentation? = null
    private var loaded = false
    private var closed = false

    init {
        // A catalogue visit retains the DOM in memory. AndroidView hierarchy snapshots omit it.
        isSaveEnabled = false
        isSaveFromParentEnabled = false
        importantForAutofill = View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS
        alpha = 0f
        settings.apply {
            javaScriptEnabled = true
            blockNetworkLoads = true
            allowFileAccess = false
            allowContentAccess = false
            domStorageEnabled = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            setSupportMultipleWindows(false)
            javaScriptCanOpenWindowsAutomatically = false
            setSupportZoom(true)
            builtInZoomControls = true
            displayZoomControls = false
            useWideViewPort = true
            loadWithOverviewMode = true
        }
        if (BuildConfig.DEBUG) WebView.setWebContentsDebuggingEnabled(true)
        val manifest = context.assets.open("photonics/asset-manifest.json").bufferedReader().use { JSONObject(it.readText()) }
        val policy = WebAssetPolicy(manifest.keys().asSequence().map { "photonics/$it" }.toSet())
        webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse {
                val path = if (request.method == "GET") policy.assetFor(request.url.toString()) else null
                if (path == null) {
                    return WebResourceResponse("text/plain", "UTF-8", 403, "Forbidden", emptyMap(), ByteArrayInputStream(ByteArray(0)))
                }
                val mime = when {
                    path.endsWith(".html") -> "text/html"
                    path.endsWith(".js") -> "application/javascript"
                    path.endsWith(".woff2") -> "font/woff2"
                    else -> "text/plain"
                }
                return WebResourceResponse(mime, "UTF-8", context.assets.open(path))
            }

            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                if (policy.assetFor(request.url.toString()) == "photonics/$file") return false
                if (request.isForMainFrame && request.hasGesture() && request.url.scheme == "https" &&
                    request.url.host in setOf("doi.org", "orcid.org")) {
                    runCatching { context.startActivity(Intent(Intent.ACTION_VIEW, request.url)) }
                }
                return true
            }

            override fun onPageFinished(view: WebView, url: String) {
                if (closed) return
                // A load abandoned for a newer one in another language may still report its
                // end; it is not the page requested. A URL the page rewrote without its
                // parameters is taken as it is.
                val lang = runCatching { Uri.parse(url).getQueryParameter("lang") }.getOrNull()
                if (lang != null && lang != requested?.language) return
                loaded = true
                requested?.let(::applyPresentation)
            }
        }
    }

    fun present(next: ToolPresentation) {
        val previous = requested
        if (previous == next) return
        requested = next
        if (previous?.tool != next.tool || previous?.language != next.language) alpha = 0f
        setBackgroundColor(next.background)
        settings.textZoom = (next.fontScale * 100).toInt()
        if (needsLoad(previous, next)) {
            loaded = false
            preparationFailed = false
            val url = Uri.parse("https://labtools.invalid/photonics/$file").buildUpon()
            pageQuery(next).forEach { (name, value) -> url.appendQueryParameter(name, value) }
            loadUrl(url.build().toString())
        } else if (loaded) applyPresentation(next)
    }

    private fun applyPresentation(next: ToolPresentation) {
        val theme = if (next.dark) "dark" else "light"
        // Queued page-finished or evaluate callbacks can outlive a very short visit.
        evaluateJavascript("""
            (() => {
              if (!document.documentElement.classList.contains('labtools-ready')) return false;
              document.documentElement.style.setProperty('--text-scale', ${next.fontScale});
              if (document.documentElement.dataset.theme !== '$theme') labtoolsApplyTheme('$theme');
              return labtoolsPresentTool(${JSONObject.quote(next.tool)});
            })()
        """.trimIndent()) { ready ->
            if (!closed && requested === next) {
                preparationFailed = ready != "true"
                if (!preparationFailed && alpha == 0f) {
                    postVisualStateCallback(0L, object : WebView.VisualStateCallback() {
                        override fun onComplete(requestId: Long) {
                            if (!closed && requested === next) alpha = 1f
                        }
                    })
                }
            }
        }
    }

    fun close() {
        closed = true
        (parent as? ViewGroup)?.removeView(this)
        stopLoading()
        destroy()
    }
}
