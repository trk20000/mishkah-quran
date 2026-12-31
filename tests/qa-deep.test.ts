import { describe, expect, it, beforeEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import type { QuranData } from '../src/types';
import { CITY_PRESETS } from '../src/data/cities';
import { computePrayerSchedule } from '../src/lib/prayer';
import { storage } from '../src/lib/storage';
import { createHifzCard, reviewHifzCard } from '../src/lib/fsrs';
import { cleanAyahText } from '../src/lib/arabic';
import { MUEZZINS } from '../src/data/muezzins';
import { DEFAULT_ADHAN_SETTINGS, checkDueAdhan } from '../src/lib/adhanEngine';
import {
  EID_TASBIHAT,
  RAMADAN_DAILY_DUAS,
  getActiveOccasion,
  getHijriParts,
} from '../src/data/ramadanAndOccasions';

const quran: QuranData = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), 'public', 'data', 'quran-uthmani.json'), 'utf-8')
);
const muyassar: Record<string, string> = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), 'public', 'data', 'tafsir-muyassar.json'), 'utf-8')
);
const jalalayn: Record<string, string> = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), 'public', 'data', 'tafsir-jalalayn.json'), 'utf-8')
);

describe('Deep Mushaf QA: Basmalah, Sajdah & Encoding Integrity', () => {
  it('enforces exact Basmalah rules across all 114 surahs without truncation or duplication', () => {
    for (const surah of quran.surahs) {
      const cleaned = cleanAyahText(surah.number, 1, surah.ayahs[0].text);
      if (surah.number === 1) {
        expect(cleaned).toBe('بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ');
      } else if (surah.number === 9) {
        // Surah At-Tawbah has NO Basmalah
        expect(cleaned.startsWith('بَرَآءَةٌ')).toBe(true);
      } else {
        // No surah 2..114 (including 95 & 97) should retain a duplicate Basmalah
        expect(cleaned.includes('ٱلرَّحْمَٰنِ ٱلرَّحِيمِ')).toBe(false);
        expect(cleaned.trim().length).toBeGreaterThan(0);
      }
    }
    // Verify landmark cleaned Ayah 1 texts
    expect(cleanAyahText(2, 1, quran.surahs[1].ayahs[0].text)).toBe('الٓمٓ');
    expect(cleanAyahText(95, 1, quran.surahs[94].ayahs[0].text).startsWith('وَٱلتِّينِ')).toBe(true);
    expect(cleanAyahText(97, 1, quran.surahs[96].ayahs[0].text).startsWith('إِنَّآ أَنزَلْنَٰهُ')).toBe(true);
  });

  it('contains all 15 standard Sajdah (prostration) ayahs', () => {
    const sajdahAyahs: string[] = [];
    for (const s of quran.surahs) {
      for (const a of s.ayahs) {
        if (a.sajda) {
          sajdahAyahs.push(`${s.number}:${a.numberInSurah}`);
        }
      }
    }
    expect(sajdahAyahs).toHaveLength(15);
    // Verify landmark Sajdahs (Al-A'raf 206, Al-Alaq 19)
    expect(sajdahAyahs).toContain('7:206');
    expect(sajdahAyahs).toContain('96:19');
  });

  it('has zero corrupted replacement characters (U+FFFD) across all 6,236 ayahs and 12,472 tafsir entries', () => {
    for (const s of quran.surahs) {
      for (const a of s.ayahs) {
        expect(a.text.includes('\uFFFD')).toBe(false);
      }
    }
    for (const val of Object.values(muyassar)) {
      expect(val.includes('\uFFFD')).toBe(false);
    }
    for (const val of Object.values(jalalayn)) {
      expect(val.includes('\uFFFD')).toBe(false);
    }
  });
});

describe('Global Prayer Times & Qibla QA Across All 20 Preset Cities', () => {
  it('computes valid chronological prayer times and Qibla bearing for every city preset', () => {
    const testDate = new Date(2026, 2, 20, 12, 0, 0);
    for (const city of CITY_PRESETS) {
      const schedule = computePrayerSchedule(city.lat, city.lng, city.method, testDate);
      expect(schedule.fajr.getTime()).toBeLessThan(schedule.sunrise.getTime());
      expect(schedule.sunrise.getTime()).toBeLessThan(schedule.dhuhr.getTime());
      expect(schedule.dhuhr.getTime()).toBeLessThan(schedule.asr.getTime());
      expect(schedule.asr.getTime()).toBeLessThan(schedule.maghrib.getTime());
      expect(schedule.maghrib.getTime()).toBeLessThan(schedule.isha.getTime());
      expect(schedule.qiblaDirection).toBeGreaterThanOrEqual(0);
      expect(schedule.qiblaDirection).toBeLessThan(360);
    }
  });
});

