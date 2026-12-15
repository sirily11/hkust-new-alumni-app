package lab.alumni

import android.graphics.drawable.GradientDrawable
import android.graphics.DashPathEffect
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.repeatOnLifecycle
import com.google.gson.Gson
import kotlinx.coroutines.*
import okhttp3.OkHttpClient
import okhttp3.Request
import org.json.JSONObject
import org.osmdroid.config.Configuration
import org.osmdroid.tileprovider.tilesource.TileSourceFactory
import org.osmdroid.util.BoundingBox
import org.osmdroid.util.GeoPoint
import org.osmdroid.views.MapView
import org.osmdroid.views.overlay.Marker
import org.osmdroid.views.overlay.Polyline
import org.osmdroid.views.overlay.CopyrightOverlay
import org.osmdroid.views.CustomZoomButtonsController
import java.time.Instant
import java.time.LocalTime
import java.time.format.DateTimeFormatter
import java.util.concurrent.TimeUnit

private data class Stop(val id: String, val name: String, val lat: Double, val lng: Double) {
    val point get() = GeoPoint(lat, lng)
}

private data class BusLine(val code: String, val route: Int, val direction: Int, val inbound: Boolean, val stops: List<Stop>) {
    val title get() = if (inbound) stops.first().name else stops.last().name
}

private data class Board(val line: BusLine, val index: Int) {
    val stop get() = line.stops[index]
    val url get() = if (line.route == 0) "https://rt.data.gov.hk/v2/transport/citybus/eta/CTB/${stop.id}/792M"
        else "https://data.etagmb.gov.hk/eta/stop/${stop.id}"

    // A stop can serve multiple routes and both directions of the same route.
    fun times(feed: JSONObject): List<Int> {
        val rows = feed.getJSONArray("data")
        return buildList<Int> {
            for (i in 0 until rows.length()) {
                val row = rows.getJSONObject(i)
                if (line.route == 0) {
                    if (row.optString("dir") != (if (line.direction == 1) "O" else "I")) continue
                    if (row.isNull("eta") || row.optString("eta").isBlank()) continue
                    val seconds = Instant.parse(row.getString("eta")).epochSecond - Instant.now().epochSecond
                    if (seconds >= 0) add((seconds / 60).toInt())
                } else if (row.optInt("route_id") == line.route && row.optInt("route_seq") == line.direction) {
                    val arrivals = row.getJSONArray("eta")
                    for (j in 0 until arrivals.length()) {
                        val minutes = arrivals.getJSONObject(j).optInt("diff", -1)
                        if (minutes >= 0) add(minutes)
                    }
                }
            }
        }.sorted().take(3)
    }
}

private val transitClient = OkHttpClient.Builder().callTimeout(8, TimeUnit.SECONDS).build()

