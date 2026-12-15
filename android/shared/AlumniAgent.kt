package lab.alumni

import androidx.compose.runtime.*
import androidx.compose.ui.platform.LocalContext
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.repeatOnLifecycle
import com.google.mlkit.genai.common.DownloadStatus
import com.google.mlkit.genai.common.FeatureStatus
import com.google.mlkit.genai.prompt.Generation
import com.google.mlkit.genai.prompt.GenerativeModel
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.delay

internal enum class NanoState { Unsupported, Downloadable, Downloading, Ready }

internal fun nanoState(status: Int) = when (status) {
    FeatureStatus.AVAILABLE -> NanoState.Ready
    FeatureStatus.DOWNLOADABLE -> NanoState.Downloadable
    FeatureStatus.DOWNLOADING -> NanoState.Downloading
    else -> NanoState.Unsupported
}

internal data class AlumniReply(val text: String, val topic: Topic?)

internal fun parseReply(raw: String): AlumniReply {
    val output = raw.trim()
    val tag = output.substringBefore(':').trim()
    val topic = Topic.entries.firstOrNull { it.name.equals(tag, ignoreCase = true) }
    val text = if (topic != null || tag.equals("NONE", true)) output.substringAfter(':', "").trim() else output
    require(text.isNotBlank())
    return AlumniReply(text, topic)
}

internal fun alumniPrompt(screens: List<Screen>, question: String, previous: String) = buildString {
    appendLine("You are Ask Alumni at HKUST. Answer briefly in the user's language using only the sample data below.")
    appendLine("Start with Event:, Bus:, Booking: or NONE: to identify the relevant card. For missing information, say you don't know. Never claim to perform an action.")
    for (topic in Topic.entries) {
        val screen = screens.firstOrNull { it.id == topic.page } ?: continue
        appendLine("${topic.name}: ${screen.headline ?: screen.title}")
        screen.rows.orEmpty().forEach { appendLine("${it.label} ${it.detail.orEmpty()}") }
    }
    if (previous.isNotBlank()) appendLine("Previous exchange: ${previous.take(800)}")
    append("Question: $question")
}

internal class AlumniAgent(private val model: GenerativeModel?, val preview: String?) {
    var state by mutableStateOf(when (preview) {
        "download" -> NanoState.Downloadable
        "home", "start", "voice", "chat", "bus", "booking" -> NanoState.Ready
        else -> NanoState.Unsupported
    })
        private set

    suspend fun refresh() {
        if (model == null) return
        state = try {
            nanoState(model.checkStatus())
        } catch (cancel: CancellationException) {
            throw cancel
        } catch (_: Exception) {
            NanoState.Unsupported
        }
    }

    suspend fun download(progress: (Long, Long) -> Unit) {
        if (preview == "download") {
            delay(600)
            state = NanoState.Ready
            return
        }
        val client = checkNotNull(model)
        var total = 0L
        client.download().collect { event ->
            when (event) {
                is DownloadStatus.DownloadStarted -> total = event.bytesToDownload
                is DownloadStatus.DownloadProgress -> progress(event.totalBytesDownloaded, total)
                is DownloadStatus.DownloadFailed -> throw event.e
                DownloadStatus.DownloadCompleted -> state = NanoState.Ready
            }
        }
        if (state != NanoState.Ready) refresh()
    }

    suspend fun answer(screens: List<Screen>, question: String, previous: String): AlumniReply {
        if (preview != null) {
            val topic = Topic.entries.firstOrNull { it.question == question }
            return AlumniReply(topic?.answer ?: "Choose a sample question in preview mode.", topic)
        }
        val response = checkNotNull(model).generateContent(alumniPrompt(screens, question, previous))
        return parseReply(response.candidates.firstOrNull()?.text.orEmpty())
    }

    fun close() = model?.close()
}

@Composable
internal fun rememberAlumniAgent(): AlumniAgent {
    val activity = LocalContext.current as? MainActivity
    val preview = if (BuildConfig.DEBUG) activity?.intent?.getStringExtra("agentPreview") else null
    val agent = remember(preview) {
        AlumniAgent(if (preview == null) runCatching { Generation.getClient() }.getOrNull() else null, preview)
    }
    val lifecycle = LocalLifecycleOwner.current.lifecycle
    LaunchedEffect(agent, lifecycle) {
        lifecycle.repeatOnLifecycle(Lifecycle.State.RESUMED) { agent.refresh() }
    }
    DisposableEffect(agent) { onDispose { agent.close() } }
    return agent
}
