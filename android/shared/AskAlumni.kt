package lab.alumni

import android.speech.tts.TextToSpeech
import android.text.format.Formatter
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.automirrored.filled.VolumeUp
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

// Preview answers. The card and its destination share the app's sample data.
internal enum class Topic(val question: String, val icon: ImageVector, val page: Int,
                         val answer: String, val action: String) {
    Event("What’s the next alumni event?", Icons.Default.Event, 9,
        "The New Year Mixer is on January 15. There are 23 places left.", "View event"),
    Bus("When’s the next bus to Hang Hau?", Icons.Default.DirectionsBus, 13,
        "Take the 11M to Hang Hau Station. The next one leaves campus in 2 minutes.", "Open USTransit"),
    Booking("Show my court bookings", Icons.Default.SportsTennis, 30,
        "You have two upcoming court bookings.", "View bookings")
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun AskAlumniButton(agent: AlumniAgent, screens: List<Screen>, go: (Int) -> Unit) {
    val context = LocalContext.current
    val preview = agent.preview
    var open by remember { mutableStateOf(preview in listOf("start", "voice", "chat", "bus", "booking")) }
    val haptics = LocalHapticFeedback.current
    fun pulse() = haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
    FilledIconButton(
        onClick = { pulse(); open = true },
        modifier = Modifier.padding(start = 6.dp, end = 16.dp).size(56.dp),
        shape = RoundedCornerShape(16.dp)
    ) {
        Icon(Icons.Default.AutoAwesome, "Ask Alumni", Modifier.size(28.dp))
    }
    if (!open) return
    ModalBottomSheet(onDismissRequest = { open = false },
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)) {
        val colors = MaterialTheme.colorScheme
        val type = MaterialTheme.typography
        if (agent.state != NanoState.Ready) {
            NanoSetup(agent) { pulse(); open = false }
            return@ModalBottomSheet
        }
        val focus = LocalFocusManager.current
        var reply by remember { mutableStateOf<AlumniReply?>(null) }
        var previous by remember { mutableStateOf("") }
        var failed by remember { mutableStateOf(false) }
        var attempt by remember { mutableIntStateOf(0) }
        var voice by remember { mutableStateOf(preview == "voice") }
        var question by remember { mutableStateOf(when (preview) {
            "chat" -> Topic.Event.question
            "bus" -> Topic.Bus.question
            "booking" -> Topic.Booking.question
            else -> ""
        }) }
        var draft by remember { mutableStateOf("") }
        var ready by remember { mutableStateOf(false) }
        var speaker by remember { mutableStateOf<TextToSpeech?>(null) }
        DisposableEffect(context) {
            val engine = TextToSpeech(context) { ready = it == TextToSpeech.SUCCESS }
            speaker = engine
            onDispose { engine.stop(); engine.shutdown() }
        }
        fun send(value: String) {
            pulse()
            speaker?.stop()
            focus.clearFocus()
            previous = if (value.isNotBlank() && reply != null) "$question\n${reply?.text}" else ""
            reply = null
            failed = false
            attempt++
            question = value.trim()
            draft = ""
            voice = false
        }
        LaunchedEffect(question, attempt) {
            if (question.isBlank()) return@LaunchedEffect
            try {
                reply = agent.answer(screens, question, previous)
            } catch (cancel: CancellationException) {
                throw cancel
            } catch (_: Exception) {
                failed = true
                agent.refresh()
            }
        }
        val busy = question.isNotBlank() && reply == null && !failed
        Column(Modifier.fillMaxWidth().fillMaxHeight(.92f).imePadding().padding(horizontal = 20.dp)
            .padding(bottom = 18.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
                IconButton({ pulse(); open = false }, Modifier.align(Alignment.CenterStart)) {
                    Icon(Icons.Default.Close, "Close")
                }
                Text("Ask Alumni", style = type.titleMedium)
                if (question.isNotEmpty() && !voice) {
                    IconButton({ send("") }, Modifier.align(Alignment.CenterEnd)) {
                        Icon(Icons.Default.Edit, "New chat")
                    }
                }
            }
            Column(Modifier.weight(1f).fillMaxWidth().verticalScroll(rememberScrollState()).padding(vertical = 20.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(14.dp)) {
                when {
                    voice -> {
                        Spacer(Modifier.height(72.dp))
                        Text("Listening…", style = type.titleMedium, color = colors.onSurfaceVariant)
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                            listOf(10,24,18,36,57,84,64,38,20,44,78,100,72,57,25,17,40,65,82,53,29,15,23,12,9).forEach {
                                Box(Modifier.width(6.dp).height(it.dp).background(colors.primary, RoundedCornerShape(4.dp)))
                            }
                        }
                        Text(Topic.Event.question, Modifier.widthIn(max = 300.dp).padding(top = 18.dp),
                            textAlign = TextAlign.Center, style = type.headlineMedium)
                    }
                    question.isEmpty() -> {
                        Icon(Icons.Default.AutoAwesome, null, Modifier.padding(top = 20.dp).size(86.dp), tint = colors.primary)
                        Text("How can I help?", style = type.headlineLarge)
                        Text("Ask about events, transport or your bookings.",
                            Modifier.widthIn(max = 270.dp).padding(bottom = 18.dp), textAlign = TextAlign.Center,
                            color = colors.onSurfaceVariant)
                        Topic.entries.forEach { topic ->
                            Surface(onClick = { send(topic.question) }, shape = RoundedCornerShape(20.dp), color = colors.surface) {
                                Row(Modifier.fillMaxWidth().heightIn(min = 62.dp).padding(14.dp),
                                    Arrangement.spacedBy(12.dp), Alignment.CenterVertically) {
                                    Icon(topic.icon, null, tint = colors.primary)
                                    Text(topic.question, Modifier.weight(1f), style = type.titleSmall)
                                    Icon(Icons.Default.NorthEast, null, Modifier.size(18.dp))
                                }
                            }
                        }
                    }
                    else -> {
                        Text(question, Modifier.align(Alignment.End).background(colors.primary, RoundedCornerShape(22.dp))
                            .padding(horizontal = 18.dp, vertical = 12.dp), color = colors.onPrimary)
                        if (failed) {
                            Text("Gemini Nano couldn’t answer. Try again or ask a shorter question.")
                            OutlinedButton({ pulse(); failed = false; attempt++ }) { Text("Try again") }
                        }
                        reply?.let { result ->
                            ReplyContent(result, screens, ready, {
                                pulse()
                                speaker?.let {
                                    if (it.isSpeaking) it.stop()
                                    else it.speak(result.text, TextToSpeech.QUEUE_FLUSH, null, "answer")
                                }
                            }) { destination -> open = false; go(destination) }
                        }
                    }
                }
            }
            Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(10.dp), Alignment.CenterVertically) {
                if (voice) {
                    OutlinedButton({ pulse(); voice = false }, Modifier.height(52.dp)) { Text("Cancel") }
                    Button({ send(Topic.Event.question) }, Modifier.weight(1f).height(52.dp)) {
                        Icon(Icons.Default.ArrowUpward, null)
                        Text("Send")
                    }
                } else {
                    OutlinedTextField(draft, { if (it.length <= 1200) draft = it }, Modifier.weight(1f), maxLines = 4,
                        shape = RoundedCornerShape(28.dp),
                        placeholder = { Text(if (question.isBlank()) "Ask a question" else "Ask a follow-up") })
                    FilledIconButton({ send(draft) }, Modifier.size(54.dp), enabled = !busy && draft.isNotBlank()) {
                        Icon(Icons.Default.ArrowUpward, "Send")
                    }
                }
            }
        }
        if (busy) AgentProgress("Thinking on this device…", "Cancel") { send("") }
    }
}

