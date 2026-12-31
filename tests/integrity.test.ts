import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import type { QuranData } from '../src/types';
import { normalizeArabic, segmentAyahForTajweed, toArabicDigits } from '../src/lib/arabic';
import { createHifzCard, getCardRetentionPercent, reviewHifzCard } from '../src/lib/fsrs';
import { computePrayerSchedule } from '../src/lib/prayer';
import { ADHKAR_DATA } from '../src/data/adhkar';
import { RUQYAH_DATA } from '../src/data/ruqyah';
import { DUAS_DATA } from '../src/data/duas';
import { MUTASHABIHAT_DATA } from '../src/data/mutashabihat';
import { ASBAB_AL_NUZUL } from '../src/data/asbabAlNuzul';
import { AYAH_HADITHS } from '../src/data/ayahHadiths';
import { AYAH_LATAIF } from '../src/data/ayahLataif';
import { PROPHET_STORIES } from '../src/data/prophetStories';
import { TAJWEED_LESSONS } from '../src/data/tajweedLessons';
import { RECITERS, getAyahAudioUrl } from '../src/data/reciters';

const quranPath = path.resolve(process.cwd(), 'public', 'data', 'quran-uthmani.json');
const tafsirPath = path.resolve(process.cwd(), 'public', 'data', 'tafsir-muyassar.json');
const jalalaynPath = path.resolve(process.cwd(), 'public', 'data', 'tafsir-jalalayn.json');

const quran: QuranData = JSON.parse(fs.readFileSync(quranPath, 'utf-8'));
const tafsir: Record<string, string> = JSON.parse(fs.readFileSync(tafsirPath, 'utf-8'));
const jalalayn: Record<string, string> = JSON.parse(fs.readFileSync(jalalaynPath, 'utf-8'));

