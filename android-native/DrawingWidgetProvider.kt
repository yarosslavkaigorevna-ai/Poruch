package app.poruch.friends

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.BitmapFactory
import android.util.Base64
import android.widget.RemoteViews
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

/**
 * Android home-screen widget displaying the latest shared drawing from Poruch.
 * Tap the widget to open the app and draw back!
 */
class DrawingWidgetProvider : AppWidgetProvider() {

    companion object {
        const val PREFS_NAME = "poruch_widget_prefs"
        const val KEY_SERVER_URL = "server_url"
        const val KEY_ROOM_ID = "room_id"
        const val DRAWING_FILE = "latest_drawing.jpg"

        private val executor = Executors.newSingleThreadExecutor()

        fun saveDrawingAndRefresh(ctx: Context, dataUrl: String?, serverUrl: String?, roomId: String?) {
            val prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            prefs.edit().apply {
                if (!serverUrl.isNullOrBlank()) putString(KEY_SERVER_URL, serverUrl.trimEnd('/'))
                if (!roomId.isNullOrBlank()) putString(KEY_ROOM_ID, roomId)
                apply()
            }

            if (!dataUrl.isNullOrBlank() && dataUrl.contains(",")) {
                try {
                    val base64Part = dataUrl.substringAfter(",")
                    val bytes = Base64.decode(base64Part, Base64.DEFAULT)
                    File(ctx.filesDir, DRAWING_FILE).writeBytes(bytes)
                } catch (_: Exception) {
                    // ignore malformed image
                }
            }

            refreshAllWidgets(ctx)
        }

        fun refreshAllWidgets(ctx: Context) {
            val mgr = AppWidgetManager.getInstance(ctx)
            val ids = mgr.getAppWidgetIds(ComponentName(ctx, DrawingWidgetProvider::class.java))
            if (ids.isEmpty()) return
            for (id in ids) {
                updateWidgetView(ctx, mgr, id)
            }
        }

        private fun updateWidgetView(ctx: Context, mgr: AppWidgetManager, widgetId: Int) {
            val views = RemoteViews(ctx.packageName, R.layout.widget_drawing)

            val launchIntent = ctx.packageManager.getLaunchIntentForPackage(ctx.packageName)?.apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
            }
            val pending = PendingIntent.getActivity(
                ctx,
                0,
                launchIntent,
                PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
            )
            views.setOnClickPendingIntent(R.id.widget_root, pending)

            val file = File(ctx.filesDir, DRAWING_FILE)
            if (file.exists()) {
                val bmp = BitmapFactory.decodeFile(file.absolutePath)
                if (bmp != null) {
                    views.setImageViewBitmap(R.id.widget_drawing_image, bmp)
                }
            }
            mgr.updateAppWidget(widgetId, views)
        }
    }

    override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
        for (id in appWidgetIds) {
            updateWidgetView(context, appWidgetManager, id)
        }
        // Fetch fresh drawing from server in background
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val serverUrl = prefs.getString(KEY_SERVER_URL, "") ?: ""
        val roomId = prefs.getString(KEY_ROOM_ID, "") ?: ""
        if (serverUrl.isNotBlank() && roomId.isNotBlank()) {
            executor.execute {
                try {
                    val conn = URL("$serverUrl/api/rooms/$roomId/drawing.png").openConnection() as HttpURLConnection
                    conn.connectTimeout = 5000
                    conn.readTimeout = 5000
                    if (conn.responseCode == 200) {
                        val bytes = conn.inputStream.readBytes()
                        if (bytes.isNotEmpty()) {
                            File(context.filesDir, DRAWING_FILE).writeBytes(bytes)
                            refreshAllWidgets(context)
                        }
                    }
                    conn.disconnect()
                } catch (_: Exception) {
                    // Keep cached drawing when offline
                }
            }
        }
    }
}
