package net.octasolutions.mishkah;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;

/**
 * Official Mishkah Home Screen Widget displaying Hijri date, city,
 * next prayer, and all 5 daily prayer times completely offline.
 */
public class PrayerWidgetProvider extends AppWidgetProvider {

    public static final String PREFS_NAME = "mishkah_widget_prefs";

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            updateSingleWidget(context, appWidgetManager, appWidgetId);
        }
    }

    public static void refreshAllWidgets(Context context) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(context);
        ComponentName cn = new ComponentName(context, PrayerWidgetProvider.class);
        int[] ids = mgr.getAppWidgetIds(cn);
        for (int id : ids) {
            updateSingleWidget(context, mgr, id);
        }
    }

    private static void updateSingleWidget(Context context, AppWidgetManager mgr, int widgetId) {
        SharedPreferences p = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_prayer_times);

        views.setTextViewText(R.id.widget_city_hijri, p.getString("cityHijri", "مِشكاة • مواقيت الصلاة"));
        views.setTextViewText(R.id.widget_next_prayer, p.getString("nextPrayer", "افتح التطبيق لتحديث المواقيت"));
        views.setTextViewText(R.id.widget_fajr, p.getString("fajr", "--:--"));
        views.setTextViewText(R.id.widget_dhuhr, p.getString("dhuhr", "--:--"));
        views.setTextViewText(R.id.widget_asr, p.getString("asr", "--:--"));
        views.setTextViewText(R.id.widget_maghrib, p.getString("maghrib", "--:--"));
        views.setTextViewText(R.id.widget_isha, p.getString("isha", "--:--"));

        Intent launchIntent = new Intent(context, MainActivity.class);
        launchIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(
            context,
            widgetId,
            launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        views.setOnClickPendingIntent(R.id.widget_root, pi);

        mgr.updateAppWidget(widgetId, views);
    }
}
