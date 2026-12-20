package lab.alumni

import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import org.junit.Assert.*
import org.junit.Test

class AlumniThemeTest {
    @Test fun ustBlueIsTheDefaultWithoutOverridingSavedChoices() {
        assertEquals(AlumniTheme.UstBlue, AlumniTheme.saved(null))
        assertEquals(AlumniTheme.UstBlue, AlumniTheme.saved("unknown"))
        AlumniTheme.entries.forEach { assertEquals(it, AlumniTheme.saved(it.name)) }
        val light = AlumniTheme.UstBlue.palette(lightColorScheme(), false)
        val dark = AlumniTheme.UstBlue.palette(darkColorScheme(), true)
        assertEquals(Color(0xFF003366), light.primary)
        assertEquals(Color(0xFFA6CCFF), dark.primary)
        assertEquals(light.primary, dark.inversePrimary)
        assertEquals(dark.primary, light.inversePrimary)
    }

    @Test fun readsPreferencesAndCaptureArguments() {
        assertNull(AlumniTheme.from(null))
        assertNull(AlumniTheme.from("unknown"))
        AlumniTheme.entries.forEach {
            assertEquals(it, AlumniTheme.from(it.name))
            assertEquals(it, AlumniTheme.from(it.name.lowercase()))
        }
    }

    @Test fun palettesKeepTextLegibleInBothModes() {
        fun contrast(a: Color, b: Color): Float {
            val x = a.luminance() + .05f
            val y = b.luminance() + .05f
            return maxOf(x, y) / minOf(x, y)
        }
        val themes = AlumniTheme.entries.filterNot { it == AlumniTheme.System }
        for (dark in listOf(false, true)) {
            val schemes = themes.map { it.palette(if (dark) darkColorScheme() else lightColorScheme(), dark) }
            assertEquals(themes.size, schemes.map { it.primaryContainer }.distinct().size)
            schemes.forEach { c ->
                for ((fg, bg) in listOf(
                    c.primary to c.surface, c.onPrimary to c.primary, c.onSecondary to c.secondary,
                    c.onTertiary to c.tertiary, c.onPrimaryContainer to c.primaryContainer,
                    c.onSecondaryContainer to c.secondaryContainer, c.onTertiaryContainer to c.tertiaryContainer,
                    c.onSurface to c.surface, c.onSurfaceVariant to c.surfaceContainerHighest
                )) {
                    assertTrue("Low contrast between $fg and $bg", contrast(fg, bg) >= 4.5f)
                }
            }
        }
    }
}
