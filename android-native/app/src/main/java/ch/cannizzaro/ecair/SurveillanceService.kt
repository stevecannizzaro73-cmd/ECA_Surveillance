package ch.cannizzaro.ecair

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.os.IBinder
import android.os.PowerManager
import androidx.core.content.ContextCompat
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.launch

class SurveillanceService : Service() {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private val model get() = (application as ECAirApplication).surveillance
    private var monitoring: Job? = null

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == SILENCE) {
            model.silence()
            if (monitoring == null) stopSelf(startId)
            return START_NOT_STICKY
        }

        val manager = getSystemService(NotificationManager::class.java)
        manager.createNotificationChannel(NotificationChannel(CHANNEL, "Surveillance ARI", NotificationManager.IMPORTANCE_LOW))
        try {
            startForeground(NOTIFICATION, notification(null))
        } catch (_: SecurityException) {
            stopSelf(startId)
            return START_NOT_STICKY
        }
        model.setServiceRunning(true)

        if (monitoring == null) {
            monitoring = scope.launch {
                launch {
                    val power = getSystemService(PowerManager::class.java)
                    val wakeLock = power.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "ECAir:Surveillance").apply {
                        setReferenceCounted(false)
                    }
                    model.state.map { state -> state.teams.any { it.status == Status.ACTIVE } }
                        .distinctUntilChanged().collectLatest { active ->
                            if (!active) return@collectLatest
                            try {
                                while (true) {
                                    wakeLock.acquire(90_000L)
                                    delay(60_000L)
                                }
                            } finally {
                                if (wakeLock.isHeld) wakeLock.release()
                            }
                        }
                }
                launch {
                    val signals = AlertSignals(this@SurveillanceService)
                    model.state.map { state ->
                        if (state.signalsMuted || state.interrupted) null else state.alert
                    }.distinctUntilChanged().collectLatest { alert ->
                        if (alert != null) {
                            val state = model.state.value
                            signals.play(alert.type, state.soundEnabled, state.vibrationEnabled, state.flashEnabled)
                        }
                    }
                }
                model.state.map { state ->
                    (state.teams.any { it.status != Status.READY } || state.alert != null) to state.alert
                }.distinctUntilChanged().collect { (engaged, alert) ->
                    if (!engaged) stopSelf()
                    else manager.notify(NOTIFICATION, notification(alert))
                }
            }
        }
        return START_NOT_STICKY
    }

    override fun onDestroy() {
        scope.cancel()
        model.setServiceRunning(false)
        stopForeground(STOP_FOREGROUND_REMOVE)
        super.onDestroy()
    }

    private fun notification(alert: Alert?): Notification {
        val open = PendingIntent.getActivity(
            this, 0, Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_IMMUTABLE
        )
        val builder = Notification.Builder(this, CHANNEL)
            .setSmallIcon(android.R.drawable.ic_dialog_alert)
            .setContentTitle(if (alert == null) "Surveillance ARI en cours" else "Alerte ECAir")
            .setContentText(alert?.let { "${it.teamLabel} · ${it.message}" } ?: "Ouvrir ECAir pour consulter les équipes")
            .setVisibility(Notification.VISIBILITY_PRIVATE)
            .setContentIntent(open)
            .setOnlyAlertOnce(true)
            .setOngoing(true)
        if (alert != null) {
            val silence = PendingIntent.getService(
                this, 1, Intent(this, SurveillanceService::class.java).setAction(SILENCE),
                PendingIntent.FLAG_IMMUTABLE
            )
            builder.addAction(Notification.Action.Builder(null, "Couper les signaux", silence).build())
        }
        return builder.build()
    }

    companion object {
        private const val CHANNEL = "surveillance"
        private const val NOTIFICATION = 1
        private const val SILENCE = "ch.cannizzaro.ecair.SILENCE"

        fun start(context: Context) {
            try {
                ContextCompat.startForegroundService(context, Intent(context, SurveillanceService::class.java))
            } catch (_: IllegalStateException) {
                // The UI reports the missing foreground service.
            } catch (_: SecurityException) {
                // Device policy may restrict foreground services.
            }
        }
    }
}
