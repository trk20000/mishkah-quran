import type { Surah } from '../types';
import { cleanAyahText } from '../lib/arabic';

export interface RuqyahSectionSpec {
  id: string;
  title: string;
  surahNumber: number;
  startAyah: number;
  endAyah: number;
  /** Number of times this section is repeated in Full Ruqyah */
  repeatFull: number;
  /** Number of times this section is repeated in Short Ruqyah (0 = excluded from short) */
  repeatShort: number;
}

export interface RuqyahTrackItem {
  index: number;
  sectionId: string;
  sectionTitle: string;
  surahNumber: number;
  surahName: string;
  ayahNumberInSurah: number;
  globalAyahNumber: number;
  ayahText: string;
  repeatIndex: number; // 1-based
  repeatTotal: number;
}

/**
 * Authentic, ordered Quranic Ruqyah Shariah sequence (Pure Quran only — zero ads or intros).
 * Follows the established sequence of Ruqyah verses and surahs with traditional repetitions.
 */
export const RUQYAH_SECTIONS: RuqyahSectionSpec[] = [
  {
    id: 'fatiha',
    title: 'سورة الفاتحة',
    surahNumber: 1,
    startAyah: 1,
    endAyah: 7,
    repeatFull: 3,
    repeatShort: 3,
  },
  {
    id: 'baqarah-open',
    title: 'أول سورة البقرة (١–٥)',
    surahNumber: 2,
    startAyah: 1,
    endAyah: 5,
    repeatFull: 1,
    repeatShort: 1,
  },
  {
    id: 'baqarah-102',
    title: 'سورة البقرة — آية إبطال السحر (١٠٢)',
    surahNumber: 2,
    startAyah: 102,
    endAyah: 102,
    repeatFull: 1,
    repeatShort: 0,
  },
  {
    id: 'baqarah-163',
    title: 'سورة البقرة — آيتا التوحيد (١٦٣–١٦٤)',
    surahNumber: 2,
    startAyah: 163,
    endAyah: 164,
    repeatFull: 1,
    repeatShort: 0,
  },
  {
    id: 'kursi',
    title: 'آية الكرسي — البقرة (٢٥٥)',
    surahNumber: 2,
    startAyah: 255,
    endAyah: 255,
    repeatFull: 3,
    repeatShort: 3,
  },
  {
    id: 'baqarah-end',
    title: 'خواتيم سورة البقرة (٢٨٥–٢٨٦)',
    surahNumber: 2,
    startAyah: 285,
    endAyah: 286,
    repeatFull: 1,
    repeatShort: 1,
  },
  {
    id: 'imran-18',
    title: 'سورة آل عمران (١٨–١٩)',
    surahNumber: 3,
    startAyah: 18,
    endAyah: 19,
    repeatFull: 1,
    repeatShort: 0,
  },
  {
    id: 'araf-54',
    title: 'سورة الأعراف — آيات الخلق والسكينة (٥٤–٥٦)',
    surahNumber: 7,
    startAyah: 54,
    endAyah: 56,
    repeatFull: 1,
    repeatShort: 0,
  },
  {
    id: 'araf-117',
    title: 'سورة الأعراف — إبطال السحر (١١٧–١٢٢)',
    surahNumber: 7,
    startAyah: 117,
    endAyah: 122,
    repeatFull: 1,
    repeatShort: 0,
  },
  {
    id: 'yunus-81',
    title: 'سورة يونس — إبطال السحر (٨١–٨٢)',
    surahNumber: 10,
    startAyah: 81,
    endAyah: 82,
    repeatFull: 1,
    repeatShort: 0,
  },
  {
    id: 'taha-69',
    title: 'سورة طه — إبطال كيد الساحر (٦٩)',
    surahNumber: 20,
    startAyah: 69,
    endAyah: 69,
    repeatFull: 1,
    repeatShort: 0,
  },
  {
    id: 'muminun-115',
    title: 'سورة المؤمنون (١١٥–١١٨)',
    surahNumber: 23,
    startAyah: 115,
    endAyah: 118,
    repeatFull: 1,
    repeatShort: 0,
  },
  {
    id: 'saffat-1',
    title: 'أول سورة الصافات (١–١٠)',
    surahNumber: 37,
    startAyah: 1,
    endAyah: 10,
    repeatFull: 1,
    repeatShort: 0,
  },
  {
    id: 'ahqaf-29',
    title: 'سورة الأحقاف (٢٩–٣٢)',
    surahNumber: 46,
    startAyah: 29,
    endAyah: 32,
    repeatFull: 1,
    repeatShort: 0,
  },
  {
    id: 'rahman-33',
    title: 'سورة الرحمن (٣٣–٣٦)',
    surahNumber: 55,
    startAyah: 33,
    endAyah: 36,
    repeatFull: 1,
    repeatShort: 0,
  },
  {
    id: 'hashr-21',
    title: 'خواتيم سورة الحشر (٢١–٢٤)',
    surahNumber: 59,
    startAyah: 21,
    endAyah: 24,
    repeatFull: 1,
    repeatShort: 1,
  },
  {
    id: 'qalam-51',
    title: 'سورة القلم — رقية العين والحسد (٥١–٥٢)',
    surahNumber: 68,
    startAyah: 51,
    endAyah: 52,
    repeatFull: 1,
    repeatShort: 1,
  },
  {
    id: 'jinn-1',
    title: 'أول سورة الجن (١–٩)',
    surahNumber: 72,
    startAyah: 1,
    endAyah: 9,
    repeatFull: 1,
    repeatShort: 0,
  },
  {
    id: 'kafirun',
    title: 'سورة الكافرون',
    surahNumber: 109,
    startAyah: 1,
    endAyah: 6,
    repeatFull: 1,
    repeatShort: 0,
  },
  {
    id: 'ikhlas',
    title: 'سورة الإخلاص',
    surahNumber: 112,
    startAyah: 1,
    endAyah: 4,
    repeatFull: 3,
    repeatShort: 3,
  },
  {
    id: 'falaq',
    title: 'سورة الفلق',
    surahNumber: 113,
    startAyah: 1,
    endAyah: 5,
    repeatFull: 3,
    repeatShort: 3,
  },
  {
    id: 'nas',
    title: 'سورة الناس',
    surahNumber: 114,
    startAyah: 1,
    endAyah: 6,
    repeatFull: 3,
    repeatShort: 3,
  },
];

