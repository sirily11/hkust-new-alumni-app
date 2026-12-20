package lab.alumni

import android.os.Build
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ChevronRight
import androidx.compose.material.icons.filled.Palette
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.dp

internal enum class AlumniTheme(val label: String, val hue: Float = 0f, val accent: Float = 0f) {
    UstBlue("UST Blue", 210f, 40f),
    System("Device colors"),
    Ocean("Ocean", 211f, 179f),
    Jade("Jade", 163f, 80f),
    Iris("Iris", 266f, 318f),
    Coral("Coral", 353f, 28f);

    companion object {
        fun saved(value: String?) = from(value) ?: UstBlue

        fun from(value: String?) = entries.find { it.name.equals(value, ignoreCase = true) }
    }

    @Composable
    fun scheme(dark: Boolean): ColorScheme {
        if (this == System && Build.VERSION.SDK_INT >= 31) {
            return if (dark) dynamicDarkColorScheme(LocalContext.current)
                else dynamicLightColorScheme(LocalContext.current)
        }
        val base = if (dark) darkColorScheme() else lightColorScheme()
        return if (this == System) base else palette(base, dark)
    }

    // Use the same hue for the neutral surfaces and the primary controls.
    internal fun palette(base: ColorScheme, dark: Boolean): ColorScheme {
        fun tone(h: Float, saturation: Float, day: Float, night: Float) =
            Color.hsl(h, saturation, if (dark) night else day)
        fun surface(day: Float, night: Float) = tone(hue, .22f, day, night)
        // Green and cyan need lower lightness to keep white button text legible.
        fun main(h: Float) = tone(h, .72f, if (h in 75f..180f) .28f else .31f, .79f)
        fun ink(h: Float) = tone(h, .65f, .14f, .91f)
        fun container(h: Float) = tone(h, .82f, .89f, .23f)
        val foreground = surface(.105f, .92f)
        val background = surface(.985f, .065f)
        val onColor = if (dark) surface(.1f, .12f) else Color.White
        fun ustBlue(night: Boolean) = if (night) Color(0xFFA6CCFF) else Color(0xFF003366)
        val primary = if (this == UstBlue) ustBlue(dark) else main(hue)
        return base.copy(
            primary = primary, onPrimary = onColor, surfaceTint = primary,
            primaryContainer = container(hue), onPrimaryContainer = ink(hue),
            secondary = tone(hue, .32f, .34f, .78f), onSecondary = onColor,
            secondaryContainer = tone(hue, .39f, .89f, .24f), onSecondaryContainer = ink(hue),
            tertiary = main(accent), onTertiary = onColor,
            tertiaryContainer = container(accent), onTertiaryContainer = ink(accent),
            background = background, onBackground = foreground,
            surface = background, onSurface = foreground,
            surfaceVariant = surface(.91f, .25f), onSurfaceVariant = surface(.29f, .8f),
            surfaceDim = surface(.87f, .065f), surfaceBright = surface(.985f, .24f),
            surfaceContainerLowest = surface(1f, .045f), surfaceContainerLow = surface(.965f, .1f),
            surfaceContainer = surface(.945f, .135f), surfaceContainerHigh = surface(.92f, .17f),
            surfaceContainerHighest = surface(.9f, .205f),
            outline = surface(.46f, .6f), outlineVariant = surface(.8f, .31f),
            inverseSurface = surface(.2f, .9f), inverseOnSurface = surface(.96f, .16f),
            inversePrimary = if (this == UstBlue) ustBlue(!dark) else tone(hue, .72f, .79f, .31f)
        )
    }
}

@Composable
internal fun ThemeSetting(theme: AlumniTheme, open: () -> Unit) {
    ListItem(
        headlineContent = { Text("Color theme") },
        supportingContent = { Text(theme.label) },
        leadingContent = { Icon(Icons.Default.Palette, null, tint = MaterialTheme.colorScheme.primary) },
        trailingContent = { Icon(Icons.Default.ChevronRight, null) },
        colors = ListItemDefaults.colors(containerColor = MaterialTheme.colorScheme.surfaceContainerLow),
        modifier = Modifier.clickable(role = Role.Button, onClick = open)
    )
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun ThemePicker(selected: AlumniTheme, dark: Boolean, dismiss: () -> Unit, choose: (AlumniTheme) -> Unit) {
    ModalBottomSheet(onDismissRequest = dismiss, sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)) {
        Column(Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).padding(bottom = 16.dp)) {
            Text("Color theme", Modifier.padding(horizontal = 24.dp, vertical = 12.dp),
                style = MaterialTheme.typography.headlineSmall)
            Column(Modifier.selectableGroup()) {
                AlumniTheme.entries.forEach { option ->
                    val colors = option.scheme(dark)
                    val active = option == selected
                    ListItem(
                        headlineContent = { Text(option.label) },
                        leadingContent = {
                            Row(horizontalArrangement = Arrangement.spacedBy((-4).dp)) {
                                for (color in listOf(colors.primary, colors.tertiary, colors.primaryContainer)) {
                                    Spacer(Modifier.size(24.dp).background(color, CircleShape))
                                }
                            }
                        },
                        trailingContent = { RadioButton(selected = active, onClick = null) },
                        colors = ListItemDefaults.colors(containerColor = Color.Transparent),
                        modifier = Modifier.selectable(active, role = Role.RadioButton) { choose(option) }
                            .padding(horizontal = 8.dp)
                    )
                }
            }
        }
    }
}
