package com.wabot.app.bot

import com.wabot.app.data.AutoReply
import com.wabot.app.data.Broadcast
import com.wabot.app.data.CustomCommand
import com.wabot.app.data.GroupSetting

/**
 * State koneksi & status bot yang dilihat UI.
 */
data class BotStatus(
    val connected: Boolean = false,
    val state: BotState = BotState.DISCONNECTED,
    val qrCode: String? = null,
    val deviceName: String = "WABOT!",
)

enum class BotState {
    DISCONNECTED, CONNECTING, WAITING_QR, LOGGED_IN, ERROR
}

/**
 * Hasil satu pesan yang sudah diproses router.
 */
data class RoutedMessage(
    val reply: String?,
    val matchedCommand: String? = null,
)

/**
 * Kontrak inti bot: UI dan engine berkomunikasi lewat interface ini
 * supaya engine bisa diganti (Cobalt/whatsappweb4j, Baileys, dsb.) tanpa
 * mengubah UI.
 */
interface BotEngine {
    val status: kotlinx.coroutines.flow.StateFlow<BotStatus>

    suspend fun start()
    suspend fun stop()
    suspend fun restart()

    /** Proses satu pesan masuk; balasan dikirim langsung ke WhatsApp. */
    suspend fun handleIncoming(
        chatJid: String,
        senderJid: String,
        isGroup: Boolean,
        body: String,
        fromMe: Boolean,
    )

    /** Balasan langsung ke chat (dipakai auto-reply / AI di luar router). */
    suspend fun sendText(chatJid: String, text: String)

    /** Data yang dibutuhkan router, diambil dari database. */
    suspend fun loadCommands(): List<CustomCommand>
    suspend fun loadAutoReplies(): List<AutoReply>
    suspend fun loadGroups(): List<GroupSetting>
}