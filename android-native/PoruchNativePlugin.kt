package app.poruch.friends

import android.app.AppOpsManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.os.Process
import android.provider.Settings
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

/**
 * Capacitor plugin bridging Poruch web UI to Android native overlay & UsageStatsManager.
 * Register inside MainActivity.onCreate(): registerPlugin(PoruchNativePlugin::class.java)
 */
@CapacitorPlugin(name = "PoruchNative")
class PoruchNativePlugin : Plugin() {

    @PluginMethod
    fun checkPermissions(call: PluginCall) {
        val ctx = context
        val ret = JSObject().apply {
            put("overlay", Settings.canDrawOverlays(ctx))
            put("usageStats", hasUsageStatsPermission(ctx))
            put("ignoringBattery", isIgnoringBatteryOptimizations(ctx))
        }
        call.resolve(ret)
    }

    @PluginMethod
    fun requestOverlayPermission(call: PluginCall) {
        val ctx = context
        if (!Settings.canDrawOverlays(ctx)) {
            val intent = Intent(
                Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                Uri.parse("package:${ctx.packageName}")
            ).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            ctx.startActivity(intent)
        }
        call.resolve()
    }

    @PluginMethod
    fun requestUsageStatsPermission(call: PluginCall) {
        val ctx = context
        val intent = Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        ctx.startActivity(intent)
        call.resolve()
    }

    @PluginMethod
    fun startOverlay(call: PluginCall) {
        val ctx = context
        if (!Settings.canDrawOverlays(ctx)) {
            call.reject("Не надано дозвіл на показ поверх інших застосунків")
            return
        }
        val intent = Intent(ctx, PetOverlayService::class.java).apply {
            putExtra(PetOverlayService.EXTRA_PET_NAME, call.getString("petName") ?: "Морі")
            putExtra(PetOverlayService.EXTRA_STATUS, call.getString("status") ?: "Вільна")
            putExtra(PetOverlayService.EXTRA_EMOJI, call.getString("emoji") ?: "🐾")
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            ctx.startForegroundService(intent)
        } else {
            ctx.startService(intent)
        }
        call.resolve()
    }

    @PluginMethod
    fun updateOverlay(call: PluginCall) {
        startOverlay(call)
    }

    @PluginMethod
    fun stopOverlay(call: PluginCall) {
        context.stopService(Intent(context, PetOverlayService::class.java))
        call.resolve()
    }

    @PluginMethod
    fun startActivityTracking(call: PluginCall) {
        val ctx = context
        if (!hasUsageStatsPermission(ctx)) {
            call.reject("Не надано доступ до статистики використання застосунків")
            return
        }
        val intent = Intent(ctx, DeviceActivityService::class.java).apply {
            putExtra(DeviceActivityService.EXTRA_SERVER_URL, call.getString("serverUrl") ?: "")
            putExtra(DeviceActivityService.EXTRA_ROOM_ID, call.getString("roomId") ?: "")
            putExtra(DeviceActivityService.EXTRA_MEMBER_ID, call.getString("memberId") ?: "a")
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            ctx.startForegroundService(intent)
        } else {
            ctx.startService(intent)
        }
        call.resolve()
    }

    @PluginMethod
    fun stopActivityTracking(call: PluginCall) {
        context.stopService(Intent(context, DeviceActivityService::class.java))
        call.resolve()
    }

    @PluginMethod
    fun showNotification(call: PluginCall) {
        val ctx = context
        val title = call.getString("title") ?: "Poruch"
        val body = call.getString("body") ?: "Нове повідомлення від друга"
        val channelId = DeviceActivityService.MSG_CHANNEL_ID
        val nm = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                channelId,
                "Poruch — повідомлення від друга",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                enableVibration(true)
            }
            nm.createNotificationChannel(channel)
        }

        val launch = ctx.packageManager.getLaunchIntentForPackage(ctx.packageName)?.apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        }
        val notifId = (System.currentTimeMillis() and 0xFFFF).toInt()
        val pending = PendingIntent.getActivity(
            ctx,
            notifId,
            launch,
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )

        val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Notification.Builder(ctx, channelId)
        } else {
            @Suppress("DEPRECATION")
            Notification.Builder(ctx)
        }

        val notif = builder
            .setContentTitle(title)
            .setContentText(body)
            .setSmallIcon(R.drawable.ic_stat_heart)
            .setAutoCancel(true)
            .setContentIntent(pending)
            .build()

        nm.notify(notifId, notif)
        call.resolve()
    }

    @PluginMethod
    fun updateDrawingWidget(call: PluginCall) {
        val dataUrl = call.getString("dataUrl")
        val serverUrl = call.getString("serverUrl")
        val roomId = call.getString("roomId")
        DrawingWidgetProvider.saveDrawingAndRefresh(context, dataUrl, serverUrl, roomId)
        call.resolve()
    }

    private fun hasUsageStatsPermission(ctx: Context): Boolean {
        val appOps = ctx.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
        val mode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            appOps.unsafeCheckOpNoThrow(
                AppOpsManager.OPSTR_GET_USAGE_STATS,
                Process.myUid(),
                ctx.packageName
            )
        } else {
            @Suppress("DEPRECATION")
            appOps.checkOpNoThrow(
                AppOpsManager.OPSTR_GET_USAGE_STATS,
                Process.myUid(),
                ctx.packageName
            )
        }
        return mode == AppOpsManager.MODE_ALLOWED
    }

    private fun isIgnoringBatteryOptimizations(ctx: Context): Boolean {
        val pm = ctx.getSystemService(Context.POWER_SERVICE) as PowerManager
        return pm.isIgnoringBatteryOptimizations(ctx.packageName)
    }
}
