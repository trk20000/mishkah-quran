import type { Bookmark, HifzCard, KhatmahState, ThemeMode, CityPreset } from '../types';
import { CITY_PRESETS } from '../data/cities';
import { DEFAULT_ADHAN_SETTINGS, type AdhanSettings } from './adhanEngine';

const KEYS = {
  theme: 'mishkah_theme',
  fontSize: 'mishkah_font_size',
  reciter: 'mishkah_reciter',
  bookmarks: 'mishkah_bookmarks',
  khatmah: 'mishkah_khatmah',
  hifzCards: 'mishkah_hifz_cards',
  lastRead: 'mishkah_last_read',
  tasbihCount: 'mishkah_tasbih_count',
  tasbihTotal: 'mishkah_tasbih_total',
  city: 'mishkah_city',
  adhkarProgress: 'mishkah_adhkar_progress',
  adhanSettings: 'mishkah_adhan_settings',
  ramadanMode: 'mishkah_ramadan_mode',
} as const;

function safeGet<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeSet<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export const storage = {
  getTheme: (): ThemeMode => safeGet<ThemeMode>(KEYS.theme, 'paper'),
  setTheme: (t: ThemeMode) => safeSet(KEYS.theme, t),

  getFontSize: (): number => safeGet<number>(KEYS.fontSize, 28),
  setFontSize: (n: number) => safeSet(KEYS.fontSize, n),

  getReciterId: (): string => safeGet<string>(KEYS.reciter, 'ar.alafasy'),
  setReciterId: (id: string) => safeSet(KEYS.reciter, id),

  getBookmarks: (): Bookmark[] => safeGet<Bookmark[]>(KEYS.bookmarks, []),
  setBookmarks: (b: Bookmark[]) => safeSet(KEYS.bookmarks, b),

  getLastRead: (): { surahNumber: number; ayahNumberInSurah: number } =>
    safeGet(KEYS.lastRead, { surahNumber: 1, ayahNumberInSurah: 1 }),
  setLastRead: (val: { surahNumber: number; ayahNumberInSurah: number }) =>
    safeSet(KEYS.lastRead, val),

  getKhatmah: (): KhatmahState =>
    safeGet<KhatmahState>(KEYS.khatmah, {
      targetDays: 30,
      currentPage: 1,
      startedAt: Date.now(),
      completedPagesToday: 0,
      lastReadDate: new Date().toISOString().slice(0, 10),
    }),
  setKhatmah: (k: KhatmahState) => safeSet(KEYS.khatmah, k),

  getHifzCards: (): HifzCard[] => safeGet<HifzCard[]>(KEYS.hifzCards, []),
  setHifzCards: (cards: HifzCard[]) => safeSet(KEYS.hifzCards, cards),

  getTasbih: (): { count: number; total: number } => ({
    count: safeGet<number>(KEYS.tasbihCount, 0),
    total: safeGet<number>(KEYS.tasbihTotal, 0),
  }),
  setTasbih: (count: number, total: number) => {
    safeSet(KEYS.tasbihCount, count);
    safeSet(KEYS.tasbihTotal, total);
  },

  getCity: (): CityPreset => safeGet<CityPreset>(KEYS.city, CITY_PRESETS[0]),
  setCity: (c: CityPreset) => safeSet(KEYS.city, c),

  getAdhkarProgress: (): Record<string, number> => {
    const today = new Date().toISOString().slice(0, 10);
    const saved = safeGet<{ date: string; counts: Record<string, number> }>(
      KEYS.adhkarProgress,
      { date: today, counts: {} }
    );
    return saved.date === today ? saved.counts : {};
  },
  setAdhkarProgress: (counts: Record<string, number>) => {
    const today = new Date().toISOString().slice(0, 10);
    safeSet(KEYS.adhkarProgress, { date: today, counts });
  },

  getAdhanSettings: (): AdhanSettings =>
    safeGet<AdhanSettings>(KEYS.adhanSettings, DEFAULT_ADHAN_SETTINGS),
  setAdhanSettings: (s: AdhanSettings) => safeSet(KEYS.adhanSettings, s),

  getRamadanMode: (defaultVal = false): boolean => safeGet<boolean>(KEYS.ramadanMode, defaultVal),
  setRamadanMode: (v: boolean) => safeSet(KEYS.ramadanMode, v),
};
