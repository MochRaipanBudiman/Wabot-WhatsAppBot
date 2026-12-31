package com.wabot.app.update

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class UpdateReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        // Dipicu saat update APK terpasang; bisa dipakai untuk restart service
    }
}