package lab.alumni

import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.DirectionsWalk
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.unit.sp
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties

private enum class Endpoint { Start, Destination }

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PathAdvisor(stops: List<Entry>, modifier: Modifier, directions: Boolean, showRoute: (Boolean) -> Unit) {
    var start by rememberSaveable { mutableIntStateOf(0) }
    var end by rememberSaveable { mutableIntStateOf(3) }
    var picking by rememberSaveable { mutableStateOf<Endpoint?>(null) }
    var place by rememberSaveable { mutableStateOf<Int?>(null) }
    var live by rememberSaveable { mutableStateOf(false) }
    val haptic = LocalHapticFeedback.current
    fun tap() = haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
    val colors = MaterialTheme.colorScheme
    val type = MaterialTheme.typography
    val context = LocalContext.current
    LaunchedEffect(Unit) {
        if (BuildConfig.DEBUG) when ((context as? MainActivity)?.intent?.getStringExtra("previewPath")) {
            "place" -> place = 2
            "picker" -> picking = Endpoint.Destination
            "route" -> showRoute(true)
        }
    }
    BackHandler(directions) { showRoute(false) }
    Box(modifier.fillMaxSize(), contentAlignment = Alignment.TopCenter) {
        Column(Modifier.widthIn(max = 620.dp).fillMaxWidth().verticalScroll(rememberScrollState()).padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(20.dp)) {
            CampusDiagram(stops, start, end, !directions) { tap(); place = it }
            Text(if (directions) "Walking route" else "Route finder", style = type.headlineMedium)
            Surface(shape = RoundedCornerShape(22.dp), color = colors.surfaceContainer) {
                if (directions) {
                    Column(Modifier.fillMaxWidth().padding(horizontal = 18.dp, vertical = 6.dp)) {
                        for (i in if (start < end) start..end else start downTo end) {
                            Row(Modifier.height(IntrinsicSize.Min), verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                                Column(Modifier.fillMaxHeight(), horizontalAlignment = Alignment.CenterHorizontally) {
                                    Spacer(Modifier.width(2.dp).weight(1f).background(if (i == start) Color.Transparent else colors.primary))
                                    Marker(i, start, end)
                                    Spacer(Modifier.width(2.dp).weight(1f).background(if (i == end) Color.Transparent else colors.primary))
                                }
                                StopLabel(stops[i])
                            }
                        }
                    }
                } else {
                    Row(Modifier.fillMaxWidth().padding(end = 12.dp), verticalAlignment = Alignment.CenterVertically) {
                        Column(Modifier.weight(1f)) {
                            for (endpoint in Endpoint.entries) {
                                val i = if (endpoint == Endpoint.Start) start else end
                                if (endpoint == Endpoint.Destination) HorizontalDivider(Modifier.padding(start = 52.dp))
                                Row(Modifier.fillMaxWidth().clickable { tap(); picking = endpoint }.padding(16.dp),
                                    horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
                                    Marker(i, start, end)
                                    Column(Modifier.weight(1f)) {
                                        Text(endpoint.name, style = type.labelMedium, color = colors.onSurfaceVariant)
                                        Text(stops[i].label, style = type.titleMedium)
                                    }
                                    Icon(Icons.Default.ExpandMore, null)
                                }
                            }
                        }
                        FilledTonalIconButton(onClick = { tap(); val old = start; start = end; end = old }) {
                            Icon(Icons.Default.SwapVert, "Swap locations")
                        }
                    }
                }
            }
            if (!directions) {
                Button(onClick = { tap(); showRoute(true) }, modifier = Modifier.fillMaxWidth().heightIn(min = 52.dp)) {
                    Icon(Icons.AutoMirrored.Filled.DirectionsWalk, null)
                    Spacer(Modifier.width(8.dp))
                    Text("Show walking route", style = type.titleMedium)
                }
            }
            Text("Sample walk · For live directions, choose your locations on HKUST’s map.",
                modifier = Modifier.fillMaxWidth(), style = type.bodyMedium, textAlign = TextAlign.Center, color = colors.onSurfaceVariant)
            OutlinedButton(onClick = { tap(); live = true }, modifier = Modifier.align(Alignment.CenterHorizontally)) {
                Icon(Icons.Default.Map, null)
                Spacer(Modifier.width(8.dp))
                Text("Open live map")
            }
        }
    }
    place?.let { index ->
        ModalBottomSheet(onDismissRequest = { place = null }) {
            Column(Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).padding(24.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                Icon(Icons.Default.Place, null, Modifier.size(40.dp), tint = colors.primary)
                Text(stops[index].label, style = type.headlineSmall)
                Text(stops[index].detail.orEmpty(), color = colors.onSurfaceVariant)
                Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    OutlinedButton(onClick = {
                        tap()
                        if (index == end) end = start
                        start = index
                        place = null
                    }) { Text("Start here") }
                    Button(onClick = {
                        tap()
                        if (index == start) start = end
                        end = index
                        place = null
                    }) { Text("End here") }
                }
            }
        }
    }
    picking?.let { endpoint ->
        var search by rememberSaveable { mutableStateOf("") }
        ModalBottomSheet(
            onDismissRequest = { picking = null },
            sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
        ) {
            Text(endpoint.name, Modifier.padding(horizontal = 22.dp), style = type.headlineSmall)
            OutlinedTextField(search, { search = it }, Modifier.fillMaxWidth().padding(horizontal = 22.dp, vertical = 8.dp),
                leadingIcon = { Icon(Icons.Default.Search, null) }, placeholder = { Text("Search campus") }, singleLine = true)
            Column(Modifier.verticalScroll(rememberScrollState()).padding(vertical = 12.dp)) {
                val matches = stops.indices.filter {
                    (stops[it].label + " " + stops[it].detail.orEmpty()).contains(search.trim(), ignoreCase = true)
                }
                if (matches.isEmpty()) Text("No locations found", Modifier.padding(22.dp))
                matches.forEach { i ->
                    val stop = stops[i]
                    val current = if (endpoint == Endpoint.Start) start else end
                    val other = if (endpoint == Endpoint.Start) end else start
                    Row(Modifier.fillMaxWidth().clickable(enabled = i != other) {
                        tap()
                        if (endpoint == Endpoint.Start) start = i else end = i
                        picking = null
                    }.padding(horizontal = 22.dp), verticalAlignment = Alignment.CenterVertically) {
                        StopLabel(stop)
                        Spacer(Modifier.weight(1f))
                        if (i == current) Icon(Icons.Default.Check, "Selected", tint = colors.primary)
                        if (i == other) Text(if (i == start) "Start" else "Destination", style = type.labelMedium)
                    }
                }
            }
        }
    }
    if (live) UniversityMap { live = false }
}

