package net.octasolutions.mishkah;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;

/**
 * Mishkah Deluxe (4x3) Home Screen Widget:
 * Full prayer dashboard + live countdown + dynamic urgency glow + daily rotating Quranic Ayah.
 */
public class PrayerDeluxeWidgetProvider extends AppWidgetProvider {

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            PrayerWidgetRenderer.updateDeluxe(context, appWidgetManager, appWidgetId);
        }
        PrayerWidgetRenderer.refreshAllWidgetTypes(context);
    }
}
