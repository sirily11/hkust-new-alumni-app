package lab.alumni

import android.graphics.BitmapFactory
import android.os.Bundle
import android.os.Build
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import com.google.gson.Gson

class MainActivity : ComponentActivity() {
    @OptIn(ExperimentalMaterial3Api::class)
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        val screens = assets.open("screens.json").bufferedReader().use {
            Gson().fromJson(it, Array<Screen>::class.java).toList()
        }
        val initial = if (BuildConfig.DEBUG) intent.getIntExtra("previewScreen", 6) else 6
        setContent {
            var path by remember { mutableStateOf(listOf(initial.takeIf { key -> screens.any { it.id == key } } ?: 6)) }
            var browsing by remember { mutableStateOf(false) }
            val haptics = LocalHapticFeedback.current
            fun navigate(newPath: List<Int>) {
                haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                path = newPath
            }
            fun back() = navigate(if (path.size > 1) path.dropLast(1) else listOf(6))
            BackHandler(path.size > 1) { back() }
            val dark = isSystemInDarkTheme()
            val scheme = when {
                Build.VERSION.SDK_INT >= 31 && dark -> dynamicDarkColorScheme(this)
                Build.VERSION.SDK_INT >= 31 -> dynamicLightColorScheme(this)
                dark -> darkColorScheme()
                else -> lightColorScheme()
            }
            MaterialTheme(colorScheme = scheme) {
                StoryScreen(path.last(), screens,
                    image = { name -> assets.open(name).use { BitmapFactory.decodeStream(it).asImageBitmap() } },
                    go = { navigate(path + it) }, back = ::back, browse = { browsing = true })
                if (browsing) ModalBottomSheet(onDismissRequest = { browsing = false }) {
                    LazyColumn {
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
