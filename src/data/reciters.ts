import type { Reciter } from '../types';

/**
 * Verified free public reciters from Islamic Network CDN (cdn.islamic.network)
 * with automatic fallback to EveryAyah.com.
 * All support direct MP3 streaming and offline IndexedDB caching.
 */
export const RECITERS: Reciter[] = [
  {
    id: 'ar.alafasy',
    name: 'مشاري راشد العفاسي',
    style: 'مرتل — 128 kbps',
    bitrate: 128,
    islamicNetworkId: 'ar.alafasy',
    everyAyahFolder: 'Alafasy_128kbps',
  },
  {
    id: 'ar.husary',
    name: 'محمود خليل الحصري',
    style: 'مرتل — تعليمي متقن',
    bitrate: 128,
    islamicNetworkId: 'ar.husary',
    everyAyahFolder: 'Husary_128kbps',
  },
  {
    id: 'ar.minshawi',
    name: 'محمد صديق المنشاوي',
    style: 'مرتل — خاشع',
    bitrate: 128,
    islamicNetworkId: 'ar.minshawi',
    everyAyahFolder: 'Minshawy_Murattal_128kbps',
  },
  {
    id: 'ar.abdulbasitmurattal',
    name: 'عبد الباسط عبد الصمد',
    style: 'مرتل — 192 kbps',
    bitrate: 192,
    islamicNetworkId: 'ar.abdulbasitmurattal',
    everyAyahFolder: 'Abdul_Basit_Murattal_192kbps',
  },
  {
    id: 'ar.mahermuaiqly',
    name: 'ماهر المعيقلي',
    style: 'مرتل — الحرم المكي',
    bitrate: 128,
    islamicNetworkId: 'ar.mahermuaiqly',
    everyAyahFolder: 'MaherAlMuaiqly128kbps',
  },
  {
    id: 'ar.abdurrahmaansudais',
    name: 'عبد الرحمن السديس',
    style: 'مرتل — الحرم المكي',
    bitrate: 192,
    islamicNetworkId: 'ar.abdurrahmaansudais',
    everyAyahFolder: 'Abdurrahmaan_As-Sudais_192kbps',
  },
  {
    id: 'ar.saoodshuraym',
    name: 'سعود الشريم',
    style: 'مرتل — 64 kbps (خفيف)',
    bitrate: 64,
    islamicNetworkId: 'ar.saoodshuraym',
    everyAyahFolder: 'Saood_ash-Shuraym_128kbps',
  },
];

export function getAyahAudioUrl(
  reciter: Reciter,
  globalAyahNumber: number,
  surahNumber: number,
  ayahInSurah: number,
  useFallback = false
): string {
  if (useFallback) {
    const s = String(surahNumber).padStart(3, '0');
    const a = String(ayahInSurah).padStart(3, '0');
    return `https://everyayah.com/data/${reciter.everyAyahFolder}/${s}${a}.mp3`;
  }
  return `https://cdn.islamic.network/quran/audio/${reciter.bitrate}/${reciter.islamicNetworkId}/${globalAyahNumber}.mp3`;
}
