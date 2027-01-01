package net.octasolutions.mishkah;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;

/**
 * Mishkah Medium (4x2) Home Screen Widget:
 * Displays Mishkah logo, location & Hijri date, live countdown Chronometer,
 * gradual proximity color glow, progress bar, and 5 dynamic prayer cards.
 */
public class PrayerWidgetProvider extends AppWidgetProvider {

    public static final String PREFS_NAME = PrayerWidgetRenderer.PREFS_NAME;

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (PrayerWidgetRenderer.ACTION_WIDGET_TICK.equals(intent.getAction())) {
            PrayerWidgetRenderer.refreshAllWidgetTypes(context);
        }
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            PrayerWidgetRenderer.updateMedium(context, appWidgetManager, appWidgetId);
        }
        PrayerWidgetRenderer.refreshAllWidgetTypes(context);
    }

    public static void refreshAllWidgets(Context context) {
        PrayerWidgetRenderer.refreshAllWidgetTypes(context);
    }
}
