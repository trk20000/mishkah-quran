package net.octasolutions.mishkah;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.HashSet;
import java.util.Set;
import org.json.JSONObject;

@CapacitorPlugin(name = "MishkahAdhan")
public class AdhanPlugin extends Plugin {

    private static final String PREFS_NAME = "mishkah_adhan_alarms";
    private static final String KEY_IDS = "scheduled_ids";
    private static final String LOCK_BAR_CHANNEL = "mishkah_lock_prayer_v1";
    private static final int LOCK_BAR_NOTIF_ID = 7703;
    private static AdhanPlugin activeInstance;

    @Override
    public void load() {
        super.load();
        activeInstance = this;
    }

    public static void dispatchMediaCommand(String cmd) {
        if (activeInstance != null) {
            JSObject data = new JSObject();
            data.put("action", cmd);
            activeInstance.notifyListeners("quranMediaAction", data);
        }
    }

    @PluginMethod
    public void scheduleAlarms(PluginCall call) {
        JSArray alarms = call.getArray("alarms");
        if (alarms == null) {
            call.reject("Missing alarms array");
            return;
        }

        Context ctx = getContext();
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) {
            call.reject("AlarmManager unavailable");
            return;
        }

        cancelExistingAlarms(ctx, am);

        Set<String> newIds = new HashSet<>();
        int scheduled = 0;

