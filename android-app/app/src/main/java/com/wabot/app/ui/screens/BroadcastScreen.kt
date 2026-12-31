package com.wabot.app.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import com.wabot.app.data.Broadcast
import com.wabot.app.ui.viewmodel.BroadcastViewModel

@Composable
fun BroadcastScreen(viewModel: BroadcastViewModel = hiltViewModel()) {
    val broadcasts by viewModel.broadcasts.collectAsState()
    var showForm by remember { mutableStateOf(false) }
    var editingBroadcast by remember { mutableStateOf<Broadcast?>(null) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Text(
            text = "Broadcast",
            style = MaterialTheme.typography.headlineSmall,
            fontWeight = FontWeight.Bold,
        )
        Text(
            text = "Jadwalkan pesan otomatis ke satu atau semua grup.",
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )

        Button(onClick = { showForm = true; editingBroadcast = null }) {
            Text("+ Tambah Broadcast")
        }

        if (showForm) {
            BroadcastForm(
                broadcast = editingBroadcast,
                onSave = { b ->
                    viewModel.saveBroadcast(b)
                    showForm = false
                    editingBroadcast = null
                },
                onCancel = { showForm = false; editingBroadcast = null },
            )
        }

        if (broadcasts.isEmpty()) {
            Card(modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Text(
                        text = "Belum ada broadcast.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    Spacer(modifier = Modifier.height(8.dp))
                    Text(
                        text = "Ketuk tombol di atas untuk menambah broadcast baru.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            }
        } else {
            LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                items(broadcasts) { b ->
                    BroadcastCard(
                        broadcast = b,
                        onEdit = { editingBroadcast = b; showForm = true },
                        onDelete = { viewModel.deleteBroadcast(b) },
                    )
                }
            }
        }
    }
}

@Composable
fun BroadcastForm(
    broadcast: Broadcast?,
    onSave: (Broadcast) -> Unit,
    onCancel: () -> Unit,
) {
    var name by remember { mutableStateOf(broadcast?.name ?: "") }
    var chatId by remember { mutableStateOf(broadcast?.chatId ?: "all") }
    var type by remember { mutableStateOf(broadcast?.type ?: "daily") }
    var value by remember { mutableStateOf(broadcast?.value ?: "08:00") }
    var message by remember { mutableStateOf(broadcast?.message ?: "") }

    Card(modifier = Modifier.fillMaxWidth()) {
        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(
                text = if (broadcast == null) "Broadcast Baru" else "Edit Broadcast",
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.Bold,
            )
            OutlinedTextField(
                value = name,
                onValueChange = { name = it },
                label = { Text("Nama broadcast") },
                modifier = Modifier.fillMaxWidth(),
            )
            OutlinedTextField(
                value = chatId,
                onValueChange = { chatId = it },
                label = { Text("Kirim ke (all atau JID grup)") },
                modifier = Modifier.fillMaxWidth(),
            )
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(
                    value = type,
                    onValueChange = { type = it },
                    label = { Text("Jenis (daily/interval/once)") },
                    modifier = Modifier.weight(1f),
                )
                OutlinedTextField(
                    value = value,
                    onValueChange = { value = it },
                    label = { Text("Nilai (jam/menit/tanggal)") },
                    modifier = Modifier.weight(1f),
                )
            }
            OutlinedTextField(
                value = message,
                onValueChange = { message = it },
                label = { Text("Pesan") },
                modifier = Modifier.fillMaxWidth(),
                minLines = 3,
            )
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(onClick = {
                    onSave(
                        Broadcast(
                            id = broadcast?.id ?: 0,
                            name = name.trim(),
                            chatId = chatId.trim(),
                            type = type.trim().lowercase(),
                            value = value.trim(),
                            message = message.trim(),
                            enabled = broadcast?.enabled ?: true,
                        )
                    )
                }) {
                    Text("Simpan")
                }
                Button(onClick = onCancel) {
                    Text("Batal")
                }
            }
        }
    }
}

@Composable
fun BroadcastCard(
    broadcast: Broadcast,
    onEdit: () -> Unit,
    onDelete: () -> Unit,
) {
    Card(modifier = Modifier.fillMaxWidth()) {
        Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text(
                text = broadcast.name,
                style = MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.Bold,
            )
            Text(
                text = "${broadcast.type} · ${broadcast.value} · ${broadcast.chatId}",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            Text(
                text = broadcast.message,
                style = MaterialTheme.typography.bodyMedium,
            )
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(onClick = onEdit) { Text("Edit") }
                Button(onClick = onDelete) { Text("Hapus") }
            }
        }
    }
}