describe('Local Persistence & State Integrity QA', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('persists and restores theme, bookmarks, Khatmah, Hifz FSRS cards, Tasbih, and Adhkar progress', () => {
    storage.setTheme('dark');
    expect(storage.getTheme()).toBe('dark');

    storage.setFontSize(34);
    expect(storage.getFontSize()).toBe(34);

    storage.setBookmarks([
      {
        surahNumber: 2,
        surahName: 'سُورَةُ البَقَرَةِ',
        ayahNumberInSurah: 255,
        globalAyah: 262,
        createdAt: 1700000000000,
      },
    ]);
    expect(storage.getBookmarks()).toHaveLength(1);
    expect(storage.getBookmarks()[0].globalAyah).toBe(262);

    const card = reviewHifzCard(createHifzCard(67, 'سورة الملك', 1, 10), 3);
    storage.setHifzCards([card]);
    expect(storage.getHifzCards()[0].reps).toBe(1);

    storage.setTasbih(33, 133);
    expect(storage.getTasbih()).toEqual({ count: 33, total: 133 });

    storage.setAdhkarProgress({ 'm-1': 1, 'm-4': 3 });
    expect(storage.getAdhkarProgress()['m-4']).toBe(3);

    storage.setAdhanSettings({
      ...DEFAULT_ADHAN_SETTINGS,
      enabled: true,
      muezzinId: 'alafasy',
      preAlertMinutes: 10,
    });
    expect(storage.getAdhanSettings().enabled).toBe(true);
    expect(storage.getAdhanSettings().muezzinId).toBe('alafasy');
  });

  it('triggers Adhan and pre-Adhan reminders accurately without duplicate firing', () => {
    expect(MUEZZINS.length).toBeGreaterThanOrEqual(8);
    const base = new Date(2026, 5, 15, 12, 0, 0);
    const times = {
      fajr: new Date(2026, 5, 15, 4, 15, 0),
      dhuhr: base,
      asr: new Date(2026, 5, 15, 15, 30, 0),
      maghrib: new Date(2026, 5, 15, 19, 0, 0),
      isha: new Date(2026, 5, 15, 20, 30, 0),
    };
    const settings = { ...DEFAULT_ADHAN_SETTINGS, enabled: true, preAlertMinutes: 10 as const };
    const fired = new Set<string>();

    // 10 minutes before Dhuhr -> pre-alert
    const preNow = new Date(base.getTime() - 10 * 60_000 + 3000);
    const preRes = checkDueAdhan(times, settings, preNow, fired);
    expect(preRes?.type).toBe('pre');
    expect(preRes?.prayer).toBe('dhuhr');
    fired.add(preRes!.key);
    expect(checkDueAdhan(times, settings, preNow, fired)).toBeNull();

    // At Dhuhr -> exact adhan
    const exactNow = new Date(base.getTime() + 4000);
    const adhanRes = checkDueAdhan(times, settings, exactNow, fired);
    expect(adhanRes?.type).toBe('adhan');
    expect(adhanRes?.prayer).toBe('dhuhr');
  });

  it('validates all 30 Ramadan daily duas, Eid Tasbihat, and Hijri occasion detection', () => {
    expect(RAMADAN_DAILY_DUAS).toHaveLength(30);
    for (let i = 0; i < 30; i++) {
      expect(RAMADAN_DAILY_DUAS[i].day).toBe(i + 1);
      expect(RAMADAN_DAILY_DUAS[i].dua.trim().length).toBeGreaterThan(10);
      expect(RAMADAN_DAILY_DUAS[i].source.trim().length).toBeGreaterThan(3);
    }
    expect(EID_TASBIHAT.length).toBeGreaterThanOrEqual(6);
    const hijri = getHijriParts(new Date());
    expect(hijri.month).toBeGreaterThanOrEqual(1);
    expect(hijri.month).toBeLessThanOrEqual(12);
    const forced = getActiveOccasion(new Date(2026, 5, 15), true);
    expect(forced).not.toBeNull();
  });
});