@Composable
private fun Marker(i: Int, start: Int, end: Int) {
    val icon = when (i) {
        start -> Icons.Default.MyLocation
        end -> Icons.Default.LocationOn
        else -> Icons.Default.Circle
    }
    Icon(icon, null, Modifier.size(24.dp).padding(if (i == start || i == end) 0.dp else 7.dp),
        tint = if (i == end) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.primary)
}

@Composable
private fun StopLabel(stop: Entry) {
    Column(Modifier.padding(vertical = 12.dp)) {
        Text(stop.label, style = MaterialTheme.typography.titleMedium)
        Text(stop.detail.orEmpty(), style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

@Composable
private fun UniversityMap(close: () -> Unit) {
    Dialog(onDismissRequest = close, properties = DialogProperties(usePlatformDefaultWidth = false)) {
        var loading by remember { mutableStateOf(true) }
        var failed by remember { mutableStateOf(false) }
        Surface(Modifier.fillMaxSize()) {
            Column {
                Row(Modifier.fillMaxWidth().padding(start = 16.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text("HKUST Path Advisor", Modifier.weight(1f), style = MaterialTheme.typography.titleMedium)
                    IconButton(onClick = close) { Icon(Icons.Default.Close, "Close") }
                }
                Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    if (failed) {
                        Button(onClick = { loading = true; failed = false }) { Text("Map unavailable · Retry") }
                    } else {
                        AndroidView(modifier = Modifier.fillMaxSize(), factory = { context ->
                            WebView(context).apply {
                                settings.javaScriptEnabled = true
                                settings.domStorageEnabled = true
                                settings.allowFileAccess = false
                                settings.allowContentAccess = false
                                webViewClient = object : WebViewClient() {
                                    override fun onPageFinished(view: WebView, url: String) { loading = false }
                                    override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
                                        if (request.isForMainFrame) failed = true
                                    }
                                }
                                loadUrl("https://pathadvisor.ust.hk/")
                            }
                        }, onRelease = { it.destroy() })
                        if (loading) CircularProgressIndicator()
                    }
                }
            }
        }
    }
}

// The sample route follows the walkways in design/campus.svg.
@Composable
private fun CampusDiagram(stops: List<Entry>, start: Int, end: Int, interactive: Boolean, select: (Int) -> Unit) {
    val points = listOf(Offset(45f,179f), Offset(142f,136f), Offset(142f,85f), Offset(271f,85f), Offset(271f,180f))
    val blue = Color(0xFF1677EB)
    val range = minOf(start, end)..maxOf(start, end)
    BoxWithConstraints(Modifier.fillMaxWidth().aspectRatio(360f / 220).clip(RoundedCornerShape(22.dp))) {
        val unit = maxWidth / 360
        Artwork("campus.png", Modifier.fillMaxSize())
        Canvas(Modifier.fillMaxSize()) {
            scale(size.width / 360f, size.height / 220f, Offset.Zero) {
                val route = buildList {
                    for (i in range) {
                        if (i == 1 && range.first == 0) {
                            add(Offset(84f,179f))
                            add(Offset(84f,136f))
                        }
                        add(points[i])
                    }
                }
                for (width in listOf(10f, 5f)) route.zipWithNext { a, b ->
                    drawLine(if (width == 10f) Color.White else blue, a, b, width, StrokeCap.Round)
                }
                for (i in points.indices) {
                    val radius = if (i == start || i == end) 10f else 7f
                    drawCircle(Color.White, radius, points[i])
                    drawCircle(when {
                        i == end -> Color(0xFFE64242)
                        i in range -> blue
                        else -> Color.Gray
                    }, radius - 3, points[i])
                }
            }
        }
        points.forEachIndexed { i, point ->
            val width = unit * (if (i == 4) 144 else 84)
            val action = if (interactive) Modifier.clickable { select(i) } else Modifier
            Box(Modifier.offset(unit * point.x - width / 2, unit * point.y - if (i == 1) 10.dp else 36.dp)
                .width(width).height(46.dp).then(action), contentAlignment = if (i == 1) Alignment.BottomCenter else Alignment.TopCenter) {
                Text(stops[i].label, Modifier.background(MaterialTheme.colorScheme.surface, CircleShape)
                    .padding(horizontal = 6.dp, vertical = 3.dp), style = MaterialTheme.typography.labelSmall,
                    fontSize = 11.sp, maxLines = 1)
            }
        }
    }
}
