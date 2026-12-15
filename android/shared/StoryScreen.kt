package lab.alumni

import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.DirectionsRun
import androidx.compose.material.icons.automirrored.filled.Help
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

data class Entry(val label: String, val detail: String?, val image: String?, val target: Int?)
data class Screen(
    val id: Int, val title: String, val headline: String?, val copy: String?,
    val image: String?, val section: String?, val action: String?, val next: Int?,
    val over: Int?, val tabs: List<String>?, val rows: List<Entry>?, val grid: List<Entry>?
)

private val images = staticCompositionLocalOf<(String) -> ImageBitmap> { error("Missing image loader") }
private val icons = mapOf(
    3 to Icons.Default.Work, 5 to Icons.Default.Notifications, 7 to Icons.Default.WavingHand,
    8 to Icons.Default.Event, 9 to Icons.Default.EventAvailable, 12 to Icons.Default.CheckCircle,
    14 to Icons.Default.LocalLibrary, 16 to Icons.Default.Work, 17 to Icons.Default.Business,
    19 to Icons.AutoMirrored.Filled.DirectionsRun, 21 to Icons.Default.AccountCircle, 22 to Icons.Default.Edit,
    23 to Icons.Default.Notifications, 24 to Icons.Default.Lock, 26 to Icons.Default.Badge,
    27 to Icons.Default.LocalOffer, 30 to Icons.Default.SportsTennis, 32 to Icons.Default.Sports,
    33 to Icons.Default.PrivacyTip, 34 to Icons.Default.AddAPhoto, 35 to Icons.Default.Construction,
    36 to Icons.Default.CreditCard, 37 to Icons.Default.Favorite, 38 to Icons.AutoMirrored.Filled.Help,
    39 to Icons.Default.School, 40 to Icons.AutoMirrored.Filled.DirectionsRun, 43 to Icons.Default.Restaurant,
    44 to Icons.Default.LocalParking, 45 to Icons.Default.SportsTennis, 46 to Icons.Default.AccountBox,
    13 to Icons.Default.DirectionsBus
)

@Composable
private fun Artwork(name: String, modifier: Modifier, crop: Boolean = false) {
    val load = images.current
    Image(remember(name) { load(name) }, null, modifier, contentScale = if (crop) ContentScale.Crop else ContentScale.Fit)
}

