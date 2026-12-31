package com.wabot.app.ui.viewmodel

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.wabot.app.bot.BotEngine
import com.wabot.app.bot.BotState
import com.wabot.app.data.AutoReply
import com.wabot.app.data.Broadcast
import com.wabot.app.data.CustomCommand
import com.wabot.app.data.WabotDatabase
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import javax.inject.Inject

@HiltViewModel
class DashboardViewModel @Inject constructor(
    private val botEngine: BotEngine,
    private val database: WabotDatabase,
) : ViewModel() {

    val botStatus: StateFlow<com.wabot.app.bot.BotStatus> = botEngine.status
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), com.wabot.app.bot.BotStatus())

    val commands: StateFlow<List<CustomCommand>> = database.commandDao().getAll()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    val autoReplies: StateFlow<List<AutoReply>> = database.autoReplyDao().getAll()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    val broadcasts: StateFlow<List<Broadcast>> = database.broadcastDao().getAll()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    fun startBot() {
        viewModelScope.launch { botEngine.start() }
    }

    fun stopBot() {
        viewModelScope.launch { botEngine.stop() }
    }

    fun restartBot() {
        viewModelScope.launch { botEngine.restart() }
    }
}