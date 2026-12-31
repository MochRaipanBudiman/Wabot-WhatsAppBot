package com.wabot.app.di

import android.content.Context
import com.wabot.app.bot.BotEngine
import com.wabot.app.bot.JavaBotEngine
import com.wabot.app.data.WabotDatabase
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.android.qualifiers.ApplicationContext
import dagger.hilt.components.SingletonComponent
import javax.inject.Singleton

@Module
@InstallIn(SingletonComponent::class)
object AppModule {

    @Provides
    @Singleton
    fun provideDatabase(@ApplicationContext context: Context): WabotDatabase {
        return WabotDatabase.getInstance(context)
    }

    @Provides
    @Singleton
    fun provideBotEngine(database: WabotDatabase): BotEngine {
        return JavaBotEngine(database = database)
    }
}