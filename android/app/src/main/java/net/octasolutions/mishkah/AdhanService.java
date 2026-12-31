package net.octasolutions.mishkah;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.net.Uri;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;

public class AdhanService extends Service {

    public static final String ACTION_PLAY = "net.octasolutions.mishkah.ACTION_PLAY_ADHAN";
    public static final String ACTION_STOP = "net.octasolutions.mishkah.ACTION_STOP_ADHAN";
    public static final String EXTRA_TITLE = "title";
    public static final String EXTRA_BODY = "body";
    public static final String EXTRA_MUEZZIN = "muezzinId";

    private static final String CHANNEL_ID = "mishkah_adhan_playback_v2";
    private static final int NOTIFICATION_ID = 7701;

    private MediaPlayer mediaPlayer;
    private PowerManager.WakeLock wakeLock;

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && ACTION_STOP.equals(intent.getAction())) {
            stopPlaybackAndSelf();
            return START_NOT_STICKY;
        }

        String title = intent != null && intent.getStringExtra(EXTRA_TITLE) != null
            ? intent.getStringExtra(EXTRA_TITLE)
            : "حان الآن موعد الأذان";
        String body = intent != null && intent.getStringExtra(EXTRA_BODY) != null
            ? intent.getStringExtra(EXTRA_BODY)
            : "تطبيق مِشكاة";
        String muezzinId = intent != null && intent.getStringExtra(EXTRA_MUEZZIN) != null
            ? intent.getStringExtra(EXTRA_MUEZZIN)
            : "makkah";

        createPlaybackChannel();
        Notification notification = buildNotification(title, body);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(
                NOTIFICATION_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
            );
        } else {
            startForeground(NOTIFICATION_ID, notification);
        }

        acquireWakeLock();
        startAdhanAudio(muezzinId);
        return START_NOT_STICKY;
    }

    private void startAdhanAudio(String muezzinId) {
        releasePlayer();
        int resId = resolveMuezzinRawRes(muezzinId);
        try {
            mediaPlayer = new MediaPlayer();
            mediaPlayer.setAudioAttributes(
                new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ALARM)
                    .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                    .build()
            );
            Uri uri = Uri.parse("android.resource://" + getPackageName() + "/" + resId);
            mediaPlayer.setDataSource(this, uri);
            mediaPlayer.setOnCompletionListener(mp -> stopPlaybackAndSelf());
            mediaPlayer.setOnErrorListener((mp, what, extra) -> {
                stopPlaybackAndSelf();
                return true;
            });
            mediaPlayer.prepare();
            mediaPlayer.start();
        } catch (Exception e) {
            stopPlaybackAndSelf();
        }
    }

    private int resolveMuezzinRawRes(String muezzinId) {
        String rawName;
        switch (muezzinId) {
            case "alafasy":
                rawName = "adhan_alafasy";
                break;
            case "abdulbasit":
                rawName = "adhan_abdulbasit";
                break;
            case "refaat":
                rawName = "adhan_refaat";
                break;
            case "minshawi":
                rawName = "adhan_minshawi";
                break;
            case "qatami":
                rawName = "adhan_qatami";
                break;
            case "nuaina":
                rawName = "adhan_nuaina";
                break;
            case "zahrani":
                rawName = "adhan_zahrani";
                break;
            default:
                rawName = "adhan_default";
                break;
        }
        int id = getResources().getIdentifier(rawName, "raw", getPackageName());
        if (id == 0) {
            id = getResources().getIdentifier("adhan_default", "raw", getPackageName());
        }
        return id;
    }

    private void createPlaybackChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                "تشغيل الأذان الكامل",
                NotificationManager.IMPORTANCE_HIGH
            );
            channel.setDescription("تشغيل الأذان كاملاً دون انقطاع مع زر الإيقاف");
            channel.setSound(null, null); // Sound is played by MediaPlayer, NOT notification!
            channel.enableVibration(true);
            channel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null) {
                nm.createNotificationChannel(channel);
            }
        }
    }

    private Notification buildNotification(String title, String body) {
        Intent openIntent = new Intent(this, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent openPending = PendingIntent.getActivity(
            this,
            0,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        Intent stopIntent = new Intent(this, AdhanService.class);
        stopIntent.setAction(ACTION_STOP);
        PendingIntent stopPending = PendingIntent.getService(
            this,
            1,
            stopIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        return new NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle(title)
            .setContentText(body)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setOngoing(true)
            .setAutoCancel(false)
            .setSilent(true)
            .setContentIntent(openPending)
            .addAction(android.R.drawable.ic_media_pause, "إيقاف الأذان", stopPending)
            .build();
    }

    private void acquireWakeLock() {
        try {
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            if (pm != null && wakeLock == null) {
                wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "mishkah:AdhanWakeLock");
                wakeLock.acquire(5 * 60 * 1000L); // Max 5 minutes safety timeout
            }
        } catch (Exception ignored) {
        }
    }

    private void releasePlayer() {
        if (mediaPlayer != null) {
            try {
                if (mediaPlayer.isPlaying()) mediaPlayer.stop();
            } catch (Exception ignored) {
            }
            try {
                mediaPlayer.release();
            } catch (Exception ignored) {
            }
            mediaPlayer = null;
        }
    }

    private void stopPlaybackAndSelf() {
        releasePlayer();
        if (wakeLock != null && wakeLock.isHeld()) {
            try {
                wakeLock.release();
            } catch (Exception ignored) {
            }
            wakeLock = null;
        }
        stopForeground(STOP_FOREGROUND_REMOVE);
        stopSelf();
    }

    @Override
    public void onDestroy() {
        releasePlayer();
        if (wakeLock != null && wakeLock.isHeld()) {
            try {
                wakeLock.release();
            } catch (Exception ignored) {
            }
        }
        super.onDestroy();
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
