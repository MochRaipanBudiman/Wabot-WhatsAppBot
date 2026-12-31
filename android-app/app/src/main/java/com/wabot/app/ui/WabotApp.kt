package com.wabot.app.ui

import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.BarChart
import androidx.compose.material.icons.filled.Chat
import androidx.compose.material.icons.filled.Campaign
import androidx.compose.material.icons.filled.Dashboard
import androidx.compose.material.icons.filled.Groups
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.navigation.NavDestination.Companion.hierarchy
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import com.wabot.app.ui.screens.AiReplyScreen
import com.wabot.app.ui.screens.BackupScreen
import com.wabot.app.ui.screens.LoginScreen
import com.wabot.app.ui.screens.QrScreen
import com.wabot.app.ui.screens.AutoReplyScreen
import com.wabot.app.ui.screens.CommandsScreen
import com.wabot.app.ui.screens.DashboardScreen
import com.wabot.app.ui.screens.GroupsScreen
import com.wabot.app.ui.screens.SettingsScreen
import com.wabot.app.ui.screens.StatsScreen
import com.wabot.app.ui.screens.BroadcastScreen

sealed class Screen(val route: String, val label: String, val icon: ImageVector) {
    data object Dashboard : Screen("dashboard", "Dashboard", Icons.Filled.Dashboard)
    data object Commands : Screen("commands", "Perintah", Icons.Filled.Chat)
    data object Broadcast : Screen("broadcast", "Broadcast", Icons.Filled.Campaign)
    data object Groups : Screen("groups", "Grup", Icons.Filled.Groups)
    data object Stats : Screen("stats", "Statistik", Icons.Filled.BarChart)
    data object Settings : Screen("settings", "Pengaturan", Icons.Filled.Settings)
}

val bottomTabs = listOf(
    Screen.Dashboard,
    Screen.Commands,
    Screen.Broadcast,
    Screen.Groups,
    Screen.Settings,
)

@Composable
fun WabotApp() {
    WabotTheme {
        val navController = rememberNavController()
        val navBackStackEntry by navController.currentBackStackEntryAsState()
        val currentDestination = navBackStackEntry?.destination

        Scaffold(
            bottomBar = {
                NavigationBar {
                    bottomTabs.forEach { screen ->
                        NavigationBarItem(
                            selected = currentDestination?.hierarchy?.any { it.route == screen.route } == true,
                            onClick = {
                                navController.navigate(screen.route) {
                                    popUpTo(navController.graph.findStartDestination().id) {
                                        saveState = true
                                    }
                                    launchSingleTop = true
                                    restoreState = true
                                }
                            },
                            icon = { Icon(screen.icon, contentDescription = screen.label) },
                            label = { Text(screen.label, style = MaterialTheme.typography.labelSmall) },
                        )
                    }
                }
            },
        ) { innerPadding ->
            NavHost(
                navController = navController,
                startDestination = Screen.Dashboard.route,
                modifier = Modifier.padding(innerPadding),
            ) {
                composable(Screen.Dashboard.route) { DashboardScreen() }
                composable(Screen.Commands.route) { CommandsScreen() }
                composable("autoreply") { AutoReplyScreen() }
                composable("aireply") { AiReplyScreen() }
                composable("backup") { BackupScreen() }
                composable("qr") { QrScreen(null) }
                composable("login") { LoginScreen(onLogin = { /* TODO */ }) }
                composable(Screen.Broadcast.route) { BroadcastScreen() }
                composable(Screen.Groups.route) { GroupsScreen() }
                composable(Screen.Stats.route) { StatsScreen() }
                composable(Screen.Settings.route) { SettingsScreen() }
            }
        }
    }
}