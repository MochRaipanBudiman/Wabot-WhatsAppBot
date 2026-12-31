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
import com.wabot.app.data.CustomCommand
import com.wabot.app.ui.viewmodel.CommandsViewModel

@Composable
fun CommandsScreen(viewModel: CommandsViewModel = hiltViewModel()) {
    val commands by viewModel.commands.collectAsState()
    var showForm by remember { mutableStateOf(false) }
    var editingCommand by remember { mutableStateOf<CustomCommand?>(null) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Text(
            text = "Perintah & Balasan",
            style = MaterialTheme.typography.headlineSmall,
            fontWeight = FontWeight.Bold,
        )
        Text(
            text = "Kelola perintah kustom, auto-reply, dan balasan AI.",
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )

        Button(onClick = { showForm = true; editingCommand = null }) {
            Text("+ Tambah Perintah")
        }

        if (showForm) {
            CommandForm(
                command = editingCommand,
                onSave = { cmd ->
                    viewModel.saveCommand(cmd)
                    showForm = false
                    editingCommand = null
                },
                onCancel = { showForm = false; editingCommand = null },
            )
        }

        if (commands.isEmpty()) {
            Card(modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Text(
                        text = "Belum ada perintah.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    Spacer(modifier = Modifier.height(8.dp))
                    Text(
                        text = "Ketuk tombol di atas untuk menambah perintah baru.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            }
        } else {
            LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                items(commands) { cmd ->
                    CommandCard(
                        command = cmd,
                        onEdit = { editingCommand = cmd; showForm = true },
                        onDelete = { viewModel.deleteCommand(cmd) },
                    )
                }
            }
        }
    }
}

@Composable
fun CommandForm(
    command: CustomCommand?,
    onSave: (CustomCommand) -> Unit,
    onCancel: () -> Unit,
) {
    var name by remember { mutableStateOf(command?.name ?: "") }
    var description by remember { mutableStateOf(command?.description ?: "") }
    var reply by remember { mutableStateOf(command?.reply ?: "") }
    var scope by remember { mutableStateOf(command?.scope ?: "all") }
    var cooldown by remember { mutableStateOf(command?.cooldown?.toString() ?: "0") }

    Card(modifier = Modifier.fillMaxWidth()) {
        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(
                text = if (command == null) "Perintah Baru" else "Edit Perintah",
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.Bold,
            )
            OutlinedTextField(
                value = name,
                onValueChange = { name = it },
                label = { Text("Nama perintah (tanpa prefix)") },
                modifier = Modifier.fillMaxWidth(),
            )
            OutlinedTextField(
                value = description,
                onValueChange = { description = it },
                label = { Text("Deskripsi (muncul di help)") },
                modifier = Modifier.fillMaxWidth(),
            )
            OutlinedTextField(
                value = reply,
                onValueChange = { reply = it },
                label = { Text("Balasan bot") },
                modifier = Modifier.fillMaxWidth(),
                minLines = 3,
            )
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(
                    value = scope,
                    onValueChange = { scope = it },
                    label = { Text("Tampilkan di (all/private/group)") },
                    modifier = Modifier.weight(1f),
                )
                OutlinedTextField(
                    value = cooldown,
                    onValueChange = { cooldown = it },
                    label = { Text("Jeda (detik)") },
                    modifier = Modifier.weight(1f),
                )
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(onClick = {
                    onSave(
                        CustomCommand(
                            name = name.trim().lowercase(),
                            description = description.trim(),
                            reply = reply.trim(),
                            enabled = true,
                            scope = scope.trim().lowercase(),
                            cooldown = cooldown.toIntOrNull() ?: 0,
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
fun CommandCard(
    command: CustomCommand,
    onEdit: () -> Unit,
    onDelete: () -> Unit,
) {
    Card(modifier = Modifier.fillMaxWidth()) {
        Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text(
                text = "!${command.name}",
                style = MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.Bold,
            )
            if (command.description.isNotEmpty()) {
                Text(
                    text = command.description,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
            Text(
                text = command.reply,
                style = MaterialTheme.typography.bodyMedium,
            )
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(onClick = onEdit) { Text("Edit") }
                Button(onClick = onDelete) { Text("Hapus") }
            }
        }
    }
}
