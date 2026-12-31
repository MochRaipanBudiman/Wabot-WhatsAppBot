package com.wabot.app.ui.viewmodel

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.wabot.app.data.AutoReply
import com.wabot.app.data.Broadcast
import com.wabot.app.data.GroupSetting
import com.wabot.app.data.WabotDatabase
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import javax.inject.Inject

@HiltViewModel
class AutoReplyViewModel @Inject constructor(
    private val database: WabotDatabase,
) : ViewModel() {
    val autoReplies: StateFlow<List<AutoReply>> = database.autoReplyDao().getAll()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    fun saveReply(reply: AutoReply) {
        viewModelScope.launch { database.autoReplyDao().insert(reply) }
    }

    fun deleteReply(reply: AutoReply) {
        viewModelScope.launch { database.autoReplyDao().deleteById(reply.id) }
    }
}

@HiltViewModel
class BroadcastViewModel @Inject constructor(
    private val database: WabotDatabase,
) : ViewModel() {
    val broadcasts: StateFlow<List<Broadcast>> = database.broadcastDao().getAll()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    fun saveBroadcast(broadcast: Broadcast) {
        viewModelScope.launch { database.broadcastDao().insert(broadcast) }
    }

    fun deleteBroadcast(broadcast: Broadcast) {
        viewModelScope.launch { database.broadcastDao().deleteById(broadcast.id) }
    }
}

@HiltViewModel
class GroupsViewModel @Inject constructor(
    private val database: WabotDatabase,
) : ViewModel() {
    val groups: StateFlow<List<GroupSetting>> = database.groupSettingDao().getAll()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    fun saveGroup(setting: GroupSetting) {
        viewModelScope.launch { database.groupSettingDao().insert(setting) }
    }

    fun deleteGroup(groupId: String) {
        viewModelScope.launch { database.groupSettingDao().deleteById(groupId) }
    }
}
