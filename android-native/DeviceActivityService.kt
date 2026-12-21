package app.poruch.friends

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import org.json.JSONObject
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
import java.util.Calendar
import kotlin.concurrent.thread

/**
 * Foreground Android service that reads device activity (screen lock/unlock events,
 * active foreground app via UsageStatsManager) and posts auto-status & sleep sessions
 * directly to the Poruch backend API even when the app window is closed.
 */
class DeviceActivityService : Service() {

    private val handler = Handler(Looper.getMainLooper())
    private var serverUrl: String = ""
    private var roomId: String = ""
    private var memberId: String = "a"

    private var screenOffAt: Long? = null
    private var lastPushedKey: String = ""
    private var lastMsgTs: Long = System.currentTimeMillis()
    private var running = false

    private val screenReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            val now = System.currentTimeMillis()
            when (intent?.action) {
                Intent.ACTION_SCREEN_OFF -> {
                    screenOffAt = now
                }
                Intent.ACTION_USER_PRESENT, Intent.ACTION_SCREEN_ON -> {
                    val offAt = screenOffAt
                    screenOffAt = null
                    if (offAt != null) {
                        val idleMinutes = (now - offAt) / 60_000L
                        val hour = Calendar.getInstance().get(Calendar.HOUR_OF_DAY)
                        // Treat 3.5h+ overnight screen-off as a detected sleep session
                        if (idleMinutes >= 210 && hour in 4..14) {
                            pushUpdate(
                                status = "free",
                                statusNote = "Щойно прокинувся(-лась)",
                                isScreenOn = true,
                                foregroundPkg = null,
                                sleepBedtime = offAt,
                                sleepWakeTime = now
                            )
                        }
                    }
                }
            }
        }
    }

    private val pollTask = object : Runnable {
        override fun run() {
            if (!running) return
            inspectAndSync()
            handler.postDelayed(this, POLL_INTERVAL_MS)
        }
    }

    private val msgPollTask = object : Runnable {
        override fun run() {
            if (!running) return
            checkFriendMessages()
            handler.postDelayed(this, MSG_POLL_INTERVAL_MS)
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        createChannel()
        val notif = buildNotification("Фонове зчитування активності увімкнено")
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            startForeground(
                NOTIF_ID,
                notif,
                android.content.pm.ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
            )
        } else {
            startForeground(NOTIF_ID, notif)
        }
        val filter = IntentFilter().apply {
            addAction(Intent.ACTION_SCREEN_OFF)
            addAction(Intent.ACTION_SCREEN_ON)
            addAction(Intent.ACTION_USER_PRESENT)
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            registerReceiver(screenReceiver, filter, Context.RECEIVER_NOT_EXPORTED)
        } else {
            registerReceiver(screenReceiver, filter)
        }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        intent?.getStringExtra(EXTRA_SERVER_URL)?.let { serverUrl = it.trimEnd('/') }
        intent?.getStringExtra(EXTRA_ROOM_ID)?.let { roomId = it }
        intent?.getStringExtra(EXTRA_MEMBER_ID)?.let { memberId = it }

        if (!running && serverUrl.isNotEmpty() && roomId.isNotEmpty()) {
            running = true
            handler.post(pollTask)
            handler.postDelayed(msgPollTask, 5_000L)
        }
        return START_STICKY
    }

    private fun inspectAndSync() {
        val pm = getSystemService(POWER_SERVICE) as PowerManager
        val isScreenOn = pm.isInteractive
        val now = System.currentTimeMillis()
        val hour = Calendar.getInstance().get(Calendar.HOUR_OF_DAY)

        val foregroundPkg = if (isScreenOn) getLatestForegroundPackage(now) else null
        val (status, note) = classifyActivity(isScreenOn, hour, foregroundPkg)

        val dedupeKey = "$status|$note|$isScreenOn"
        if (dedupeKey == lastPushedKey) return
        lastPushedKey = dedupeKey

        pushUpdate(status, note, isScreenOn, foregroundPkg, null, null)
    }

    private fun classifyActivity(isScreenOn: Boolean, hour: Int, pkg: String?): Pair<String, String> {
        if (!isScreenOn) {
            val offAt = screenOffAt ?: return "busy" to "Екран вимкнено"
            val offMin = (System.currentTimeMillis() - offAt) / 60_000L
            return if (offMin >= 35 && (hour >= 22 || hour <= 8)) {
                "sleep" to "Спить (телефон неактивний)"
            } else {
                "busy" to "Телефон заблоковано"
            }
        }
        val lower = pkg?.lowercase() ?: ""
        return when {
            lower.contains("classroom") || lower.contains("zoom") || lower.contains("teams") ||
                lower.contains("meet") || lower.contains("duolingo") || lower.contains("notion") ->
                "school" to "Зайнята в школі / навчанні"
            lower.contains("spotify") || lower.contains("music") || lower.contains("soundcloud") ->
                "free" to "Слухає музику"
            lower.contains("netflix") || lower.contains("youtube") || lower.contains("twitch") ->
                "busy" to "Дивиться відео"
            lower.contains("telegram") || lower.contains("instagram") || lower.contains("whatsapp") ->
                "free" to "У месенджері"
            lower.contains("maps") || lower.contains("uber") || lower.contains("bolt") ->
                "commute" to "У дорозі"
            else -> "free" to "Онлайн"
        }
    }

    private fun getLatestForegroundPackage(now: Long): String? {
        return try {
            val usm = getSystemService(USAGE_STATS_SERVICE) as UsageStatsManager
            val events = usm.queryEvents(now - 2 * 60_000L, now)
            val event = UsageEvents.Event()
            var latestPkg: String? = null
            var latestTs = 0L
            while (events.hasNextEvent()) {
                events.getNextEvent(event)
                if (event.eventType == UsageEvents.Event.ACTIVITY_RESUMED && event.timeStamp > latestTs) {
                    latestTs = event.timeStamp
                    latestPkg = event.packageName
                }
            }
            latestPkg
        } catch (_: Exception) {
            null
        }
    }

    private fun pushUpdate(
        status: String,
        statusNote: String,
        isScreenOn: Boolean,
        foregroundPkg: String?,
        sleepBedtime: Long?,
        sleepWakeTime: Long?
    ) {
        if (serverUrl.isEmpty() || roomId.isEmpty()) return
        thread {
            try {
                val url = URL("$serverUrl/api/rooms/$roomId/device-activity")
                val conn = (url.openConnection() as HttpURLConnection).apply {
                    requestMethod = "POST"
                    setRequestProperty("Content-Type", "application/json")
                    connectTimeout = 8000
                    readTimeout = 8000
                    doOutput = true
                }
                val payload = JSONObject().apply {
                    put("memberId", memberId)
                    put("status", status)
                    put("statusNote", statusNote)
                    put("isScreenOn", isScreenOn)
                    put("lastActivityAt", System.currentTimeMillis())
                    if (foregroundPkg != null) put("foregroundApp", foregroundPkg)
                    if (sleepBedtime != null && sleepWakeTime != null) {
                        put(
                            "sleepEvent",
                            JSONObject().apply {
                                put("bedtime", sleepBedtime)
                                put("wakeTime", sleepWakeTime)
                                put("quality", 4)
                                put("note", "Зчитано за блокуванням екрана Android")
                            }
                        )
                    }
                }
                OutputStreamWriter(conn.outputStream).use { it.write(payload.toString()) }
                conn.responseCode // trigger request
                conn.disconnect()
            } catch (_: Exception) {
                // Retry on next poll cycle
            }
        }
    }

    private fun checkFriendMessages() {
        if (serverUrl.isEmpty() || roomId.isEmpty()) return
        thread {
            try {
                val url = URL("$serverUrl/api/rooms/$roomId/notifications-since?memberId=$memberId&since=$lastMsgTs")
                val conn = (url.openConnection() as HttpURLConnection).apply {
                    requestMethod = "GET"
                    connectTimeout = 8000
                    readTimeout = 8000
                }
                if (conn.responseCode in 200..299) {
                    val body = conn.inputStream.bufferedReader().use { it.readText() }
                    val json = JSONObject(body)
                    val items = json.optJSONArray("items")
                    if (items != null) {
                        for (i in 0 until items.length()) {
                            val item = items.getJSONObject(i)
                            val title = item.optString("title", "Poruch")
                            val text = item.optString("body", "Нове повідомлення")
                            val ts = item.optLong("createdAt", System.currentTimeMillis())
                            if (ts > lastMsgTs) lastMsgTs = ts
                            postHeartMessageNotification(title, text, MSG_NOTIF_BASE_ID + i)
                        }
                    }
                    val latestAt = json.optLong("latestAt", lastMsgTs)
                    if (latestAt > lastMsgTs) lastMsgTs = latestAt
                }
                conn.disconnect()
            } catch (_: Exception) {
                // Retry next cycle
            }
        }
    }

    private fun postHeartMessageNotification(title: String, body: String, notifId: Int) {
        val launch = packageManager.getLaunchIntentForPackage(packageName)?.apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        }
        val pending = PendingIntent.getActivity(
            this,
            notifId,
            launch,
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )
        val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Notification.Builder(this, MSG_CHANNEL_ID)
        } else {
            @Suppress("DEPRECATION")
            Notification.Builder(this)
        }
        val notif = builder
            .setContentTitle(title)
            .setContentText(body)
            .setSmallIcon(R.drawable.ic_stat_heart)
            .setAutoCancel(true)
            .setContentIntent(pending)
            .build()
        val nm = getSystemService(NOTIFICATION_SERVICE) as NotificationManager
        nm.notify(notifId, notif)
    }

    private fun createChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val nm = getSystemService(NOTIFICATION_SERVICE) as NotificationManager
            val bgChannel = NotificationChannel(
                CHANNEL_ID,
                "Poruch — активність пристрою і сон",
                NotificationManager.IMPORTANCE_LOW
            )
            val msgChannel = NotificationChannel(
                MSG_CHANNEL_ID,
                "Poruch — повідомлення від друга",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "Повідомлення, емодзі-нагадування та події зі значком сердечка"
                enableVibration(true)
            }
            nm.createNotificationChannel(bgChannel)
            nm.createNotificationChannel(msgChannel)
        }
    }

    private fun buildNotification(text: String): Notification {
        val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Notification.Builder(this, CHANNEL_ID)
        } else {
            @Suppress("DEPRECATION")
            Notification.Builder(this)
        }
        return builder
            .setContentTitle("Poruch · Трекер активності")
            .setContentText(text)
            .setSmallIcon(R.drawable.ic_stat_heart)
            .setOngoing(true)
            .build()
    }

    override fun onDestroy() {
        running = false
        handler.removeCallbacks(pollTask)
        handler.removeCallbacks(msgPollTask)
        try {
            unregisterReceiver(screenReceiver)
        } catch (_: Exception) {
            // ignored
        }
        super.onDestroy()
    }

    companion object {
        const val CHANNEL_ID = "poruch_activity_channel"
        const val MSG_CHANNEL_ID = "poruch_messages_channel"
        const val NOTIF_ID = 4102
        const val MSG_NOTIF_BASE_ID = 5200
        const val POLL_INTERVAL_MS = 60_000L
        const val MSG_POLL_INTERVAL_MS = 20_000L
        const val EXTRA_SERVER_URL = "serverUrl"
        const val EXTRA_ROOM_ID = "roomId"
        const val EXTRA_MEMBER_ID = "memberId"
    }
}
