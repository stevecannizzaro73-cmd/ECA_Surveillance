package ch.cannizzaro.ecair

import android.content.Context
import android.os.SystemClock
import android.provider.Settings
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.longPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.flow.first
import kotlinx.serialization.json.Json

private val Context.surveillanceStore by preferencesDataStore("surveillance")

internal class SurveillanceStore(private val context: Context) {
    private val data = stringPreferencesKey("session-v1")
    private val boot = longPreferencesKey("boot-count")
    private val savedAt = longPreferencesKey("saved-elapsed")
    private val format = Json { ignoreUnknownKeys = true }

    suspend fun read(): ScreenState? {
        val preferences = context.surveillanceStore.data.first()
        val state = preferences[data]?.let { format.decodeFromString<ScreenState>(it) } ?: return null
        val now = SystemClock.elapsedRealtime()
        val savedBoot = preferences[boot]
        val lastSnapshot = preferences[savedAt] ?: 0
        val sameBoot = savedBoot != null && savedBoot >= 0 && savedBoot == currentBoot() && now >= lastSnapshot
        val active = state.teams.any { it.status == Status.ACTIVE }
        return state.copy(
            teams = state.teams.map { team ->
                if (team.status == Status.ACTIVE) team.pause(if (sameBoot) now else lastSnapshot) else team
            },
            now = now,
            interrupted = active || state.interrupted
        )
    }

    suspend fun write(state: ScreenState) {
        context.surveillanceStore.edit { preferences ->
            preferences[data] = format.encodeToString(ScreenState.serializer(), state)
            preferences[boot] = currentBoot()
            preferences[savedAt] = state.now
        }
    }

    private fun currentBoot(): Long = Settings.Global.getInt(context.contentResolver, Settings.Global.BOOT_COUNT, -1).toLong()
}