@Composable
fun StoryScreen(
    id: Int, screens: List<Screen>, image: (String) -> ImageBitmap,
    go: (Int) -> Unit = {}, back: () -> Unit = {}, browse: () -> Unit = {}
) {
    val item = screens.first { it.id == id }
    val page = screens.first { it.id == (item.over ?: item.id) }
    CompositionLocalProvider(images provides image) {
        key(page.id) { Page(page, go, back, browse) }
        if (item.over != null) {
            AlertDialog(
                onDismissRequest = back,
                title = { Text(item.title) },
                icon = { Icon(icons[item.id] ?: Icons.Default.Info, null) },
                text = {
                    Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
                        if (item.image == "preview-code.png") {
                            Artwork(item.image, Modifier.size(190.dp).align(Alignment.CenterHorizontally))
                        }
                        Text(item.copy.orEmpty())
                    }
                },
                dismissButton = { TextButton(onClick = back) { Text("Close") } },
                confirmButton = { TextButton(onClick = { go(item.next ?: 6) }) { Text(item.action.orEmpty()) } }
            )
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun Page(s: Screen, go: (Int) -> Unit, back: () -> Unit, browse: () -> Unit) {
    val root = s.id in listOf(6, 20, 21, 26)
    val colors = MaterialTheme.colorScheme
    if (s.id == 1) {
        Surface(Modifier.fillMaxSize().clickable { go(3) }) {
            Column(verticalArrangement = Arrangement.spacedBy(24.dp, Alignment.CenterVertically),
                horizontalAlignment = Alignment.CenterHorizontally) {
                Artwork("logo-hkust.png", Modifier.height(124.dp))
                Text(s.title, style = MaterialTheme.typography.headlineLarge)
            }
        }
        return
    }
    Scaffold(
        topBar = {
            CenterAlignedTopAppBar(
                title = { Text(s.title, maxLines = 1) },
                navigationIcon = {
                    if (!root) IconButton(onClick = back) { Icon(Icons.AutoMirrored.Filled.ArrowBack, "Back") }
                },
                actions = { IconButton(onClick = browse) { Icon(Icons.Default.Apps, "Browse screens") } }
            )
        },
        bottomBar = {
            Column(if (!root && s.action != null) Modifier.navigationBarsPadding() else Modifier) {
                s.action?.let { label ->
                    Button(onClick = { s.next?.let(go) ?: back() },
                        Modifier.fillMaxWidth().padding(16.dp).height(54.dp)) { Text(label, fontSize = 16.sp) }
                }
                if (root) NavigationBar {
                    listOf(Triple(6,"Home",Icons.Default.Home), Triple(26,"eCard",Icons.Default.Badge),
                        Triple(20,"Alerts",Icons.Default.Notifications), Triple(21,"Me",Icons.Default.Person)).forEach { (id, name, icon) ->
                        NavigationBarItem(s.id == id, { go(id) }, icon = {
                            if (id == 20) BadgedBox(badge = { Badge { Text("2") } }) { Icon(icon, null) }
                            else Icon(icon, null)
                        }, label = { Text(name) })
                    }
                }
            }
        }
    ) { insets ->
        Column(Modifier.padding(insets).fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),
            Arrangement.spacedBy(18.dp)) {
            if (s.id == 6) {
                Featured(go)
                Text("Services", style = MaterialTheme.typography.titleLarge)
                Services(s.grid.orEmpty(), go)
                Text("For you", style = MaterialTheme.typography.titleLarge)
                ElevatedCard(onClick = { go(19) }) {
                    ListItem(headlineContent = { Text("Library & sports access") },
                        supportingContent = { Text("Explore alumni benefits") },
                        leadingContent = { Icon(Icons.Default.LocalLibrary, null) },
                        trailingContent = { Icon(Icons.Default.ChevronRight, null) },
                        colors = ListItemDefaults.colors(containerColor = Color.Transparent))
                }
                return@Column
            }
            if (s.id == 16) OutlinedTextField("", {}, label = { Text("Search jobs") },
                leadingIcon = { Icon(Icons.Default.Search, null) }, modifier = Modifier.fillMaxWidth(), shape = CircleShape)
            s.tabs?.let { tabs ->
                var category by remember { mutableIntStateOf(0) }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    tabs.forEachIndexed { i, label ->
                        FilterChip(selected = i == category, onClick = { category = i; if (label == "Coupons") go(42) },
                            label = { Text(label) })
                    }
                }
            }
            if (s.id == 26 || s.id == 41) {
                Card(onClick = { go(if (s.id == 26) 41 else 26) },
                    colors = CardDefaults.cardColors(containerColor = colors.primaryContainer), shape = MaterialTheme.shapes.extraLarge) {
                    Column(Modifier.fillMaxWidth().height(208.dp).padding(22.dp)) {
                        Icon(Icons.Default.School, null, Modifier.size(36.dp))
                        Text("HKUST Alumni", style = MaterialTheme.typography.titleMedium)
                        Spacer(Modifier.weight(1f))
                        Text("Chan Tai Man", style = MaterialTheme.typography.headlineMedium)
                        Text("Class of 2016  •  Full member")
                    }
                }
            }
            if (s.id in listOf(18, 37)) {
                Artwork(s.image!!, Modifier.fillMaxWidth().height(186.dp).clip(MaterialTheme.shapes.extraLarge), true)
            } else if (s.id in listOf(4, 26, 28)) {
                Artwork(s.image!!, Modifier.fillMaxWidth().height(if (s.id == 26) 200.dp else 100.dp))
            } else if (s.headline != null && icons[s.id] != null) {
                Surface(shape = CircleShape, color = colors.tertiaryContainer) {
                    Icon(icons.getValue(s.id), null, Modifier.padding(18.dp).size(if (s.id == 46) 88.dp else 36.dp))
                }
            }
            s.headline?.let { Text(it, style = MaterialTheme.typography.headlineMedium) }
            s.copy?.let { Text(it, color = colors.onSurfaceVariant) }
            if (s.id == 25) {
                (0..3).forEach { row ->
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceEvenly) {
                        (1..3).forEach { column ->
                            val key = row * 3 + column
                            FilledTonalButton({}, Modifier.size(78.dp), contentPadding = PaddingValues(0.dp)) {
                                Text(when (key) { 10 -> ""; 11 -> "0"; 12 -> "⌫"; else -> key.toString() }, fontSize = 26.sp)
                            }
                        }
                    }
                }
            }
            s.grid?.let { Services(it, go) }
            s.section?.let { Text(it, color = colors.primary, style = MaterialTheme.typography.titleMedium) }
            s.rows?.let { rows ->
                if (s.id in listOf(4, 10, 22, 36)) {
                    rows.forEach { field ->
                        OutlinedTextField(field.detail.orEmpty(), {}, label = { Text(field.label) },
                            readOnly = true, modifier = Modifier.fillMaxWidth())
                    }
                } else {
                    Column(Modifier.clip(MaterialTheme.shapes.large), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                        rows.forEach { entry ->
                            val target = entry.target
                            ListItem(
                                modifier = Modifier.clickable(enabled = target != null) { target?.let(go) },
                                headlineContent = { Text(entry.label) },
                                supportingContent = if (s.id == 23) null else {{ Text(entry.detail.orEmpty()) }},
                                leadingContent = if (target == null) null else {{ Icon(icons[target] ?: Icons.Default.Event, null) }},
                                trailingContent = when {
                                    s.id == 23 -> {{ Switch(entry.detail == "On", null) }}
                                    target != null -> {{ Icon(Icons.Default.ChevronRight, null) }}
                                    else -> null
                                },
                                colors = ListItemDefaults.colors(containerColor = colors.surfaceContainerLow)
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun Featured(go: (Int) -> Unit) {
    Card(onClick = { go(18) }, shape = MaterialTheme.shapes.extraLarge) {
        Box(Modifier.fillMaxWidth().height(206.dp)) {
            Artwork("news-1.jpg", Modifier.fillMaxSize(), true)
            Box(Modifier.fillMaxSize().background(Brush.verticalGradient(listOf(Color.Transparent, Color.Black.copy(alpha = .8f)))))
            Text("Prof. Nancy Ip receives UNESCO honor", Modifier.align(Alignment.BottomStart).padding(20.dp),
                color = Color.White, style = MaterialTheme.typography.headlineSmall)
        }
    }
}

@Composable
private fun Services(entries: List<Entry>, go: (Int) -> Unit) {
    val colors = MaterialTheme.colorScheme
    val sports = listOf(Icons.Default.SportsBasketball, Icons.Default.SportsTennis, Icons.Default.SportsTennis,
        Icons.Default.SportsHandball, Icons.Default.SportsSoccer, Icons.Default.SportsEsports, Icons.Default.MusicNote, Icons.Default.MeetingRoom)
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        entries.chunked(2).forEachIndexed { rowIndex, row ->
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                row.forEachIndexed { column, entry ->
                    val index = rowIndex * 2 + column
                    val target = entry.target!!
                    val color = listOf(colors.primaryContainer, colors.tertiaryContainer, colors.secondaryContainer)[index % 3]
                    FilledTonalButton(onClick = { go(target) }, modifier = Modifier.weight(1f).height(56.dp),
                        colors = ButtonDefaults.filledTonalButtonColors(containerColor = color, contentColor = contentColorFor(color)),
                        contentPadding = PaddingValues(horizontal = 8.dp), shape = MaterialTheme.shapes.large) {
                        if (target == 28) Artwork(entry.image!!, Modifier.size(34.dp))
                        else Icon(if (target == 31) sports[index] else icons[target] ?: Icons.Default.Star, null)
                        Spacer(Modifier.width(8.dp))
                        Text(entry.label, maxLines = 1)
                    }
                }
            }
        }
    }
}
