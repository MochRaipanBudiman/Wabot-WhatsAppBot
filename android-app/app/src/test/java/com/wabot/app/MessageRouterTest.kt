package com.wabot.app

import com.wabot.app.bot.MessageRouter
import com.wabot.app.data.AutoReply
import com.wabot.app.data.CustomCommand
import com.wabot.app.data.GroupSetting
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Test

class MessageRouterTest {

    private val router = MessageRouter("!")

    @Test
    fun `perintah prefix dikenali dan dibalas`() = runTest {
        val cmd = CustomCommand(name = "sapa", description = "Menyapa", reply = "Halo {sender}!", scope = "all")
        val routed = router.route("!sapa", false, commands = listOf(cmd))
        assertEquals("sapa", routed.commandName)
        assertNotNull(routed.reply)
    }

    @Test
    fun `perintah grup tidak muncul di chat pribadi`() = runTest {
        val cmd = CustomCommand(name = "grupcmd", reply = "Hai grup", scope = "group")
        val routed = router.route("!grupcmd", false, commands = listOf(cmd))
        assertNull(routed.commandName)
        assertNull(routed.reply)
    }

    @Test
    fun `perintah pribadi tidak muncul di grup`() = runTest {
        val cmd = CustomCommand(name = "privcmd", reply = "Hai pribadi", scope = "private")
        val routed = router.route("!privcmd", true, commands = listOf(cmd))
        assertNull(routed.commandName)
    }

    @Test
    fun `perintah nonaktif diabaikan`() = runTest {
        val cmd = CustomCommand(name = "matI", reply = "x", enabled = false)
        val routed = router.route("!mati", false, commands = listOf(cmd))
        assertNull(routed.commandName)
    }

    @Test
    fun `auto-reply contains cocok`() = runTest {
        val auto = AutoReply(keyword = "terima kasih", match = "contains", reply = "Sama-sama!")
        val routed = router.route("makasih terima kasih banyak", false, autoReplies = listOf(auto))
        assertEquals("Sama-sama!", routed.reply)
    }

    @Test
    fun `auto-reply starts cocok`() = runTest {
        val auto = AutoReply(keyword = "halo", match = "starts", reply = "Hai!")
        val routed = router.route("halo dunia", false, autoReplies = listOf(auto))
        assertEquals("Hai!", routed.reply)
        assertNull(router.route("ohalo", false, autoReplies = listOf(auto)).reply)
    }

    @Test
    fun `auto-reply exact cocok persis`() = runTest {
        val auto = AutoReply(keyword = "ping", match = "exact", reply = "pong")
        val routed = router.route("ping", false, autoReplies = listOf(auto))
        assertEquals("pong", routed.reply)
        assertNull(router.route("ping bro", false, autoReplies = listOf(auto)).reply)
    }

    @Test
    fun `prefix kustom dipakai`() = runTest {
        val cmd = CustomCommand(name = "test", reply = "ok", scope = "all")
        val routed = router.route("/test", false, prefix = "/", commands = listOf(cmd))
        assertEquals("test", routed.commandName)
    }

    @Test
    fun `pesan tanpa prefix masuk auto-reply bukan perintah`() = runTest {
        val auto = AutoReply(keyword = "jam", match = "contains", reply = "Sekarang")
        val routed = router.route("jam berapa sekarang", false, autoReplies = listOf(auto))
        assertNotNull(routed.reply)
        assertNull(routed.commandName)
    }

    @Test
    fun `template args dirender`() = runTest {
        val cmd = CustomCommand(name = "echo", reply = "Kamu bilang: {args}", scope = "all")
        val routed = router.route("!echo halo dunia", false, commands = listOf(cmd))
        assertEquals("Kamu bilang: halo dunia", routed.reply)
    }
}