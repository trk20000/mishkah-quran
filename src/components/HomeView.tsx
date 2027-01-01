import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Compass,
  Heart,
  Sparkles,
  ArrowLeft,
  Clock,
  Bookmark,
  GraduationCap,
  Search,
  Bell,
  Headphones,
  Play,
  Pause,
  Square,
  RotateCcw,
  RotateCw,
  SkipForward,
  SkipBack,
  MoonStar,
  ChevronDown,
  X,
} from 'lucide-react';
import type { CityPreset, HifzCard, KhatmahState, NavTab, QuranData } from '../types';
import { RECITERS } from '../data/reciters';
import { formatAudioClock, type QuranAudioController } from '../hooks/useQuranAudio';
import {
  computePrayerSchedule,
  formatCountdown,
  formatTimeArabic,
  getHijriDateArabic,
} from '../lib/prayer';
import { toArabicDigits, normalizeArabic, cleanAyahText } from '../lib/arabic';
import { BrandLogo } from './BrandLogo';
import { RamadanSanctuary } from './RamadanSanctuary';

interface HomeViewProps {
  quran: QuranData | null;
  tafsir: Record<number, string> | null;
  city: CityPreset;
  lastRead: { surahNumber: number; ayahNumberInSurah: number };
  khatmah: KhatmahState;
  hifzCards: HifzCard[];
  downloadedCount: number;
  onNavigate: (tab: NavTab) => void;
  onOpenSurah: (surahNumber: number, ayahNumberInSurah?: number) => void;
  onOpenTajweed: () => void;
  quranAudio: QuranAudioController;
  reciterId: string;
  onReciterChange: (id: string) => void;
  onOpenNightMode: (surahNumber?: number, ayahIndex?: number) => void;
  ramadanMode: boolean;
}

const DAILY_AYAH_INDICES = [
  { surah: 2, ayah: 286 },
  { surah: 13, ayah: 28 },
  { surah: 94, ayah: 5 },
  { surah: 65, ayah: 3 },
  { surah: 2, ayah: 186 },
  { surah: 39, ayah: 53 },
  { surah: 3, ayah: 8 },
];

