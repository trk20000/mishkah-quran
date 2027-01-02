import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { StatusBar, Style } from '@capacitor/status-bar';
import type { CityPreset } from '../types';
import { computePrayerSchedule, formatTimeArabic, getHijriDateArabic } from './prayer';
import {
  PRAYER_LABELS_AR,
  type AdhanSettings,
  type ObligatoryPrayerKey,
} from './adhanEngine';
import { MUEZZINS } from '../data/muezzins';
import { findNearestCityOffline, resolveArabicCityFromCoords } from '../data/cities';

interface NativeAdhanAlarm {
  id: number;
  triggerAtMs: number;
  title: string;
  body: string;
  muezzinId: string;
  isPreAlert: boolean;
}

interface MishkahAdhanPlugin {
  scheduleAlarms(options: { alarms: NativeAdhanAlarm[] }): Promise<{ scheduled: number }>;
  cancelAll(): Promise<void>;
  stopAdhan(): Promise<void>;
  testNativeAdhan(options: { muezzinId: string; title: string; body: string }): Promise<void>;
  scheduleTestAdhan(options: { delaySeconds: number; muezzinId: string }): Promise<{ canExact: boolean }>;
  checkAdhanPermissions(): Promise<{
    notificationsEnabled: boolean;
    exactAlarmAllowed: boolean;
    batteryExempt: boolean;
  }>;
  openBatteryOptimizationSettings(): Promise<void>;
  openExactAlarmSettings(): Promise<void>;
  updateQuranPlayback(options: { surah: string; reciter: string; isPlaying: boolean }): Promise<void>;
  stopQuranService(): Promise<void>;
  updatePrayerWidget(options: {
    city: string;
    cityHijri: string;
    nextPrayer: string;
    fajr: string;
    dhuhr: string;
    asr: string;
    maghrib: string;
    isha: string;
    fajrMs: number;
    dhuhrMs: number;
    asrMs: number;
    maghribMs: number;
    ishaMs: number;
    nextFajrMs: number;
  }): Promise<void>;
  setPrayerLockBar(options: { enabled: boolean; title: string; body: string }): Promise<void>;
  addListener(
    eventName: 'quranMediaAction',
    listenerFunc: (data: { action: 'prev' | 'toggle' | 'next' | 'stop' }) => void
  ): Promise<PluginListenerHandle>;
}

const MishkahAdhan = registerPlugin<MishkahAdhanPlugin>('MishkahAdhan');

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
}

export async function cancelNativeAdhanNotifications(): Promise<void> {
  if (!isNativeAndroid()) return;
  try {
    await MishkahAdhan.cancelAll();
  } catch {
    // Ignore
  }
  try {
    const pending = await LocalNotifications.getPending();
    if (pending.notifications.length > 0) {
      await LocalNotifications.cancel({ notifications: pending.notifications });
    }
  } catch {
    // Ignore
  }
}

export async function stopNativeAdhanPlayback(): Promise<void> {
  if (!isNativeAndroid()) return;
  try {
    await MishkahAdhan.stopAdhan();
  } catch {
    // Ignore
  }
}

export interface NativeAdhanPermissions {
  notificationsEnabled: boolean;
  exactAlarmAllowed: boolean;
  batteryExempt: boolean;
}

export async function checkNativeAdhanPermissions(): Promise<NativeAdhanPermissions | null> {
  if (!isNativeAndroid()) return null;
  try {
    return await MishkahAdhan.checkAdhanPermissions();
  } catch {
    return null;
  }
}

export async function openNativeBatterySettings(): Promise<void> {
  if (!isNativeAndroid()) return;
  try {
    await MishkahAdhan.openBatteryOptimizationSettings();
  } catch {
    // Ignore
  }
}

export async function openNativeExactAlarmSettings(): Promise<void> {
  if (!isNativeAndroid()) return;
  try {
    await MishkahAdhan.openExactAlarmSettings();
  } catch {
    // Ignore
  }
}

export async function scheduleNativeTestAdhan(
  muezzinId: string,
  delaySeconds = 10
): Promise<{ canExact: boolean } | null> {
  if (!isNativeAndroid()) return null;
  try {
    return await MishkahAdhan.scheduleTestAdhan({ delaySeconds, muezzinId });
  } catch {
    return null;
  }
}

export async function updateNativeQuranNotification(
  surah: string,
  reciter: string,
  isPlaying: boolean
): Promise<void> {
  if (!isNativeAndroid()) return;
  try {
    await MishkahAdhan.updateQuranPlayback({ surah, reciter, isPlaying });
  } catch {
    // Ignore
  }
}

export async function stopNativeQuranService(): Promise<void> {
  if (!isNativeAndroid()) return;
  try {
    await MishkahAdhan.stopQuranService();
  } catch {
    // Ignore
  }
}

