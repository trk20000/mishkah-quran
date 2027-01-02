package net.octasolutions.mishkah;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/**
 * Reschedules persisted Adhan alarms and refreshes widgets automatically
 * after device reboot, manual time change, or timezone change.
 */
public class AdhanBootReceiver extends BroadcastReceiver {

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null) return;
        AdhanPlugin.rescheduleSavedAlarms(context);
        PrayerWidgetRenderer.refreshAllWidgetTypes(context);
    }
}
