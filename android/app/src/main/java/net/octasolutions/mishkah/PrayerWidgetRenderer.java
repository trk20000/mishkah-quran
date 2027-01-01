package net.octasolutions.mishkah;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.SystemClock;
import android.widget.RemoteViews;
import java.util.Calendar;

/**
 * Shared intelligent renderer for all 3 Mishkah Android Home Screen widgets:
 * - Compact (2x2): Logo, City, Next Prayer, Live Chronometer Countdown, Urgency Glow, Progress Bar
 * - Medium (4x2): Logo, City & Hijri, Next Prayer, Live Countdown, Progress Bar, 5 Dynamic Prayer Cards
 * - Deluxe (4x3): Medium + Rotating Daily Quranic Ayah Card
 *
 * Dynamically shifts the widget theme & next-prayer highlight color gradually as the next prayer approaches:
 *   > 60 min: Calm Royal Emerald
 *   30-60 min: Warm Emerald-Gold
 *   15-30 min: Glowing Amber
 *   <= 15 min: Vivid Ruby-Gold ("اقترب الأذان!")
 */
public final class PrayerWidgetRenderer {

    public static final String PREFS_NAME = "mishkah_widget_prefs";
    public static final String ACTION_WIDGET_TICK = "net.octasolutions.mishkah.ACTION_WIDGET_TICK";
    private static final int TICK_REQUEST_CODE = 8842;

    private static final String[] PRAYER_NAMES_AR = {
        "الفجر", "الظهر", "العصر", "المغرب", "العشاء"
    };

    private static final String[][] DAILY_AYAHS = {
        { "﴿ أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ ﴾", "سورة الرعد • آية ٢٨" },
        { "﴿ فَإِنَّ مَعَ الْعُسْرِ يُسْرًا ﴾", "سورة الشرح • آية ٥" },
        { "﴿ وَهُوَ مَعَكُمْ أَيْنَ مَا كُنتُمْ ﴾", "سورة الحديد • آية ٤" },
        { "﴿ وَمَن يَتَوَكَّلْ عَلَى اللَّهِ فَهُوَ حَسْبُهُ ﴾", "سورة الطلاق • آية ٣" },
        { "﴿ فَاذْكُرُونِي أَذْكُرْكُمْ وَاشْكُرُوا لِي ﴾", "سورة البقرة • آية ١٥٢" },
        { "﴿ وَرَحْمَتِي وَسِعَتْ كُلَّ شَيْءٍ ﴾", "سورة الأعراف • آية ١٥٦" },
        { "﴿ رَبِّ اشْرَحْ لِي صَدْرِي وَيَسِّرْ لِي أَمْرِي ﴾", "سورة طه • آية ٢٥–٢٦" },
        { "﴿ إِنَّ اللَّهَ مَعَ الصَّابِرِينَ ﴾", "سورة البقرة • آية ١٥٣" },
        { "﴿ وَقُولُوا لِلنَّاسِ حُسْنًا ﴾", "سورة البقرة • آية ٨٣" },
        { "﴿ وَإِذَا سَأَلَكَ عِبَادِي عَنِّي فَإِنِّي قَرِيبٌ ﴾", "سورة البقرة • آية ١٨٦" },
        { "﴿ لَئِن شَكَرْتُمْ لَأَزِيدَنَّكُمْ ﴾", "سورة إبراهيم • آية ٧" },
        { "﴿ حَسْبُنَا اللَّهُ وَنِعْمَ الْوَكِيلُ ﴾", "سورة آل عمران • آية ١٧٣" }
    };

    private PrayerWidgetRenderer() {}

    public static void refreshAllWidgetTypes(Context context) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(context);

        int[] compactIds = mgr.getAppWidgetIds(new ComponentName(context, PrayerCompactWidgetProvider.class));
        for (int id : compactIds) {
            updateCompact(context, mgr, id);
        }

        int[] mediumIds = mgr.getAppWidgetIds(new ComponentName(context, PrayerWidgetProvider.class));
        for (int id : mediumIds) {
            updateMedium(context, mgr, id);
        }

        int[] deluxeIds = mgr.getAppWidgetIds(new ComponentName(context, PrayerDeluxeWidgetProvider.class));
        for (int id : deluxeIds) {
            updateDeluxe(context, mgr, id);
        }

