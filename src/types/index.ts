export type ThemeMode = 'paper' | 'light' | 'dark';

export type NavTab = 'home' | 'quran' | 'tadabbur' | 'hifz' | 'prayer' | 'adhkar';

export interface Ayah {
  number: number; // Global 1..6236
  numberInSurah: number;
  text: string;
  juz: number;
  page: number;
  hizbQuarter: number;
  sajda: boolean;
}

export interface Surah {
  number: number;
  name: string;
  englishName: string;
  revelationType: 'Meccan' | 'Medinan';
  ayahs: Ayah[];
}

export interface QuranData {
  surahs: Surah[];
}

export interface Reciter {
  id: string;
  name: string;
  style: string;
  bitrate: number;
  islamicNetworkId: string;
  everyAyahFolder: string;
}

export interface SurahAtlas {
  surahNumber: number;
  mainTheme: string;
  keyTopics: string[];
  virtue?: string;
  context: string;
}

export interface MutashabihItem {
  id: string;
  phrase: string;
  note: string;
  occurrences: {
    surahNumber: number;
    surahName: string;
    ayahNumberInSurah: number;
    globalAyah: number;
    snippet: string;
  }[];
}

export interface HifzCard {
  id: string; // e.g. "surah:1:1-7" or "page:1"
  surahNumber: number;
  surahName: string;
  fromAyah: number;
  toAyah: number;
  // FSRS-inspired parameters
  stability: number; // days
  difficulty: number; // 1..10
  reps: number;
  lapses: number;
  lastReview: number; // timestamp ms
  due: number; // timestamp ms
}

export interface DhikrItem {
  id: string;
  category:
    | 'morning'
    | 'evening'
    | 'sleep'
    | 'wakeup'
    | 'after_prayer'
    | 'daily';
  text: string;
  count: number;
  virtue: string;
  source: string;
}

export interface RuqyahItem {
  id: string;
  type: 'quran' | 'sunnah';
  title: string;
  text: string;
  count: number;
  source: string;
  note?: string;
}

export interface DuaItem {
  id: string;
  category:
    | 'quranic'
    | 'prophetic'
    | 'relief'
    | 'rizq'
    | 'healing'
    | 'family'
    | 'knowledge'
    | 'istikhara';
  title: string;
  text: string;
  source: string;
}

export interface Bookmark {
  surahNumber: number;
  surahName: string;
  ayahNumberInSurah: number;
  globalAyah: number;
  note?: string;
  createdAt: number;
}

export interface KhatmahState {
  targetDays: number;
  currentPage: number; // 1..604
  startedAt: number;
  completedPagesToday: number;
  lastReadDate: string; // YYYY-MM-DD
}

export type TajweedFilter = 'none' | 'all' | 'ghunnah' | 'qalqalah' | 'madd';

export interface CityPreset {
  name: string;
  country: string;
  lat: number;
  lng: number;
  method:
    | 'Egyptian'
    | 'UmmAlQura'
    | 'MuslimWorldLeague'
    | 'Karachi'
    | 'NorthAmerica'
    | 'Dubai'
    | 'Kuwait'
    | 'Qatar';
}
