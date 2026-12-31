package net.octasolutions.mishkah;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;

public class AdhanAlarmReceiver extends BroadcastReceiver {

    public static final String EXTRA_IS_PRE_ALERT = "isPreAlert";
    public static final String EXTRA_ALARM_ID = "alarmId";
    private static final String PRE_CHANNEL_ID = "mishkah_pre_adhan_v1";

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

        Intent serviceIntent = new Intent(context, AdhanService.class);
        serviceIntent.setAction(AdhanService.ACTION_PLAY);
        serviceIntent.putExtra(AdhanService.EXTRA_TITLE, title);
        serviceIntent.putExtra(AdhanService.EXTRA_BODY, body);
        serviceIntent.putExtra(AdhanService.EXTRA_MUEZZIN, muezzinId);
        ContextCompat.startForegroundService(context, serviceIntent);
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
}
