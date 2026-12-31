package com.wabot.app

import android.app.Application
import com.wabot.app.data.DataStoreManager
import dagger.hilt.android.HiltAndroidApp

@HiltAndroidApp
class WabotApp : Application() {
    override fun onCreate() {
        super.onCreate()
        DataStoreManager.init(this)
    }
}