private suspend fun refresh(boards: List<Board>) = withContext(Dispatchers.IO) {
    val feeds = boards.map { it.url }.distinct().associateWith { url ->
        async {
            runCatching {
                transitClient.newCall(Request.Builder().url(url).build()).execute().use {
                    check(it.isSuccessful)
                    JSONObject(it.body()!!.string())
                }
            }.getOrNull()
        }
    }
    boards.associateWith { board ->
        feeds.getValue(board.url).await()?.let { runCatching { board.times(it) }.getOrNull() }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun TransitView(modifier: Modifier) {
    val context = LocalContext.current
    val all = remember { context.assets.open("transit.json").bufferedReader().use { Gson().fromJson(it, Array<BusLine>::class.java) } }
    var inbound by remember { mutableStateOf(false) }
    val lines = remember(inbound) { all.filter { it.inbound == inbound } }
    var selected by remember { mutableStateOf<BusLine?>(null) }
    var station by remember { mutableIntStateOf(0) }
    val line = selected ?: lines.first()
    val boards = remember(lines, selected, station) {
        if (selected == null) lines.map { Board(it, 0) } else listOf(Board(line, station))
    }
    val lifecycle = LocalLifecycleOwner.current.lifecycle
    var predictions by remember(boards) { mutableStateOf<Map<Board, List<Int>?>>(emptyMap()) }
    var updated by remember(boards) { mutableStateOf("") }
    LaunchedEffect(boards, lifecycle) {
        lifecycle.repeatOnLifecycle(Lifecycle.State.RESUMED) {
            while (isActive) {
                predictions = refresh(boards)
                updated = if (predictions.values.all { it == null }) "Offline"
                    else "Live " + LocalTime.now().format(DateTimeFormatter.ofPattern("HH:mm"))
                delay(10000)
            }
        }
    }
    val sheet = rememberBottomSheetScaffoldState()
    val scope = rememberCoroutineScope()
    val haptics = LocalHapticFeedback.current
    fun pulse() = haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
    fun open(route: BusLine, index: Int) {
        pulse()
        selected = route
        station = index
        scope.launch { sheet.bottomSheetState.expand() }
    }
    fun close() {
        pulse()
        selected = null
        station = 0
        scope.launch { sheet.bottomSheetState.partialExpand() }
    }
    LaunchedEffect(Unit) {
        if (BuildConfig.DEBUG && (context as? MainActivity)?.intent?.getBooleanExtra("previewStops", false) == true) {
            open(line, 0)
        }
    }
    BackHandler(selected != null) { close() }
    val colors = MaterialTheme.colorScheme
    val type = MaterialTheme.typography
    BoxWithConstraints(modifier.fillMaxSize().clipToBounds()) {
        val height = maxHeight
        BottomSheetScaffold(
            scaffoldState = sheet, sheetPeekHeight = height / 2,
            sheetMaxWidth = maxWidth, sheetShadowElevation = 6.dp,
            sheetContainerColor = colors.surface, sheetContent = {
                Column(Modifier.fillMaxWidth().height(height * 0.70f - 48.dp).padding(horizontal = 20.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        if (selected == null) {
                            Text("Departures", style = type.headlineSmall, modifier = Modifier.weight(1f))
                        } else {
                            IconButton(onClick = ::close) { Icon(Icons.AutoMirrored.Filled.ArrowBack, "All routes") }
                            BadgeFor(line)
                            Text(line.stops.last().name, style = type.titleMedium, modifier = Modifier.weight(1f))
                        }
                        if (updated.isEmpty()) CircularProgressIndicator(Modifier.size(16.dp), strokeWidth = 2.dp)
                        else {
                            if (updated != "Offline") Box(Modifier.size(8.dp).background(Color(0xff159764), CircleShape))
                            Text(updated, style = type.labelMedium, color = colors.onSurfaceVariant)
                        }
                    }
                    if (selected == null) {
                        SingleChoiceSegmentedButtonRow(Modifier.fillMaxWidth().padding(vertical = 10.dp)) {
                            listOf("From campus", "To campus").forEachIndexed { i, label ->
                                SegmentedButton(inbound == (i == 1), { pulse(); inbound = i == 1 },
                                    SegmentedButtonDefaults.itemShape(i, 2)) { Text(label) }
                            }
                        }
                        LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(bottom = 20.dp)) {
                            items(boards.size) { i ->
                                val board = boards[i]
                                Row(Modifier.fillMaxWidth().clickable { open(board.line, 0) }.padding(vertical = 12.dp),
                                    horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
                                    BadgeFor(board.line)
                                    Column(Modifier.weight(1f)) {
                                        Text(board.line.title, style = type.titleMedium)
                                        Text(if (inbound) "To " + board.line.stops.last().name else board.stop.name,
                                            style = type.bodySmall, color = colors.onSurfaceVariant)
                                    }
                                    Arrivals(predictions[board], updated.isEmpty(), true)
                                    Icon(Icons.Default.ChevronRight, null, tint = colors.outline)
                                }
                                HorizontalDivider()
                            }
                        }
                    } else {
                        val state = rememberLazyListState()
                        LaunchedEffect(station) { state.scrollToItem(station) }
                        LazyColumn(Modifier.fillMaxSize(), state) {
                            items(line.stops.size) { i ->
                                Row(Modifier.fillMaxWidth().clickable { open(line, i) }.heightIn(min = 52.dp),
                                    verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                                    Box(Modifier.width(16.dp).height(52.dp), contentAlignment = Alignment.Center) {
                                        Box(Modifier.fillMaxHeight().padding(top = if (i == 0) 26.dp else 0.dp,
                                            bottom = if (i == line.stops.lastIndex) 26.dp else 0.dp).width(2.dp).background(colors.primary))
                                        Box(Modifier.size(13.dp).background(if (station == i) colors.primary else colors.surface, CircleShape)
                                            .border(2.dp, colors.primary, CircleShape))
                                    }
                                    Text(line.stops[i].name, Modifier.weight(1f), style = if (i == station) type.titleMedium else type.bodyLarge)
                                    if (i != station) Icon(Icons.Default.ExpandMore, null, tint = colors.outline)
                                }
                                if (i == station) Row(Modifier.fillMaxWidth().padding(start = 28.dp)
                                    .background(colors.primary.copy(alpha = .10f), RoundedCornerShape(16.dp)).padding(16.dp)) {
                                    Arrivals(predictions[boards.first()], updated.isEmpty(), false)
                                }
                            }
                        }
                    }
                }
            }
        ) {
            TransitMap(line, station, selected != null, Modifier.fillMaxWidth().height(height *
                if (sheet.bottomSheetState.targetValue == SheetValue.Expanded) .30f else .50f)) { open(line, it) }
        }
    }
}

@Composable
private fun Arrivals(times: List<Int>?, loading: Boolean, compact: Boolean) {
    val label = when {
        loading -> "Checking…"
        times == null -> "Unavailable"
        times.isEmpty() -> if (compact) "No ETA" else "No arrivals predicted"
        else -> times.take(if (compact) 1 else 3).joinToString("     ") { if (it == 0) "Due" else "$it min" }
    }
    Text(label, style = if (compact) MaterialTheme.typography.titleSmall else MaterialTheme.typography.titleMedium,
        color = MaterialTheme.colorScheme.primary)
}

@Composable
private fun BadgeFor(line: BusLine) {
    Box(Modifier.size(54.dp, 32.dp).background(if (line.route == 0) Color(0xff2262ce) else Color(0xff008579),
        RoundedCornerShape(9.dp)), contentAlignment = Alignment.Center) {
        Text(line.code, style = MaterialTheme.typography.labelLarge, color = Color.White, fontWeight = FontWeight.Bold)
    }
}

@Composable
private fun TransitMap(line: BusLine, station: Int, detail: Boolean, modifier: Modifier, select: (Int) -> Unit) {
    val context = LocalContext.current
    val map = remember {
        Configuration.getInstance().userAgentValue = context.packageName + "/USTransit"
        MapView(context).apply {
            setTileSource(TileSourceFactory.MAPNIK)
            setMultiTouchControls(true)
            zoomController.setVisibility(CustomZoomButtonsController.Visibility.NEVER)
        }
    }
    DisposableEffect(map) { onDispose { map.onDetach() } }
    AndroidView(factory = { map }, modifier = modifier)
    LaunchedEffect(line, station, detail) {
        val density = context.resources.displayMetrics.density
        val points = line.stops.map { it.point }
        val blue = 0xff1963dc.toInt()
        map.overlays.clear()
        map.overlays.add(Polyline(map).apply {
            setPoints(points)
            outlinePaint.color = blue
            outlinePaint.strokeWidth = 4 * density
            outlinePaint.pathEffect = DashPathEffect(floatArrayOf(6 * density, 5 * density), 0f)
        })
        points.forEachIndexed { i, point ->
            map.overlays.add(Marker(map).apply {
                position = point
                title = line.stops[i].name
                val size = ((if (i == station) 28 else 14) * density).toInt()
                icon = GradientDrawable().apply {
                    shape = GradientDrawable.OVAL
                    setSize(size, size)
                    setColor(if (i == station) blue else android.graphics.Color.WHITE)
                    setStroke((3 * density).toInt(), if (i == station) android.graphics.Color.WHITE else blue)
                }
                setAnchor(.5f, .5f)
                setOnMarkerClickListener { _, _ -> select(i); true }
            })
            if (i == station || (!detail && i == points.lastIndex)) {
                map.overlays.add(Marker(map).apply {
                    position = point
                    textLabelFontSize = (12 * density).toInt()
                    setTextIcon(line.stops[i].name.take(28))
                    setAnchor(.5f, if (i == 0) 2.0f else -.95f)
                    setOnMarkerClickListener { _, _ -> select(i); true }
                })
            }
        }
        map.overlays.add(CopyrightOverlay(context))
        map.post {
            if (detail) {
                map.controller.setZoom(16.0)
                map.controller.setCenter(points[station])
            } else map.zoomToBoundingBox(BoundingBox.fromGeoPoints(points), false, (72 * density).toInt())
            map.invalidate()
        }
    }
}