export const HomeView: React.FC<HomeViewProps> = ({
  quran,
  tafsir,
  city,
  lastRead,
  khatmah,
  hifzCards,
  downloadedCount,
  onNavigate,
  onOpenSurah,
  onOpenTajweed,
  quranAudio,
  reciterId,
  onReciterChange,
  onOpenNightMode,
  ramadanMode,
}) => {
  const [now, setNow] = useState(() => new Date());
  const [listenSurahNum, setListenSurahNum] = useState<number | null>(
    quranAudio.isActive && quranAudio.surah ? quranAudio.surah.number : null
  );
  const [startAyahNum, setStartAyahNum] = useState<number>(
    quranAudio.isActive && quranAudio.playingAyahIdx !== null ? quranAudio.playingAyahIdx + 1 : 1
  );
  const [customStartDirty, setCustomStartDirty] = useState(false);
  const wasAudioActiveRef = useRef(quranAudio.isActive);
  const [quickAyahQuery, setQuickAyahQuery] = useState('');
  const [showQuickAyahSearch, setShowQuickAyahSearch] = useState(false);
  const [surahMenuOpen, setSurahMenuOpen] = useState(false);
  const [surahSearchQuery, setSurahSearchQuery] = useState('');
  const surahMenuRef = useRef<HTMLDivElement | null>(null);
  const surahSearchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!surahMenuOpen) return;
    const t = setTimeout(() => surahSearchInputRef.current?.focus(), 40);
    const onDown = (e: MouseEvent) => {
      if (surahMenuRef.current && !surahMenuRef.current.contains(e.target as Node)) {
        setSurahMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSurahMenuOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(t);
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [surahMenuOpen]);

  const filteredListenSurahs = React.useMemo(() => {
    const list = quran?.surahs ?? [];
    const q = surahSearchQuery.trim();
    if (!q) return list;
    const normQ = normalizeArabic(q);
    return list.filter((s) => {
      const normName = normalizeArabic(s.name);
      return (
        normName.includes(normQ) ||
        String(s.number).includes(q) ||
        toArabicDigits(s.number).includes(q)
      );
    });
  }, [quran, surahSearchQuery]);

  // Keep Home player's Surah & Ayah inputs synced while active, and reset cleanly when stopped/finished
  useEffect(() => {
    if (quranAudio.isActive && quranAudio.surah && quranAudio.playingAyahIdx !== null) {
      setListenSurahNum(quranAudio.surah.number);
      setStartAyahNum(quranAudio.playingAyahIdx + 1);
      setCustomStartDirty(false);
    } else if (wasAudioActiveRef.current && !quranAudio.isActive) {
      // Audio stopped or finished: reset cleanly to default state (no leftover ayah/surah)
      setListenSurahNum(null);
      setStartAyahNum(1);
      setCustomStartDirty(false);
    }
    wasAudioActiveRef.current = quranAudio.isActive;
  }, [quranAudio.isActive, quranAudio.surah?.number, quranAudio.playingAyahIdx]);

  const selectedListenSurah =
    listenSurahNum !== null
      ? quran?.surahs.find((s) => s.number === listenSurahNum) ?? null
      : null;

  const quickAyahMatches = React.useMemo(() => {
    if (!quran || quickAyahQuery.trim().length < 2) return [];
    const norm = normalizeArabic(quickAyahQuery);
    const out: Array<{ surah: (typeof quran.surahs)[number]; ayahIndex: number }> = [];
    for (const s of quran.surahs) {
      for (let i = 0; i < s.ayahs.length; i++) {
        if (normalizeArabic(s.ayahs[i].text).includes(norm)) {
          out.push({ surah: s, ayahIndex: i });
          if (out.length >= 12) return out;
        }
      }
    }
    return out;
  }, [quran, quickAyahQuery]);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const schedule = computePrayerSchedule(city.lat, city.lng, city.method, now);
  const hijriDate = getHijriDateArabic(now);
  const countdown = formatCountdown(schedule.nextPrayerTime, now);

  const lastSurah = quran?.surahs.find((s) => s.number === lastRead.surahNumber);

  const dayOfYear = Math.floor(
    (now.getTime() - new Date(now.getFullYear(), 0, 0).getTime()) / (1000 * 60 * 60 * 24)
  );
  const dailyPick = DAILY_AYAH_INDICES[dayOfYear % DAILY_AYAH_INDICES.length];
  const dailySurah = quran?.surahs.find((s) => s.number === dailyPick.surah);
  const dailyAyah = dailySurah?.ayahs.find((a) => a.numberInSurah === dailyPick.ayah);
  const dailyTafsir = dailyAyah && tafsir ? tafsir[dailyAyah.number] : '';

  const dueHifzCount = hifzCards.filter((c) => c.due <= now.getTime()).length;
  const khatmahPercent = Math.min(100, Math.round((khatmah.currentPage / 604) * 100));

  const compactPrayers = [
    { name: 'الفجر', time: schedule.fajr },
    { name: 'الظهر', time: schedule.dhuhr },
    { name: 'العصر', time: schedule.asr },
    { name: 'المغرب', time: schedule.maghrib },
    { name: 'العشاء', time: schedule.isha },
  ];

  return (
    <div className="space-y-7">
      {/* Grand Editorial Hero Banner */}
      <section
        className="relative overflow-hidden rounded-[2rem] p-7 sm:p-10 text-white shadow-2xl"
        style={{
          background: 'linear-gradient(140deg, #092e23 0%, #0f4c3a 48%, #16644d 100%)',
        }}
      >
        {/* Subtle Islamic geometric dot pattern & golden radial aura */}
        <div
          className="absolute inset-0 opacity-15 pointer-events-none"
          style={{
            backgroundImage: 'radial-gradient(#e9c982 1.2px, transparent 1.2px)',
            backgroundSize: '26px 26px',
          }}
        />
        <div
          className="absolute -top-24 -left-24 w-80 h-80 rounded-full blur-3xl opacity-20 pointer-events-none"
          style={{ background: 'radial-gradient(circle, #e9c982 0%, transparent 70%)' }}
        />

        <div className="relative z-10 flex flex-col gap-7">
          {/* Top Row: Grand Brand Identity + Next Prayer Countdown */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex items-center gap-5">
              <BrandLogo
                size={88}
                className="shrink-0 drop-shadow-[0_12px_28px_rgba(0,0,0,0.35)]"
              />
              <div className="space-y-1.5">
                <h2 className="font-amiri text-4xl sm:text-5xl font-bold tracking-tight text-amber-100 leading-none">
                  مِشكاة
                </h2>
                <p className="text-sm sm:text-base font-medium text-emerald-100/95">
                  القرآن الكريم • التدبر • حصن المسلم
                </p>
                <p className="text-xs sm:text-sm text-emerald-200/80">
                  {hijriDate} • {city.name}، {city.country}
                </p>
              </div>
            </div>

            {/* Next Prayer Highlight Card */}
            <button
              onClick={() => onNavigate('prayer')}
              className="text-right rounded-2xl p-5 bg-black/25 backdrop-blur-md border border-amber-200/20 hover:bg-black/30 transition-all cursor-pointer min-w-[260px]"
            >
              <div className="flex items-center justify-between text-xs text-emerald-100/85 mb-1.5">
                <span className="flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-amber-300" />
                  <span>الصلاة القادمة</span>
                </span>
                <span className="font-semibold text-amber-200">
                  {schedule.nextPrayerTime ? formatTimeArabic(schedule.nextPrayerTime) : ''}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <div className="font-amiri text-3xl font-bold text-white">{schedule.nextPrayer}</div>
                <div className="text-sm font-mono font-bold text-amber-200" dir="ltr">
                  {countdown}
                </div>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-emerald-100/75 mt-2">
                <Bell className="w-3.5 h-3.5 text-amber-300" />
                <span>مواقيت الصلاة، التذكير بالأذان، والقبلة</span>
              </div>
            </button>
          </div>

          {/* Prayer Times Ribbon */}
          <div className="grid grid-cols-5 gap-2 pt-5 border-t border-white/15">
            {compactPrayers.map((p) => {
              const isNext = p.name === schedule.nextPrayer;
              return (
                <button
                  key={p.name}
                  onClick={() => onNavigate('prayer')}
                  className="py-2.5 px-2 rounded-xl text-center transition-all cursor-pointer"
                  style={{
                    backgroundColor: isNext ? 'rgba(233, 201, 130, 0.22)' : 'rgba(255, 255, 255, 0.06)',
                    border: isNext ? '1px solid rgba(233, 201, 130, 0.5)' : '1px solid transparent',
                  }}
                >
                  <div className={`text-xs font-bold ${isNext ? 'text-amber-200' : 'text-emerald-100/80'}`}>
                    {p.name}
                  </div>
                  <div className="text-xs sm:text-sm font-semibold text-white mt-0.5">
                    {formatTimeArabic(p.time)}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Ramadan Mode & Islamic Occasions Sanctuary */}
      <RamadanSanctuary ramadanMode={ramadanMode} schedule={schedule} now={now} />

      {/* Dedicated Listen-Only Player Card on Home Page */}
      <section className="mishkah-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'var(--brand-soft)', color: 'var(--brand-primary)' }}
            >
              <Headphones className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base sm:text-lg" style={{ color: 'var(--brand-primary)' }}>
                استماع فقط — مشغل القرآن الكريم
              </h3>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                استمع مباشرة لأي سورة مع التحكم الكامل بالتشغيل والإيقاف المؤقت والتقديم والتأخير
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Searchable Surah Selector */}
            <div ref={surahMenuRef} className="relative">
              <button
                type="button"
                aria-label="اختيار السورة للاستماع"
                aria-expanded={surahMenuOpen}
                onClick={() => setSurahMenuOpen((v) => !v)}
                className="inline-flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer min-w-[155px]"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: surahMenuOpen ? 'var(--brand-primary)' : 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <span className="truncate">
                  {selectedListenSurah
                    ? `${toArabicDigits(selectedListenSurah.number)}. ${selectedListenSurah.name}`
                    : 'المصحف الكامل'}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                    surahMenuOpen ? 'rotate-180' : ''
                  }`}
                  style={{ color: 'var(--text-muted)' }}
                />
              </button>

              {surahMenuOpen && (
                <div
                  className="absolute right-0 mt-1.5 w-64 sm:w-72 rounded-2xl border shadow-2xl z-40 overflow-hidden"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div
                    className="p-2 border-b flex items-center gap-1.5"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      backgroundColor: 'var(--bg-elevated)',
                    }}
                  >
                    <Search className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--text-muted)' }} />
                    <input
                      ref={surahSearchInputRef}
                      type="text"
                      value={surahSearchQuery}
                      onChange={(e) => setSurahSearchQuery(e.target.value)}
                      placeholder="ابحث باسم السورة أو رقمها..."
                      className="w-full text-xs bg-transparent outline-none py-1"
                      style={{ color: 'var(--text-primary)' }}
                    />
                    {surahSearchQuery && (
                      <button
                        type="button"
                        onClick={() => setSurahSearchQuery('')}
                        className="p-0.5 rounded cursor-pointer"
                        style={{ color: 'var(--text-muted)' }}
                        aria-label="مسح البحث"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="max-h-64 overflow-y-auto p-1 space-y-0.5">
                    {!surahSearchQuery.trim() && (
                      <button
                        type="button"
                        onClick={() => {
                          setListenSurahNum(null);
                          setStartAyahNum(1);
                          setCustomStartDirty(false);
                          setSurahMenuOpen(false);
                          setSurahSearchQuery('');
                          if (quranAudio.isActive && quran?.surahs[0]) {
                            quranAudio.playAyah(quran.surahs[0], 0, true);
                          }
                        }}
                        className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-right text-xs font-bold cursor-pointer transition-colors"
                        style={{
                          backgroundColor: listenSurahNum === null ? 'var(--brand-primary)' : 'transparent',
                          color: listenSurahNum === null ? '#fff' : 'var(--brand-primary)',
                        }}
                      >
                        <span>المصحف الكامل (تلاوة متصلة)</span>
                        <span
                          className="text-[10px] font-normal shrink-0"
                          style={{
                            color: listenSurahNum === null ? 'rgba(255,255,255,0.85)' : 'var(--text-muted)',
                          }}
                        >
                          ١١٤ سورة
                        </span>
                      </button>
                    )}
                    {filteredListenSurahs.length === 0 ? (
                      <div
                        className="py-5 text-center text-xs"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        لا توجد سورة مطابقة للبحث
                      </div>
                    ) : (
                      filteredListenSurahs.map((s) => {
                        const selected = s.number === listenSurahNum;
                        return (
                          <button
                            key={s.number}
                            type="button"
                            onClick={() => {
                              setListenSurahNum(s.number);
                              setStartAyahNum(1);
                              setCustomStartDirty(true);
                              setSurahMenuOpen(false);
                              setSurahSearchQuery('');
                              if (quranAudio.isActive) {
                                quranAudio.playAyah(s, 0, true);
                                setCustomStartDirty(false);
                              }
                            }}
                            className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-right text-xs font-bold cursor-pointer transition-colors"
                            style={{
                              backgroundColor: selected ? 'var(--brand-primary)' : 'transparent',
                              color: selected ? '#fff' : 'var(--text-primary)',
                            }}
                          >
                            <span>
                              {toArabicDigits(s.number)}. {s.name}
                            </span>
                            <span
                              className="text-[10px] font-normal shrink-0"
                              style={{
                                color: selected ? 'rgba(255,255,255,0.85)' : 'var(--text-muted)',
                              }}
                            >
                              {toArabicDigits(s.ayahs.length)} آية
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>

            {selectedListenSurah && (
              <div
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <label htmlFor="home-start-ayah" className="font-semibold" style={{ color: 'var(--text-secondary)' }}>
                  من آية:
                </label>
                <input
                  id="home-start-ayah"
                  type="number"
                  min={1}
                  max={selectedListenSurah.ayahs.length}
                  value={startAyahNum}
                  onChange={(e) => {
                    const max = selectedListenSurah.ayahs.length;
                    const val = Math.max(1, Math.min(max, Number(e.target.value) || 1));
                    setStartAyahNum(val);
                    setCustomStartDirty(true);
                  }}
                  className="w-14 text-center font-bold bg-transparent outline-none"
                  style={{ color: 'var(--brand-primary)' }}
                />
                <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                  / {toArabicDigits(selectedListenSurah.ayahs.length)}
                </span>
              </div>
            )}

            <select
              aria-label="اختيار القارئ في الصفحة الرئيسية"
              value={reciterId}
              onChange={(e) => onReciterChange(e.target.value)}
              className="px-3 py-2 rounded-xl border text-xs font-semibold"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              {RECITERS.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>

            <button
              onClick={() => setShowQuickAyahSearch((v) => !v)}
              className="px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              style={{
                backgroundColor: showQuickAyahSearch ? 'var(--brand-primary)' : 'var(--bg-elevated)',
                color: showQuickAyahSearch ? '#fff' : 'var(--brand-primary)',
                borderColor: 'var(--border-subtle)',
              }}
              title="ابحث عن آية معينة وابدأ الاستماع من عندها مباشرة"
            >
              <Search className="w-3.5 h-3.5" />
              <span>بحث عن آية للبدء منها</span>
            </button>
          </div>
        </div>

        {/* Quick Ayah Search & Start Listening */}
        {showQuickAyahSearch && (
          <div className="p-3.5 rounded-2xl border space-y-2.5" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}>
            <input
              type="text"
              value={quickAyahQuery}
              onChange={(e) => setQuickAyahQuery(e.target.value)}
              placeholder="اكتب جزءاً من الآية (بدون تشكيل) مثل: الله لا اله الا هو، ان مع العسر..."
              className="w-full px-3.5 py-2 rounded-xl border text-xs"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
            {quickAyahQuery.trim().length >= 2 && (
              <div className="max-h-56 overflow-y-auto space-y-1.5">
                {quickAyahMatches.length === 0 ? (
                  <p className="text-xs text-center py-2" style={{ color: 'var(--text-muted)' }}>
                    لا توجد آيات مطابقة لهذا النص.
                  </p>
                ) : (
                  quickAyahMatches.map(({ surah, ayahIndex }) => {
                    const a = surah.ayahs[ayahIndex];
                    return (
                      <div
                        key={a.number}
                        className="p-2.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                      >
                        <div className="min-w-0">
                          <span className="text-[11px] font-bold" style={{ color: 'var(--brand-primary)' }}>
                            {surah.name} — الآية {toArabicDigits(a.numberInSurah)}
                          </span>
                          <p className="font-quran text-base truncate">
                            {cleanAyahText(surah.number, a.numberInSurah, a.text)}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            onClick={() => {
                              setListenSurahNum(surah.number);
                              setStartAyahNum(a.numberInSurah);
                              quranAudio.playAyah(surah, ayahIndex, true);
                              setShowQuickAyahSearch(false);
                            }}
                            className="px-3 py-1.5 rounded-lg text-[11px] font-bold text-white inline-flex items-center gap-1 cursor-pointer"
                            style={{ backgroundColor: 'var(--brand-primary)' }}
                          >
                            <Play className="w-3 h-3" />
                            <span>ابدأ الاستماع منها</span>
                          </button>
                          <button
                            onClick={() => onOpenSurah(surah.number, a.numberInSurah)}
                            className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer"
                            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
                          >
                            في المصحف
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        )}

        {/* Transport Controls + Progress Bar */}
        <div className="flex flex-col gap-3 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => {
                  const chosen = selectedListenSurah ?? quran?.surahs[0] ?? null;
                  const targetIdx =
                    selectedListenSurah
                      ? Math.max(0, Math.min(selectedListenSurah.ayahs.length - 1, startAyahNum - 1))
                      : 0;
                  if (quranAudio.isPlaying) {
                    quranAudio.pause();
                  } else if (
                    quranAudio.isActive &&
                    !customStartDirty &&
                    quranAudio.surah?.number === chosen?.number
                  ) {
                    // Resume from the exact paused ayah and exact second!
                    quranAudio.resume();
                  } else if (chosen) {
                    setCustomStartDirty(false);
                    quranAudio.playAyah(chosen, targetIdx, true);
                  }
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer"
                style={{ backgroundColor: 'var(--brand-primary)' }}
              >
                {quranAudio.isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>
                  {quranAudio.isPlaying
                    ? 'إيقاف مؤقت'
                    : quranAudio.isActive && !customStartDirty
                      ? 'متابعة'
                      : customStartDirty && selectedListenSurah && startAyahNum > 1
                        ? `استماع من آية ${toArabicDigits(startAyahNum)}`
                        : 'تشغيل التلاوة'}
                </span>
              </button>

              <button
                onClick={() => {
                  quranAudio.stop();
                  setListenSurahNum(null);
                  setStartAyahNum(1);
                  setCustomStartDirty(false);
                }}
                disabled={!quranAudio.isActive}
                className="px-3 py-2 rounded-xl text-xs font-bold text-white bg-red-600 inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
              >
                <Square className="w-3.5 h-3.5" />
                <span>إيقاف</span>
              </button>

              <button
                onClick={() => quranAudio.seekBy(-5)}
                disabled={!quranAudio.isActive}
                className="px-2.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                title="تأخير 5 ثوانٍ"
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>تأخير 5ث</span>
              </button>

              <button
                onClick={() => quranAudio.seekBy(5)}
                disabled={!quranAudio.isActive}
                className="px-2.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                title="تقديم 5 ثوانٍ"
              >
                <span>تقديم 5ث</span>
                <RotateCcw className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={quranAudio.prevAyah}
                disabled={!quranAudio.isActive}
                className="p-2 rounded-xl border cursor-pointer disabled:opacity-40"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                title="الآية السابقة"
              >
                <SkipForward className="w-4 h-4" />
              </button>

              <button
                onClick={quranAudio.nextAyah}
                disabled={!quranAudio.isActive}
                className="p-2 rounded-xl border cursor-pointer disabled:opacity-40"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                title="الآية التالية"
              >
                <SkipBack className="w-4 h-4" />
              </button>
              <button
                onClick={() => {
                  if (quranAudio.isActive && !customStartDirty) {
                    // Seamlessly open Night Mode on the exact current ayah & timestamp
                    onOpenNightMode();
                  } else {
                    setCustomStartDirty(false);
                    onOpenNightMode(
                      selectedListenSurah?.number ?? 1,
                      selectedListenSurah ? Math.max(0, startAyahNum - 1) : 0
                    );
                  }
                }}
                className="px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer border transition-colors"
                style={{
                  backgroundColor: 'var(--accent-gold-soft)',
                  borderColor: 'var(--accent-gold)',
                  color: 'var(--text-primary)',
                }}
                title="شاشة أضواء خافتة متداخلة للتركيز والسكينة أثناء الاستماع"
              >
                <MoonStar className="w-4 h-4" style={{ color: 'var(--accent-gold)' }} />
                <span>الاستماع الليلي</span>
              </button>

              {/* Repeat Checkbox + Count Input */}
              <div
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs"
                style={{
                  backgroundColor: quranAudio.repeatEnabled ? 'var(--brand-soft)' : 'var(--bg-elevated)',
                  borderColor: quranAudio.repeatEnabled ? 'var(--brand-primary)' : 'var(--border-subtle)',
                }}
                title="عند تفعيل التكرار مع ترك العدد فارغاً تُعاد الآية الحالية فقط دون الانتقال للتالية"
              >
                <label className="inline-flex items-center gap-1.5 font-bold cursor-pointer select-none" style={{ color: quranAudio.repeatEnabled ? 'var(--brand-primary)' : 'var(--text-primary)' }}>
                  <input
                    type="checkbox"
                    checked={quranAudio.repeatEnabled}
                    onChange={(e) => quranAudio.setRepeatEnabled(e.target.checked)}
                    className="w-4 h-4 accent-emerald-700 cursor-pointer"
                  />
                  <span>تكرار</span>
                </label>
                <input
                  type="number"
                  min={1}
                  max={99}
                  placeholder="∞"
                  value={quranAudio.repeatTimes ?? ''}
                  onChange={(e) => {
                    const raw = e.target.value.trim();
                    if (!raw) {
                      quranAudio.setRepeatTimes(null);
                    } else {
                      const n = Math.max(1, Math.min(99, Number(raw) || 1));
                      quranAudio.setRepeatTimes(n);
                      if (!quranAudio.repeatEnabled) quranAudio.setRepeatEnabled(true);
                    }
                  }}
                  aria-label="عدد مرات التكرار"
                  className="w-12 px-1.5 py-0.5 rounded-lg border text-center font-bold outline-none"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--brand-primary)',
                  }}
                />
                {quranAudio.repeatEnabled && (
                  <span className="text-[11px] font-semibold" style={{ color: 'var(--brand-primary)' }}>
                    {quranAudio.repeatTimes === null
                      ? 'الآية الحالية فقط'
                      : `${toArabicDigits(quranAudio.currentRepeat)} / ${toArabicDigits(quranAudio.repeatTimes)}`}
                  </span>
                )}
              </div>
            </div>

            {quranAudio.isActive && quranAudio.surah && quranAudio.playingAyahIdx !== null && (
              <span className="text-xs font-semibold" style={{ color: 'var(--accent-gold)' }}>
                {quranAudio.surah.name} • الآية{' '}
                {toArabicDigits(quranAudio.surah.ayahs[quranAudio.playingAyahIdx]?.numberInSurah ?? 1)}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 text-[11px] font-mono" dir="ltr" style={{ color: 'var(--text-muted)' }}>
            <span>{formatAudioClock(quranAudio.currentTime)}</span>
            <input
              type="range"
              min={0}
              max={quranAudio.duration > 0 ? quranAudio.duration : 1}
              step={0.1}
              value={Math.min(quranAudio.currentTime, quranAudio.duration || 1)}
              onChange={(e) => quranAudio.seekTo(Number(e.target.value))}
              disabled={!quranAudio.isActive}
              aria-label="شريط تقدم التلاوة في الصفحة الرئيسية"
              className="flex-1 h-1.5 accent-emerald-700 cursor-pointer disabled:opacity-40"
            />
            <span>{formatAudioClock(quranAudio.duration)}</span>
          </div>
        </div>
      </section>

      {/* Primary Action Duo: Continue Reading + Khatmah & Hifz */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Continue Reading */}
        <div className="mishkah-card p-6 flex flex-col justify-between gap-5">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1.5">
              <span
                className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full"
                style={{ backgroundColor: 'var(--brand-soft)', color: 'var(--brand-primary)' }}
              >
                <BookOpen className="w-3.5 h-3.5" />
                متابعة التلاوة
              </span>
              <h3 className="font-amiri text-3xl font-bold pt-1">
                {lastSurah ? lastSurah.name : 'سُورَةُ ٱلْفَاتِحَةِ'}
              </h3>
              <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                الآية {toArabicDigits(lastRead.ayahNumberInSurah)} • قراءة، تلاوة دون إنترنت، وتفسير مقارن
              </p>
            </div>
            <div
              className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'var(--accent-gold-soft)', color: 'var(--accent-gold)' }}
            >
              <Bookmark className="w-6 h-6" />
            </div>
          </div>

          <button
            onClick={() => onOpenSurah(lastRead.surahNumber, lastRead.ayahNumberInSurah)}
            className="w-full py-3 px-5 rounded-xl text-sm font-bold text-white flex items-center justify-center gap-2 cursor-pointer transition-opacity hover:opacity-95"
            style={{ backgroundColor: 'var(--brand-primary)' }}
          >
            <span>افتح المصحف الشريف</span>
            <ArrowLeft className="w-4 h-4" />
          </button>
        </div>

        {/* Khatmah & Smart Hifz */}
        <div className="mishkah-card p-6 flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span
                className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full"
                style={{ backgroundColor: 'var(--accent-gold-soft)', color: 'var(--accent-gold)' }}
              >
                <Sparkles className="w-3.5 h-3.5" />
                الختمة والحفظ الذكي
              </span>
              <span className="text-lg font-bold" style={{ color: 'var(--brand-primary)' }}>
                {toArabicDigits(khatmahPercent)}%
              </span>
            </div>

            <div className="w-full h-2.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-elevated)' }}>
              <div
                className="h-full rounded-full transition-all"
                style={{ width: `${khatmahPercent}%`, backgroundColor: 'var(--brand-primary)' }}
              />
            </div>

            <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              وصلت إلى الصفحة <strong style={{ color: 'var(--text-primary)' }}>{toArabicDigits(khatmah.currentPage)}</strong> من {toArabicDigits(604)} •{' '}
              {dueHifzCount > 0 ? (
                <strong style={{ color: 'var(--accent-gold)' }}>
                  {toArabicDigits(dueHifzCount)} ورد مراجعة مستحق الآن
                </strong>
              ) : (
                'جدول الحفظ الذكي (FSRS) جاهز للمراجعة'
              )}
            </p>
          </div>

          <button
            onClick={() => onNavigate('hifz')}
            className="w-full py-3 px-5 rounded-xl text-sm font-bold border flex items-center justify-center gap-2 cursor-pointer transition-colors"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-elevated)',
              color: 'var(--text-primary)',
            }}
          >
            <span>إدارة الحفظ والمتشابهات والختمة</span>
            <ArrowLeft className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 4 Sleek Quick Portals */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          onClick={() => onNavigate('tadabbur')}
          className="mishkah-card p-5 text-right space-y-2.5 transition-transform hover:-translate-y-0.5 cursor-pointer"
        >
          <div className="w-11 h-11 rounded-2xl flex items-center justify-center" style={{ backgroundColor: 'var(--brand-soft)', color: 'var(--brand-primary)' }}>
            <Search className="w-5 h-5" />
          </div>
          <h3 className="font-bold text-base">التدبر والبحث التحليلي</h3>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            قصص الأنبياء مرتبة زمنياً، أسباب النزول، السنة الصحيحة، ولماذا ذُكر هذا هنا.
          </p>
        </button>

        <button
          onClick={() => onNavigate('adhkar')}
          className="mishkah-card p-5 text-right space-y-2.5 transition-transform hover:-translate-y-0.5 cursor-pointer"
        >
          <div className="w-11 h-11 rounded-2xl flex items-center justify-center" style={{ backgroundColor: 'var(--accent-gold-soft)', color: 'var(--accent-gold)' }}>
            <Heart className="w-5 h-5" />
          </div>
          <h3 className="font-bold text-base">الأذكار والرقية والأدعية</h3>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            أذكار الصباح والمساء والنوم، الرقية الشرعية، الأدعية الجامعة، والمسبحة.
          </p>
        </button>

        <button
          onClick={() => onNavigate('prayer')}
          className="mishkah-card p-5 text-right space-y-2.5 transition-transform hover:-translate-y-0.5 cursor-pointer"
        >
          <div className="w-11 h-11 rounded-2xl flex items-center justify-center" style={{ backgroundColor: 'var(--brand-soft)', color: 'var(--brand-primary)' }}>
            <Compass className="w-5 h-5" />
          </div>
          <h3 className="font-bold text-base">الأذان والقبلة</h3>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            التذكير بالأذان بأصوات 9 من مشاهير المشايخ، واتجاه القبلة ({toArabicDigits(schedule.qiblaDirection)}°).
          </p>
        </button>

        <button
          onClick={onOpenTajweed}
          className="mishkah-card p-5 text-right space-y-2.5 transition-transform hover:-translate-y-0.5 cursor-pointer"
        >
          <div className="w-11 h-11 rounded-2xl flex items-center justify-center" style={{ backgroundColor: 'var(--accent-gold-soft)', color: 'var(--accent-gold)' }}>
            <GraduationCap className="w-5 h-5" />
          </div>
          <h3 className="font-bold text-base">تعليم أحكام التلاوة</h3>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            منهج التجويد التفاعلي مع أمثلة مسموعة بصوت الشيخ الحصري واختبارات تطبيقية.
          </p>
        </button>
      </div>

      {/* Illuminated Daily Ayah & Tadabbur Sanctuary */}
      {dailyAyah && dailySurah && (
        <section className="mishkah-card mishkah-ornament-border p-7 sm:p-9 text-center space-y-4">
          <div
            className="inline-flex items-center gap-2 text-xs font-bold px-3.5 py-1 rounded-full"
            style={{ backgroundColor: 'var(--accent-gold-soft)', color: 'var(--accent-gold)' }}
          >
            <span>آية وتدبر اليوم</span>
          </div>
          <p className="font-quran text-2xl sm:text-4xl leading-[2.35] max-w-3xl mx-auto">
            ﴿ {dailyAyah.text} ﴾
          </p>
          <p className="text-xs font-bold" style={{ color: 'var(--brand-primary)' }}>
            {dailySurah.name} — الآية {toArabicDigits(dailyAyah.numberInSurah)}
          </p>
          {dailyTafsir && (
            <p
              className="text-sm leading-relaxed max-w-2xl mx-auto p-4 rounded-2xl"
              style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}
            >
              <strong style={{ color: 'var(--text-primary)' }}>التفسير الميسر: </strong>
              {dailyTafsir}
            </p>
          )}
          <button
            onClick={() => onOpenSurah(dailySurah.number, dailyAyah.numberInSurah)}
            className="inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer hover:underline"
            style={{ color: 'var(--brand-primary)' }}
          >
            <span>اقرأ السياق والتفاسير كاملة في المصحف</span>
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>
        </section>
      )}
    </div>
  );
};
