package com.wabot.app

import android.app.Application
import android.util.Log
import com.wabot.app.data.DataStoreManager
import dagger.hilt.android.HiltAndroidApp
import java.io.File

@HiltAndroidApp
class WabotApp : Application() {
    override fun onCreate() {
        super.onCreate()
        Thread.setDefaultUncaughtExceptionHandler { thread, throwable ->
            try {
                val file = File(getExternalFilesDir(null), "crash.log")
                file.writeText("Thread: ${thread.name}\n${throwable.stackTraceToString()}")
            } catch (e: Exception) {
                Log.e("WABOT", "Failed to write crash log", e)
            }
            // Re-throw to let system handle
            val defaultHandler = Thread.getDefaultUncaughtExceptionHandler()
            defaultHandler?.uncaughtException(thread, throwable)
        }
        try {
            DataStoreManager.init(this)
        } catch (e: Exception) {
            Log.e("WABOT", "DataStoreManager init failed", e)
        }
    }
}