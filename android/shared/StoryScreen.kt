package lab.alumni

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.*
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import kotlinx.coroutines.launch
import kotlinx.coroutines.flow.drop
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
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

data class Entry(val label: String, val detail: String?, val image: String?, val target: Int?)
data class Screen(
    val id: Int, val title: String, val headline: String?, val copy: String?,
    val image: String?, val section: String?, val action: String?, val next: Int?,
    val over: Int?, val tabs: List<String>?, val rows: List<Entry>?, val grid: List<Entry>?,
    val events: List<Happening>? = null
)

internal enum class AppTab(val id: Int, val icon: androidx.compose.ui.graphics.vector.ImageVector) {
    Home(6, Icons.Default.Home),
    Ecards(26, Icons.Default.Badge),
    Me(21, Icons.Default.Person)
}

private val images = staticCompositionLocalOf<(String) -> ImageBitmap> { error("Missing image loader") }
internal val icons = mapOf(
    5 to Icons.Default.Notifications, 7 to Icons.Default.WavingHand,
    8 to Icons.Default.Event, 9 to Icons.Default.EventAvailable, 12 to Icons.Default.CheckCircle,
    14 to Icons.Default.LocalLibrary, 16 to Icons.Default.Work, 17 to Icons.Default.Business,
    19 to Icons.AutoMirrored.Filled.DirectionsRun, 21 to Icons.Default.AccountCircle, 22 to Icons.Default.Edit,
    23 to Icons.Default.Notifications, 24 to Icons.Default.Lock, 26 to Icons.Default.Badge,
    27 to Icons.Default.LocalOffer, 30 to Icons.Default.SportsTennis, 32 to Icons.Default.Sports,
    33 to Icons.Default.PrivacyTip, 34 to Icons.Default.AddAPhoto,
    36 to Icons.Default.CreditCard, 37 to Icons.Default.Favorite, 38 to Icons.AutoMirrored.Filled.Help,
    39 to Icons.Default.School, 40 to Icons.AutoMirrored.Filled.DirectionsRun, 43 to Icons.Default.Restaurant,
    44 to Icons.Default.LocalParking, 45 to Icons.Default.SportsTennis, 46 to Icons.Default.AccountBox,
    13 to Icons.Default.DirectionsBus, 61 to Icons.Default.Map
)