describe('Quranic Content Integrity (Critical)', () => {
  it('contains exactly 114 surahs and 6,236 ayahs with sequential global numbering', () => {
    expect(quran.surahs).toHaveLength(114);
    let expectedGlobal = 1;
    for (let i = 0; i < quran.surahs.length; i++) {
      const s = quran.surahs[i];
      expect(s.number).toBe(i + 1);
      expect(s.name.length).toBeGreaterThan(2);
      for (let j = 0; j < s.ayahs.length; j++) {
        const a = s.ayahs[j];
        expect(a.number).toBe(expectedGlobal);
        expect(a.numberInSurah).toBe(j + 1);
        expect(a.text.trim().length).toBeGreaterThan(0);
        expect(a.juz).toBeGreaterThanOrEqual(1);
        expect(a.juz).toBeLessThanOrEqual(30);
        expect(a.page).toBeGreaterThanOrEqual(1);
        expect(a.page).toBeLessThanOrEqual(604);
        expectedGlobal++;
      }
    }
    expect(expectedGlobal - 1).toBe(6236);
  });

  it('matches exact verified ayah counts for landmark surahs', () => {
    const countOf = (num: number) => quran.surahs.find((s) => s.number === num)?.ayahs.length;
    expect(countOf(1)).toBe(7); // الفاتحة
    expect(countOf(2)).toBe(286); // البقرة
    expect(countOf(3)).toBe(200); // آل عمران
    expect(countOf(9)).toBe(129); // التوبة
    expect(countOf(18)).toBe(110); // الكهف
    expect(countOf(36)).toBe(83); // يس
    expect(countOf(67)).toBe(30); // الملك
    expect(countOf(112)).toBe(4); // الإخلاص
    expect(countOf(113)).toBe(5); // الفلق
    expect(countOf(114)).toBe(6); // الناس
  });

  it('has complete Tafsir Al-Muyassar and Al-Jalalayn coverage for all 6,236 ayahs', () => {
    expect(Object.keys(tafsir)).toHaveLength(6236);
    expect(Object.keys(jalalayn)).toHaveLength(6236);
    expect(tafsir['1'].trim().length).toBeGreaterThan(5);
    expect(tafsir['262'].trim().length).toBeGreaterThan(20); // Ayat Al-Kursi
    expect(jalalayn['262'].trim().length).toBeGreaterThan(20);
    expect(tafsir['6236'].trim().length).toBeGreaterThan(5);
  });

  it('validates all Asbab al-Nuzul, Hadiths, Lataif, and Prophet Stories references against real Quran ayahs', () => {
    for (const s of ASBAB_AL_NUZUL) {
      const surah = quran.surahs.find((x) => x.number === s.surahNumber);
      expect(surah).toBeDefined();
      expect(surah?.ayahs.some((a) => a.numberInSurah === s.ayahNumberInSurah)).toBe(true);
      expect(s.source.trim().length).toBeGreaterThan(3);
    }

    for (const h of AYAH_HADITHS) {
      const surah = quran.surahs.find((x) => x.number === h.surahNumber);
      expect(surah).toBeDefined();
      expect(surah?.ayahs.some((a) => a.numberInSurah === h.ayahNumberInSurah)).toBe(true);
      expect(h.narrator.trim().length).toBeGreaterThan(2);
      expect(h.source.trim().length).toBeGreaterThan(3);
    }

    for (const l of AYAH_LATAIF) {
      const surah = quran.surahs.find((x) => x.number === l.surahNumber);
      expect(surah).toBeDefined();
      expect(surah?.ayahs.some((a) => a.numberInSurah === l.ayahNumberInSurah)).toBe(true);
      expect(l.question.trim().length).toBeGreaterThan(5);
      expect(l.answer.trim().length).toBeGreaterThan(10);
    }

    for (const story of PROPHET_STORIES) {
      expect(story.stages.length).toBeGreaterThanOrEqual(2);
      for (const stage of story.stages) {
        const surah = quran.surahs.find((x) => x.number === stage.surahNumber);
        expect(surah).toBeDefined();
        expect(stage.fromAyah).toBeGreaterThanOrEqual(1);
        expect(stage.toAyah).toBeGreaterThanOrEqual(stage.fromAyah);
        expect(stage.toAyah).toBeLessThanOrEqual(surah!.ayahs.length);
      }
    }

    expect(TAJWEED_LESSONS.length).toBeGreaterThanOrEqual(7);
    for (const lesson of TAJWEED_LESSONS) {
      expect(lesson.rules.length).toBeGreaterThanOrEqual(2);
      expect(lesson.quiz.length).toBeGreaterThanOrEqual(1);
      for (const ex of lesson.examples) {
        const surah = quran.surahs.find((x) => x.number === ex.surahNumber);
        expect(surah).toBeDefined();
        const ayah = surah?.ayahs.find((a) => a.numberInSurah === ex.ayahNumberInSurah);
        expect(ayah).toBeDefined();
        expect(ayah?.number).toBe(ex.globalAyah);
      }
    }
  });

  it('validates all Mutashabihat references point to real ayahs in the dataset', () => {
    for (const item of MUTASHABIHAT_DATA) {
      expect(item.occurrences.length).toBeGreaterThanOrEqual(2);
      for (const occ of item.occurrences) {
        const surah = quran.surahs.find((s) => s.number === occ.surahNumber);
        expect(surah).toBeDefined();
        const ayah = surah?.ayahs.find((a) => a.numberInSurah === occ.ayahNumberInSurah);
        expect(ayah).toBeDefined();
        expect(ayah?.number).toBe(occ.globalAyah);
      }
    }
  });
});