        if (compactIds.length > 0 || mediumIds.length > 0 || deluxeIds.length > 0) {
            scheduleNextColorTransitionTick(context);
        }
    }

    private static class PrayerSnapshot {
        String city;
        String hijriOnly;
        String[] times;
        int nextIdx; // 0..4
        String nextName;
        String nextTime;
        long remainingMs;
        int progressPct;
        int bgRes;
        int pillRes;
        String urgencyLabel;
        long nextTickAtMs;
    }

    private static PrayerSnapshot computeSnapshot(Context context) {
        SharedPreferences p = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        PrayerSnapshot s = new PrayerSnapshot();
        s.city = p.getString("city", "القاهرة");
        String cityHijri = p.getString("cityHijri", "");
        int sepIdx = cityHijri.indexOf("•");
        s.hijriOnly = (sepIdx >= 0 && sepIdx + 1 < cityHijri.length())
            ? cityHijri.substring(sepIdx + 1).trim()
            : cityHijri;
        s.times = new String[] {
            p.getString("fajr", "--:--"),
            p.getString("dhuhr", "--:--"),
            p.getString("asr", "--:--"),
            p.getString("maghrib", "--:--"),
            p.getString("isha", "--:--")
        };

        long[] ms = new long[] {
            p.getLong("fajrMs", 0L),
            p.getLong("dhuhrMs", 0L),
            p.getLong("asrMs", 0L),
            p.getLong("maghribMs", 0L),
            p.getLong("ishaMs", 0L)
        };
        long nextFajrMs = p.getLong("nextFajrMs", 0L);

        long now = System.currentTimeMillis();
        int nextIdx = 0;
        long targetMs = 0L;
        long prevMs = 0L;

        boolean hasTimestamps = ms[0] > 0L;
        if (hasTimestamps) {
            boolean found = false;
            for (int i = 0; i < 5; i++) {
                if (ms[i] > now) {
                    nextIdx = i;
                    targetMs = ms[i];
                    prevMs = (i > 0) ? ms[i - 1] : (ms[0] - 6L * 3600_000L);
                    found = true;
                    break;
                }
            }
            if (!found) {
                nextIdx = 0;
                targetMs = (nextFajrMs > now) ? nextFajrMs : (ms[0] + 24L * 3600_000L);
                prevMs = ms[4];
            }
        } else {
            nextIdx = p.getInt("nextIdx", 0);
            if (nextIdx < 0 || nextIdx > 4) nextIdx = 0;
            targetMs = now + 3600_000L;
            prevMs = now - 3600_000L;
        }

        s.nextIdx = nextIdx;
        s.nextName = PRAYER_NAMES_AR[nextIdx];
        s.nextTime = s.times[nextIdx];
        s.remainingMs = Math.max(0L, targetMs - now);

        long span = Math.max(60_000L, targetMs - prevMs);
        long elapsed = Math.max(0L, now - prevMs);
        s.progressPct = (int) Math.min(100L, Math.max(4L, (elapsed * 100L) / span));

        long remMin = s.remainingMs / 60_000L;
        if (remMin <= 15) {
            s.bgRes = R.drawable.widget_bg_urgent;
            s.pillRes = R.drawable.widget_pill_urgent;
            s.urgencyLabel = "اقترب الأذان!";
            s.nextTickAtMs = targetMs + 3_000L;
        } else if (remMin <= 30) {
            s.bgRes = R.drawable.widget_bg_soon;
            s.pillRes = R.drawable.widget_pill_soon;
            s.urgencyLabel = "أقل من ٣٠ د";
            s.nextTickAtMs = targetMs - 15L * 60_000L + 1_000L;
        } else if (remMin <= 60) {
            s.bgRes = R.drawable.widget_bg_approaching;
            s.pillRes = R.drawable.widget_pill_calm;
            s.urgencyLabel = "اقتربت الصلاة";
            s.nextTickAtMs = targetMs - 30L * 60_000L + 1_000L;
        } else {
            s.bgRes = R.drawable.widget_bg_calm;
            s.pillRes = R.drawable.widget_pill_calm;
            s.urgencyLabel = "المتبقي";
            long sixtyBefore = targetMs - 60L * 60_000L + 1_000L;
            long fifteenFromNow = now + 15L * 60_000L;
            s.nextTickAtMs = Math.min(sixtyBefore, fifteenFromNow);
        }

        if (s.nextTickAtMs <= now + 5_000L) {
            s.nextTickAtMs = now + 15L * 60_000L;
        }

        return s;
    }

    private static PendingIntent createLaunchIntent(Context context, int requestCode) {
        Intent launchIntent = new Intent(context, MainActivity.class);
        launchIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(
            context,
            requestCode,
            launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    private static void applyCountdown(RemoteViews views, long remainingMs) {
        long base = SystemClock.elapsedRealtime() + remainingMs;
        views.setChronometer(R.id.widget_countdown, base, "%s", true);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            views.setChronometerCountDown(R.id.widget_countdown, true);
        }
    }

    private static void applyFivePrayerCards(RemoteViews views, PrayerSnapshot s) {
        int[] cardIds = {
            R.id.widget_card_fajr,
            R.id.widget_card_dhuhr,
            R.id.widget_card_asr,
            R.id.widget_card_maghrib,
            R.id.widget_card_isha
        };
        int[] textIds = {
            R.id.widget_fajr,
            R.id.widget_dhuhr,
            R.id.widget_asr,
            R.id.widget_maghrib,
            R.id.widget_isha
        };

        for (int i = 0; i < 5; i++) {
            views.setTextViewText(textIds[i], s.times[i]);
            int bg = (i == s.nextIdx) ? s.pillRes : R.drawable.widget_pill_normal;
            views.setInt(cardIds[i], "setBackgroundResource", bg);
        }
    }

    public static void updateCompact(Context context, AppWidgetManager mgr, int widgetId) {
        PrayerSnapshot s = computeSnapshot(context);
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_prayer_compact);

        views.setInt(R.id.widget_root, "setBackgroundResource", s.bgRes);
        views.setInt(R.id.widget_next_box, "setBackgroundResource", s.pillRes);
        views.setTextViewText(R.id.widget_city, "📍 " + s.city);
        views.setTextViewText(R.id.widget_hijri_only, s.hijriOnly);
        views.setTextViewText(R.id.widget_urgency_label, s.urgencyLabel);
        views.setTextViewText(R.id.widget_next_name_time, s.nextName + " • " + s.nextTime);
        views.setProgressBar(R.id.widget_progress, 100, s.progressPct, false);
        applyCountdown(views, s.remainingMs);
        views.setOnClickPendingIntent(R.id.widget_root, createLaunchIntent(context, widgetId + 1000));

        mgr.updateAppWidget(widgetId, views);
    }

    public static void updateMedium(Context context, AppWidgetManager mgr, int widgetId) {
        PrayerSnapshot s = computeSnapshot(context);
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_prayer_times);

        views.setInt(R.id.widget_root, "setBackgroundResource", s.bgRes);
        views.setInt(R.id.widget_countdown_box, "setBackgroundResource", s.pillRes);
        views.setTextViewText(R.id.widget_city, "مِشكاة • " + s.city);
        views.setTextViewText(R.id.widget_hijri_only, s.hijriOnly);
        views.setTextViewText(R.id.widget_next_prayer, s.nextName + " • " + s.nextTime);
        views.setTextViewText(R.id.widget_urgency_label, s.urgencyLabel);
        views.setProgressBar(R.id.widget_progress, 100, s.progressPct, false);
        applyCountdown(views, s.remainingMs);
        applyFivePrayerCards(views, s);
        views.setOnClickPendingIntent(R.id.widget_root, createLaunchIntent(context, widgetId + 2000));

        mgr.updateAppWidget(widgetId, views);
    }

    public static void updateDeluxe(Context context, AppWidgetManager mgr, int widgetId) {
        PrayerSnapshot s = computeSnapshot(context);
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_prayer_deluxe);

        views.setInt(R.id.widget_root, "setBackgroundResource", s.bgRes);
        views.setInt(R.id.widget_countdown_box, "setBackgroundResource", s.pillRes);
        views.setTextViewText(R.id.widget_city, "مِشكاة • " + s.city);
        views.setTextViewText(R.id.widget_hijri_only, s.hijriOnly);
        views.setTextViewText(R.id.widget_next_prayer, s.nextName + " • " + s.nextTime);
        views.setTextViewText(R.id.widget_urgency_label, s.urgencyLabel);
        views.setProgressBar(R.id.widget_progress, 100, s.progressPct, false);
        applyCountdown(views, s.remainingMs);
        applyFivePrayerCards(views, s);

        int dayOfYear = Calendar.getInstance().get(Calendar.DAY_OF_YEAR);
        String[] ayah = DAILY_AYAHS[dayOfYear % DAILY_AYAHS.length];
        views.setTextViewText(R.id.widget_daily_ayah, ayah[0]);
        views.setTextViewText(R.id.widget_daily_ayah_ref, ayah[1]);

        views.setOnClickPendingIntent(R.id.widget_root, createLaunchIntent(context, widgetId + 3000));

        mgr.updateAppWidget(widgetId, views);
    }

    private static void scheduleNextColorTransitionTick(Context context) {
        try {
            PrayerSnapshot s = computeSnapshot(context);
            AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;

            Intent i = new Intent(context, PrayerWidgetProvider.class);
            i.setAction(ACTION_WIDGET_TICK);
            PendingIntent pi = PendingIntent.getBroadcast(
                context,
                TICK_REQUEST_CODE,
                i,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );
            am.setAndAllowWhileIdle(AlarmManager.RTC, s.nextTickAtMs, pi);
        } catch (Exception ignored) {
        }
    }
}
