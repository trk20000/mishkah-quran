import { Capacitor } from '@capacitor/core';
import { LocalNotifications, type LocalNotificationSchema } from '@capacitor/local-notifications';
import { StatusBar, Style } from '@capacitor/status-bar';
import type { CityPreset } from '../types';
import { computePrayerSchedule } from './prayer';
import {
  PRAYER_LABELS_AR,
  type AdhanSettings,
  type ObligatoryPrayerKey,
} from './adhanEngine';
import { MUEZZINS } from '../data/muezzins';

const ADHAN_CHANNEL_ID = 'mishkah_adhan_v1';

export function isNativeAndroid(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export async function initNativeAndroidChrome(): Promise<void> {
  if (!isNativeAndroid()) return;
  try {
    await StatusBar.setOverlaysWebView({ overlay: false });
    await StatusBar.setBackgroundColor({ color: '#0F4C3A' });
    await StatusBar.setStyle({ style: Style.Dark });
  } catch {
    // Ignore if unavailable
  }

  try {
    await LocalNotifications.createChannel({
      id: ADHAN_CHANNEL_ID,
      name: 'تنبيهات الأذان ومواقيت الصلاة',
      description: 'إشعارات وأصوات الأذان الدقيقة في أوقات الصلوات الخمس',
      importance: 5,
      visibility: 1,
      vibration: true,
      lights: true,
      lightColor: '#0F4C3A',
      sound: 'adhan_default.mp3',
    });
  } catch {
    // Channel may already exist or not supported
  }
}

export async function cancelNativeAdhanNotifications(): Promise<void> {
  if (!isNativeAndroid()) return;
  try {
    const pending = await LocalNotifications.getPending();
    if (pending.notifications.length > 0) {
      await LocalNotifications.cancel({ notifications: pending.notifications });
    }
  } catch {
    // Ignore
  }
}

/**
 * Schedules native Android AlarmManager-backed local notifications for today
 * and the next 3 days (works even when the phone is locked, offline, and app is closed).
 */
export async function syncNativeAdhanSchedule(
  city: CityPreset,
  settings: AdhanSettings
): Promise<{ scheduled: number }> {
  if (!isNativeAndroid()) return { scheduled: 0 };

  await cancelNativeAdhanNotifications();
  if (!settings.enabled) return { scheduled: 0 };

  const perm = await LocalNotifications.requestPermissions();
  if (perm.display !== 'granted') return { scheduled: 0 };

  const muezzin = MUEZZINS.find((m) => m.id === settings.muezzinId) ?? MUEZZINS[0];
  const notifications: LocalNotificationSchema[] = [];
  const nowMs = Date.now();
  const keys: ObligatoryPrayerKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
  let nextId = 1001;

  for (let dayOffset = 0; dayOffset < 4; dayOffset++) {
    const targetDate = new Date(nowMs + dayOffset * 24 * 60 * 60 * 1000);
    const schedule = computePrayerSchedule(city.lat, city.lng, city.method, targetDate);
    const map: Record<ObligatoryPrayerKey, Date> = {
      fajr: schedule.fajr,
      dhuhr: schedule.dhuhr,
      asr: schedule.asr,
      maghrib: schedule.maghrib,
      isha: schedule.isha,
    };

    for (const key of keys) {
      if (!settings.prayers[key]) continue;
      const prayerDate = map[key];
      const prayerAr = PRAYER_LABELS_AR[key];

      if (prayerDate.getTime() > nowMs + 5_000) {
        notifications.push({
          id: nextId++,
          title: `حان الآن موعد أذان ${prayerAr}`,
          body: `بصوت ${muezzin.name} — ${city.name}`,
          channelId: ADHAN_CHANNEL_ID,
          sound: 'adhan_default.mp3',
          schedule: {
            at: prayerDate,
            allowWhileIdle: true,
          },
        });
      }

      if (settings.preAlertMinutes > 0) {
        const preDate = new Date(prayerDate.getTime() - settings.preAlertMinutes * 60_000);
        if (preDate.getTime() > nowMs + 5_000) {
          notifications.push({
            id: nextId++,
            title: `اقترب موعد صلاة ${prayerAr}`,
            body: `متبقي ${settings.preAlertMinutes} دقائق على أذان ${prayerAr}`,
            channelId: ADHAN_CHANNEL_ID,
            schedule: {
              at: preDate,
              allowWhileIdle: true,
            },
          });
        }
      }
    }
  }

  if (notifications.length > 0) {
    await LocalNotifications.schedule({ notifications });
  }
  return { scheduled: notifications.length };
}