export type RuqyahMode = 'full' | 'short';

export function getActiveRuqyahSections(mode: RuqyahMode): RuqyahSectionSpec[] {
  return RUQYAH_SECTIONS.filter((sec) =>
    mode === 'full' ? sec.repeatFull > 0 : sec.repeatShort > 0
  );
}

/**
 * Expands the ordered Ruqyah sections into a seamless sequential Ayah queue
 * with exact repetitions, pulled directly from the verified bundled Quran dataset.
 */
export function buildRuqyahQueue(surahs: Surah[], mode: RuqyahMode): RuqyahTrackItem[] {
  const byNumber = new Map<number, Surah>();
  for (const s of surahs) {
    byNumber.set(s.number, s);
  }

  const queue: RuqyahTrackItem[] = [];
  const activeSections = getActiveRuqyahSections(mode);

  for (const sec of activeSections) {
    const surah = byNumber.get(sec.surahNumber);
    if (!surah) continue;

    const repeatCount = mode === 'full' ? sec.repeatFull : sec.repeatShort;
    const ayahs = surah.ayahs.filter(
      (a) => a.numberInSurah >= sec.startAyah && a.numberInSurah <= sec.endAyah
    );

    for (let rep = 1; rep <= repeatCount; rep++) {
      for (const ayah of ayahs) {
        queue.push({
          index: queue.length,
          sectionId: sec.id,
          sectionTitle: sec.title,
          surahNumber: surah.number,
          surahName: surah.name,
          ayahNumberInSurah: ayah.numberInSurah,
          globalAyahNumber: ayah.number,
          ayahText: cleanAyahText(surah.number, ayah.numberInSurah, ayah.text),
          repeatIndex: rep,
          repeatTotal: repeatCount,
        });
      }
    }
  }

  return queue;
}
