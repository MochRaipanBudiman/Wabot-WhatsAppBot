package com.wabot.app.bot

import com.wabot.app.data.AutoReply
import com.wabot.app.data.CustomCommand
import com.wabot.app.data.GroupSetting
import com.wabot.app.data.WabotDatabase
import id.jawa.client.JaWaClient
import id.jawa.domain.store.FileAuthStore
import id.jawa.feature.messaging.MessageReceiver
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import java.nio.file.Path

/**
 * Implementasi engine berbasis JaWa (io.github.jochris:JaWa).
 * Koneksi WhatsApp asli; UI tinggal membaca state dan memanggil aksi.
 * Semua data (perintah, auto-reply, grup) dimuat dari Room database lokal.
 */
class JavaBotEngine(
    private val database: WabotDatabase? = null,
    private val router: MessageRouter = MessageRouter(),
) : BotEngine {

    private val _status = MutableStateFlow(BotStatus())
    override val status: StateFlow<BotStatus> = _status.asStateFlow()

    private var client: JaWaClient? = null

    override suspend fun start() {
        _status.value = _status.value.copy(state = BotState.CONNECTING)
        try {
            val signalDir = Path.of(System.getProperty("java.io.tmpdir"), "wabot-signal")
            val authStore = FileAuthStore(signalDir.resolve("auth.kv"))

            client = JaWaClient(authStore, signalDir).apply {
                listener(object : JaWaClient.Listener {
                    override fun onQr(qrStrings: List<String>) {
                        _status.value = _status.value.copy(
                            state = BotState.WAITING_QR,
                            qrCode = qrStrings.firstOrNull(),
                        )
                    }

                    override fun onPaired(jid: String, pushName: String, platform: String) {
                        _status.value = _status.value.copy(
                            connected = true,
                            state = BotState.LOGGED_IN,
                            qrCode = null,
                            deviceName = pushName,
                        )
                    }

                    override fun onConnected() {
                        _status.value = _status.value.copy(connected = true)
                    }

                    override fun onMessage(decoded: MessageReceiver.Decoded) {
                        handleDecoded(decoded)
                    }

                    override fun onTerminated(reason: JaWaClient.TerminationReason, detail: String, permanent: Boolean) {
                        _status.value = _status.value.copy(connected = false, state = BotState.DISCONNECTED)
                    }

                    override fun onError(t: Throwable) {
                        _status.value = _status.value.copy(state = BotState.ERROR, qrCode = t.message)
                    }
                })
            }
            client?.connect()
        } catch (e: Exception) {
            _status.value = _status.value.copy(state = BotState.ERROR, qrCode = e.message)
        }
    }

    override suspend fun stop() {
        client?.close()
        client = null
        _status.value = BotStatus()
    }

    override suspend fun restart() {
        stop()
        start()
    }

    private val scope = CoroutineScope(Dispatchers.IO)

    private fun handleDecoded(decoded: MessageReceiver.Decoded) {
        if (decoded.isStatus) return
        val chatJid = decoded.chatJid()
        val isGroup = chatJid.endsWith("@g.us")
        val body = decoded.text() ?: ""
        scope.launch {
            val routed = router.route(body, isGroup)
            routed.reply?.let { sendText(chatJid, it) }
        }
    }

    override suspend fun handleIncoming(
        chatJid: String,
        senderJid: String,
        isGroup: Boolean,
        body: String,
        fromMe: Boolean,
    ) {
        if (fromMe) return
        val routed = router.route(body, isGroup)
        routed.reply?.let { sendText(chatJid, it) }
    }

    override suspend fun sendText(chatJid: String, text: String) {
        client?.sendText(chatJid, text)
    }

    override suspend fun loadCommands(): List<CustomCommand> {
        return database?.commandDao()?.getAllList() ?: emptyList()
    }

    override suspend fun loadAutoReplies(): List<AutoReply> {
        return database?.autoReplyDao()?.getAllList() ?: emptyList()
    }

    override suspend fun loadGroups(): List<GroupSetting> {
        return database?.groupSettingDao()?.getAllList() ?: emptyList()
    }
}