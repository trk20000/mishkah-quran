package net.octasolutions.mishkah;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;

public class AdhanAlarmReceiver extends BroadcastReceiver {

    public static final String EXTRA_IS_PRE_ALERT = "isPreAlert";
    public static final String EXTRA_ALARM_ID = "alarmId";
    private static final String PRE_CHANNEL_ID = "mishkah_pre_adhan_v1";
    private static final String FALLBACK_CHANNEL_ID = "mishkah_adhan_fallback_v1";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null) return;

        String title = intent.getStringExtra(AdhanService.EXTRA_TITLE);
        String body = intent.getStringExtra(AdhanService.EXTRA_BODY);
        String muezzinId = intent.getStringExtra(AdhanService.EXTRA_MUEZZIN);
        boolean isPreAlert = intent.getBooleanExtra(EXTRA_IS_PRE_ALERT, false);
        int alarmId = intent.getIntExtra(EXTRA_ALARM_ID, 2000);

        if (isPreAlert) {
            showPreAlertNotification(context, alarmId, title, body);
            return;
        }

        // Briefly hold a WakeLock while handing off to AdhanService so CPU never sleeps mid-launch
        PowerManager.WakeLock wl = null;
        try {
            PowerManager pm = (PowerManager) context.getSystemService(Context.POWER_SERVICE);
            if (pm != null) {
                wl = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "mishkah:AdhanReceiverLock");
                wl.acquire(15_000L);
            }
        } catch (Exception ignored) {
        }

        try {
            Intent serviceIntent = new Intent(context, AdhanService.class);
            serviceIntent.setAction(AdhanService.ACTION_PLAY);
            serviceIntent.putExtra(AdhanService.EXTRA_TITLE, title);
            serviceIntent.putExtra(AdhanService.EXTRA_BODY, body);
            serviceIntent.putExtra(AdhanService.EXTRA_MUEZZIN, muezzinId);
            ContextCompat.startForegroundService(context, serviceIntent);
        } catch (Exception e) {
            // Fallback if a strict OEM blocks foreground service launch: post high-priority notification with sound
            showFallbackAdhanNotification(context, alarmId, title, body, muezzinId);
        } finally {
            if (wl != null && wl.isHeld()) {
                try {
                    wl.release();
                } catch (Exception ignored) {
                }
            }
        }
    }

    private void showPreAlertNotification(Context context, int id, String title, String body) {
        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(
                PRE_CHANNEL_ID,
                "تنبيه قبل الأذان",
                NotificationManager.IMPORTANCE_HIGH
            );
            nm.createNotificationChannel(ch);
        }

        Intent openIntent = new Intent(context, MainActivity.class);
        PendingIntent pi = PendingIntent.getActivity(
            context,
            id,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, PRE_CHANNEL_ID)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle(title != null ? title : "اقترب موعد الصلاة")
            .setContentText(body != null ? body : "")
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setContentIntent(pi);

        nm.notify(id, builder.build());
    }

    private void showFallbackAdhanNotification(
        Context context,
        int id,
        String title,
        String body,
        String muezzinId
    ) {
        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        int rawId = context.getResources().getIdentifier("adhan_default", "raw", context.getPackageName());
        Uri soundUri = rawId != 0
            ? Uri.parse("android.resource://" + context.getPackageName() + "/" + rawId)
            : null;

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(
                FALLBACK_CHANNEL_ID,
                "تنبيه الأذان الاحتياطي",
                NotificationManager.IMPORTANCE_HIGH
            );
            if (soundUri != null) {
                ch.setSound(
                    soundUri,
                    new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_ALARM)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                        .build()
                );
            }
            ch.enableVibration(true);
            nm.createNotificationChannel(ch);
        }

        Intent openIntent = new Intent(context, MainActivity.class);
        PendingIntent pi = PendingIntent.getActivity(
            context,
            id,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, FALLBACK_CHANNEL_ID)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle(title != null ? title : "حان الآن موعد الأذان")
            .setContentText(body != null ? body : "تطبيق مِشكاة")
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setAutoCancel(true)
            .setContentIntent(pi);
        if (soundUri != null) {
            builder.setSound(soundUri);
        }

        nm.notify(id, builder.build());
    }
}
