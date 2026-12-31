import type { TajweedFilter } from '../types';

const ARABIC_DIACRITICS_REGEX = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;

/**
 * Normalizes Arabic text for forgiving, fast full-text search:
 * strips tashkeel/diacritics, tatweel, and unifies alef/yaa/taa marbuta.
 */
export function normalizeArabic(text: string): string {
  return text
    .replace(ARABIC_DIACRITICS_REGEX, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim();
}

const EASTERN_ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

export function toArabicDigits(num: number | string): string {
  return String(num).replace(/\d/g, (d) => EASTERN_ARABIC_DIGITS[Number(d)]);
}

export interface TextSegment {
  text: string;
  rule?: 'ghunnah' | 'qalqalah' | 'madd';
}

/**
 * Selective educational Tajweed highlighter:
 * Highlights only the chosen rule (e.g., Ghunnah, Qalqalah, or Madd)
 * so learners can practice one rule at a time without visual clutter.
 */
export function segmentAyahForTajweed(text: string, filter: TajweedFilter): TextSegment[] {
  if (filter === 'none') {
    return [{ text }];
  }

  const tokens = text.split(/(\s+)/);
  return tokens.map((token) => {
    if (!token.trim()) return { text: token };

    // Ghunnah: Noon or Meem with Shaddah (handles both Shaddah+Vowel and Vowel+Shaddah Unicode orders)
    const hasGhunnah = /[نم][\u064B-\u0650]?\u0651/.test(token);
    // Madd (Madd Muttasil/Munfasil/Lazim indicator ٓ U+0653)
    const hasMadd = /\u0653/.test(token);
    // Qalqalah: قطبجد with Sukoon (ْ U+0652 or ۡ U+06E1)
    const hasQalqalah = /[قطبجد][\u0652\u06E1]/.test(token);

    if ((filter === 'ghunnah' || filter === 'all') && hasGhunnah) {
      return { text: token, rule: 'ghunnah' };
    }
    if ((filter === 'madd' || filter === 'all') && hasMadd) {
      return { text: token, rule: 'madd' };
    }
    if ((filter === 'qalqalah' || filter === 'all') && hasQalqalah) {
      return { text: token, rule: 'qalqalah' };
    }
    return { text: token };
  });
}

const BASMALAH_REGEX = /^ب[\u064B-\u065F]*سْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ\s+/;

/**
 * Strips leading BOM and separates the decorative Basmalah from Ayah 1
 * for Surahs 2..114 (except Surah 9 At-Tawbah), including Surahs 95 & 97
 * where the Uthmani dataset carries a wasl shaddah on the initial Baa.
 */
export function cleanAyahText(surahNumber: number, ayahNumberInSurah: number, rawText: string): string {
  let text = rawText.replace(/^\uFEFF/, '');
  if (surahNumber !== 1 && surahNumber !== 9 && ayahNumberInSurah === 1) {
    text = text.replace(BASMALAH_REGEX, '');
  }
  return text;
}

/**
 * Semantic / conceptual topic keywords for offline conceptual search.
 */
export const CONCEPTUAL_TOPICS: Record<string, string[]> = {
  الصبر: ['اصبر', 'الصابرين', 'صبرا', 'صبروا', 'تواصوا بالصبر'],
  الرزق: ['يرزق', 'رزق', 'الرزاق', 'رزقناهم', 'مما رزقناكم'],
  الوالدين: ['بالوالدين', 'والديه', 'والدي', 'احسانا'],
  الطمأنينة: ['تطمئن', 'السكينه', 'اطمئن', 'القلوب', 'بذكر الله'],
  الدعاء: ['ادعوني', 'استجب', 'ربنا', 'دعوه', 'فاني قريب'],
  التوبة: ['توبوا', 'التواب', 'استغفروا', 'غفور', 'يتوب'],
  الرحمة: ['رحمتي', 'الرحمن', 'الرحيم', 'برحمته', 'ارحم'],
  التوكل: ['توكلت', 'يتوكل', 'المتوكلين', 'حسبي الله', 'الوكيل'],
  الشكر: ['اشكروا', 'الشاكرين', 'لئن شكرتم', 'شكور'],
};