describe('Adhkar, Ruqyah & Duas Authenticity', () => {
  it('ensures every dhikr, ruqyah, and dua has non-empty text and verified source', () => {
    expect(ADHKAR_DATA.length).toBeGreaterThanOrEqual(20);
    for (const d of ADHKAR_DATA) {
      expect(d.text.trim().length).toBeGreaterThan(5);
      expect(d.source.trim().length).toBeGreaterThan(3);
      expect(d.count).toBeGreaterThanOrEqual(1);
    }

    expect(RUQYAH_DATA.length).toBeGreaterThanOrEqual(8);
    for (const r of RUQYAH_DATA) {
      expect(r.text.trim().length).toBeGreaterThan(10);
      expect(r.source.trim().length).toBeGreaterThan(3);
      expect(r.count).toBeGreaterThanOrEqual(1);
    }

    expect(DUAS_DATA.length).toBeGreaterThanOrEqual(10);
    for (const dua of DUAS_DATA) {
      expect(dua.text.trim().length).toBeGreaterThan(10);
      expect(dua.source.trim().length).toBeGreaterThan(3);
    }
  });
});

describe('Arabic Normalization & Selective Tajweed', () => {
  it('normalizes tashkeel, hamzas, and ta marbuta accurately', () => {
    expect(normalizeArabic('بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ')).toBe('بسم الله الرحمن الرحيم');
    expect(normalizeArabic('إِذَا جَاءَ نَصْرُ اللَّهِ')).toBe('اذا جاء نصر الله');
    expect(toArabicDigits(6236)).toBe('٦٢٣٦');
  });

  it('highlights only selected Tajweed rules', () => {
    const sample = 'إِنَّا أَعْطَيْنَاكَ الْكَوْثَرَ';
    const none = segmentAyahForTajweed(sample, 'none');
    expect(none).toHaveLength(1);

    const ghunnah = segmentAyahForTajweed(sample, 'ghunnah');
    expect(ghunnah.some((s) => s.rule === 'ghunnah')).toBe(true);
    expect(ghunnah.some((s) => s.rule === 'qalqalah')).toBe(false);
  });
});

describe('FSRS Smart Memorization Engine', () => {
  it('schedules longer intervals for Good/Easy ratings and resets on Again', () => {
    const now = Date.now();
    const card = createHifzCard(67, 'سورة الملك', 1, 5, now);

    const good1 = reviewHifzCard(card, 3, now);
    expect(good1.reps).toBe(1);
    expect(good1.due).toBeGreaterThan(now);

    const easy2 = reviewHifzCard(good1, 4, now);
    expect(easy2.stability).toBeGreaterThan(good1.stability);
    expect(getCardRetentionPercent(easy2, now)).toBe(100);

    const lapsed = reviewHifzCard(easy2, 1, now);
    expect(lapsed.reps).toBe(0);
    expect(lapsed.lapses).toBe(1);
  });
});

describe('Offline Prayer Times & Qibla Accuracy', () => {
  it('computes valid chronological prayer times and accurate Qibla angle for Cairo', () => {
    const date = new Date(2026, 5, 15, 10, 0, 0);
    const cairo = computePrayerSchedule(30.0444, 31.2357, 'Egyptian', date);
    expect(cairo.fajr.getTime()).toBeLessThan(cairo.sunrise.getTime());
    expect(cairo.sunrise.getTime()).toBeLessThan(cairo.dhuhr.getTime());
    expect(cairo.dhuhr.getTime()).toBeLessThan(cairo.asr.getTime());
    expect(cairo.asr.getTime()).toBeLessThan(cairo.maghrib.getTime());
    expect(cairo.maghrib.getTime()).toBeLessThan(cairo.isha.getTime());
    // Cairo Qibla is approximately 136 degrees (Southeast)
    expect(cairo.qiblaDirection).toBeGreaterThan(130);
    expect(cairo.qiblaDirection).toBeLessThan(142);
  });
});

describe('Free Recitation CDN URLs', () => {
  it('generates valid primary and fallback MP3 URLs', () => {
    const alafasy = RECITERS[0];
    expect(getAyahAudioUrl(alafasy, 262, 2, 255, false)).toBe(
      'https://cdn.islamic.network/quran/audio/128/ar.alafasy/262.mp3'
    );
    expect(getAyahAudioUrl(alafasy, 262, 2, 255, true)).toBe(
      'https://everyayah.com/data/Alafasy_128kbps/002255.mp3'
    );
  });
});
