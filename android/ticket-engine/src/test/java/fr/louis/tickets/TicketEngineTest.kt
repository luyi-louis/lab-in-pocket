package fr.louis.tickets

import fr.louis.tickets.core.*
import fr.louis.tickets.storage.*
import org.junit.Assert.*
import org.junit.Test
import java.io.File
import java.util.UUID
import java.util.Locale
import java.util.zip.ZipEntry
import java.util.zip.ZipFile
import java.util.zip.ZipOutputStream

/** Behavioral migration and archive checks; fixtures are synthetic and remain in ignored build output. */
class TicketEngineTest {
    private val first = TicketEvent("event-1", "2026-01-01T00:00:00Z", "Test", "open", "Demande initiale")
    private val ticket = Ticket("../identifiant historique\\é", "Titre conservé", "Texte initial", "Ancien outil", "2026-01-01", "bug", "high", listOf(first))
    private val png = byteArrayOf(0x89.toByte(), 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3)
    private fun folder() = File("build/test-fixtures/tickets-${UUID.randomUUID()}").apply { mkdirs() }
    private fun repo() = TicketRepository(folder(), "labtools", "Test")
    private fun fails(action: () -> Unit) {
        try { action(); fail("L’action devait être refusée") } catch (_: Exception) { }
    }
    private fun legacy(t: Ticket = ticket) = TicketJson.encode(listOf(t), "labtools", legacy = true)
    private fun pending(folder: File, bytes: ByteArray = png) = File(folder, "pending-${UUID.randomUUID()}.png").apply { writeBytes(bytes) }
    private fun populated(): TicketRepository = repo().apply { save(listOf(ticket)); addImages(ticket.id, listOf(pending(folder))) }
    private fun archive(repository: TicketRepository) = File(folder(), "tickets.zip").also(repository::export)

