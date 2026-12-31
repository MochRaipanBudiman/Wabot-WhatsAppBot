package com.wabot.app.bot

import com.wabot.app.data.AutoReply
import com.wabot.app.data.CustomCommand
import com.wabot.app.data.GroupSetting

/**
 * Logika router pesan: prefix → perintah, auto-reply, AI.
 * Murni Kotlin, tanpa dependensi WhatsApp — mudah diuji.
 */
class MessageRouter(
    private val defaultPrefix: String = "!",
) {
    data class Routed(
        val reply: String? = null,
        val commandName: String? = null,
        val usedAutoReply: Boolean = false,
    )

    /**
     * Proses satu pesan. Urutan: perintah prefix → auto-reply → AI → null (tidak dibalas).
     */
    suspend fun route(
        body: String,
        isGroup: Boolean,
        prefix: String = defaultPrefix,
        commands: List<CustomCommand> = emptyList(),
        autoReplies: List<AutoReply> = emptyList(),
        groups: List<GroupSetting> = emptyList(),
        aiReply: suspend (String) -> String? = { null },
    ): Routed {
        val trimmed = body.trim()
        if (trimmed.isEmpty()) return Routed()

        // 1. Perintah dengan prefix
        if (trimmed.startsWith(prefix)) {
            val afterPrefix = trimmed.removePrefix(prefix).trim()
            if (afterPrefix.isEmpty()) return Routed()
            val parts = afterPrefix.split(Regex("\\s+"))
            val name = parts[0].lowercase()
            val args = parts.drop(1)
            if (!name.matches(Regex("[a-z0-9_-]+"))) return Routed()

            val allowedGroups = groups.filter { it.allowed }.map { it.groupId }
            val chosen = commands.firstOrNull { c ->
                c.enabled &&
                    nameMatches(c.name, name) &&
                    scopeAllowed(c.scope, isGroup, allowedGroups)
            }
            if (chosen != null) {
                val reply = renderTemplate(chosen.reply, mapOf(
                    "{prefix}" to prefix,
                    "{sender}" to senderLabel(isGroup),
                    "{args}" to args.joinToString(" "),
                    "{time}" to java.time.LocalDateTime.now()
                        .format(java.time.format.DateTimeFormatter.ofPattern("dd/MM HH:mm")),
                ))
                return Routed(reply = reply, commandName = chosen.name)
            }
            return Routed()
        }

        // 2. Auto-reply (di luar perintah)
        val auto = autoReplies.firstOrNull { a ->
            a.enabled && matchesKeyword(a, trimmed)
        }
        if (auto != null) {
            val reply = renderTemplate(auto.reply, mapOf(
                "{prefix}" to prefix,
                "{sender}" to senderLabel(isGroup),
                "{args}" to trimmed,
                "{time}" to java.time.LocalDateTime.now()
                    .format(java.time.format.DateTimeFormatter.ofPattern("dd/MM HH:mm")),
            ))
            return Routed(reply = reply, usedAutoReply = true)
        }

        // 3. AI fallback
        val aiText = aiReply(trimmed)
        if (aiText != null) return Routed(reply = aiText)

        return Routed()
    }

    private fun nameMatches(stored: String, input: String) =
        stored.lowercase() == input.lowercase()

    private fun scopeAllowed(scope: String, isGroup: Boolean, allowedGroups: List<String>): Boolean {
        return when (scope) {
            "all" -> true
            "private" -> !isGroup
            "group" -> isGroup
            else -> true
        }
    }

    private fun matchesKeyword(auto: AutoReply, text: String): Boolean {
        val kw = auto.keyword.trim().lowercase()
        val t = text.lowercase()
        return when (auto.match) {
            "exact" -> t == kw
            "starts" -> t.startsWith(kw)
            else -> t.contains(kw) // contains
        }
    }

    private fun senderLabel(isGroup: Boolean): String =
        if (isGroup) "grup" else "pengirim"

    private fun renderTemplate(template: String, vars: Map<String, String>): String {
        var out = template
        for ((key, value) in vars) {
            out = out.replace(key, value)
        }
        return out
    }
}