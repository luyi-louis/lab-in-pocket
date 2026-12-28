package fr.labtools.app.ui

import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import fr.labinpocket.android.R

private val Light = lightColorScheme(
    primary = Color(0xFF285B4C), onPrimary = Color(0xFFFCF7EC),
    primaryContainer = Color(0xFFE5ECE1), onPrimaryContainer = Color(0xFF285B4C),
    secondary = Color(0xFF7F5C2D), secondaryContainer = Color(0xFFE5ECE1),
    background = Color(0xFFF4F0E5), onBackground = Color(0xFF273B36),
    surface = Color(0xFFF4F0E5), onSurface = Color(0xFF273B36),
    surfaceVariant = Color(0xFFFCF7EC), onSurfaceVariant = Color(0xFF58665F),
    surfaceContainer = Color(0xFFFCF7EC), surfaceContainerHigh = Color(0xFFFCF7EC),
    outline = Color(0xFF89998D), outlineVariant = Color(0xFFDCDFD3),
)
private val Dark = darkColorScheme(
    primary = Color(0xFF8CC7AD), onPrimary = Color(0xFF10201A),
    primaryContainer = Color(0xFF22332C), onPrimaryContainer = Color(0xFF8CC7AD),
    secondary = Color(0xFFD4B07B), secondaryContainer = Color(0xFF22332C),
    background = Color(0xFF121614), onBackground = Color(0xFFE2E7E1),
    surface = Color(0xFF121614), onSurface = Color(0xFFE2E7E1),
    surfaceVariant = Color(0xFF1A1F1D), onSurfaceVariant = Color(0xFF9BA7A0),
    surfaceContainer = Color(0xFF1A1F1D), surfaceContainerHigh = Color(0xFF1A1F1D),
    outline = Color(0xFF63796D), outlineVariant = Color(0xFF2E3733),
)

val Bright = FontFamily(Font(R.font.cmu_bright_roman), Font(R.font.cmu_bright_semibold, FontWeight.SemiBold), Font(R.font.cmu_bright_bold, FontWeight.Bold))
private val Type = Typography().run {
    fun androidx.compose.ui.text.TextStyle.bright() = copy(fontFamily = Bright, letterSpacing = 0.sp)
    Typography(displayLarge.bright(), displayMedium.bright(), displaySmall.bright(),
        headlineLarge.bright(), headlineMedium.bright(), headlineSmall.bright(),
        titleLarge.bright(), titleMedium.bright(), titleSmall.bright(),
        bodyLarge.bright(), bodyMedium.bright(), bodySmall.bright(),
        labelLarge.bright(), labelMedium.bright(), labelSmall.bright())
}
@Composable fun LabtoolsTheme(dark: Boolean, content: @Composable () -> Unit) {
    MaterialTheme(colorScheme = if (dark) Dark else Light, typography = Type, content = content)
}