    @Test fun legacyUnknownMetadataAndAllEventsSurviveMigration() {
        val t = ticket.copy(extra = mapOf("extension" to listOf("à garder", 2L)),
            events = listOf(first.copy(extra = mapOf("external" to mapOf("unchanged" to true)))))
        val decoded = TicketJson.decode(legacy(t), "labtools")
        assertEquals(listOf(t), decoded)
        assertEquals(decoded, TicketJson.decode(TicketJson.encode(decoded, "labtools"), "labtools"))
    }
    @Test fun legacyFileRemainsByteIdenticalInBackup() {
        val repository = repo(); val original = legacy().toByteArray()
        repository.file.writeBytes(original)
        repository.setTool(ticket.id, "Nouvel outil")
        val changed = repository.load().single()
        assertEquals(ticket.origin, changed.origin); assertEquals(ticket.title, changed.title)
        assertEquals(first, changed.events.first()); assertEquals("Nouvel outil", changed.currentOrigin)
        assertEquals("open", changed.status)
        assertTrue(repository.folder.listFiles()!!.filter { it.name.startsWith("history-before-") }.any { it.readBytes().contentEquals(original) })
    }
    @Test fun newTicketNeedsNoSubjectAndDoesNotSplitUnicode() {
        val request = "🔬".repeat(170) + "\nDétail"
        val t = newTicket(request, "Général", "suggestion", "medium")
        assertEquals(request, t.request); assertEquals("🔬".repeat(160), t.title)
        assertTrue(t.id.matches(Regex("\\d{8}-sug-medium-android-[${TicketIds.ALPHABET}]{4}")))
    }
    @Test fun deviceLanguageDoesNotChangeInterchangeIdentifiersOrFilenames() {
        val old=Locale.getDefault()
        try {
            Locale.setDefault(Locale.forLanguageTag("ar-EG"))
            val t=newTicket("Texte", "Général", "bug", "high")
            assertTrue(t.id.matches(Regex("[0-9]{8}-bug-high-android-[${TicketIds.ALPHABET}]{4}")))
            assertTrue(TicketImages.metadata(0,png).name.startsWith("01-"))
        } finally { Locale.setDefault(old) }
    }
    @Test fun concurrentRepliesAndImagesMergeIdempotently() {
        val a = first.copy(id = "a", date = "2026-01-02", message = "Réponse", status = "review")
        val b = first.copy(id = "b", date = "2026-01-03", message = "Image", action = "images", images = listOf(TicketImages.metadata(0, png)))
        val merged = mergeTickets(listOf(ticket.copy(events = listOf(first, a))), listOf(ticket.copy(events = listOf(first, b))))
        assertEquals(listOf(first, a, b), merged.single().events)
        assertEquals(merged, mergeTickets(merged, merged))
    }
    @Test fun originalOrEventConflictsAreRejected() {
        fails { mergeTickets(listOf(ticket), listOf(ticket.copy(title = "Titre réécrit"))) }
        fails { mergeTickets(listOf(ticket), listOf(ticket.copy(events = listOf(first.copy(message = "Réécrit"))))) }
    }
    @Test fun saveCannotRemoveOrRewriteExistingHistory() {
        val repository = repo(); repository.save(listOf(ticket)); val original = repository.file.readBytes()
        fails { repository.save(emptyList()) }
        fails { repository.save(listOf(ticket.copy(request = "Réécriture"))) }
        fails { repository.save(listOf(ticket.copy(events = listOf(first.copy(message = "Réécriture"))))) }
        assertArrayEquals(original, repository.file.readBytes())
    }
    @Test fun wrongApplicationAndMalformedExtensionEventsAreRejected() {
        fails { TicketJson.decode(legacy(), "another-app") }
        fails { TicketJson.decode(TicketJson.encode(listOf(ticket), "another-app"), "labtools") }
        fails { TicketJson.decode(legacy().replace("\"message\":", "\"action\": 1, \"message\":"), "labtools") }
        fails { TicketJson.decode(legacy().replace("\"id\":", "\"id\":\"duplicate\",\"id\":"), "labtools") }
    }
    @Test fun incompleteUnicodeInvalidUtf8AndUnknownImageMetadataAreRejected() {
        fails { TicketJson.decode(legacy().replace("Texte initial", "\\ud800"), "labtools") }
        fails { TicketFiles.utf8(byteArrayOf(0xff.toByte())) }
        val source=populated().load()
        fails { TicketJson.decode(TicketJson.encode(source,"labtools").replace("\"sha256\":", "\"unexpected\":true,\"sha256\":"),"labtools") }
    }
    @Test fun explicitEmptyImageListIsPreservedAndNeverSilentlyNormalized() {
        val explicit=ticket.copy(events=listOf(first.copy(emptyImagesPresent=true)))
        assertEquals(listOf(explicit),TicketJson.decode(TicketJson.encode(listOf(explicit),"labtools"),"labtools"))
        fails { mergeTickets(listOf(ticket),listOf(explicit)) }
    }
    @Test fun legacyExportNeverDropsImageEvents() {
        val populated = populated().load()
        fails { TicketJson.encode(populated, "labtools", legacy = true) }
        assertEquals(populated, TicketJson.decode(TicketJson.encode(populated, "labtools"), "labtools"))
    }
    @Test fun jsonMissingImagesIsRejectedWithoutChangingHistory() {
        val incoming = populated(); val destination = repo(); destination.save(listOf(ticket))
        val held = destination.file.readBytes(); val json = File(folder(), "incoming.json").apply { writeText(TicketJson.encode(incoming.load(), "labtools")) }
        fails { destination.importFile(json) }
        assertArrayEquals(held, destination.file.readBytes())
    }
    @Test fun zipRoundTripImportsExactImagesAndCanBeRepeated() {
        val source = populated(); source.setTool(ticket.id, "Puissance")
        val zip = archive(source); val destination = repo()
        // A real Kotlin-produced fixture for the independent Python consumer, no application data.
        File("build/interoperability/kotlin-tickets.zip").apply { parentFile?.mkdirs(); writeBytes(zip.readBytes()) }
        val imported = destination.importFile(zip)
        assertEquals(source.load(), imported); assertEquals(imported, destination.importFile(zip))
        val image = imported.single().images.single()
        assertArrayEquals(png, destination.imageFile(ticket.id, image).readBytes())
        assertTrue(destination.imageFile(ticket.id, image).canonicalPath.startsWith(destination.folder.canonicalPath + File.separator))
        assertEquals(64, TicketImages.relativePath(ticket.id, image).split('/')[1].length)
    }
    @Test fun jsonCanMergeWhenAllImagesAreAlreadyAvailable() {
        val source = populated(); val destination = repo(); destination.importFile(archive(source))
        source.respond(ticket.id, "Contrôlé", "review")
        val json = File(folder(), "incoming.json").apply { writeText(TicketJson.encode(source.load(), "labtools")) }
        assertEquals(source.load(), destination.importFile(json))
    }
    @Test fun absentPendingImageAndThirteenthImageNeverModifyTheHistory() {
        val repository = repo(); repository.save(listOf(ticket)); val original = repository.file.readBytes()
        fails { repository.addImages(ticket.id, listOf(File(repository.folder, "missing.png"))) }
        fails { repository.addImages(ticket.id, (1..13).map { pending(repository.folder) }) }
        assertArrayEquals(original, repository.file.readBytes())
    }
    @Test fun signaturesSizeAndHashAreChecked() {
        fails { TicketImages.metadata(0, "not an image".toByteArray()) }
        fails { TicketImages.metadata(0, ByteArray(TicketImages.MAX_SIZE + 1)) }
        val image = TicketImages.metadata(0, png)
        fails { TicketImages.verify(image, png + 7) }
        fails { TicketImages.validate(image.copy(type = "image/jpeg")) }
        fails { TicketImages.validate(image.copy(name = "../" + image.name)) }
        fails { TicketImages.validate(image.copy(sha256 = "0".repeat(64))) }
    }
    @Test fun corruptExistingImagePreventsMergeBeforeHistoryChanges() {
        val source = populated(); val destination = repo(); destination.importFile(archive(source))
        val old = destination.file.readBytes(); val image = source.load().single().images.single()
        destination.imageFile(ticket.id, image).appendText("corrupt")
        fails { destination.importFile(archive(source)) }
        assertArrayEquals(old, destination.file.readBytes())
    }
    private fun rewritten(zip: File, map: (String, ByteArray) -> Pair<String, ByteArray>?): File {
        val out = File(folder(), "changed.zip")
        ZipOutputStream(out.outputStream()).use { target -> ZipFile(zip).use { source ->
            source.entries().asSequence().forEach { entry ->
                map(entry.name, source.getInputStream(entry).use { it.readBytes() })?.let { (name, bytes) ->
                    target.putNextEntry(ZipEntry(name)); target.write(bytes); target.closeEntry()
                }
            }
        } }
        return out
    }
    @Test fun traversalMissingAndChangedMembersAreRejectedBeforeAnyWrite() {
        val zip = archive(populated()); val destination = repo(); destination.save(listOf(ticket)); val held = destination.file.readBytes()
        val bad = listOf(
            rewritten(zip) { name, bytes -> (if (name.startsWith("images/")) "../escape.png" else name) to bytes },
            rewritten(zip) { name, bytes -> if (name.startsWith("images/")) null else name to bytes },
            rewritten(zip) { name, bytes -> name to if (name.startsWith("images/")) bytes + 7 else bytes },
            rewritten(zip) { name, bytes -> (if (name.startsWith("images/")) "/absolute.png" else name) to bytes },
            rewritten(zip) { name, bytes -> (if (name.startsWith("images/")) "images\\escape.png" else name) to bytes },
        )
        bad.forEach { fails { destination.importFile(it) }; assertArrayEquals(held, destination.file.readBytes()) }
        assertFalse(File(destination.folder, "images").exists())
    }
    @Test fun symlinkAndDuplicateCentralEntriesAreRejected() {
        val repository=populated();repository.addImages(ticket.id,listOf(pending(repository.folder)))
        val zip = archive(repository); val original = zip.readBytes()
        val centres = (0 until original.size - 4).filter { original[it] == 0x50.toByte() && original[it+1] == 0x4b.toByte() && original[it+2] == 1.toByte() && original[it+3] == 2.toByte() }
        val linked = original.copyOf(); val at = centres.last()
        linked[at+40] = 0xff.toByte(); linked[at+41] = 0xa1.toByte()
        val bad = File(folder(), "symlink.zip").apply { writeBytes(linked) }
        fails { TicketArchive.check(bad, "labtools") }
        val duplicate = original.copyOf(); val a = centres[2]; val b = centres[3]
        // Equal-length names permit duplicating the central name without changing any offsets.
        val nameLength=(duplicate[a+28].toInt() and 255) + ((duplicate[a+29].toInt() and 255) shl 8)
        original.copyInto(duplicate,b+46,a+46,a+46+nameLength)
        val repeated = File(folder(), "duplicate.zip").apply { writeBytes(duplicate) }
        fails { TicketArchive.check(repeated, "labtools") }
    }
    @Test fun unreadableHistoryIsNeverReplaced() {
        val repository = repo(); repository.file.writeText("broken JSON")
        fails { repository.importFile(archive(populated())) }
        fails { repository.save(listOf(ticket)) }
        assertEquals("broken JSON", repository.file.readText())
    }
}
