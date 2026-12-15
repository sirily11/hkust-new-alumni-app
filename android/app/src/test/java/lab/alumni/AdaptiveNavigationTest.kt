package lab.alumni

import androidx.compose.ui.unit.dp
import org.junit.Assert.*
import org.junit.Test

class AdaptiveNavigationTest {
    @Test fun compactAndShortWindowsKeepOnePane() {
        assertNull(paneWidths(412.dp, 915.dp))
        assertNull(paneWidths(639.dp, 840.dp))
        assertNull(paneWidths(900.dp, 420.dp))
    }

    @Test fun openFoldableReservesSpaceForContent() {
        assertEquals(PaneWidths(240.dp, 1.dp), paneWidths(674.dp, 841.dp))
        assertEquals(PaneWidths(320.dp, 1.dp), paneWidths(1200.dp, 900.dp))
    }

    @Test fun bookPostureKeepsBothPanesClearOfHinge() {
        assertEquals(PaneWidths(329.dp, 16.dp), paneWidths(674.dp, 841.dp, 337.dp, 337.dp))
        assertEquals(PaneWidths(392.dp, 40.dp), paneWidths(860.dp, 720.dp, 400.dp, 424.dp))
    }

    @Test fun nestedPreviewsSelectTheParentService() {
        assertEquals(8, activeSection(9))
        assertEquals(16, activeSection(17))
        assertEquals(26, activeSection(41))
        assertEquals(21, activeSection(24))
        assertEquals(13, activeSection(13))
    }
}
