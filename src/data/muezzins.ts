export interface Muezzin {
  id: string;
  name: string;
  subtitle: string;
  url: string;
  fallbackUrl?: string;
}

const JSDELIVR_BASE = 'https://cdn.jsdelivr.net/gh/abodehq/Athan-MP3@master/Sounds';

/**
 * Verified free Adhan MP3s of renowned Muezzins & Mosques
 * served via global CORS-enabled jsDelivr CDN (supports offline IndexedDB caching).
 */
export const MUEZZINS: Muezzin[] = [
  {
    id: 'makkah',
    name: 'أذان المسجد الحرام (مكة المكرمة)',
    subtitle: 'الأذان المكي الشهير',
    url: `${JSDELIVR_BASE}/${encodeURIComponent('Athan Makkah.mp3')}`,
    fallbackUrl: 'https://cdn.aladhan.com/audio/adhans/a9.mp3',
  },
  {
    id: 'alafasy',
    name: 'الشيخ مشاري راشد العفاسي',
    subtitle: 'صوت عذب وخاشع',
    url: `${JSDELIVR_BASE}/${encodeURIComponent('Athan Mishary Alafasi.mp3')}`,
    fallbackUrl: 'https://cdn.aladhan.com/audio/adhans/a9.mp3',
  },
  {
    id: 'abdulbasit',
    name: 'الشيخ عبد الباسط عبد الصمد',
    subtitle: 'الأذان المصري الأصيل',
    url: `${JSDELIVR_BASE}/${encodeURIComponent('Athan Abed Albase6.mp3')}`,
  },
  {
    id: 'refaat',
    name: 'الشيخ محمد رفعت',
    subtitle: 'قيثارة السماء — تراث خالد',
    url: `${JSDELIVR_BASE}/${encodeURIComponent('Athan Mohammad Ref3at.mp3')}`,
  },
  {
    id: 'minshawi',
    name: 'الشيخ محمد صديق المنشاوي',
    subtitle: 'صوت خاشع ومؤثر',
    url: `${JSDELIVR_BASE}/${encodeURIComponent('Athan Mohammad Almenshawy.mp3')}`,
  },
  {
    id: 'qatami',
    name: 'الشيخ ناصر القطامي',
    subtitle: 'أذان نديّ وهادئ',
    url: `${JSDELIVR_BASE}/${encodeURIComponent('Athan Nasser Alqatami.mp3')}`,
  },
  {
    id: 'nuaina',
    name: 'الشيخ أحمد نعينع',
    subtitle: 'أذان مصري متقن',
    url: `${JSDELIVR_BASE}/${encodeURIComponent('Athan Ahmad Nuyne3.mp3')}`,
  },
  {
    id: 'zahrani',
    name: 'الشيخ منصور الزهراني',
    subtitle: 'أذان حجازي شجيّ',
    url: `${JSDELIVR_BASE}/${encodeURIComponent('Athan Mansoor Az-Zahrani.mp3')}`,
  },
  {
    id: 'nafees',
    name: 'الشيخ أحمد النفيس',
    subtitle: 'أذان هادئ ومريح',
    url: 'https://cdn.aladhan.com/audio/adhans/a1.mp3',
    fallbackUrl: `${JSDELIVR_BASE}/${encodeURIComponent('Athan Makkah.mp3')}`,
  },
];

export const DUA_AFTER_ADHAN =
  'اللَّهُمَّ رَبَّ هَذِهِ الدَّعْوَةِ التَّامَّةِ، وَالصَّلَاةِ الْقَائِمَةِ، آتِ مُحَمَّدًا الْوَسِيلَةَ وَالْفَضِيلَةَ، وَابْعَثْهُ مَقَامًا مَحْمُودًا الَّذِي وَعَدْتَهُ.';
