package com.wabot.app.ui

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

private val WhatsAppGreen = Color(0xFF25D366)
private val WhatsAppTeal = Color(0xFF075E54)
private val WhatsAppTealDark = Color(0xFF008069)

private val DarkColors = darkColorScheme(
    primary = WhatsAppGreen,
    onPrimary = Color(0xFF06251C),
    primaryContainer = Color(0xFF1E3A2F),
    onPrimaryContainer = WhatsAppGreen,
    secondary = Color(0xFF53BDEB),
    tertiary = Color(0xFFF0B232),
    background = Color(0xFF0B141A),
    onBackground = Color(0xFFE9EDEF),
    surface = Color(0xFF111B21),
    onSurface = Color(0xFFE9EDEF),
    surfaceVariant = Color(0xFF182229),
    onSurfaceVariant = Color(0xFF8696A0),
    outline = Color(0xFF22313A),
    error = Color(0xFFF15C6D),
)

private val LightColors = lightColorScheme(
    primary = WhatsAppTealDark,
    onPrimary = Color.White,
    primaryContainer = Color(0xFFD9FDD3),
    onPrimaryContainer = WhatsAppTeal,
    secondary = Color(0xFF027A97),
    tertiary = Color(0xFFB45309),
    background = Color(0xFFF0F2F5),
    onBackground = Color(0xFF111B21),
    surface = Color.White,
    onSurface = Color(0xFF111B21),
    surfaceVariant = Color(0xFFF6F8FA),
    onSurfaceVariant = Color(0xFF667781),
    outline = Color(0xFFE3E9EE),
    error = Color(0xFFD92D20),
)

@Composable
fun WabotTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    content: @Composable () -> Unit,
) {
    MaterialTheme(
        colorScheme = if (darkTheme) DarkColors else LightColors,
        content = content,
    )
}