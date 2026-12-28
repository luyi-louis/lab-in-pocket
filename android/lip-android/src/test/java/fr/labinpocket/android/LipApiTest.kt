package fr.labinpocket.android

import org.junit.Assert.*
import org.junit.Test

class LipApiTest {
    @Test fun metadataRemainsReadOnlyAcrossHosts() {
        assertThrows(UnsupportedOperationException::class.java) {
            @Suppress("UNCHECKED_CAST")
            (LipTools.catalogue as MutableList<LipToolDescriptor>).clear()
        }
        assertTrue(LipTools.catalogue.isNotEmpty())
    }

    @Test fun oldConverterIdentifiersResolveWithoutDuplicateEntries() {
        assertEquals("converter", LipTools.find("suite-power")?.id)
        assertEquals("converter", LipTools.find("suite-loss")?.id)
        assertEquals("converter", LipTools.find("suite-converter")?.id)
        assertEquals("converter", LipTools.find("power")?.id)
        assertEquals(LipTools.find("snell"), LipTools.find("suite-snell"))
        assertEquals("snell", LipTools.find("suite-snell")?.id)
        assertNull(LipTools.find("unknown-host-tool"))
        assertEquals(LipTools.catalogue.size, LipTools.catalogue.map { it.id }.distinct().size)
    }
}
