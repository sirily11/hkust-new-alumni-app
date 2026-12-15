package lab.alumni

import com.google.mlkit.genai.common.FeatureStatus
import org.junit.Assert.*
import org.junit.Test

class AlumniAgentTest {
    @Test fun statusRecognizesOnlySupportedStates() {
        assertEquals(NanoState.Unsupported, nanoState(FeatureStatus.UNAVAILABLE))
        assertEquals(NanoState.Unsupported, nanoState(-100))
        assertEquals(NanoState.Downloadable, nanoState(FeatureStatus.DOWNLOADABLE))
        assertEquals(NanoState.Downloading, nanoState(FeatureStatus.DOWNLOADING))
        assertEquals(NanoState.Ready, nanoState(FeatureStatus.AVAILABLE))
    }

    @Test fun noClientMeansNoButtonUnlessExplicitlyPreviewing() {
        assertEquals(NanoState.Unsupported, AlumniAgent(null, null).state)
        assertEquals(NanoState.Unsupported, AlumniAgent(null, "unknown").state)
        assertEquals(NanoState.Ready, AlumniAgent(null, "home").state)
        assertEquals(NanoState.Downloadable, AlumniAgent(null, "download").state)
    }

    @Test fun responseOnlyLinksKnownDestinations() {
        assertEquals(9, parseReply("Event: Mixer").topic?.page)
        assertEquals(13, parseReply("BUS: 11M").topic?.page)
        assertEquals(30, parseReply("Booking: 6:30").topic?.page)
        assertEquals("6:30", parseReply("Booking: 6:30").text)
        assertNull(parseReply("NONE: No results").topic)
        assertNull(parseReply("Wallet: Open").topic)
        assertNull(parseReply("No result").topic)
    }

    @Test fun emptyAnswerIsAnError() {
        assertThrows(IllegalArgumentException::class.java) { parseReply("Event:  ") }
        assertThrows(IllegalArgumentException::class.java) { parseReply("  ") }
    }

    @Test fun promptUsesOnlyRelevantRowsAndPreviousExchange() {
        fun screen(id: Int, row: String) = Screen(id, "Page", null, null, null, null, null, null,
            null, null, listOf(Entry(row, "detail", null, null)), null)
        val prompt = alumniPrompt(listOf(screen(13, "11M"), screen(21, "private profile")),
            "When?", "Hang Hau")
        assertTrue(prompt.contains("11M detail"))
        assertTrue(prompt.contains("Hang Hau"))
        assertTrue(prompt.endsWith("When?"))
        assertFalse(prompt.contains("private profile"))
    }
}