@Composable
internal fun Artwork(name: String, modifier: Modifier, crop: Boolean = false, alignment: Alignment = Alignment.Center) {
    val load = images.current
    Image(remember(name) { load(name) }, null, modifier, alignment = alignment, contentScale = if (crop) ContentScale.Crop else ContentScale.Fit)
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun StoryScreen(
    id: Int, screens: List<Screen>, image: (String) -> ImageBitmap,
    go: (Int) -> Unit = {}, back: () -> Unit = {}, browse: () -> Unit = {}, previewSlide: Int = 1,
    mixerRegistered: Boolean = false, hinge: androidx.window.layout.FoldingFeature? = null,
    section: Int = id, select: (Int) -> Unit = go, themeSetting: @Composable () -> Unit = {}
) {
    val item = screens.first { it.id == id }
    val page = screens.first { it.id == (item.over ?: item.id) }
    CompositionLocalProvider(images provides image) {
        if (page.id == 35) {
            Maintenance(page)
            return@CompositionLocalProvider
        }
        // Keep the tour in the edge-to-edge activity so system bars inset the controls only once.
        if (item.id != 3) {
            val agent = if (page.id >= 6) rememberAlumniAgent() else null
            if (page.id < 6) {
                Page(page, go, back, browse, screens, mixerRegistered, null, false, themeSetting)
            } else {
                AdaptiveNavigation(hinge, section, screens, select, agent) { wide ->
                    key(page.id) {
                        Page(page, go, back, browse, screens, mixerRegistered, agent, wide, themeSetting)
                    }
                }
            }
        }
        AnimatedVisibility(
            visible = item.id == 3,
            enter = slideInVertically { it },
            exit = slideOutVertically { it }
        ) {
            val tour = screens.first { it.id == 3 }
            Surface(Modifier.fillMaxSize()) {
                Box(Modifier.safeDrawingPadding(), contentAlignment = Alignment.Center) {
                    WelcomeTour(tour.rows.orEmpty(), previewSlide) { go(tour.next ?: 6) }
                }
            }
        }
        if (item.id == 3) return@CompositionLocalProvider
        if (item.id == 2) {
            val sheet = rememberModalBottomSheetState(
                skipPartiallyExpanded = true,
                confirmValueChange = { it != SheetValue.Hidden }
            )
            ModalBottomSheet(
                onDismissRequest = {}, sheetState = sheet, dragHandle = null,
                properties = ModalBottomSheetProperties(shouldDismissOnBackPress = false)
            ) {
                UpdateSheet(item) { go(item.next ?: 6) }
            }
        } else if (item.id == 7) {
            ModalBottomSheet(onDismissRequest = back, dragHandle = null,
                sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)) {
                Column(Modifier.fillMaxWidth().fillMaxHeight(.5f).navigationBarsPadding()
                    .verticalScroll(rememberScrollState()).padding(horizontal = 24.dp),
                    horizontalAlignment = Alignment.CenterHorizontally) {
                    BottomSheetDefaults.DragHandle()
                    Spacer(Modifier.weight(1f))
                    Icon(Icons.Default.WavingHand, null, Modifier.background(MaterialTheme.colorScheme.primaryContainer,
                        CircleShape).padding(18.dp).size(40.dp), tint = MaterialTheme.colorScheme.onPrimaryContainer)
                    Text(item.title, Modifier.padding(top = 20.dp), style = MaterialTheme.typography.headlineSmall,
                        textAlign = TextAlign.Center)
                    Text(item.copy.orEmpty(), Modifier.padding(vertical = 14.dp), textAlign = TextAlign.Center,
                        color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Spacer(Modifier.weight(1f))
                    Button({ go(item.next ?: 6) }, Modifier.fillMaxWidth().heightIn(min = 52.dp)) {
                        Text(item.action.orEmpty())
                    }
                    TextButton(back, Modifier.padding(bottom = 8.dp)) { Text("Close") }
                }
            }
        } else if (item.over != null) {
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

@Composable
private fun UpdateSheet(item: Screen, update: () -> Unit) {
    val colors = MaterialTheme.colorScheme
    val type = MaterialTheme.typography
    Column(Modifier.fillMaxSize().padding(horizontal = 28.dp).padding(bottom = 20.dp),
        horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(24.dp)) {
        Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(vertical = 24.dp),
            horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(14.dp, Alignment.CenterVertically)) {
            Icon(Icons.Default.ArrowCircleUp, null, Modifier.padding(bottom = 8.dp)
                .background(colors.primary.copy(alpha = 0.05f), CircleShape).padding(10.dp)
                .background(colors.primary.copy(alpha = 0.1f), CircleShape).padding(10.dp)
                .size(88.dp), tint = colors.primary)
            Text(item.title, style = type.headlineLarge, textAlign = TextAlign.Center)
            Text(item.copy.orEmpty(), modifier = Modifier.widthIn(max = 330.dp), color = colors.onSurfaceVariant, textAlign = TextAlign.Center)
            Column(Modifier.fillMaxWidth().padding(top = 28.dp), verticalArrangement = Arrangement.spacedBy(24.dp)) {
                Text(item.section.orEmpty(), style = type.titleLarge)
                item.rows.orEmpty().forEach { note ->
                    val icon = when (note.label) {
                        "Alumni eCard" -> Icons.Default.AccountBalanceWallet
                        "Welcome tour" -> Icons.Default.AutoAwesome
                        "Job Board" -> Icons.Default.Work
                        else -> Icons.Default.CheckCircle
                    }
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                        Icon(icon, null, Modifier.size(46.dp)
                            .background(colors.primary.copy(alpha = 0.09f), RoundedCornerShape(14.dp))
                            .padding(11.dp), tint = colors.primary)
                        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                            Text(note.label, style = type.titleMedium)
                            Text(note.detail.orEmpty(), style = type.bodyMedium, color = colors.onSurfaceVariant)
                        }
                    }
                }
            }
        }
        Button(onClick = update, modifier = Modifier.fillMaxWidth().heightIn(min = 54.dp)) {
            Text(item.action.orEmpty(), style = type.titleMedium)
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun Page(s: Screen, go: (Int) -> Unit, back: () -> Unit, browse: () -> Unit,
                 screens: List<Screen>, mixerRegistered: Boolean, agent: AlumniAgent?, wide: Boolean,
                 themeSetting: @Composable () -> Unit) {
    val events = screens.firstOrNull { it.id == 8 }?.events.orEmpty()
    val root = AppTab.entries.any { it.id == s.id }
    var directions by androidx.compose.runtime.saveable.rememberSaveable(s.id) { mutableStateOf(false) }
    var walletSheet by remember { mutableStateOf<WalletSheet?>(null) }
    val colors = MaterialTheme.colorScheme
    if (s.id == 1) {
        Surface(Modifier.fillMaxSize().clickable { go(3) }) {
            Column(verticalArrangement = Arrangement.spacedBy(24.dp, Alignment.CenterVertically),
                horizontalAlignment = Alignment.CenterHorizontally) {
                Box(Modifier.size(160.dp).background(colors.primary.copy(alpha = 0.10f), CircleShape),
                    contentAlignment = Alignment.Center) {
                    Artwork("logo-hkust.png", Modifier.height(94.dp))
                }
                Text(s.title, style = MaterialTheme.typography.headlineLarge)
            }
        }
        return
    }
    Scaffold(
        topBar = {
            CenterAlignedTopAppBar(
                title = { Text(if (directions) "Directions" else if (wide && s.id == 6) "Home" else s.title, maxLines = 1) },
                navigationIcon = {
                    if (!root) IconButton(onClick = { if (directions) directions = false else back() }) { Icon(Icons.AutoMirrored.Filled.ArrowBack, "Back") }
                },
                actions = {
                    if (root && !wide) IconButton(onClick = { go(20) }) {
                        BadgedBox(badge = { Badge { Text("2") } }) {
                            Icon(Icons.Default.Notifications, "Notifications, 2 unread")
                        }
                    }
                    if (s.id == 26 || s.id == 41) WalletOptions(s.id == 41) { walletSheet = it }
                    IconButton(onClick = browse) { Icon(Icons.Default.Apps, "Browse screens") }
                }
            )
        },
        bottomBar = {
            Column(if ((!root || wide) && s.action != null) Modifier.navigationBarsPadding() else Modifier) {
                if (s.id != 24 && s.id != 36) s.action?.let { label ->
                    val showPass = s.id == 9 && mixerRegistered
                    Button(onClick = { if (showPass) go(12) else s.next?.let(go) ?: back() },
                        Modifier.fillMaxWidth().padding(16.dp).heightIn(min = 54.dp)) {
                        Text(if (showPass) "View registration" else label, fontSize = 16.sp)
                    }
                }
                if (root && !wide) NavigationBar {
                    AppTab.entries.forEach { tab ->
                        NavigationBarItem(
                            selected = s.id == tab.id, onClick = { if (s.id != tab.id) go(tab.id) },
                            icon = { Icon(tab.icon, null) }, label = { Text(tab.name) }
                        )
                    }
                    if (agent != null && agent.state != NanoState.Unsupported) {
                        AskAlumniButton(agent, screens, go)
                    }
                }
            }
        }
    ) { insets ->
        if (s.id == 36 || s.id == 12) {
            EventCheckout(s, screens.first { it.id == 11 }, Modifier.padding(insets), go)
            return@Scaffold
        }
        if (s.id == 8 || s.id == 9) {
            val modifier = Modifier.padding(insets).fillMaxSize()
            if (s.id == 8) Happenings(s, mixerRegistered, modifier, go)
            else EventDetails(events.first { it.target == s.id }.updatingRegistration(mixerRegistered), s, modifier, wide)
            return@Scaffold
        }
        if (s.id == 24) {
            LockSettings(s, Modifier.padding(insets))
            return@Scaffold
        }
        if (s.id == 25) {
            UnlockPad((LocalContext.current as MainActivity).appLock, Modifier.padding(insets).fillMaxSize(), back)
            return@Scaffold
        }
        if (s.id == 61) {
            PathAdvisor(s.rows.orEmpty(), Modifier.padding(insets), directions) { directions = it }
            return@Scaffold
        }
        if (s.id == 13) {
            TransitView(Modifier.padding(insets))
            return@Scaffold
        }
        // During a fold transition the window can briefly measure zero pixels wide.
        // Material ListItem subtracts its icon slots before measuring the text.
        Column(Modifier.padding(insets).fillMaxSize().requiredWidthIn(min = 192.dp)
            .verticalScroll(rememberScrollState()).padding(16.dp),
            Arrangement.spacedBy(18.dp)) {
            if (s.id == 6) {
                Featured(go, wide)
                if (wide) {
                    UpcomingEvents(events, mixerRegistered, go)
                } else {
                    Text("Services", style = MaterialTheme.typography.titleLarge)
                    Services(s.grid.orEmpty(), go)
                }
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
                AlumniWallet(s.id == 41, go, walletSheet) { walletSheet = it }
                return@Column
            }
            if (s.id in listOf(18, 37)) {
                Artwork(s.image!!, Modifier.fillMaxWidth().height(186.dp).clip(MaterialTheme.shapes.extraLarge), true)
            } else if (s.id in listOf(4, 28)) {
                Artwork(s.image!!, Modifier.fillMaxWidth().height(100.dp))
            } else if (s.headline != null && icons[s.id] != null) {
                Surface(shape = CircleShape, color = colors.tertiaryContainer) {
                    Icon(icons.getValue(s.id), null, Modifier.padding(18.dp).size(if (s.id == 46) 88.dp else 36.dp))
                }
            }
            s.headline?.let { Text(it, style = MaterialTheme.typography.headlineMedium) }
            s.copy?.let { Text(it, color = colors.onSurfaceVariant) }
            s.grid?.let { Services(it, go) }
            s.section?.let { Text(it, color = colors.primary, style = MaterialTheme.typography.titleMedium) }
            s.rows?.let { rows ->
                if (s.id in listOf(4, 10, 22)) {
                    rows.forEach { field ->
                        OutlinedTextField(field.detail.orEmpty(), {}, label = { Text(field.label) },
                            readOnly = true, modifier = Modifier.fillMaxWidth())
                    }
                } else {
                    Column(Modifier.clip(MaterialTheme.shapes.large), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                        if (s.id == AppTab.Me.id) themeSetting()
                        rows.forEach { entry ->
                            val target = entry.target
                            val detail = if (target == 24 && (LocalContext.current as MainActivity).appLock.enabled)
                                "On" else entry.detail.orEmpty()
                            ListItem(
                                modifier = Modifier.clickable(enabled = target != null) { target?.let(go) },
                                headlineContent = { Text(entry.label) },
                                supportingContent = if (s.id == 23) null else {{ Text(detail) }},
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
private fun Featured(go: (Int) -> Unit, wide: Boolean) {
    Card(onClick = { go(18) }, shape = MaterialTheme.shapes.extraLarge) {
        Box(Modifier.fillMaxWidth().height(if (wide) 190.dp else 206.dp)) {
            Artwork("news-1.jpg", Modifier.fillMaxSize(), true)
            Box(Modifier.fillMaxSize().background(Brush.verticalGradient(listOf(Color.Transparent, Color.Black.copy(alpha = .8f)))))
            Text("Prof. Nancy Ip receives UNESCO honor", Modifier.align(Alignment.BottomStart).padding(20.dp),
                color = Color.White, style = if (wide) MaterialTheme.typography.titleLarge else MaterialTheme.typography.headlineSmall)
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

@Composable
private fun WelcomeTour(slides: List<Entry>, initial: Int, finish: () -> Unit) {
    val pager = rememberPagerState(initialPage = (initial - 1).coerceIn(slides.indices)) { slides.size }
    val scope = rememberCoroutineScope()
    val colors = MaterialTheme.colorScheme
    val haptics = LocalHapticFeedback.current
    val page = pager.settledPage
    val last = page == slides.lastIndex

    fun moveTo(index: Int) {
        scope.launch { pager.animateScrollToPage(index) }
    }
    BackHandler { if (page > 0) moveTo(page - 1) else finish() }
    LaunchedEffect(pager) {
        snapshotFlow { pager.settledPage }.drop(1).collect { haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove) }
    }
    Column(Modifier.widthIn(max = 640.dp).fillMaxSize().padding(top = 12.dp, bottom = 20.dp)) {
        Row(Modifier.fillMaxWidth().padding(horizontal = 24.dp).height(48.dp),
            verticalAlignment = Alignment.CenterVertically) {
            Row(Modifier.semantics { contentDescription = "Page ${page + 1} of ${slides.size}" },
                horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                slides.indices.forEach { i ->
                    Box(Modifier.size(if (page == i) 28.dp else 8.dp, 8.dp)
                        .background(if (page == i) colors.primary else colors.outlineVariant, CircleShape))
                }
            }
            Spacer(Modifier.weight(1f))
            if (!last) TextButton(onClick = finish) { Text("Skip") }
        }
        BoxWithConstraints(Modifier.weight(1f)) {
            val artHeight = minOf(maxWidth - 48.dp, maxHeight * 0.58f)
            HorizontalPager(pager, Modifier.fillMaxSize()) { index ->
                val slide = slides[index]
                Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(24.dp),
                    verticalArrangement = Arrangement.Center) {
                    Box(Modifier.fillMaxWidth().height(artHeight)
                        .background(colors.primary.copy(alpha = 0.10f),
                            RoundedCornerShape(48.dp, 128.dp, 48.dp, 128.dp)),
                        contentAlignment = Alignment.Center) {
                        Artwork(requireNotNull(slide.image), Modifier.fillMaxWidth(0.88f))
                    }
                    Spacer(Modifier.height(36.dp))
                    Text(slide.label, style = MaterialTheme.typography.headlineLarge)
                    Spacer(Modifier.height(12.dp))
                    Text(slide.detail.orEmpty(), style = MaterialTheme.typography.bodyLarge,
                        color = colors.onSurfaceVariant)
                }
            }
        }
        Row(Modifier.fillMaxWidth().padding(horizontal = 24.dp), verticalAlignment = Alignment.CenterVertically) {
            if (page > 0) {
                FilledTonalIconButton(onClick = { moveTo(page - 1) }, modifier = Modifier.size(56.dp)) {
                    Icon(Icons.AutoMirrored.Filled.ArrowBack, "Previous")
                }
            }
            Spacer(Modifier.weight(1f))
            Button(onClick = { if (last) finish() else moveTo(page + 1) }, modifier = Modifier.height(56.dp)) {
                Text(if (last) "Get started" else "Next", style = MaterialTheme.typography.titleMedium)
                Spacer(Modifier.width(12.dp))
                Icon(Icons.AutoMirrored.Filled.ArrowForward, null)
            }
        }
    }
}

@Composable
private fun Maintenance(screen: Screen) {
    val activity = LocalContext.current as MainActivity
    val wallet = activity.wallet
    val feedback = LocalHapticFeedback.current
    var showingCards by remember { mutableStateOf(false) }
    LaunchedEffect(wallet) {
        if (wallet.api == null) wallet.refresh()
        if (BuildConfig.DEBUG && activity.intent.getBooleanExtra("previewCards", false)) showingCards = true
    }
    Surface(Modifier.fillMaxSize()) {
        Box(Modifier.safeDrawingPadding(), contentAlignment = Alignment.Center) {
            Column(Modifier.widthIn(max = 448.dp).verticalScroll(rememberScrollState()).padding(24.dp),
                horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(16.dp)) {
                screen.image?.let {
                    Artwork(it, Modifier.padding(bottom = 24.dp).widthIn(max = 340.dp).fillMaxWidth().aspectRatio(375f / 264))
                }
                Text(screen.headline ?: screen.title, style = MaterialTheme.typography.headlineMedium, textAlign = TextAlign.Center)
                Text(screen.copy.orEmpty(), style = MaterialTheme.typography.bodyLarge,
                    color = MaterialTheme.colorScheme.onSurfaceVariant, textAlign = TextAlign.Center)
                if (wallet.cards.isNotEmpty()) {
                    Button(onClick = {
                        feedback.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                        showingCards = true
                    }, modifier = Modifier.padding(top = 16.dp).heightIn(min = 52.dp)) {
                        Icon(Icons.Default.Badge, null)
                        Spacer(Modifier.width(10.dp))
                        Text(screen.action ?: "View eCard", style = MaterialTheme.typography.titleMedium)
                    }
                }
            }
        }
    }
    if (showingCards && wallet.cards.isNotEmpty()) {
        SavedCardsSheet(wallet.cards, sample = wallet.api == null) {
            feedback.performHapticFeedback(HapticFeedbackType.TextHandleMove)
            showingCards = false
        }
    }
}
