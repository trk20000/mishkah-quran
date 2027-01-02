import { openDB, type IDBPDatabase } from 'idb';
import type { Muezzin } from '../data/muezzins';
import { isNativeAndroid } from './nativeAndroid';

/** Muezzin IDs whose MP3 files are bundled inside android/app/src/main/res/raw/ */
export const BUNDLED_NATIVE_MUEZZIN_IDS = new Set([
  'makkah',
  'alafasy',
  'abdulbasit',
  'refaat',
  'minshawi',
  'qatami',
  'nuaina',
  'zahrani',
]);

export function isBundledOfflineMuezzin(muezzinId: string): boolean {
  return isNativeAndroid() && BUNDLED_NATIVE_MUEZZIN_IDS.has(muezzinId);
}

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
    dbPromise = openDB<AdhanDB>(DB_NAME, 2, {
      upgrade(db, oldVersion, _newVersion, tx) {
        if (!db.objectStoreNames.contains(STORE)) {
          db.createObjectStore(STORE);
        } else if (oldVersion < 2) {
          // Purge previously cached Adhan blobs that were replaced with clean ad-free recordings
          const store = tx.objectStore(STORE);
          void store.delete('alafasy');
          void store.delete('qatami');
          void store.delete('zahrani');
        }
      },
    });
  }
  return dbPromise;
}

export async function isAdhanCached(muezzinId: string): Promise<boolean> {
  if (isBundledOfflineMuezzin(muezzinId)) return true;
  try {
    const db = await getDb();
    const blob = await db.get(STORE, muezzinId);
    return Boolean(blob && blob.size > 5000);
  } catch {
    return false;
  }
}

export async function getCachedAdhanUrl(muezzinId: string): Promise<string | null> {
  try {
    const db = await getDb();
    const blob = await db.get(STORE, muezzinId);
    return blob && blob.size > 5000 ? URL.createObjectURL(blob) : null;
  } catch {
    return null;
  }
}

export async function downloadAdhanOffline(muezzin: Muezzin): Promise<number> {
  if (isBundledOfflineMuezzin(muezzin.id)) {
    return 0;
  }
  const db = await getDb();
  const candidates = [muezzin.url, muezzin.fallbackUrl].filter(Boolean) as string[];
  let lastError: unknown = null;

  for (const rawUrl of candidates) {
    try {
      // Append cache-busting param to bypass any stale opaque SW cache entry
      const sep = rawUrl.includes('?') ? '&' : '?';
      const fetchUrl = `${rawUrl}${sep}mishkah_dl=1`;
      const res = await fetch(fetchUrl, { mode: 'cors', cache: 'no-store' });
      if (!res.ok) {
        lastError = new Error(`HTTP ${res.status}`);
        continue;
      }
      const blob = await res.blob();
      if (!blob || blob.size < 5000) {
        lastError = new Error('ملف صوتي فارغ');
        continue;
      }
      await db.put(STORE, blob, muezzin.id);
      return blob.size;
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('تعذر تحميل صوت الأذان حالياً — تحقق من الاتصال');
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
