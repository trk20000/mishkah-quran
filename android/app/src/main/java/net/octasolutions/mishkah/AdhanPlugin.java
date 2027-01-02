package net.octasolutions.mishkah;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.HashSet;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONObject;

@CapacitorPlugin(name = "MishkahAdhan")
public class AdhanPlugin extends Plugin {

    private static final String PREFS_NAME = "mishkah_adhan_alarms";
    private static final String KEY_IDS = "scheduled_ids";
    private static final String KEY_SAVED_ALARMS_JSON = "saved_alarms_json";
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
        SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit().putString(KEY_SAVED_ALARMS_JSON, alarms.toString()).apply();

        int scheduled = scheduleAlarmsInternal(ctx, alarms);
        JSObject ret = new JSObject();
        ret.put("scheduled", scheduled);
        call.resolve(ret);
    }

    public static void rescheduleSavedAlarms(Context ctx) {
        try {
            SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            String json = prefs.getString(KEY_SAVED_ALARMS_JSON, null);
            if (json == null || json.isEmpty()) return;
            JSONArray arr = new JSONArray(json);
            scheduleAlarmsInternal(ctx, arr);
        } catch (Exception ignored) {
        }
    }

    private static int scheduleAlarmsInternal(Context ctx, JSONArray alarms) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return 0;

        cancelExistingAlarms(ctx, am);

        Set<String> newIds = new HashSet<>();
        int scheduled = 0;

        Intent showAppIntent = new Intent(ctx, MainActivity.class);
        showAppIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent showAppPending = PendingIntent.getActivity(
            ctx,
            9901,
            showAppIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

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

                if (!isPreAlert && canExact) {
                    // setAlarmClock() is completely exempt from Android Doze mode and OEM sleep,
                    // and is guaranteed allowed to start AdhanService in background on Android 12-15!
                    AlarmManager.AlarmClockInfo clockInfo =
                        new AlarmManager.AlarmClockInfo(triggerAtMs, showAppPending);
                    am.setAlarmClock(clockInfo, pi);
                } else if (canExact) {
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
        return scheduled;
    }

    @PluginMethod
    public void cancelAll(PluginCall call) {
        Context ctx = getContext();
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am != null) {
            cancelExistingAlarms(ctx, am);
        }
        SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit().remove(KEY_SAVED_ALARMS_JSON).apply();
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

    /**
     * Schedules a real AlarmClock test Adhan N seconds from now so the user can lock the screen
     * and verify end-to-end that Adhan rings reliably on their device.
     */
    @PluginMethod
    public void scheduleTestAdhan(PluginCall call) {
        Context ctx = getContext();
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) {
            call.reject("AlarmManager unavailable");
            return;
        }
        int delaySec = call.getInt("delaySeconds", 10);
        long triggerAtMs = System.currentTimeMillis() + delaySec * 1000L;
        String muezzinId = call.getString("muezzinId", "makkah");

        Intent intent = new Intent(ctx, AdhanAlarmReceiver.class);
        intent.putExtra(AdhanService.EXTRA_TITLE, "تجربة الأذان التلقائي — مِشكاة");
        intent.putExtra(AdhanService.EXTRA_BODY, "تم تشغيل الأذان بنجاح عبر منبّه النظام");
        intent.putExtra(AdhanService.EXTRA_MUEZZIN, muezzinId);
        intent.putExtra(AdhanAlarmReceiver.EXTRA_IS_PRE_ALERT, false);
        intent.putExtra(AdhanAlarmReceiver.EXTRA_ALARM_ID, 9999);

        PendingIntent pi = PendingIntent.getBroadcast(
            ctx,
            9999,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        Intent showIntent = new Intent(ctx, MainActivity.class);
        PendingIntent showPi = PendingIntent.getActivity(
            ctx,
            9902,
            showIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        boolean canExact = true;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            canExact = am.canScheduleExactAlarms();
        }
        if (canExact) {
            am.setAlarmClock(new AlarmManager.AlarmClockInfo(triggerAtMs, showPi), pi);
        } else {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pi);
        }

        JSObject ret = new JSObject();
        ret.put("canExact", canExact);
        call.resolve(ret);
    }

    @PluginMethod
    public void checkAdhanPermissions(PluginCall call) {
        Context ctx = getContext();
        boolean notificationsEnabled = NotificationManagerCompat.from(ctx).areNotificationsEnabled();

        boolean exactAlarmAllowed = true;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
            exactAlarmAllowed = am != null && am.canScheduleExactAlarms();
        }

        boolean batteryExempt = true;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            PowerManager pm = (PowerManager) ctx.getSystemService(Context.POWER_SERVICE);
            batteryExempt = pm != null && pm.isIgnoringBatteryOptimizations(ctx.getPackageName());
        }

        JSObject ret = new JSObject();
        ret.put("notificationsEnabled", notificationsEnabled);
        ret.put("exactAlarmAllowed", exactAlarmAllowed);
        ret.put("batteryExempt", batteryExempt);
        call.resolve(ret);
    }

    @PluginMethod
    public void openBatteryOptimizationSettings(PluginCall call) {
        Context ctx = getContext();
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                Intent i = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS);
                i.setData(Uri.parse("package:" + ctx.getPackageName()));
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(i);
            }
        } catch (Exception e) {
            try {
                Intent fallback = new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS);
                fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(fallback);
            } catch (Exception ignored) {
            }
        }
        call.resolve();
    }

    @PluginMethod
    public void openExactAlarmSettings(PluginCall call) {
        Context ctx = getContext();
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                Intent i = new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM);
                i.setData(Uri.parse("package:" + ctx.getPackageName()));
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(i);
            }
        } catch (Exception ignored) {
        }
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
            .putString("city", call.getString("city", "القاهرة"))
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

    private static void cancelExistingAlarms(Context ctx, AlarmManager am) {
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
