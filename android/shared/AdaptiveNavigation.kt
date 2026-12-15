package lab.alumni

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.Star
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.window.layout.FoldingFeature

internal data class PaneWidths(val navigation: Dp, val gutter: Dp)

// The 7.6-inch foldable is only 674 dp across when open. Reserve 400 dp
// for content on flat displays and follow the physical split in book posture.
internal fun paneWidths(width: Dp, height: Dp, foldStart: Dp? = null, foldEnd: Dp? = null): PaneWidths? {
    if (foldStart != null && foldEnd != null && foldStart >= 224.dp && width - foldEnd >= 320.dp) {
        return PaneWidths(foldStart - 8.dp, foldEnd - foldStart + 16.dp)
    }
    if (width < 640.dp || height < 480.dp) return null
    return PaneWidths((width * .34f).coerceIn(240.dp, 320.dp), 1.dp)
}

@Composable
internal fun AdaptiveNavigation(
    hinge: FoldingFeature?, section: Int, screens: List<Screen>, select: (Int) -> Unit,
    agent: AlumniAgent?, content: @Composable (Boolean) -> Unit
) {
    val colors = MaterialTheme.colorScheme
    val density = LocalDensity.current
    val rtl = LocalLayoutDirection.current == LayoutDirection.Rtl
    BoxWithConstraints(Modifier.fillMaxSize()) {
        val bounds = hinge?.bounds
        val vertical = hinge?.orientation == FoldingFeature.Orientation.VERTICAL
        val panes = with(density) {
            if (bounds != null && vertical) {
                val start = if (rtl) maxWidth - bounds.right.toDp() else bounds.left.toDp()
                paneWidths(maxWidth, maxHeight, start, start + bounds.width().toDp())
            } else paneWidths(maxWidth, maxHeight)
        }
        // Tabletop posture keeps the reading pane above the fold and controls below it.
        if (bounds != null && !vertical && with(density) {
                bounds.top.toDp() >= 300.dp && maxHeight - bounds.bottom.toDp() >= 200.dp
            }) {
            Column {
                Box(Modifier.height(with(density) { bounds.top.toDp() })) { content(true) }
                Spacer(Modifier.height(with(density) { bounds.height().toDp() }))
                Directory(section, screens, select, agent, Modifier.fillMaxSize().navigationBarsPadding())
            }
        } else {
            Row(Modifier.fillMaxSize()) {
                if (panes != null) {
                    Directory(section, screens, select, agent, Modifier.width(panes.navigation)
                        .fillMaxHeight().safeDrawingPadding())
                    VerticalDivider(thickness = panes.gutter, color = colors.surfaceContainer)
                }
                Box(Modifier.weight(1f)) { content(panes != null) }
            }
        }
    }
}

internal fun activeSection(id: Int) = when (id) {
    in 9..12, 40 -> 8
    17 -> 16
    28, 42 -> 27
    31, 32 -> 30
    41 -> 26
    in 22..25 -> 21
    18, 19 -> 6
    else -> id
}

@Composable
private fun Directory(section: Int, screens: List<Screen>, select: (Int) -> Unit,
                      agent: AlumniAgent?, modifier: Modifier) {
    val current = activeSection(section)
    val colors = MaterialTheme.colorScheme
    Surface(color = colors.surfaceContainerLow) {
        Column(modifier.verticalScroll(rememberScrollState()).padding(horizontal = 12.dp, vertical = 8.dp)) {
            Row(Modifier.fillMaxWidth().heightIn(min = 58.dp).padding(start = 16.dp),
                verticalAlignment = Alignment.CenterVertically) {
                Text("Alumni", Modifier.weight(1f), style = MaterialTheme.typography.headlineSmall)
                if (agent != null && agent.state != NanoState.Unsupported) {
                    AskAlumniButton(agent, screens, select)
                }
            }
            AppTab.entries.forEach { tab ->
                NavigationDrawerItem(modifier = Modifier.height(48.dp), label = { Text(tab.name) }, icon = { Icon(tab.icon, null) },
                    selected = current == tab.id, onClick = { select(tab.id) })
            }
            NavigationDrawerItem(modifier = Modifier.height(48.dp), label = { Text("Notifications") }, icon = { Icon(Icons.Default.Notifications, null) },
                badge = { Badge { Text("2") } }, selected = current == 20, onClick = { select(20) })
            HorizontalDivider(Modifier.padding(horizontal = 16.dp, vertical = 8.dp))
            Text("Services", Modifier.padding(horizontal = 16.dp, vertical = 8.dp),
                color = colors.onSurfaceVariant, style = MaterialTheme.typography.titleSmall)
            screens.first { it.id == AppTab.Home.id }.grid.orEmpty().forEach { entry ->
                val id = entry.target ?: return@forEach
                NavigationDrawerItem(modifier = Modifier.height(48.dp), label = { Text(entry.label) },
                    icon = { Icon(icons[id] ?: Icons.Default.Star, null) },
                    selected = current == id, onClick = { select(id) })
            }
        }
    }
}