@Composable
private fun ReplyContent(result: AlumniReply, screens: List<Screen>, ready: Boolean, read: () -> Unit, go: (Int) -> Unit) {
    val colors = MaterialTheme.colorScheme
    val type = MaterialTheme.typography
    Row(verticalAlignment = Alignment.CenterVertically) {
        Icon(Icons.Default.AutoAwesome, null, tint = colors.primary)
        Text("Alumni", Modifier.weight(1f).padding(start = 8.dp), style = type.titleSmall)
        IconButton(read, enabled = ready) { Icon(Icons.AutoMirrored.Filled.VolumeUp, "Read aloud") }
    }
    Text(result.text, Modifier.fillMaxWidth())
    val topic = result.topic ?: return
    val page = screens.firstOrNull { it.id == topic.page } ?: return
    Surface(shape = RoundedCornerShape(24.dp), color = colors.surface) {
        Column(Modifier.padding(18.dp), Arrangement.spacedBy(14.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                if (topic == Topic.Event) {
                    Text("JAN\n15", Modifier.background(colors.errorContainer, RoundedCornerShape(12.dp))
                        .padding(10.dp), color = colors.onErrorContainer, textAlign = TextAlign.Center,
                        style = type.titleMedium)
                } else Icon(topic.icon, null)
                Text(page.headline ?: page.title, style = type.titleLarge)
            }
            HorizontalDivider()
            if (topic == Topic.Event) {
                val icons = listOf(Icons.Default.Schedule, Icons.Default.LocationOn, Icons.Default.ConfirmationNumber)
                page.rows.orEmpty().take(3).forEachIndexed { i, row ->
                    Row(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
                        Icon(icons[i], null, Modifier.size(20.dp), tint = colors.onSurfaceVariant)
                        Text(if (i == 0) row.detail ?: row.label else row.label)
                    }
                }
            } else page.rows.orEmpty().take(2).forEach {
                Column { Text(it.label); Text(it.detail.orEmpty(), color = colors.onSurfaceVariant) }
            }
            Button({ go(topic.page) }, Modifier.fillMaxWidth().heightIn(min = 50.dp)) {
                Text(topic.action)
                Spacer(Modifier.width(8.dp))
                Icon(Icons.AutoMirrored.Filled.ArrowForward, null)
            }
        }
    }
}

