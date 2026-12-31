package com.wabot.app.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp

@Composable
fun SettingsScreen() {
    var prefix by remember { mutableStateOf("!") }
    var owner by remember { mutableStateOf("") }
    var quietEnabled by remember { mutableStateOf(false) }
    var quietStart by remember { mutableStateOf("22:00") }
    var quietEnd by remember { mutableStateOf("06:00") }
    var moderationEnabled by remember { mutableStateOf(false) }
    var antiLink by remember { mutableStateOf(false) }
    var antiSpam by remember { mutableStateOf(false) }
    var cmdCooldown by remember { mutableStateOf("0") }
    var tagallCooldown by remember { mutableStateOf("30") }
    var autoCooldown by remember { mutableStateOf("0") }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Text(
            text = "Pengaturan",
            style = MaterialTheme.typography.headlineSmall,
            fontWeight = FontWeight.Bold,
        )
        Text(
            text = "Pengaturan global, Chrome & keamanan PIN.",
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )

        Card(modifier = Modifier.fillMaxWidth()) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(
                    text = "Umum",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                )
                OutlinedTextField(
                    value = prefix,
                    onValueChange = { prefix = it },
                    label = { Text("Prefix perintah") },
                    modifier = Modifier.fillMaxWidth(),
                )
                OutlinedTextField(
                    value = owner,
                    onValueChange = { owner = it },
                    label = { Text("Nomor owner (tanpa +)") },
                    modifier = Modifier.fillMaxWidth(),
                )
            }
        }

        Card(modifier = Modifier.fillMaxWidth()) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(
                    text = "Jam tenang",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                )
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Aktifkan:", modifier = Modifier.weight(1f))
                    Switch(checked = quietEnabled, onCheckedChange = { quietEnabled = it })
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = quietStart,
                        onValueChange = { quietStart = it },
                        label = { Text("Mulai (HH:mm)") },
                        modifier = Modifier.weight(1f),
                    )
                    OutlinedTextField(
                        value = quietEnd,
                        onValueChange = { quietEnd = it },
                        label = { Text("Selesai (HH:mm)") },
                        modifier = Modifier.weight(1f),
                    )
                }
            }
        }

        Card(modifier = Modifier.fillMaxWidth()) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(
                    text = "Moderasi grup",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                )
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Aktifkan moderasi:", modifier = Modifier.weight(1f))
                    Switch(checked = moderationEnabled, onCheckedChange = { moderationEnabled = it })
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Hapus link:", modifier = Modifier.weight(1f))
                    Switch(checked = antiLink, onCheckedChange = { antiLink = it })
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Deteksi spam:", modifier = Modifier.weight(1f))
                    Switch(checked = antiSpam, onCheckedChange = { antiSpam = it })
                }
            }
        }

        Card(modifier = Modifier.fillMaxWidth()) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(
                    text = "Batas laju",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                )
                OutlinedTextField(
                    value = cmdCooldown,
                    onValueChange = { cmdCooldown = it },
                    label = { Text("Jeda antar perintah (detik, 0 = mati)") },
                    modifier = Modifier.fillMaxWidth(),
                )
                OutlinedTextField(
                    value = tagallCooldown,
                    onValueChange = { tagallCooldown = it },
                    label = { Text("Jeda !tagall (detik, 0 = mati)") },
                    modifier = Modifier.fillMaxWidth(),
                )
                OutlinedTextField(
                    value = autoCooldown,
                    onValueChange = { autoCooldown = it },
                    label = { Text("Jeda auto-reply (menit, 0 = mati)") },
                    modifier = Modifier.fillMaxWidth(),
                )
            }
        }

        Button(onClick = { /* TODO: save to DataStore */ }) {
            Text("Simpan Pengaturan")
        }
    }
}
