package net.octasolutions.mishkah;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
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
