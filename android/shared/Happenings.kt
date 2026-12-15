package lab.alumni

import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp

data class Happening(
    val title: String, val poster: String, val date: String, val weekday: String,
    val time: String, val venue: String, val host: String, val badge: String,
    val state: String, val description: String?, val target: Int?
) {
    val mine get() = state == "registered" || state == "waitlisted"

    fun updatingRegistration(registered: Boolean) =
        if (registered && target == 9) copy(state = "registered", badge = "Registered") else this
}

@Composable
private fun EventBadge(event: Happening) {
    val colors = MaterialTheme.colorScheme
    val tint = when (event.state) {
        "registered" -> Color(0xff24b378)
        "waitlisted" -> Color(0xffef9a21)
        "closed" -> colors.onSurfaceVariant
        else -> colors.primary
    }
    Text(event.badge, Modifier.background(tint.copy(alpha = 0.16f), CircleShape)
        .padding(horizontal = 10.dp, vertical = 4.dp), style = MaterialTheme.typography.labelMedium)
}

@Composable
private fun EventLabel(icon: ImageVector, label: String) {
    Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
        Icon(icon, null, Modifier.size(16.dp))
        Text(label, style = MaterialTheme.typography.bodyMedium)
    }
}

@Composable
private fun EventCard(event: Happening, open: () -> Unit) {
    val colors = MaterialTheme.colorScheme
    val type = MaterialTheme.typography
    val largeText = LocalDensity.current.fontScale > 1.4f
    Surface(onClick = open, shape = RoundedCornerShape(22.dp),
        color = colors.surfaceContainerLowest, border = BorderStroke(1.dp, colors.outlineVariant.copy(alpha = .55f))) {
        Row(Modifier.fillMaxWidth().padding(14.dp), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                Text(event.time, style = type.labelLarge, color = colors.onSurfaceVariant)
                Text(event.title, style = type.titleLarge, fontWeight = FontWeight.Bold)
                CompositionLocalProvider(LocalContentColor provides colors.onSurfaceVariant) {
                    EventLabel(Icons.Outlined.Group, event.host)
                    EventLabel(Icons.Outlined.Place, event.venue)
                }
                EventBadge(event)
                if (largeText) Poster(event)
            }
            if (!largeText) Poster(event)
        }
    }
}

@Composable
private fun Poster(event: Happening) {
    Artwork(event.poster, Modifier.size(102.dp).clip(RoundedCornerShape(14.dp)))
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun Happenings(screen: Screen, registered: Boolean, modifier: Modifier, go: (Int) -> Unit) {
    val haptics = LocalHapticFeedback.current
    var selected by rememberSaveable { mutableStateOf<String?>(null) }
    var category by rememberSaveable { mutableIntStateOf(0) }
    val colors = MaterialTheme.colorScheme
    Column(modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),
        horizontalAlignment = Alignment.CenterHorizontally) {
        Column(Modifier.widthIn(max = 640.dp).fillMaxWidth()) {
            SingleChoiceSegmentedButtonRow(Modifier.fillMaxWidth()) {
                val tabs = screen.tabs.orEmpty()
                tabs.forEachIndexed { i, label ->
                    SegmentedButton(selected = category == i, shape = SegmentedButtonDefaults.itemShape(i, tabs.size),
                        onClick = {
                            if (category != i) haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                            category = i
                        }) { Text(label) }
                }
            }
            screen.events.orEmpty().forEach { item ->
                val event = item.updatingRegistration(registered)
                if (category == 0 || event.mine) {
                    Row(Modifier.padding(top = 20.dp, bottom = 12.dp), verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Box(Modifier.size(8.dp).background(colors.outline, CircleShape))
                        Text(event.date, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                        Text(event.weekday, color = colors.onSurfaceVariant, style = MaterialTheme.typography.bodyMedium)
                    }
                    Box(Modifier.padding(start = 4.dp)) {
                        Box(Modifier.matchParentSize()) {
                            Box(Modifier.fillMaxHeight().width(1.dp).background(colors.outlineVariant))
                        }
                        Box(Modifier.padding(start = 12.dp)) {
                            EventCard(event) {
                                if (event.target != null) go(event.target)
                                else {
                                    haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                    selected = event.poster
                                }
                            }
                        }
                    }
                }
            }
        }
    }
    EventSheet(screen.events.orEmpty(), selected) { selected = null }
}

@Composable
internal fun UpcomingEvents(events: List<Happening>, registered: Boolean, go: (Int) -> Unit) {
    val type = MaterialTheme.typography
    val colors = MaterialTheme.colorScheme
    val haptics = LocalHapticFeedback.current
    var selected by rememberSaveable { mutableStateOf<String?>(null) }
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Row(Modifier.fillMaxWidth().clickable { go(8) }.heightIn(min = 48.dp),
            verticalAlignment = Alignment.CenterVertically) {
            Text("Upcoming events", Modifier.weight(1f), style = type.titleLarge)
            Icon(Icons.AutoMirrored.Filled.KeyboardArrowRight, null)
        }
        events.take(3).forEach { item ->
            val event = item.updatingRegistration(registered)
            Row(Modifier.fillMaxWidth().clickable {
                if (event.target != null) go(event.target)
                else {
                    haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                    selected = event.poster
                }
            }, horizontalArrangement = Arrangement.spacedBy(14.dp), verticalAlignment = Alignment.CenterVertically) {
                Artwork(event.poster, Modifier.size(82.dp).clip(RoundedCornerShape(14.dp)))
                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                    Text("${event.date} · ${event.time}", color = colors.primary, style = type.labelLarge)
                    Text(event.title, style = type.titleMedium)
                    EventBadge(event)
                }
            }
        }
    }
    EventSheet(events, selected) { selected = null }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun EventSheet(events: List<Happening>, selected: String?, dismiss: () -> Unit) {
    events.firstOrNull { it.poster == selected }?.let { event ->
        ModalBottomSheet(onDismissRequest = dismiss,
            sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)) {
            EventDetails(event, null, Modifier.fillMaxWidth())
        }
    }
}