        for (int i = 0; i < alarms.length(); i++) {
            try {
                JSONObject item = alarms.getJSONObject(i);
                int id = item.getInt("id");
                long triggerAtMs = item.getLong("triggerAtMs");
                String title = item.optString("title", "حان الآن موعد الأذان");
                String body = item.optString("body", "");
                String muezzinId = item.optString("muezzinId", "makkah");
                boolean isPreAlert = item.optBoolean("isPreAlert", false);

                if (triggerAtMs <= System.currentTimeMillis() + 2000) {
                    continue;
                }

                Intent intent = new Intent(ctx, AdhanAlarmReceiver.class);
                intent.putExtra(AdhanService.EXTRA_TITLE, title);
                intent.putExtra(AdhanService.EXTRA_BODY, body);
                intent.putExtra(AdhanService.EXTRA_MUEZZIN, muezzinId);
                intent.putExtra(AdhanAlarmReceiver.EXTRA_IS_PRE_ALERT, isPreAlert);
                intent.putExtra(AdhanAlarmReceiver.EXTRA_ALARM_ID, id);

                PendingIntent pi = PendingIntent.getBroadcast(
                    ctx,
                    id,
                    intent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                );

                boolean canExact = true;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    canExact = am.canScheduleExactAlarms();
                }

                if (canExact) {
                    am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pi);
                } else {
                    am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pi);
                }

                newIds.add(String.valueOf(id));
                scheduled++;
            } catch (Exception ignored) {
            }
        }

        SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit().putStringSet(KEY_IDS, newIds).apply();

        JSObject ret = new JSObject();
        ret.put("scheduled", scheduled);
        call.resolve(ret);
    }

    @PluginMethod
    public void cancelAll(PluginCall call) {
        Context ctx = getContext();
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am != null) {
            cancelExistingAlarms(ctx, am);
        }
        call.resolve();
    }

    @PluginMethod
    public void stopAdhan(PluginCall call) {
        Context ctx = getContext();
        Intent stopIntent = new Intent(ctx, AdhanService.class);
        stopIntent.setAction(AdhanService.ACTION_STOP);
        ctx.startService(stopIntent);
        call.resolve();
    }

    @PluginMethod
    public void testNativeAdhan(PluginCall call) {
        Context ctx = getContext();
        Intent serviceIntent = new Intent(ctx, AdhanService.class);
        serviceIntent.setAction(AdhanService.ACTION_PLAY);
        serviceIntent.putExtra(AdhanService.EXTRA_TITLE, call.getString("title", "تجربة الأذان الكامل"));
        serviceIntent.putExtra(AdhanService.EXTRA_BODY, call.getString("body", "تطبيق مِشكاة"));
        serviceIntent.putExtra(AdhanService.EXTRA_MUEZZIN, call.getString("muezzinId", "makkah"));
        ContextCompat.startForegroundService(ctx, serviceIntent);
        call.resolve();
    }

    @PluginMethod
    public void updateQuranPlayback(PluginCall call) {
        Context ctx = getContext();
        Intent i = new Intent(ctx, QuranPlaybackService.class);
        i.setAction(QuranPlaybackService.ACTION_UPDATE);
        i.putExtra(QuranPlaybackService.EXTRA_SURAH, call.getString("surah", "القرآن الكريم"));
        i.putExtra(QuranPlaybackService.EXTRA_RECITER, call.getString("reciter", "مِشكاة"));
        i.putExtra(QuranPlaybackService.EXTRA_IS_PLAYING, call.getBoolean("isPlaying", true));
        ContextCompat.startForegroundService(ctx, i);
        call.resolve();
    }

    @PluginMethod
    public void stopQuranService(PluginCall call) {
        Context ctx = getContext();
        Intent i = new Intent(ctx, QuranPlaybackService.class);
        i.setAction(QuranPlaybackService.ACTION_STOP_SERVICE);
        ctx.startService(i);
        call.resolve();
    }

    @PluginMethod
    public void updatePrayerWidget(PluginCall call) {
        Context ctx = getContext();
        SharedPreferences prefs = ctx.getSharedPreferences(
            PrayerWidgetRenderer.PREFS_NAME,
            Context.MODE_PRIVATE
        );
        SharedPreferences.Editor ed = prefs.edit()
            .putString("city", call.getString("city", "مِشكاة"))
            .putString("cityHijri", call.getString("cityHijri", "مِشكاة • مواقيت الصلاة"))
            .putString("nextPrayer", call.getString("nextPrayer", ""))
            .putString("fajr", call.getString("fajr", "--:--"))
            .putString("dhuhr", call.getString("dhuhr", "--:--"))
            .putString("asr", call.getString("asr", "--:--"))
            .putString("maghrib", call.getString("maghrib", "--:--"))
            .putString("isha", call.getString("isha", "--:--"));

        Long fajrMs = call.getLong("fajrMs");
        Long dhuhrMs = call.getLong("dhuhrMs");
        Long asrMs = call.getLong("asrMs");
        Long maghribMs = call.getLong("maghribMs");
        Long ishaMs = call.getLong("ishaMs");
        Long nextFajrMs = call.getLong("nextFajrMs");

        if (fajrMs != null) ed.putLong("fajrMs", fajrMs);
        if (dhuhrMs != null) ed.putLong("dhuhrMs", dhuhrMs);
        if (asrMs != null) ed.putLong("asrMs", asrMs);
        if (maghribMs != null) ed.putLong("maghribMs", maghribMs);
        if (ishaMs != null) ed.putLong("ishaMs", ishaMs);
        if (nextFajrMs != null) ed.putLong("nextFajrMs", nextFajrMs);

        ed.apply();
        PrayerWidgetRenderer.refreshAllWidgetTypes(ctx);
        call.resolve();
    }

    @PluginMethod
    public void setPrayerLockBar(PluginCall call) {
        Context ctx = getContext();
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) {
            call.resolve();
            return;
        }
        boolean enabled = call.getBoolean("enabled", false);
        if (!enabled) {
            nm.cancel(LOCK_BAR_NOTIF_ID);
            call.resolve();
            return;
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(
                LOCK_BAR_CHANNEL,
                "شريط مواقيت الصلاة على شاشة القفل",
                NotificationManager.IMPORTANCE_LOW
            );
            ch.setSound(null, null);
            ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            nm.createNotificationChannel(ch);
        }

        Intent openIntent = new Intent(ctx, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pi = PendingIntent.getActivity(
            ctx,
            21,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        Notification notif = new NotificationCompat.Builder(ctx, LOCK_BAR_CHANNEL)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle(call.getString("title", "مواقيت الصلاة — مِشكاة"))
            .setContentText(call.getString("body", ""))
            .setStyle(new NotificationCompat.BigTextStyle().bigText(call.getString("body", "")))
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setOngoing(true)
            .setSilent(true)
            .setContentIntent(pi)
            .build();

        nm.notify(LOCK_BAR_NOTIF_ID, notif);
        call.resolve();
    }

    private void cancelExistingAlarms(Context ctx, AlarmManager am) {
        SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        Set<String> oldIds = prefs.getStringSet(KEY_IDS, null);
        if (oldIds != null) {
            for (String idStr : oldIds) {
                try {
                    int id = Integer.parseInt(idStr);
                    Intent intent = new Intent(ctx, AdhanAlarmReceiver.class);
                    PendingIntent pi = PendingIntent.getBroadcast(
                        ctx,
                        id,
                        intent,
                        PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE
                    );
                    if (pi != null) {
                        am.cancel(pi);
                        pi.cancel();
                    }
                } catch (Exception ignored) {
                }
            }
        }
        prefs.edit().remove(KEY_IDS).apply();
    }
}