@Composable
private fun AgentProgress(message: String, label: String, dismiss: () -> Unit) {
    AlertDialog(onDismissRequest = dismiss, confirmButton = {
        TextButton(dismiss) { Text(label) }
    }, text = {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(16.dp)) {
            CircularProgressIndicator(Modifier.size(24.dp))
            Text(message)
        }
    })
}

@Composable
private fun NanoSetup(agent: AlumniAgent, close: () -> Unit) {
    val scope = rememberCoroutineScope()
    val context = LocalContext.current
    val haptics = LocalHapticFeedback.current
    var downloading by remember { mutableStateOf(false) }
    var progress by remember { mutableStateOf("") }
    var failed by remember { mutableStateOf(false) }
    // Recheck if a previous download outlived the sheet or started in another app.
    LaunchedEffect(agent, downloading) {
        if (downloading) return@LaunchedEffect
        agent.refresh()
        while (agent.state == NanoState.Downloading) {
            delay(2500)
            agent.refresh()
        }
    }
    Column(Modifier.fillMaxWidth().padding(24.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
        Text("Ask Alumni", style = MaterialTheme.typography.headlineSmall)
        Text("Gemini Nano answers questions on this device. Download the model once to get started.")
        if (failed) Text("Download failed. Check your connection and try again.", color = MaterialTheme.colorScheme.error)
        if (downloading || agent.state == NanoState.Downloading) {
            AgentProgress("Downloading Gemini Nano… $progress", "Close", close)
        } else {
            Button({
                haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                downloading = true
                failed = false
                progress = ""
                scope.launch {
                    try {
                        agent.download { bytes, total ->
                            progress = Formatter.formatShortFileSize(context, bytes)
                            if (total > 0) progress += " of " + Formatter.formatShortFileSize(context, total)
                        }
                    } catch (cancel: CancellationException) {
                        throw cancel
                    } catch (_: Exception) {
                        failed = true
                    } finally {
                        downloading = false
                    }
                }
            }, Modifier.fillMaxWidth()) { Text(if (failed) "Retry download" else "Download Gemini Nano") }
        }
        TextButton(close, Modifier.fillMaxWidth()) { Text("Close") }
    }
}
