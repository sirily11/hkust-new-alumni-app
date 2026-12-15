package lab.alumni

import android.graphics.BitmapFactory
import android.os.Bundle
import android.os.Build
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.fragment.app.FragmentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.core.content.edit
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.window.layout.FoldingFeature
import androidx.window.layout.WindowInfoTracker
import androidx.window.layout.WindowLayoutInfo
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import com.google.gson.Gson

class MainActivity : FragmentActivity() {
    val appLock by lazy { AppLock(this) }

    override fun onStop() {
        appLock.background()
        super.onStop()
    }

    val wallet = WalletSession()

    @Deprecated("Google Wallet uses the request code callback")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: android.content.Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == WalletSession.REQUEST) wallet.onResult(resultCode)
    }

    override fun onResume() {
        super.onResume()
        wallet.foreground++
        appLock.refresh()
    }

    @OptIn(ExperimentalMaterial3Api::class)
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        val screens = assets.open("screens.json").bufferedReader().use {
            Gson().fromJson(it, Array<Screen>::class.java).toList()
        }
        val initial = if (BuildConfig.DEBUG) intent.getIntExtra("previewScreen", 6) else 6
        val slide = if (BuildConfig.DEBUG) intent.getIntExtra("previewSlide", 1) else 1
        val preferences = getSharedPreferences("appearance", MODE_PRIVATE)
        val preview = if (BuildConfig.DEBUG) AlumniTheme.from(intent.getStringExtra("previewTheme")) else null
        val layouts = WindowInfoTracker.getOrCreate(this).windowLayoutInfo(this)
        setContent {
            val layout by layouts.collectAsStateWithLifecycle<WindowLayoutInfo?>(null)
            val hinge = layout?.displayFeatures?.filterIsInstance<FoldingFeature>()
                ?.firstOrNull { it.isSeparating || it.occlusionType == FoldingFeature.OcclusionType.FULL }
            var path by rememberSaveable { mutableStateOf(listOf(initial.takeIf { key -> screens.any { it.id == key } } ?: 6)) }
            var mixerRegistered by rememberSaveable { mutableStateOf(false) }
            var browsing by remember { mutableStateOf(false) }
            val haptics = LocalHapticFeedback.current
            fun navigate(newPath: List<Int>) {
                haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                if (newPath.lastOrNull() == 3) {
                    mixerRegistered = false
                    wallet.connect("")
                }
                val destination = newPath.last()
                path = when {
                    destination == 35 || destination == AppTab.Home.id -> listOf(destination)
                    AppTab.entries.any { it.id == destination } -> listOf(AppTab.Home.id, destination)
                    else -> newPath
                }
            }
            fun back() = navigate(if (path.size > 1) path.dropLast(1) else listOf(6))
            BackHandler(!appLock.locked && path.size > 1) { back() }
            val dark = isSystemInDarkTheme()
            var theme by rememberSaveable {
                mutableStateOf(preview ?: AlumniTheme.from(preferences.getString("theme", null)) ?: AlumniTheme.System)
            }
            var pickingTheme by rememberSaveable { mutableStateOf(false) }
            val themeSetting: @Composable () -> Unit = {
                ThemeSetting(theme) {
                    haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                    browsing = false
                    pickingTheme = true
                }
            }
            MaterialTheme(colorScheme = theme.scheme(dark)) {
                if (Build.VERSION.SDK_INT >= 33) {
                    SideEffect { setRecentsScreenshotEnabled(!appLock.enabled) }
                }
                appLock.error?.let { message ->
                    AlertDialog(onDismissRequest = { appLock.error = null }, title = { Text("App lock") },
                        text = { Text(message) }, confirmButton = {
                            TextButton(onClick = { appLock.error = null }) { Text("OK") }
                        })
                }
                if (appLock.locked) {
                    Surface(Modifier.fillMaxSize()) {
                        UnlockPad(appLock, Modifier.fillMaxSize().safeDrawingPadding()) {}
                    }
                    return@MaterialTheme
                }
                val subscription = path.takeLast(2) == listOf(15, 36)
                val pages = if (subscription) screens.map {
                    if (it.id == 36) it.copy(headline = "HK$300.00", copy = "Alumni Association membership", next = 14) else it
                } else screens
                StoryScreen(path.last(), pages, previewSlide = slide, mixerRegistered = mixerRegistered,
                    themeSetting = themeSetting, hinge = hinge, section = path.dropWhile { it == AppTab.Home.id }.firstOrNull() ?: AppTab.Home.id,
                    select = { navigate(listOf(AppTab.Home.id, it)) },
                    image = { name -> assets.open(name).use { BitmapFactory.decodeStream(it).asImageBitmap() } },
                    go = { destination ->
                        if (path.last() != 21 || destination != 3 || appLock.clear()) {
                            navigate(when {
                                subscription && destination == 14 -> listOf(6, 14)
                                path.last() == 36 && destination == 12 -> {
                                    mixerRegistered = true
                                    listOf(6, 8, 12)
                                }
                                path.last() == 12 && destination == 6 && mixerRegistered -> listOf(6, 8)
                                path.last() == 2 || path.last() == 3 -> listOf(destination)
                                path.last() == 6 && destination in listOf(9, 40) -> path + 8 + destination
                                else -> path + destination
                            })
                        }
                    }, back = ::back, browse = { browsing = true })
                if (pickingTheme) ThemePicker(theme, dark, dismiss = { pickingTheme = false }) { choice ->
                    haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                    theme = choice
                    preferences.edit { putString("theme", choice.name) }
                    pickingTheme = false
                }
                if (browsing) ModalBottomSheet(onDismissRequest = { browsing = false }) {
                    LazyColumn {
                        item { themeSetting() }
                        items(screens) { screen ->
                            TextButton(onClick = { navigate(listOf(6, screen.id)); browsing = false },
                                modifier = Modifier.fillMaxWidth()) { Text("${screen.id}. ${screen.title}") }
                        }
                    }
                }
            }
        }
    }
}
