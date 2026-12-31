import { openDB, type IDBPDatabase } from 'idb';
import type { Reciter, Surah } from '../types';
import { getAyahAudioUrl } from '../data/reciters';

const DB_NAME = 'mishkah-audio-db';
const DB_VERSION = 1;
const AUDIO_STORE = 'ayah-audio';
const META_STORE = 'downloaded-surahs';

interface MishkahAudioDB {
  'ayah-audio': {
    key: string; // `${reciterId}:${globalAyah}`
    value: Blob;
  };
  'downloaded-surahs': {
    key: string; // `${reciterId}:${surahNumber}`
    value: {
      reciterId: string;
      surahNumber: number;
      ayahCount: number;
      bytes: number;
      downloadedAt: number;
    };
  };
}

let dbPromise: Promise<IDBPDatabase<MishkahAudioDB>> | null = null;

function getDb() {
  if (!dbPromise) {
    dbPromise = openDB<MishkahAudioDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(AUDIO_STORE)) {
          db.createObjectStore(AUDIO_STORE);
        }
        if (!db.objectStoreNames.contains(META_STORE)) {
          db.createObjectStore(META_STORE);
        }
      },
    });
  }
  return dbPromise;
}

export async function getCachedAyahAudioUrl(
  reciterId: string,
  globalAyah: number
): Promise<string | null> {
  try {
    const db = await getDb();
    const blob = await db.get(AUDIO_STORE, `${reciterId}:${globalAyah}`);
    if (blob) {
      return URL.createObjectURL(blob);
    }
    return null;
  } catch {
    return null;
  }
}

export async function isSurahDownloaded(
  reciterId: string,
  surahNumber: number
): Promise<boolean> {
  try {
    const db = await getDb();
    const meta = await db.get(META_STORE, `${reciterId}:${surahNumber}`);
    return Boolean(meta);
  } catch {
    return false;
  }
}

export async function listDownloadedSurahs(): Promise<
  Array<{
    reciterId: string;
    surahNumber: number;
    ayahCount: number;
    bytes: number;
    downloadedAt: number;
  }>
> {
  try {
    const db = await getDb();
    return await db.getAll(META_STORE);
  } catch {
    return [];
  }
}

export async function downloadSurahOffline(
  surah: Surah,
  reciter: Reciter,
  onProgress?: (done: number, total: number) => void
): Promise<{ bytes: number }> {
  const db = await getDb();
  let totalBytes = 0;
  const total = surah.ayahs.length;

  for (let i = 0; i < total; i++) {
    const ayah = surah.ayahs[i];
    const key = `${reciter.id}:${ayah.number}`;
    const existing = await db.get(AUDIO_STORE, key);

    if (existing) {
      totalBytes += existing.size;
      onProgress?.(i + 1, total);
      continue;
    }

    let blob: Blob | null = null;
    try {
      const primaryUrl = getAyahAudioUrl(reciter, ayah.number, surah.number, ayah.numberInSurah, false);
      const res = await fetch(primaryUrl);
      if (res.ok) {
        blob = await res.blob();
      }
    } catch {
      // Fall back to EveryAyah
    }

    if (!blob) {
      const fallbackUrl = getAyahAudioUrl(reciter, ayah.number, surah.number, ayah.numberInSurah, true);
      const res = await fetch(fallbackUrl);
      if (!res.ok) {
        throw new Error(`تعذر تحميل الآية ${ayah.numberInSurah} من ${surah.name}`);
      }
      blob = await res.blob();
    }

    await db.put(AUDIO_STORE, blob, key);
    totalBytes += blob.size;
    onProgress?.(i + 1, total);
  }

  await db.put(
    META_STORE,
    {
      reciterId: reciter.id,
      surahNumber: surah.number,
      ayahCount: total,
      bytes: totalBytes,
      downloadedAt: Date.now(),
    },
    `${reciter.id}:${surah.number}`
  );

  return { bytes: totalBytes };
}

export async function deleteSurahOffline(surah: Surah, reciterId: string): Promise<void> {
  const db = await getDb();
  const tx = db.transaction([AUDIO_STORE, META_STORE], 'readwrite');
  for (const ayah of surah.ayahs) {
    await tx.objectStore(AUDIO_STORE).delete(`${reciterId}:${ayah.number}`);
  }
  await tx.objectStore(META_STORE).delete(`${reciterId}:${surah.number}`);
  await tx.done;
}

export function formatBytesArabic(bytes: number): string {
  if (bytes < 1024) return `${bytes} بايت`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} ك.ب`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} م.ب`;
}
