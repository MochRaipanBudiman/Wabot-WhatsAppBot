package com.wabot.app.update

import com.wabot.app.data.WabotDatabase
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import org.json.JSONObject

/**
 * Memeriksa GitHub Releases repo WABOT dan membandingkan dengan versi lokal.
 */
class UpdateChecker(
    private val http: OkHttpClient = OkHttpClient(),
) {
    data class Release(
        val version: String,
        val apkUrl: String,
        val body: String,
    )

    data class Result(
        val available: Boolean,
        val currentVersion: String,
        val latest: Release?,
    )

    suspend fun check(currentVersion: String): Result = withContext(Dispatchers.IO) {
        try {
            val req = Request.Builder()
                .url("https://api.github.com/repos/MochRaipanBudiman/Wabot-WhatsAppBot/releases/latest")
                .header("Accept", "application/vnd.github+json")
                .build()
            val resp = http.newCall(req).execute()
            if (!resp.isSuccessful) {
                return@withContext Result(false, currentVersion, null)
            }
            val json = JSONObject(resp.body?.string() ?: "{}")
            val tagName = json.optString("tag_name", "")
            val version = tagName.removePrefix("v")
            val assets = json.optJSONArray("assets")
            var apkUrl = ""
            if (assets != null) {
                for (i in 0 until assets.length()) {
                    val asset = assets.getJSONObject(i)
                    val name = asset.optString("name", "")
                    if (name.endsWith(".apk")) {
                        apkUrl = asset.optString("browser_download_url", "")
                        break
                    }
                }
            }
            val newer = isNewer(version, currentVersion)
            Result(
                available = newer && apkUrl.isNotEmpty(),
                currentVersion = currentVersion,
                latest = if (newer) Release(version, apkUrl, json.optString("body", "")) else null,
            )
        } catch (e: Exception) {
            Result(false, currentVersion, null)
        }
    }

    /** Bandingkan versi semver sederhana "1.2.3" vs "1.2.4". */
    private fun isNewer(latest: String, current: String): Boolean {
        fun parse(v: String): IntArray {
            val parts = v.split(".").map { it.trim().toIntOrNull() ?: 0 }
            return IntArray(3) { i -> parts.getOrElse(i) { 0 } }
        }
        val l = parse(latest)
        val c = parse(current)
        for (i in 0..2) {
            if (l[i] > c[i]) return true
            if (l[i] < c[i]) return false
        }
        return false
    }
}