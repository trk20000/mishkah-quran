import { openDB, type IDBPDatabase } from 'idb';
import type { Muezzin } from '../data/muezzins';

export type ObligatoryPrayerKey = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

export interface AdhanSettings {
  enabled: boolean;
  muezzinId: string;
  volume: number; // 0.1..1
  preAlertMinutes: 0 | 5 | 10 | 15;
  prayers: Record<ObligatoryPrayerKey, boolean>;
}

export const DEFAULT_ADHAN_SETTINGS: AdhanSettings = {
  enabled: false,
  muezzinId: 'makkah',
  volume: 0.9,
  preAlertMinutes: 0,
  prayers: {
    fajr: true,
    dhuhr: true,
    asr: true,
    maghrib: true,
    isha: true,
  },
};

export const PRAYER_LABELS_AR: Record<ObligatoryPrayerKey, string> = {
  fajr: 'الفجر',
  dhuhr: 'الظهر',
  asr: 'العصر',
  maghrib: 'المغرب',
  isha: 'العشاء',
};

const DB_NAME = 'mishkah-adhan-db';
const STORE = 'adhan-blobs';

interface AdhanDB {
  'adhan-blobs': {
    key: string;
    value: Blob;
  };
}

let dbPromise: Promise<IDBPDatabase<AdhanDB>> | null = null;

function getDb() {
  if (!dbPromise) {
    dbPromise = openDB<AdhanDB>(DB_NAME, 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE)) {
          db.createObjectStore(STORE);
        }
      },
    });
  }
  return dbPromise;
}

export async function isAdhanCached(muezzinId: string): Promise<boolean> {
  try {
    const db = await getDb();
    const blob = await db.get(STORE, muezzinId);
    return Boolean(blob);
  } catch {
    return false;
  }
}

export async function getCachedAdhanUrl(muezzinId: string): Promise<string | null> {
  try {
    const db = await getDb();
    const blob = await db.get(STORE, muezzinId);
    return blob ? URL.createObjectURL(blob) : null;
  } catch {
    return null;
  }
}

export async function downloadAdhanOffline(muezzin: Muezzin): Promise<number> {
  const db = await getDb();
  let res = await fetch(muezzin.url);
  if (!res.ok && muezzin.fallbackUrl) {
    res = await fetch(muezzin.fallbackUrl);
  }
  if (!res.ok) {
    throw new Error(`تعذر تحميل صوت الأذان (${res.status})`);
  }
  const blob = await res.blob();
  await db.put(STORE, blob, muezzin.id);
  return blob.size;
}

export async function requestNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  if (Notification.permission === 'granted') return 'granted';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export function showPrayerNotification(title: string, body: string): void {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;
  try {
    new Notification(title, {
      body,
      icon: '/icons/icon-192.svg',
      dir: 'rtl',
      lang: 'ar',
    });
  } catch {
    // Ignore on platforms restricting direct Notification constructor
  }
}

/**
 * Checks if any enabled prayer is due right now (within a 20-second window)
 * or if a pre-adhan alert is due right now.
 */
export function checkDueAdhan(
  scheduleTimes: Record<ObligatoryPrayerKey, Date>,
  settings: AdhanSettings,
  now: Date,
  firedKeys: Set<string>
): { type: 'adhan' | 'pre'; prayer: ObligatoryPrayerKey; key: string } | null {
  if (!settings.enabled) return null;
  const dateStamp = now.toISOString().slice(0, 10);
  const nowMs = now.getTime();

  const keys: ObligatoryPrayerKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
  for (const prayer of keys) {
    if (!settings.prayers[prayer]) continue;
    const prayerMs = scheduleTimes[prayer].getTime();

    // Exact Adhan trigger (within 0..25s after prayer time)
    const adhanKey = `${dateStamp}:adhan:${prayer}`;
    if (!firedKeys.has(adhanKey) && nowMs >= prayerMs && nowMs - prayerMs <= 25_000) {
      return { type: 'adhan', prayer, key: adhanKey };
    }

    // Optional pre-adhan reminder
    if (settings.preAlertMinutes > 0) {
      const preMs = prayerMs - settings.preAlertMinutes * 60_000;
      const preKey = `${dateStamp}:pre:${prayer}`;
      if (!firedKeys.has(preKey) && nowMs >= preMs && nowMs - preMs <= 25_000) {
        return { type: 'pre', prayer, key: preKey };
      }
    }
  }
  return null;
}
