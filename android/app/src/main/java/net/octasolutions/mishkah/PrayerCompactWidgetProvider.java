package net.octasolutions.mishkah;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;

/**
 * Mishkah Compact (2x2) Home Screen Widget:
 * Logo, city, next prayer, live Chronometer countdown, and dynamic urgency color glow.
 */
public class PrayerCompactWidgetProvider extends AppWidgetProvider {

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            PrayerWidgetRenderer.updateCompact(context, appWidgetManager, appWidgetId);
        }
        PrayerWidgetRenderer.refreshAllWidgetTypes(context);
    }
}
