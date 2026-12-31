package com.wabot.app.ui.viewmodel

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.wabot.app.data.CustomCommand
import com.wabot.app.data.WabotDatabase
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import javax.inject.Inject

@HiltViewModel
class CommandsViewModel @Inject constructor(
    private val database: WabotDatabase,
) : ViewModel() {

    val commands: StateFlow<List<CustomCommand>> = database.commandDao().getAll()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    fun saveCommand(command: CustomCommand) {
        viewModelScope.launch {
            database.commandDao().insert(command)
        }
    }

    fun deleteCommand(command: CustomCommand) {
        viewModelScope.launch {
            database.commandDao().delete(command)
        }
    }
}