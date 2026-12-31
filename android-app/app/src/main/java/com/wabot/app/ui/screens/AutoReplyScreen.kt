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
import com.wabot.app.data.AutoReply
import com.wabot.app.ui.viewmodel.AutoReplyViewModel

@Composable
fun AutoReplyScreen(viewModel: AutoReplyViewModel = hiltViewModel()) {
    val autoReplies by viewModel.autoReplies.collectAsState()
    var showForm by remember { mutableStateOf(false) }
    var editingReply by remember { mutableStateOf<AutoReply?>(null) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Text(
            text = "Auto-reply",
            style = MaterialTheme.typography.headlineSmall,
            fontWeight = FontWeight.Bold,
        )
        Text(
            text = "Balasan otomatis berdasarkan kata kunci.",
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )

        Button(onClick = { showForm = true; editingReply = null }) {
            Text("+ Tambah Auto-reply")
        }

        if (showForm) {
            AutoReplyForm(
                reply = editingReply,
                onSave = { r ->
                    viewModel.saveReply(r)
                    showForm = false
                    editingReply = null
                },
                onCancel = { showForm = false; editingReply = null },
            )
        }

        if (autoReplies.isEmpty()) {
            Card(modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Text(
                        text = "Belum ada auto-reply.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    Spacer(modifier = Modifier.height(8.dp))
                    Text(
                        text = "Ketuk tombol di atas untuk menambah auto-reply baru.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            }
        } else {
            LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                items(autoReplies) { r ->
                    AutoReplyCard(
                        reply = r,
                        onEdit = { editingReply = r; showForm = true },
                        onDelete = { viewModel.deleteReply(r) },
                    )
                }
            }
        }
    }
}

@Composable
fun AutoReplyForm(
    reply: AutoReply?,
    onSave: (AutoReply) -> Unit,
    onCancel: () -> Unit,
) {
    var keyword by remember { mutableStateOf(reply?.keyword ?: "") }
    var match by remember { mutableStateOf(reply?.match ?: "contains") }
    var replyText by remember { mutableStateOf(reply?.reply ?: "") }
    var scope by remember { mutableStateOf(reply?.scope ?: "all") }

    Card(modifier = Modifier.fillMaxWidth()) {
        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(
                text = if (reply == null) "Auto-reply Baru" else "Edit Auto-reply",
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.Bold,
            )
            OutlinedTextField(
                value = keyword,
                onValueChange = { keyword = it },
                label = { Text("Kata kunci") },
                modifier = Modifier.fillMaxWidth(),
            )
            OutlinedTextField(
                value = match,
                onValueChange = { match = it },
                label = { Text("Pencocokan (contains/starts/exact)") },
                modifier = Modifier.fillMaxWidth(),
            )
            OutlinedTextField(
                value = replyText,
                onValueChange = { replyText = it },
                label = { Text("Balasan") },
                modifier = Modifier.fillMaxWidth(),
                minLines = 3,
            )
            OutlinedTextField(
                value = scope,
                onValueChange = { scope = it },
                label = { Text("Scope (all/private/groups/selected)") },
                modifier = Modifier.fillMaxWidth(),
            )
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(onClick = {
                    onSave(
                        AutoReply(
                            id = reply?.id ?: 0,
                            keyword = keyword.trim(),
                            match = match.trim().lowercase(),
                            reply = replyText.trim(),
                            scope = scope.trim().lowercase(),
                            enabled = reply?.enabled ?: true,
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
fun AutoReplyCard(
    reply: AutoReply,
    onEdit: () -> Unit,
    onDelete: () -> Unit,
) {
    Card(modifier = Modifier.fillMaxWidth()) {
        Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text(
                text = reply.keyword,
                style = MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.Bold,
            )
            Text(
                text = "${reply.match} · ${reply.scope}",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            Text(
                text = reply.reply,
                style = MaterialTheme.typography.bodyMedium,
            )
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(onClick = onEdit) { Text("Edit") }
                Button(onClick = onDelete) { Text("Hapus") }
            }
        }
    }
}
