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
import androidx.compose.material3.Switch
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
import com.wabot.app.data.GroupSetting
import com.wabot.app.ui.viewmodel.GroupsViewModel

@Composable
fun GroupsScreen(viewModel: GroupsViewModel = hiltViewModel()) {
    val groups by viewModel.groups.collectAsState()
    var showForm by remember { mutableStateOf(false) }
    var editingGroup by remember { mutableStateOf<GroupSetting?>(null) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Text(
            text = "Grup",
            style = MaterialTheme.typography.headlineSmall,
            fontWeight = FontWeight.Bold,
        )
        Text(
            text = "Izin bot dan semua pengaturan per grup.",
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )

        Button(onClick = { showForm = true; editingGroup = null }) {
            Text("+ Tambah Grup")
        }

        if (showForm) {
            GroupForm(
                group = editingGroup,
                onSave = { g ->
                    viewModel.saveGroup(g)
                    showForm = false
                    editingGroup = null
                },
                onCancel = { showForm = false; editingGroup = null },
            )
        }

        if (groups.isEmpty()) {
            Card(modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Text(
                        text = "Belum ada grup.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    Spacer(modifier = Modifier.height(8.dp))
                    Text(
                        text = "Ketuk tombol di atas untuk menambah grup.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            }
        } else {
            LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                items(groups) { g ->
                    GroupCard(
                        group = g,
                        onEdit = { editingGroup = g; showForm = true },
                        onDelete = { viewModel.deleteGroup(g.groupId) },
                    )
                }
            }
        }
    }
}

@Composable
fun GroupForm(
    group: GroupSetting?,
    onSave: (GroupSetting) -> Unit,
    onCancel: () -> Unit,
) {
    var groupId by remember { mutableStateOf(group?.groupId ?: "") }
    var allowed by remember { mutableStateOf(group?.allowed ?: true) }
    var prefix by remember { mutableStateOf(group?.prefix ?: "") }
    var rules by remember { mutableStateOf(group?.rules ?: "") }
    var welcomeEnabled by remember { mutableStateOf(group?.welcomeEnabled ?: true) }
    var welcomeMessage by remember { mutableStateOf(group?.welcomeMessage ?: "") }
    var moderationEnabled by remember { mutableStateOf(group?.moderationEnabled ?: false) }
    var antiLink by remember { mutableStateOf(group?.antiLink ?: false) }
    var antiSpam by remember { mutableStateOf(group?.antiSpam ?: false) }
    var adminOnly by remember { mutableStateOf(group?.adminOnly ?: "") }

    Card(modifier = Modifier.fillMaxWidth()) {
        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(
                text = if (group == null) "Pengaturan Grup Baru" else "Edit Pengaturan Grup",
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.Bold,
            )
            OutlinedTextField(
                value = groupId,
                onValueChange = { groupId = it },
                label = { Text("ID Grup (JID)") },
                modifier = Modifier.fillMaxWidth(),
            )
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Izinkan bot:", modifier = Modifier.weight(1f))
                Switch(checked = allowed, onCheckedChange = { allowed = it })
            }
            OutlinedTextField(
                value = prefix,
                onValueChange = { prefix = it },
                label = { Text("Prefix grup (kosongkan = pakai global)") },
                modifier = Modifier.fillMaxWidth(),
            )
            OutlinedTextField(
                value = rules,
                onValueChange = { rules = it },
                label = { Text("Aturan grup") },
                modifier = Modifier.fillMaxWidth(),
                minLines = 2,
            )
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Sambutan:", modifier = Modifier.weight(1f))
                Switch(checked = welcomeEnabled, onCheckedChange = { welcomeEnabled = it })
            }
            OutlinedTextField(
                value = welcomeMessage,
                onValueChange = { welcomeMessage = it },
                label = { Text("Pesan sambutan") },
                modifier = Modifier.fillMaxWidth(),
            )
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Moderasi:", modifier = Modifier.weight(1f))
                Switch(checked = moderationEnabled, onCheckedChange = { moderationEnabled = it })
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Anti-link:", modifier = Modifier.weight(1f))
                Switch(checked = antiLink, onCheckedChange = { antiLink = it })
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Anti-spam:", modifier = Modifier.weight(1f))
                Switch(checked = antiSpam, onCheckedChange = { antiSpam = it })
            }
            OutlinedTextField(
                value = adminOnly,
                onValueChange = { adminOnly = it },
                label = { Text("Perintah khusus admin (pisah koma)") },
                modifier = Modifier.fillMaxWidth(),
            )
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(onClick = {
                    onSave(
                        GroupSetting(
                            groupId = groupId.trim(),
                            allowed = allowed,
                            prefix = prefix.trim().ifEmpty { null },
                            rules = rules.trim().ifEmpty { null },
                            welcomeEnabled = welcomeEnabled,
                            welcomeMessage = welcomeMessage.trim().ifEmpty { null },
                            moderationEnabled = moderationEnabled,
                            antiLink = antiLink,
                            antiSpam = antiSpam,
                            adminOnly = adminOnly.trim().ifEmpty { null },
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
fun GroupCard(
    group: GroupSetting,
    onEdit: () -> Unit,
    onDelete: () -> Unit,
) {
    Card(modifier = Modifier.fillMaxWidth()) {
        Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text(
                text = group.groupId,
                style = MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.Bold,
            )
            Text(
                text = if (group.allowed) "Bot aktif" else "Bot mati",
                style = MaterialTheme.typography.bodySmall,
                color = if (group.allowed) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.error,
            )
            if (group.prefix != null) {
                Text(
                    text = "Prefix: ${group.prefix}",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(onClick = onEdit) { Text("Edit") }
                Button(onClick = onDelete) { Text("Hapus") }
            }
        }
    }
}
