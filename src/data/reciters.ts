import type { Reciter } from '../types';

/**
 * Verified free public reciters from Islamic Network CDN (cdn.islamic.network)
 * with automatic fallback to EveryAyah.com.
 * Includes both Murattal (مرتّل) and Mujawwad / Tajweed (مجوّد) recitations,
 * with the recitation style clearly shown next to each Sheikh's name.
 */
export const RECITERS: Reciter[] = [
  {
    id: 'ar.alafasy',
    name: 'مشاري راشد العفاسي — مرتّل',
    style: 'مرتّل — 128 kbps',
    bitrate: 128,
    islamicNetworkId: 'ar.alafasy',
    everyAyahFolder: 'Alafasy_128kbps',
  },
  {
    id: 'ar.husary',
    name: 'محمود خليل الحصري — مرتّل',
    style: 'مرتّل — تعليمي متقن',
    bitrate: 128,
    islamicNetworkId: 'ar.husary',
    everyAyahFolder: 'Husary_128kbps',
  },
  {
    id: 'ar.husarymujawwad',
    name: 'محمود خليل الحصري — مجوّد',
    style: 'مجوّد — تجويد متقن',
    bitrate: 128,
    islamicNetworkId: 'ar.husarymujawwad',
    everyAyahFolder: 'Husary_Mujawwad_64kbps',
  },
  {
    id: 'ar.minshawi',
    name: 'محمد صديق المنشاوي — مرتّل',
    style: 'مرتّل — خاشع',
    bitrate: 128,
    islamicNetworkId: 'ar.minshawi',
    everyAyahFolder: 'Minshawy_Murattal_128kbps',
  },
  {
    id: 'ar.minshawimujawwad',
    name: 'محمد صديق المنشاوي — مجوّد',
    style: 'مجوّد — تجويد خاشع',
    bitrate: 64,
    islamicNetworkId: 'ar.minshawimujawwad',
    everyAyahFolder: 'Minshawy_Mujawwad_192kbps',
  },
  {
    id: 'ar.abdulbasitmurattal',
    name: 'عبد الباسط عبد الصمد — مرتّل',
    style: 'مرتّل — 192 kbps',
    bitrate: 192,
    islamicNetworkId: 'ar.abdulbasitmurattal',
    everyAyahFolder: 'Abdul_Basit_Murattal_192kbps',
  },
  {
    id: 'ar.abdulsamad',
    name: 'عبد الباسط عبد الصمد — مجوّد',
    style: 'مجوّد — تجويد أصيل',
    bitrate: 64,
    islamicNetworkId: 'ar.abdulsamad',
    everyAyahFolder: 'Abdul_Basit_Mujawwad_128kbps',
  },
  {
    id: 'ar.mahmoudalialbanna',
    name: 'محمود علي البنا — مرتّل',
    style: 'مرتّل — تلاوة مصرية أصيلة',
    bitrate: 32,
    islamicNetworkId: '',
    everyAyahFolder: 'mahmoud_ali_al_banna_32kbps',
  },
  {
    id: 'ar.mustafaismail',
    name: 'مصطفى إسماعيل — مرتّل',
    style: 'مرتّل — صوت عذب وخاشع',
    bitrate: 48,
    islamicNetworkId: '',
    everyAyahFolder: 'Mustafa_Ismail_48kbps',
  },
  {
    id: 'ar.mahermuaiqly',
    name: 'ماهر المعيقلي — مرتّل',
    style: 'مرتّل — الحرم المكي',
    bitrate: 128,
    islamicNetworkId: 'ar.mahermuaiqly',
    everyAyahFolder: 'MaherAlMuaiqly128kbps',
  },
  {
    id: 'ar.abdurrahmaansudais',
    name: 'عبد الرحمن السديس — مرتّل',
    style: 'مرتّل — الحرم المكي',
    bitrate: 192,
    islamicNetworkId: 'ar.abdurrahmaansudais',
    everyAyahFolder: 'Abdurrahmaan_As-Sudais_192kbps',
  },
  {
    id: 'ar.saoodshuraym',
    name: 'سعود الشريم — مرتّل',
    style: 'مرتّل — 64 kbps (خفيف)',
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
  if (useFallback || !reciter.islamicNetworkId) {
    const s = String(surahNumber).padStart(3, '0');
    const a = String(ayahInSurah).padStart(3, '0');
    return `https://everyayah.com/data/${reciter.everyAyahFolder}/${s}${a}.mp3`;
  }
  return `https://cdn.islamic.network/quran/audio/${reciter.bitrate}/${reciter.islamicNetworkId}/${globalAyahNumber}.mp3`;
}