@Composable
private fun EventInfo(icon: ImageVector, title: String, detail: String?) {
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
        Icon(icon, null, Modifier.background(MaterialTheme.colorScheme.surfaceContainer, RoundedCornerShape(11.dp))
            .padding(9.dp).size(21.dp), tint = MaterialTheme.colorScheme.onSurfaceVariant)
        Column {
            Text(title, style = MaterialTheme.typography.titleSmall)
            if (detail != null) Text(detail, style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}

@Composable
internal fun EventDetails(event: Happening, screen: Screen?, modifier: Modifier, wide: Boolean = false) {
    val colors = MaterialTheme.colorScheme
    val type = MaterialTheme.typography
    Column(modifier.background(Brush.verticalGradient(listOf(colors.primary.copy(alpha = .11f), Color.Transparent)))
        .verticalScroll(rememberScrollState()).padding(20.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Column(Modifier.widthIn(max = 580.dp).fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(14.dp)) {
            Artwork(event.poster, Modifier.align(Alignment.CenterHorizontally).widthIn(max = if (wide) 178.dp else 210.dp)
                .fillMaxWidth().aspectRatio(1f).clip(RoundedCornerShape(24.dp)))
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text(event.title, style = type.headlineMedium, fontWeight = FontWeight.Bold)
                Text("Hosted by ${event.host}", color = colors.onSurfaceVariant)
            }
            Column(Modifier.fillMaxWidth().background(colors.surfaceContainerLowest, RoundedCornerShape(20.dp))
                .padding(16.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
                if (screen == null) {
                    EventInfo(Icons.Outlined.Event, "${event.weekday}, ${event.date}", event.time)
                    EventInfo(Icons.Outlined.Place, event.venue, null)
                    EventBadge(event)
                } else {
                    val icons = listOf(Icons.Outlined.Event, Icons.Outlined.Place, Icons.Outlined.ConfirmationNumber)
                    icons.zip(screen.rows.orEmpty()).forEach { (icon, row) ->
                        if (icon == Icons.Outlined.ConfirmationNumber && event.mine)
                            EventInfo(Icons.Outlined.CheckCircle, event.badge, "1 alumni ticket")
                        else EventInfo(icon, row.label, row.detail)
                    }
                }
            }
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("About the event", style = type.titleMedium)
                Text(screen?.copy ?: event.description.orEmpty(), color = colors.onSurfaceVariant)
            }
        }
    }
}
