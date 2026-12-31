package ch.cannizzaro.ecasurveillance.test

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.net.Uri
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import org.json.JSONArray

/** Notifications : surveillance en cours, alarme en cours, et secours si l'app a été fermée. */
object Notifications {
    private const val WATCH = "surveillance"
    private const val RINGING = "alarme_en_cours"
    private const val BACKUP_FIRST = "secours_intermediaire"
    private const val BACKUP_CRITICAL = "secours_critique"
    const val ONGOING_ID = 1
    private const val BACKUP_ID = 2

    fun createChannels(context: Context) {
        val nm = context.getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(NotificationChannel(WATCH, "Surveillance en cours", NotificationManager.IMPORTANCE_LOW))
        // Le son de l'alarme est joué par l'app : cette notification est muette.
        nm.createNotificationChannel(NotificationChannel(RINGING, "Alarme en cours", NotificationManager.IMPORTANCE_HIGH).apply {
            setSound(null, null)
            enableVibration(false)
            lockscreenVisibility = Notification.VISIBILITY_PUBLIC
        })
        val alarm = AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build()
        for ((id, name, res) in listOf(
            Triple(BACKUP_FIRST, "Secours : alarmes 10 et 20 min", R.raw.notif_intermediaire),
            Triple(BACKUP_CRITICAL, "Secours : alarme 30 min et rappels", R.raw.notif_critique)
        )) nm.createNotificationChannel(NotificationChannel(id, name, NotificationManager.IMPORTANCE_HIGH).apply {
            setSound(Uri.parse("android.resource://${context.packageName}/$res"), alarm)
            enableVibration(true)
            lockscreenVisibility = Notification.VISIBILITY_PUBLIC
        })
    }

    private fun openApp(context: Context): PendingIntent = PendingIntent.getActivity(
        context, 0,
        Intent(context, MainActivity::class.java).setAction(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER),
        PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    )

    private fun build(context: Context, channel: String, title: String, text: String) =
        NotificationCompat.Builder(context, channel)
            .setSmallIcon(R.drawable.ic_notification)
            .setContentTitle(title)
            .setContentText(text)
            .setStyle(NotificationCompat.BigTextStyle().bigText(text))
            .setContentIntent(openApp(context))
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)

    fun ongoing(context: Context, alarm: String): Notification =
        if (alarm.isEmpty()) build(context, WATCH, "Surveillance en cours", "Toucher pour revenir au tableau.").setOngoing(true).build()
        else build(context, RINGING, "ALARME", "$alarm Toucher pour répondre.").setOngoing(true).setCategory(NotificationCompat.CATEGORY_ALARM).build()

    fun showOngoing(context: Context, alarm: String) =
        context.getSystemService(NotificationManager::class.java).notify(ONGOING_ID, ongoing(context, alarm))

    fun showBackup(context: Context, title: String, body: String, critical: Boolean) =
        context.getSystemService(NotificationManager::class.java).notify(
            BACKUP_ID,
            build(context, if (critical) BACKUP_CRITICAL else BACKUP_FIRST, title, body)
                .setCategory(NotificationCompat.CATEGORY_ALARM).setAutoCancel(true).build()
        )

    // ------------------------------------------------------------ secours programmés

    private fun backup(context: Context, index: Int, fill: Intent.() -> Unit = {}): PendingIntent = PendingIntent.getBroadcast(
        context, index, Intent(context, SecoursReceiver::class.java).apply(fill),
        PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    )

    /** Remplace toutes les notifications programmées par `json` : [{title, body, critical, at}]. */
    fun schedule(context: Context, json: String) {
        val am = context.getSystemService(AlarmManager::class.java)
        val prefs = context.getSharedPreferences("secours", Context.MODE_PRIVATE)
        val plan = JSONArray(json)
        val old = prefs.getInt("nombre", 0)
        if (old == 0 && plan.length() == 0) return
        context.getSystemService(NotificationManager::class.java).cancel(BACKUP_ID)
        for (i in plan.length() until old) am.cancel(backup(context, i))
        prefs.edit().putInt("nombre", plan.length()).apply()
        for (i in 0 until plan.length()) {
            val p = plan.getJSONObject(i)
            val intent = backup(context, i) {
                putExtra("title", p.getString("title"))
                putExtra("body", p.getString("body"))
                putExtra("critical", p.getBoolean("critical"))
            }
            val at = p.getDouble("at").toLong()
            if (Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms()) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, intent)
            else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, intent)
        }
    }
}

/** Échéance atteinte. App encore ouverte : son alarme suffit. App fermée : notification sonore. */
class SecoursReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (MainActivity.alive) return
        Notifications.createChannels(context)
        Notifications.showBackup(
            context, intent.getStringExtra("title") ?: "ALARME", intent.getStringExtra("body") ?: "", intent.getBooleanExtra("critical", true)
        )
    }
}

/** Garde l'app active écran verrouillé ou dans une autre app, tant qu'une équipe est à surveiller. */
class SurveillanceService : Service() {
    private var wakeLock: PowerManager.WakeLock? = null

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        ServiceCompat.startForeground(
            this, Notifications.ONGOING_ID, Notifications.ongoing(this, intent?.getStringExtra("alarm") ?: ""),
            if (Build.VERSION.SDK_INT >= 34) ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE else 0
        )
        if (wakeLock == null) {
            @Suppress("WakelockTimeout") // durée d'un engagement : relâché à l'arrêt du service
            wakeLock = getSystemService(PowerManager::class.java)
                .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "eca:surveillance").apply { acquire() }
        }
        return START_NOT_STICKY
    }

    /** App balayée : il ne reste que les notifications de secours, comme sur l'iPhone. */
    override fun onTaskRemoved(rootIntent: Intent?) = stopSelf()

    override fun onDestroy() {
        wakeLock?.release()
        wakeLock = null
    }
}
