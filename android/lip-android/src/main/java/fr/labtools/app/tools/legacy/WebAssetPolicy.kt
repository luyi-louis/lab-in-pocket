package fr.labtools.app.tools.legacy

import java.net.URI

/** Exact packaged-resource allowlist; no arbitrary local file or remote URL is resolved. */
class WebAssetPolicy(private val assets: Set<String>) {
    fun assetFor(url: String): String? = runCatching {
        val uri = URI(url)
        if (uri.scheme != "https" || uri.host != "labtools.invalid" || uri.port != -1 || uri.rawUserInfo != null) return null
        val path = uri.rawPath?.removePrefix("/") ?: return null
        path.takeIf { it in assets }
    }.getOrNull()
}
