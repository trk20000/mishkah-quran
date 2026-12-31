package net.octasolutions.mishkah;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;

/**
 * Foreground MediaPlayback Service that keeps Quran recitation alive
 * when the screen is locked and renders interactive Lock Screen controls
 * (Previous / Play-Pause / Next / Stop).
 */
public class QuranPlaybackService extends Service {

    public static final String ACTION_UPDATE = "net.octasolutions.mishkah.QURAN_UPDATE";
    public static final String ACTION_STOP_SERVICE = "net.octasolutions.mishkah.QURAN_STOP_SERVICE";
    public static final String ACTION_MEDIA_CMD = "net.octasolutions.mishkah.QURAN_MEDIA_CMD";

    public static final String EXTRA_SURAH = "surah";
    public static final String EXTRA_RECITER = "reciter";
    public static final String EXTRA_IS_PLAYING = "isPlaying";
    public static final String EXTRA_CMD = "cmd";

    private static final String CHANNEL_ID = "mishkah_quran_player_v1";
    private static final int NOTIFICATION_ID = 7702;

    private PowerManager.WakeLock wakeLock;

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null) return START_NOT_STICKY;

        String action = intent.getAction();
        if (ACTION_STOP_SERVICE.equals(action)) {
            releaseWakeLock();
            stopForeground(STOP_FOREGROUND_REMOVE);
            stopSelf();
            return START_NOT_STICKY;
        }

        if (ACTION_MEDIA_CMD.equals(action)) {
            String cmd = intent.getStringExtra(EXTRA_CMD);
            if (cmd != null) {
                AdhanPlugin.dispatchMediaCommand(cmd);
                if ("stop".equals(cmd)) {
                    releaseWakeLock();
                    stopForeground(STOP_FOREGROUND_REMOVE);
                    stopSelf();
                }
            }
            return START_NOT_STICKY;
        }

        String surah = intent.getStringExtra(EXTRA_SURAH);
        String reciter = intent.getStringExtra(EXTRA_RECITER);
        boolean isPlaying = intent.getBooleanExtra(EXTRA_IS_PLAYING, true);

        createChannel();
        Notification notification = buildNotification(
            surah != null ? surah : "القرآن الكريم",
            reciter != null ? reciter : "تطبيق مِشكاة",
            isPlaying
        );

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(
                NOTIFICATION_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
            );
        } else {
            startForeground(NOTIFICATION_ID, notification);
        }

        if (isPlaying) {
            acquireWakeLock();
        } else {
            releaseWakeLock();
        }

        return START_NOT_STICKY;
    }

    private void createChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(
                CHANNEL_ID,
                "مشغل القرآن الكريم على شاشة القفل",
                NotificationManager.IMPORTANCE_LOW
            );
            ch.setDescription("أزرار التحكم في التلاوة واستمرار الصوت عند إغلاق الشاشة");
            ch.setSound(null, null);
            ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null) nm.createNotificationChannel(ch);
        }
    }

    private PendingIntent cmdPending(int reqCode, String cmd) {
        Intent i = new Intent(this, QuranPlaybackService.class);
        i.setAction(ACTION_MEDIA_CMD);
        i.putExtra(EXTRA_CMD, cmd);
        return PendingIntent.getService(
            this,
            reqCode,
            i,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    private Notification buildNotification(String title, String subtitle, boolean isPlaying) {
        Intent openIntent = new Intent(this, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent openPi = PendingIntent.getActivity(
            this,
            10,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        return new NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle(title)
            .setContentText(subtitle)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setCategory(NotificationCompat.CATEGORY_TRANSPORT)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setOngoing(isPlaying)
            .setSilent(true)
            .setContentIntent(openPi)
            .addAction(android.R.drawable.ic_media_previous, "السابقة", cmdPending(11, "prev"))
            .addAction(
                isPlaying ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play,
                isPlaying ? "إيقاف مؤقت" : "متابعة",
                cmdPending(12, "toggle")
            )
            .addAction(android.R.drawable.ic_media_next, "التالية", cmdPending(13, "next"))
            .addAction(android.R.drawable.ic_menu_close_clear_cancel, "إيقاف", cmdPending(14, "stop"))
            .build();
    }

    private void acquireWakeLock() {
        try {
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            if (pm != null && wakeLock == null) {
                wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "mishkah:QuranWakeLock");
                wakeLock.acquire(3 * 60 * 60 * 1000L); // Up to 3 hours continuous listening
            }
        } catch (Exception ignored) {
        }
    }

    private void releaseWakeLock() {
        if (wakeLock != null && wakeLock.isHeld()) {
            try {
                wakeLock.release();
            } catch (Exception ignored) {
            }
            wakeLock = null;
        }
    }

    @Override
    public void onDestroy() {
        releaseWakeLock();
        super.onDestroy();
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