export function listenNativeQuranMediaCommands(
  handler: (action: 'prev' | 'toggle' | 'next' | 'stop') => void
): () => void {
  if (!isNativeAndroid()) return () => {};
  let handle: PluginListenerHandle | null = null;
  MishkahAdhan.addListener('quranMediaAction', (data) => {
    if (data?.action) handler(data.action);
  })
    .then((h) => {
      handle = h;
    })
    .catch(() => {});
  return () => {
    handle?.remove().catch(() => {});
  };
}

export async function syncNativePrayerWidgetAndLockBar(
  city: CityPreset,
  lockBarEnabled: boolean
): Promise<void> {
  if (!isNativeAndroid()) return;
  const now = new Date();
  const s = computePrayerSchedule(city.lat, city.lng, city.method, now);
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const tomorrowSchedule = computePrayerSchedule(city.lat, city.lng, city.method, tomorrow);
  const hijri = getHijriDateArabic(now);
  const nextTimeStr = s.nextPrayerTime ? formatTimeArabic(s.nextPrayerTime) : '';

  // Never show generic "موقعك الحالي" on widgets — resolve actual Arabic city name!
  let displayCityName = city.name;
  if (!displayCityName || displayCityName === 'موقعك الحالي') {
    const offlineCity = findNearestCityOffline(city.lat, city.lng);
    displayCityName = offlineCity.name;
    try {
      const onlineCity = await resolveArabicCityFromCoords(city.lat, city.lng);
      if (onlineCity.name) displayCityName = onlineCity.name;
    } catch {
      // keep offlineCity.name
    }
  }

  try {
    await MishkahAdhan.updatePrayerWidget({
      city: displayCityName,
      cityHijri: `${displayCityName} • ${hijri}`,
      nextPrayer: `${s.nextPrayer} • ${nextTimeStr}`,
      fajr: formatTimeArabic(s.fajr),
      dhuhr: formatTimeArabic(s.dhuhr),
      asr: formatTimeArabic(s.asr),
      maghrib: formatTimeArabic(s.maghrib),
      isha: formatTimeArabic(s.isha),
      fajrMs: s.fajr.getTime(),
      dhuhrMs: s.dhuhr.getTime(),
      asrMs: s.asr.getTime(),
      maghribMs: s.maghrib.getTime(),
      ishaMs: s.isha.getTime(),
      nextFajrMs: tomorrowSchedule.fajr.getTime(),
    });
  } catch {
    // Ignore
  }

  try {
    await MishkahAdhan.setPrayerLockBar({
      enabled: lockBarEnabled,
      title: `الصلاة القادمة: ${s.nextPrayer} ${nextTimeStr} • ${displayCityName}`,
      body: `الفجر ${formatTimeArabic(s.fajr)} | الظهر ${formatTimeArabic(s.dhuhr)} | العصر ${formatTimeArabic(s.asr)} | المغرب ${formatTimeArabic(s.maghrib)} | العشاء ${formatTimeArabic(s.isha)}`,
    });
  } catch {
    // Ignore
  }
}

/**
 * Schedules native Android AlarmManager exact alarms backed by our Foreground MediaPlayer Service
 * (AdhanService). Plays the selected Muezzin's FULL Adhan uninterrupted even when pulling down
 * the notification shade, locking the screen, or closing the app completely offline.
 */
export async function syncNativeAdhanSchedule(
  city: CityPreset,
  settings: AdhanSettings
): Promise<{ scheduled: number }> {
  if (!isNativeAndroid()) return { scheduled: 0 };

  await cancelNativeAdhanNotifications();
  if (!settings.enabled) return { scheduled: 0 };

  try {
    await LocalNotifications.requestPermissions();
  } catch {
    // Continue even if permission dialog already handled
  }

  const muezzin = MUEZZINS.find((m) => m.id === settings.muezzinId) ?? MUEZZINS[0];
  const alarms: NativeAdhanAlarm[] = [];
  const nowMs = Date.now();
  const keys: ObligatoryPrayerKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
  let nextId = 3001;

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
        alarms.push({
          id: nextId++,
          triggerAtMs: prayerDate.getTime(),
          title: `حان الآن موعد أذان ${prayerAr}`,
          body: `بصوت ${muezzin.name} — ${city.name}`,
          muezzinId: muezzin.id,
          isPreAlert: false,
        });
      }

      if (settings.preAlertMinutes > 0) {
        const preDate = new Date(prayerDate.getTime() - settings.preAlertMinutes * 60_000);
        if (preDate.getTime() > nowMs + 5_000) {
          alarms.push({
            id: nextId++,
            triggerAtMs: preDate.getTime(),
            title: `اقترب موعد صلاة ${prayerAr}`,
            body: `متبقي ${settings.preAlertMinutes} دقائق على أذان ${prayerAr}`,
            muezzinId: muezzin.id,
            isPreAlert: true,
          });
        }
      }
    }
  }

  if (alarms.length > 0) {
    return await MishkahAdhan.scheduleAlarms({ alarms });
  }
  return { scheduled: 0 };
}
