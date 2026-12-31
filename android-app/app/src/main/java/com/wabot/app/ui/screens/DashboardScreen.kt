package com.wabot.app.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import com.wabot.app.bot.BotState
import com.wabot.app.ui.viewmodel.DashboardViewModel

@Composable
fun DashboardScreen(viewModel: DashboardViewModel = hiltViewModel()) {
    val status by viewModel.botStatus.collectAsState()
    val commands by viewModel.commands.collectAsState()
    val autoReplies by viewModel.autoReplies.collectAsState()
    val broadcasts by viewModel.broadcasts.collectAsState()

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Text(
            text = "Dashboard",
            style = MaterialTheme.typography.headlineSmall,
            fontWeight = FontWeight.Bold,
        )

        // Status card
        Card(
            modifier = Modifier.fillMaxWidth(),
            colors = CardDefaults.cardColors(
                containerColor = MaterialTheme.colorScheme.primaryContainer,
            ),
        ) {
            Column(modifier = Modifier.padding(16.dp)) {
                Text(
                    text = "Status Mesin WhatsApp",
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.primary,
                )
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = when (status.state) {
                        BotState.LOGGED_IN -> "Aktif"
                        BotState.CONNECTING -> "Menyala..."
                        BotState.WAITING_QR -> "Menunggu QR"
                        BotState.ERROR -> "Error"
                        BotState.DISCONNECTED -> "Mati"
                    },
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                )
                Spacer(modifier = Modifier.height(12.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button(
                        onClick = { viewModel.startBot() },
                        enabled = status.state != BotState.LOGGED_IN,
                    ) {
                        Text("Start")
                    }
                    Button(
                        onClick = { viewModel.stopBot() },
                        enabled = status.state == BotState.LOGGED_IN || status.state == BotState.CONNECTING,
                    ) {
                        Text("Stop")
                    }
                    Button(
                        onClick = { viewModel.restartBot() },
                        enabled = status.state == BotState.LOGGED_IN,
                    ) {
                        Text("Restart")
                    }
                }
            }
        }

        // KPI cards
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            KpiCard("Status Bot", when (status.state) {
                BotState.LOGGED_IN -> "Aktif"
                BotState.CONNECTING -> "Proses"
                else -> "Mati"
            }, Modifier.weight(1f))
            KpiCard("Grup Aktif", "0", Modifier.weight(1f))
        }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            KpiCard("Pesan Hari Ini", "0", Modifier.weight(1f))
            KpiCard("Broadcast Aktif", broadcasts.count { it.enabled }.toString(), Modifier.weight(1f))
        }

        // Quick stats
        Card(modifier = Modifier.fillMaxWidth()) {
            Column(modifier = Modifier.padding(12.dp)) {
                Text(
                    text = "Ringkasan",
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.Bold,
                )
                Spacer(modifier = Modifier.height(8.dp))
                Text(
                    text = "${commands.size} perintah kustom · ${autoReplies.size} auto-reply · ${broadcasts.size} broadcast",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
        }
    }
}

@Composable
fun KpiCard(label: String, value: String, modifier: Modifier = Modifier) {
    Card(modifier = modifier) {
        Column(modifier = Modifier.padding(12.dp)) {
            Text(
                text = label,
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            Spacer(modifier = Modifier.height(2.dp))
            Text(
                text = value,
                style = MaterialTheme.typography.titleLarge,
                fontWeight = FontWeight.Bold,
            )
        }
    }
}