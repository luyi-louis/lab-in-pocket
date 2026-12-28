package fr.labtools.app

import fr.labtools.app.tools.legacy.WebAssetPolicy
import org.junit.Assert.*
import org.junit.Test

class WebAssetPolicyTest {
    private val policy = WebAssetPolicy(setOf("photonics/photonics_toolbox.html", "photonics/vendor/chart.umd.min.js"))
    @Test fun servesOnlyNamedPackagedResources() {
        assertEquals("photonics/photonics_toolbox.html", policy.assetFor("https://labtools.invalid/photonics/photonics_toolbox.html?tool=lens#ref1"))
        assertEquals("photonics/vendor/chart.umd.min.js", policy.assetFor("https://labtools.invalid/photonics/vendor/chart.umd.min.js"))
    }
    @Test fun blocksRemoteFilesAndTraversal() {
        listOf("file:///data/data/fr.labtools.app/files/private.csv", "content://private/data", "javascript:alert(1)",
            "https://example.org/photonics/photonics_toolbox.html", "http://labtools.invalid/photonics/photonics_toolbox.html",
            "https://labtools.invalid:443/photonics/photonics_toolbox.html", "https://user@labtools.invalid/photonics/photonics_toolbox.html",
            "https://labtools.invalid/photonics/../private/data", "https://labtools.invalid/photonics/%2e%2e/private/data",
            "https://labtools.invalid/photonics/unknown.js", "https://labtools.invalid/photonics/asset-manifest.json").forEach {
            assertNull(it, policy.assetFor(it))
        }
    }
}
