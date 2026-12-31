import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Play,
  Pause,
  Square,
  RotateCcw,
  RotateCw,
  Headphones,
  SkipBack,
  SkipForward,
  Download,
  CheckCircle2,
  Trash2,
  Bookmark as BookmarkIcon,
  BookOpen,
  Eye,
  EyeOff,
  Sparkles,
  Copy,
  Check,
  AlertTriangle,
  Repeat,
  Volume2,
  X,
  Plus,
  Minus,
  Compass,
  MoonStar,
} from 'lucide-react';
import type { Ayah, Bookmark, QuranData, Reciter, Surah, TajweedFilter } from '../types';
import { RECITERS } from '../data/reciters';
import { formatAudioClock, type QuranAudioController } from '../hooks/useQuranAudio';
import {
  CONCEPTUAL_TOPICS,
  cleanAyahText as cleanAyahTextRaw,
  normalizeArabic,
  segmentAyahForTajweed,
  toArabicDigits,
} from '../lib/arabic';
import { getSurahAtlas } from '../data/surahAtlas';
import { findMutashabihatForAyah } from '../data/mutashabihat';
import { getAsbabForAyah } from '../data/asbabAlNuzul';
import { getHadithsForAyah } from '../data/ayahHadiths';
import { getLataifForAyah } from '../data/ayahLataif';
import {
  deleteSurahOffline,
  downloadSurahOffline,
  formatBytesArabic,
  isSurahDownloaded,
} from '../lib/audioCache';

function cleanAyahText(surahNumber: number, ayah: Ayah): string {
  return cleanAyahTextRaw(surahNumber, ayah.numberInSurah, ayah.text);
}

interface QuranReaderProps {
  quran: QuranData | null;
  tafsir: Record<number, string> | null;
  tafsirJalalayn: Record<number, string> | null;
  initialSurah: number;
  initialAyah?: number;
  fontSize: number;
  onFontSizeChange: (n: number) => void;
  reciterId: string;
  onReciterChange: (id: string) => void;
  bookmarks: Bookmark[];
  onToggleBookmark: (b: Bookmark) => void;
  onUpdateLastRead: (surahNumber: number, ayahNumberInSurah: number) => void;
  onAddToHifz: (surahNumber: number, surahName: string, ayahNum: number) => void;
  onDownloadedListChanged: () => void;
  quranAudio: QuranAudioController;
  onOpenNightMode: (surahNumber?: number, ayahIndex?: number) => void;
}

export const QuranReader: React.FC<QuranReaderProps> = ({
  quran,
  tafsir,
  tafsirJalalayn,
  initialSurah,
  initialAyah,
  fontSize,
  onFontSizeChange,
  reciterId,
  onReciterChange,
  bookmarks,
  onToggleBookmark,
  onUpdateLastRead,
  onAddToHifz,
  onDownloadedListChanged,
  quranAudio,
  onOpenNightMode,
}) => {
  const [selectedSurahNum, setSelectedSurahNum] = useState(initialSurah);
  const [surahFilter, setSurahFilter] = useState('');
  const [showGlobalSearch, setShowGlobalSearch] = useState(false);
  const [globalQuery, setGlobalQuery] = useState('');
  const [showAtlas, setShowAtlas] = useState(false);
  const [listenOnlyMode, setListenOnlyMode] = useState(false);
  const [tajweedFilter, setTajweedFilter] = useState<TajweedFilter>('none');
  const [hifzMask, setHifzMask] = useState(false);
  const [revealedAyahs, setRevealedAyahs] = useState<Record<number, boolean>>({});
  const [activeAyah, setActiveAyah] = useState<Ayah | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [showMobileIndex, setShowMobileIndex] = useState(false);

  const [downloadNote, setDownloadNote] = useState<string>('');
  const [surahDownloaded, setSurahDownloaded] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState<{ done: number; total: number } | null>(null);
  const [jumpAyahInput, setJumpAyahInput] = useState<number>(initialAyah ?? 1);

  const reciter: Reciter = useMemo(
    () => RECITERS.find((r) => r.id === reciterId) ?? RECITERS[0],
    [reciterId]
  );

  const currentSurah: Surah | undefined = useMemo(
    () => quran?.surahs.find((s) => s.number === selectedSurahNum),
    [quran, selectedSurahNum]
  );

  const isPlayingThisSurah =
    quranAudio.surah?.number === selectedSurahNum && quranAudio.playingAyahIdx !== null;
  const playingAyahIdx = isPlayingThisSurah ? quranAudio.playingAyahIdx : null;
  const isPlaying = isPlayingThisSurah && quranAudio.isPlaying;

  useEffect(() => {
    setSelectedSurahNum(initialSurah);
    setJumpAyahInput(initialAyah ?? 1);
  }, [initialSurah, initialAyah]);

  useEffect(() => {
    if (isPlayingThisSurah && playingAyahIdx !== null) {
      setJumpAyahInput(playingAyahIdx + 1);
    }
  }, [isPlayingThisSurah, playingAyahIdx]);

  useEffect(() => {
    if (initialAyah && currentSurah) {
      const target = currentSurah.ayahs.find((a) => a.numberInSurah === initialAyah);
      if (target) {
        setActiveAyah(target);
        setTimeout(() => {
          document.getElementById(`ayah-${target.number}`)?.scrollIntoView({
            behavior: 'smooth',
            block: 'center',
          });
        }, 120);
      }
    }
  }, [initialAyah, currentSurah]);

  // Check offline download status for current surah + reciter
  useEffect(() => {
    let active = true;
    isSurahDownloaded(reciter.id, selectedSurahNum).then((ok) => {
      if (active) setSurahDownloaded(ok);
    });
    return () => {
      active = false;
    };
  }, [reciter.id, selectedSurahNum]);

  const filteredSurahs = useMemo(() => {
    if (!quran) return [];
    const q = normalizeArabic(surahFilter);
    if (!q) return quran.surahs;
    return quran.surahs.filter(
      (s) =>
        normalizeArabic(s.name).includes(q) ||
        s.englishName.toLowerCase().includes(surahFilter.toLowerCase()) ||
        String(s.number) === surahFilter.trim()
    );
  }, [quran, surahFilter]);

  // Global Smart + Conceptual Search
  const globalResults = useMemo(() => {
    if (!quran || !globalQuery.trim()) return [];
    const norm = normalizeArabic(globalQuery);
    if (norm.length < 2) return [];

    // Expand conceptual topics if query matches a topic
    const expandedTerms = [norm];
    for (const [topic, keywords] of Object.entries(CONCEPTUAL_TOPICS)) {
      if (normalizeArabic(topic).includes(norm) || norm.includes(normalizeArabic(topic))) {
        expandedTerms.push(...keywords.map(normalizeArabic));
      }
    }

    const matches: Array<{ surah: Surah; ayah: Ayah }> = [];
    for (const surah of quran.surahs) {
      for (const ayah of surah.ayahs) {
        const normText = normalizeArabic(ayah.text);
        if (expandedTerms.some((term) => normText.includes(term))) {
          matches.push({ surah, ayah });
          if (matches.length >= 40) return matches;
        }
      }
    }
    return matches;
  }, [quran, globalQuery]);

  const playAyahAtIndex = async (idx: number, resetRepeat = true) => {
    if (!currentSurah || idx < 0 || idx >= currentSurah.ayahs.length) return;
    const ayah = currentSurah.ayahs[idx];
    setActiveAyah(ayah);
    await quranAudio.playAyah(currentSurah, idx, resetRepeat);
    if (!listenOnlyMode) {
      document.getElementById(`ayah-${ayah.number}`)?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }
  };

  const togglePlayPause = () => {
    if (!currentSurah) return;
    if (isPlayingThisSurah) {
      quranAudio.togglePlayPause(currentSurah);
    } else {
      quranAudio.playAyah(currentSurah, 0, true);
    }
  };

  const handleDownloadSurah = async () => {
    if (!currentSurah || downloadProgress) return;
    setDownloadProgress({ done: 0, total: currentSurah.ayahs.length });
    try {
      const { bytes } = await downloadSurahOffline(currentSurah, reciter, (done, total) => {
        setDownloadProgress({ done, total });
      });
      setSurahDownloaded(true);
      setDownloadNote(`تم حفظ ${currentSurah.name} محلياً (${formatBytesArabic(bytes)})`);
      onDownloadedListChanged();
    } catch {
      setDownloadNote('تعذر تحميل السورة — تحقق من اتصالك بالإنترنت');
    } finally {
      setDownloadProgress(null);
    }
  };

  const handleDeleteSurah = async () => {
    if (!currentSurah) return;
    await deleteSurahOffline(currentSurah, reciter.id);
    setSurahDownloaded(false);
    setDownloadNote('تم حذف التلاوة المحفوظة من الجهاز');
    onDownloadedListChanged();
  };

  const handleCopyAyah = (surah: Surah, ayah: Ayah) => {
    const txt = `﴿${cleanAyahText(surah.number, ayah)}﴾ [${surah.name}: ${ayah.numberInSurah}]`;
    navigator.clipboard?.writeText(txt);
    setCopiedId(ayah.number);
    setTimeout(() => setCopiedId(null), 1800);
  };

  if (!quran || !currentSurah) {
    return (
      <div className="mishkah-card p-12 text-center space-y-3">
        <BookOpen className="w-10 h-10 mx-auto animate-pulse" style={{ color: 'var(--brand-primary)' }} />
        <p className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
          جاري تحميل المصحف الشريف الموثق...
        </p>
      </div>
    );
  }

  const atlas = getSurahAtlas(
    currentSurah.number,
    currentSurah.name,
    currentSurah.revelationType,
    currentSurah.ayahs.length
  );

  return (
    <div className="space-y-4">
      {/* Top Controls Bar */}
      <div className="mishkah-card p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowMobileIndex(!showMobileIndex)}
            className="lg:hidden px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            فهرس السور ({toArabicDigits(currentSurah.number)})
          </button>

          <button
            onClick={() => setShowGlobalSearch(!showGlobalSearch)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer"
            style={{
              backgroundColor: showGlobalSearch ? 'var(--brand-primary)' : 'var(--bg-elevated)',
              color: showGlobalSearch ? '#fff' : 'var(--text-primary)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <Search className="w-3.5 h-3.5" />
            <span>البحث الذكي والموضوعي</span>
          </button>

          <button
            onClick={() => setShowAtlas(!showAtlas)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer"
            style={{
              backgroundColor: showAtlas ? 'var(--accent-gold)' : 'var(--bg-elevated)',
              color: showAtlas ? '#fff' : 'var(--text-primary)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <Compass className="w-3.5 h-3.5" />
            <span>أطلس السورة</span>
          </button>

          <button
            onClick={() => setListenOnlyMode(!listenOnlyMode)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer"
            style={{
              backgroundColor: listenOnlyMode ? 'var(--brand-primary)' : 'var(--bg-elevated)',
              color: listenOnlyMode ? '#fff' : 'var(--text-primary)',
              borderColor: 'var(--border-subtle)',
            }}
            title="التبديل إلى وضع الاستماع المركز فقط"
          >
            <Headphones className="w-3.5 h-3.5" />
            <span>{listenOnlyMode ? 'عرض المصحف' : 'استماع فقط'}</span>
          </button>

          <button
            onClick={() =>
              isPlayingThisSurah ? onOpenNightMode() : onOpenNightMode(currentSurah.number, jumpAyahInput - 1)
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer"
            style={{
              backgroundColor: 'var(--accent-gold-soft)',
              color: 'var(--text-primary)',
              borderColor: 'var(--accent-gold)',
            }}
            title="وضع الاستماع الليلي بأضواء خافتة متداخلة للخشوع والسكينة"
          >
            <MoonStar className="w-3.5 h-3.5" style={{ color: 'var(--accent-gold)' }} />
            <span>الاستماع الليلي</span>
          </button>
        </div>

        {/* Reading Tools: Tajweed, Hifz Mask, Font Size */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="تلوين التجويد الانتقائي"
            value={tajweedFilter}
            onChange={(e) => setTajweedFilter(e.target.value as TajweedFilter)}
            className="px-2.5 py-1.5 rounded-xl text-xs font-medium border cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <option value="none">التجويد: إيقاف</option>
            <option value="ghunnah">تلوين الغنّة فقط</option>
            <option value="qalqalah">تلوين القلقلة فقط</option>
            <option value="madd">تلوين المدود فقط</option>
            <option value="all">تلوين جميع الأحكام</option>
          </select>

          <button
            onClick={() => {
              setHifzMask(!hifzMask);
              setRevealedAyahs({});
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer"
            style={{
              backgroundColor: hifzMask ? 'var(--brand-primary)' : 'var(--bg-elevated)',
              color: hifzMask ? '#fff' : 'var(--text-primary)',
              borderColor: 'var(--border-subtle)',
            }}
            title="إخفاء الآيات لاختبار الحفظ ثم النقر على أي آية لإظهارها"
          >
            {hifzMask ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span>وضع التسميع</span>
          </button>

          <div
            className="inline-flex items-center gap-1 px-2 py-1 rounded-xl border"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
          >
            <button
              onClick={() => onFontSizeChange(Math.max(20, fontSize - 2))}
              className="p-1 cursor-pointer"
              aria-label="تصغير الخط"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs font-mono px-1">{toArabicDigits(fontSize)}</span>
            <button
              onClick={() => onFontSizeChange(Math.min(44, fontSize + 2))}
              className="p-1 cursor-pointer"
              aria-label="تكبير الخط"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Global Smart & Conceptual Search Panel */}
      {showGlobalSearch && (
        <div className="mishkah-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm flex items-center gap-2">
              <Search className="w-4 h-4" style={{ color: 'var(--brand-primary)' }} />
              <span>البحث الذكي والمفاهيمي في كامل المصحف (يعمل دون إنترنت)</span>
            </h3>
            <button onClick={() => setShowGlobalSearch(false)} className="cursor-pointer p-1">
              <X className="w-4 h-4" />
            </button>
          </div>

          <input
            type="text"
            value={globalQuery}
            onChange={(e) => setGlobalQuery(e.target.value)}
            placeholder="ابحث بلفظ الآية (دون تشكيل) أو بالموضوع مثل: الصبر، الرزق، الطمأنينة، الوالدين..."
            className="w-full px-4 py-2.5 rounded-xl border text-sm"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          />

          <div className="flex flex-wrap gap-1.5">
            {Object.keys(CONCEPTUAL_TOPICS).map((topic) => (
              <button
                key={topic}
                onClick={() => setGlobalQuery(topic)}
                className="px-2.5 py-1 rounded-full text-xs font-medium cursor-pointer transition-colors"
                style={{
                  backgroundColor: 'var(--brand-soft)',
                  color: 'var(--brand-primary)',
                }}
              >
                {topic}
              </button>
            ))}
          </div>

          {globalQuery.trim().length >= 2 && (
            <div className="max-h-72 overflow-y-auto space-y-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
              {globalResults.length === 0 ? (
                <p className="text-xs text-center py-4" style={{ color: 'var(--text-muted)' }}>
                  لم يتم العثور على نتائج مطابقة.
                </p>
              ) : (
                globalResults.map(({ surah, ayah }) => (
                  <div
                    key={ayah.number}
                    className="w-full text-right p-3 rounded-xl border transition-colors space-y-2"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold" style={{ color: 'var(--brand-primary)' }}>
                        {surah.name} — الآية {toArabicDigits(ayah.numberInSurah)} (الجزء {toArabicDigits(ayah.juz)})
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => {
                            setSelectedSurahNum(surah.number);
                            setActiveAyah(ayah);
                            setShowGlobalSearch(false);
                            quranAudio.playAyah(surah, ayah.numberInSurah - 1, true);
                            setTimeout(() => {
                              document.getElementById(`ayah-${ayah.number}`)?.scrollIntoView({
                                behavior: 'smooth',
                                block: 'center',
                              });
                            }, 120);
                          }}
                          className="px-2.5 py-1 rounded-lg text-[11px] font-bold text-white inline-flex items-center gap-1 cursor-pointer"
                          style={{ backgroundColor: 'var(--brand-primary)' }}
                        >
                          <Play className="w-3 h-3" />
                          <span>ابدأ الاستماع منها</span>
                        </button>
                        <button
                          onClick={() => {
                            setSelectedSurahNum(surah.number);
                            setActiveAyah(ayah);
                            setShowGlobalSearch(false);
                            setTimeout(() => {
                              document.getElementById(`ayah-${ayah.number}`)?.scrollIntoView({
                                behavior: 'smooth',
                                block: 'center',
                              });
                            }, 100);
                          }}
                          className="px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer"
                          style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
                        >
                          انتقال للآية
                        </button>
                      </div>
                    </div>
                    <p className="font-quran text-lg leading-relaxed">{cleanAyahText(surah.number, ayah)}</p>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}

      {/* Surah Atlas Panel */}
      {showAtlas && (
        <div className="mishkah-card p-5 space-y-3 border-r-4" style={{ borderRightColor: 'var(--accent-gold)' }}>
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-base" style={{ color: 'var(--brand-primary)' }}>
              أطلس {currentSurah.name}
            </h3>
            <button onClick={() => setShowAtlas(false)} className="cursor-pointer p-1">
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="text-sm font-medium">{atlas.mainTheme}</p>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>{atlas.context}</p>
          <div className="flex flex-wrap gap-2 pt-1">
            {atlas.keyTopics.map((topic, idx) => (
              <span
                key={idx}
                className="text-xs px-3 py-1 rounded-full"
                style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-primary)' }}
              >
                • {topic}
              </span>
            ))}
          </div>
          {atlas.virtue && (
            <p className="text-xs p-3 rounded-xl" style={{ backgroundColor: 'var(--accent-gold-soft)', color: 'var(--text-primary)' }}>
              <strong>من فضائل السورة: </strong>
              {atlas.virtue}
            </p>
          )}
        </div>
      )}

      {/* Main Split Grid: Surah Index + Mushaf Canvas */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Surah Index Sidebar */}
        <aside
          className={`${
            showMobileIndex ? 'block' : 'hidden'
          } lg:block lg:col-span-3 mishkah-card p-3 space-y-3 lg:sticky lg:top-20`}
        >
          <input
            type="text"
            value={surahFilter}
            onChange={(e) => setSurahFilter(e.target.value)}
            placeholder="ابحث عن سورة..."
            className="w-full px-3 py-2 rounded-xl border text-xs"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          />
          <div className="max-h-[65vh] overflow-y-auto space-y-1 pl-1">
            {filteredSurahs.map((surah) => {
              const selected = surah.number === selectedSurahNum;
              return (
                <button
                  key={surah.number}
                  onClick={() => {
                    setSelectedSurahNum(surah.number);
                    setShowMobileIndex(false);
                    onUpdateLastRead(surah.number, 1);
                  }}
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-right transition-all cursor-pointer"
                  style={{
                    backgroundColor: selected ? 'var(--brand-primary)' : 'transparent',
                    color: selected ? '#fff' : 'var(--text-primary)',
                  }}
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold"
                      style={{
                        backgroundColor: selected ? 'rgba(255,255,255,0.18)' : 'var(--bg-elevated)',
                        color: selected ? '#fff' : 'var(--brand-primary)',
                      }}
                    >
                      {toArabicDigits(surah.number)}
                    </span>
                    <div>
                      <div className="text-sm font-bold leading-tight">{surah.name}</div>
                      <div
                        className="text-[10px]"
                        style={{ color: selected ? 'rgba(255,255,255,0.75)' : 'var(--text-muted)' }}
                      >
                        {surah.revelationType === 'Meccan' ? 'مكية' : 'مدنية'} •{' '}
                        {toArabicDigits(surah.ayahs.length)} آية
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Mushaf Reading Canvas */}
        <section className="lg:col-span-9 space-y-4">
          {/* Audio & Offline Download Bar */}
          <div className="mishkah-card p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                <Volume2 className="w-4 h-4 shrink-0" style={{ color: 'var(--brand-primary)' }} />
                <select
                  aria-label="اختيار القارئ"
                  value={reciter.id}
                  onChange={(e) => {
                    onReciterChange(e.target.value);
                    quranAudio.stop();
                  }}
                  className="flex-1 px-3 py-1.5 rounded-xl border text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {RECITERS.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({r.style})
                    </option>
                  ))}
                </select>
              </div>

              {/* Full Transport Controls: Prev, -5s, Play/Pause, Stop, +5s, Next */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  onClick={() => playAyahAtIndex(Math.max(0, (playingAyahIdx ?? 0) - 1))}
                  className="p-2 rounded-xl border cursor-pointer"
                  style={{ borderColor: 'var(--border-subtle)' }}
                  title="الآية السابقة"
                >
                  <SkipForward className="w-4 h-4" />
                </button>
                <button
                  onClick={() => quranAudio.seekBy(-5)}
                  disabled={!quranAudio.isActive}
                  className="px-2 py-1.5 rounded-xl border text-[11px] font-bold inline-flex items-center gap-0.5 cursor-pointer disabled:opacity-40"
                  style={{ borderColor: 'var(--border-subtle)' }}
                  title="تأخير 5 ثوانٍ"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>5-</span>
                </button>
                <button
                  onClick={togglePlayPause}
                  className="px-4 py-2 rounded-xl text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  style={{ backgroundColor: 'var(--brand-primary)' }}
                >
                  {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  <span>{isPlaying ? 'إيقاف مؤقت' : isPlayingThisSurah ? 'متابعة' : 'تشغيل التلاوة'}</span>
                </button>
                <button
                  onClick={quranAudio.stop}
                  disabled={!quranAudio.isActive}
                  className="px-3 py-2 rounded-xl text-white bg-red-600 text-xs font-bold flex items-center gap-1 cursor-pointer disabled:opacity-40"
                  title="إيقاف كامل"
                >
                  <Square className="w-3.5 h-3.5" />
                  <span>إيقاف</span>
                </button>
                <button
                  onClick={() => quranAudio.seekBy(5)}
                  disabled={!quranAudio.isActive}
                  className="px-2 py-1.5 rounded-xl border text-[11px] font-bold inline-flex items-center gap-0.5 cursor-pointer disabled:opacity-40"
                  style={{ borderColor: 'var(--border-subtle)' }}
                  title="تقديم 5 ثوانٍ"
                >
                  <span>5+</span>
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => playAyahAtIndex((playingAyahIdx ?? -1) + 1)}
                  className="p-2 rounded-xl border cursor-pointer"
                  style={{ borderColor: 'var(--border-subtle)' }}
                  title="الآية التالية"
                >
                  <SkipBack className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Interactive Audio Progress Scrubber */}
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
                aria-label="شريط تقدم التلاوة"
                className="flex-1 h-1.5 accent-emerald-700 cursor-pointer disabled:opacity-40"
              />
              <span>{formatAudioClock(quranAudio.duration)}</span>
            </div>

            {/* Secondary Audio Tools: Repeat, Shadowing, Speed, Offline Download */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="flex flex-wrap items-center gap-2">
                {/* Repeat Checkbox + Count Input (synced with Home) */}
                <div
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border"
                  style={{
                    backgroundColor: quranAudio.repeatEnabled ? 'var(--brand-soft)' : 'transparent',
                    borderColor: quranAudio.repeatEnabled ? 'var(--brand-primary)' : 'var(--border-subtle)',
                  }}
                  title="عند تفعيل التكرار مع ترك العدد فارغاً تُعاد الآية الحالية فقط دون الانتقال للتالية"
                >
                  <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer select-none" style={{ color: quranAudio.repeatEnabled ? 'var(--brand-primary)' : 'var(--text-secondary)' }}>
                    <input
                      type="checkbox"
                      checked={quranAudio.repeatEnabled}
                      onChange={(e) => quranAudio.setRepeatEnabled(e.target.checked)}
                      className="w-3.5 h-3.5 accent-emerald-700 cursor-pointer"
                    />
                    <Repeat className="w-3.5 h-3.5" />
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
                    aria-label="عدد مرات التكرار في المصحف"
                    className="w-11 px-1 py-0.5 rounded-md border text-center font-bold outline-none"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--brand-primary)',
                    }}
                  />
                  {quranAudio.repeatEnabled && (
                    <span className="text-[10px] font-bold" style={{ color: 'var(--brand-primary)' }}>
                      {quranAudio.repeatTimes === null
                        ? 'الحالية فقط'
                        : `${toArabicDigits(quranAudio.currentRepeat)}/${toArabicDigits(quranAudio.repeatTimes)}`}
                    </span>
                  )}
                </div>

                <button
                  onClick={() => quranAudio.setShadowingMode(!quranAudio.shadowingMode)}
                  className="px-2.5 py-1 rounded-lg border cursor-pointer"
                  style={{
                    backgroundColor: quranAudio.shadowingMode ? 'var(--accent-gold-soft)' : 'transparent',
                    borderColor: 'var(--border-subtle)',
                    color: quranAudio.shadowingMode ? 'var(--accent-gold)' : 'var(--text-secondary)',
                  }}
                  title="يتوقف القارئ بعد كل آية ليتيح لك الترديد خلفه"
                >
                  وضع المعلم (ترديد): {quranAudio.shadowingMode ? 'مفعّل' : 'مغلق'}
                </button>

                <button
                  onClick={quranAudio.cyclePlaybackRate}
                  className="px-2.5 py-1 rounded-lg border cursor-pointer font-mono"
                  style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
                >
                  {quranAudio.playbackRate}×
                </button>

                {/* Jump / Start Listening from Specific Ayah Number */}
                <div
                  className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border"
                  style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                >
                  <span style={{ color: 'var(--text-secondary)' }}>من آية:</span>
                  <input
                    type="number"
                    min={1}
                    max={currentSurah.ayahs.length}
                    value={jumpAyahInput}
                    onChange={(e) => {
                      const val = Math.max(
                        1,
                        Math.min(currentSurah.ayahs.length, Number(e.target.value) || 1)
                      );
                      setJumpAyahInput(val);
                    }}
                    aria-label="رقم الآية للبدء منها"
                    className="w-12 text-center font-bold bg-transparent outline-none"
                    style={{ color: 'var(--brand-primary)' }}
                  />
                  <button
                    onClick={() => playAyahAtIndex(jumpAyahInput - 1, true)}
                    className="px-2 py-0.5 rounded-md text-[11px] font-bold text-white cursor-pointer"
                    style={{ backgroundColor: 'var(--brand-primary)' }}
                    title="بدء الاستماع من هذه الآية"
                  >
                    ▶ ابدأ منها
                  </button>
                  <button
                    onClick={() => {
                      const target = currentSurah.ayahs[jumpAyahInput - 1];
                      if (target) {
                        setActiveAyah(target);
                        document.getElementById(`ayah-${target.number}`)?.scrollIntoView({
                          behavior: 'smooth',
                          block: 'center',
                        });
                      }
                    }}
                    className="px-2 py-0.5 rounded-md text-[11px] font-bold border cursor-pointer"
                    style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
                  >
                    انتقال
                  </button>
                </div>
              </div>

              {/* Offline Download Button */}
              <div className="flex items-center gap-2">
                {downloadProgress ? (
                  <span className="text-xs font-semibold" style={{ color: 'var(--brand-primary)' }}>
                    جاري الحفظ المحلي {toArabicDigits(downloadProgress.done)} /{' '}
                    {toArabicDigits(downloadProgress.total)}...
                  </span>
                ) : surahDownloaded ? (
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-600">
                      <CheckCircle2 className="w-4 h-4" />
                      محفوظة دون إنترنت
                    </span>
                    <button
                      onClick={handleDeleteSurah}
                      className="p-1 rounded-lg text-red-500 hover:bg-red-500/10 cursor-pointer"
                      title="حذف الملفات المحفوظة لهذه السورة"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={handleDownloadSurah}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold border cursor-pointer transition-colors"
                    style={{
                      backgroundColor: 'var(--brand-soft)',
                      borderColor: 'var(--brand-primary)',
                      color: 'var(--brand-primary)',
                    }}
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>تحميل السورة للاستماع دون إنترنت</span>
                  </button>
                )}
              </div>
            </div>

            {(downloadNote || quranAudio.audioStatus) && (
              <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                {downloadNote || quranAudio.audioStatus}
              </div>
            )}
          </div>

          {/* Listen-Only Sanctuary View OR Full Mushaf Canvas */}
          {listenOnlyMode ? (
            <div className="mishkah-card mishkah-ornament-border p-8 sm:p-12 text-center space-y-6">
              <div
                className="w-16 h-16 mx-auto rounded-3xl flex items-center justify-center"
                style={{ backgroundColor: 'var(--brand-soft)', color: 'var(--brand-primary)' }}
              >
                <Headphones className="w-8 h-8" />
              </div>
              <div className="space-y-1">
                <span className="text-xs font-bold" style={{ color: 'var(--accent-gold)' }}>
                  وضع الاستماع المركز
                </span>
                <h2 className="font-amiri text-4xl font-bold" style={{ color: 'var(--brand-primary)' }}>
                  {currentSurah.name}
                </h2>
                <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                  بصوت {reciter.name} • {toArabicDigits(currentSurah.ayahs.length)} آية
                </p>
              </div>

              {playingAyahIdx !== null && currentSurah.ayahs[playingAyahIdx] && (
                <div
                  className="p-6 rounded-2xl max-w-2xl mx-auto space-y-2"
                  style={{ backgroundColor: 'var(--bg-elevated)' }}
                >
                  <p className="font-quran text-2xl sm:text-3xl leading-[2.3]">
                    ﴿ {cleanAyahText(currentSurah.number, currentSurah.ayahs[playingAyahIdx])} ﴾
                  </p>
                  <span className="text-xs font-bold" style={{ color: 'var(--brand-primary)' }}>
                    الآية {toArabicDigits(currentSurah.ayahs[playingAyahIdx].numberInSurah)} من{' '}
                    {toArabicDigits(currentSurah.ayahs.length)}
                  </span>
                </div>
              )}

              <button
                onClick={() => setListenOnlyMode(false)}
                className="text-xs font-bold cursor-pointer hover:underline"
                style={{ color: 'var(--brand-primary)' }}
              >
                العودة إلى عرض المصحف الكامل
              </button>
            </div>
          ) : (
          /* Ornamental Surah Header */
          <div className="mishkah-card mishkah-ornament-border p-6 sm:p-8 space-y-6">
            <div className="text-center space-y-2 pb-4 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
              <h2 className="font-amiri text-3xl sm:text-4xl font-bold" style={{ color: 'var(--brand-primary)' }}>
                {currentSurah.name}
              </h2>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                {currentSurah.revelationType === 'Meccan' ? 'سورة مكية' : 'سورة مدنية'} •{' '}
                {toArabicDigits(currentSurah.ayahs.length)} آية • الجزء{' '}
                {toArabicDigits(currentSurah.ayahs[0]?.juz ?? 1)}
              </p>

              {/* Basmalah for all surahs except Surah 1 (included in Ayah 1) and Surah 9 */}
              {currentSurah.number !== 1 && currentSurah.number !== 9 && (
                <p className="font-quran text-2xl sm:text-3xl pt-4" style={{ color: 'var(--accent-gold)' }}>
                  بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
                </p>
              )}
            </div>

            {/* Ayahs List */}
            <div className="space-y-4">
              {currentSurah.ayahs.map((ayah, idx) => {
                const isCurrentlyPlaying = playingAyahIdx === idx;
                const isSelected = activeAyah?.number === ayah.number;
                const isBookmarked = bookmarks.some((b) => b.globalAyah === ayah.number);
                const mutashabihat = findMutashabihatForAyah(ayah.number);
                const asbab = getAsbabForAyah(currentSurah.number, ayah.numberInSurah);
                const hadiths = getHadithsForAyah(currentSurah.number, ayah.numberInSurah);
                const lataif = getLataifForAyah(currentSurah.number, ayah.numberInSurah);
                const isMasked = hifzMask && !revealedAyahs[ayah.number];
                const displayText = cleanAyahText(currentSurah.number, ayah);
                const segments = segmentAyahForTajweed(displayText, tajweedFilter);

                return (
                  <div
                    key={ayah.number}
                    id={`ayah-${ayah.number}`}
                    onClick={() => {
                      if (hifzMask && isMasked) {
                        setRevealedAyahs((prev) => ({ ...prev, [ayah.number]: true }));
                      }
                      setActiveAyah(ayah);
                      onUpdateLastRead(currentSurah.number, ayah.numberInSurah);
                    }}
                    className="p-4 rounded-2xl transition-all cursor-pointer border"
                    style={{
                      backgroundColor: isCurrentlyPlaying
                        ? 'var(--brand-soft)'
                        : isSelected
                          ? 'var(--bg-elevated)'
                          : 'transparent',
                      borderColor: isCurrentlyPlaying
                        ? 'var(--brand-primary)'
                        : isSelected
                          ? 'var(--accent-gold)'
                          : 'var(--border-subtle)',
                    }}
                  >
                    {/* Ayah Text */}
                    <div
                      className={`font-quran leading-[2.45] text-right transition-all ${
                        isMasked ? 'blur-md select-none opacity-40 hover:opacity-70' : ''
                      }`}
                      style={{ fontSize: `${fontSize}px` }}
                    >
                      {segments.map((seg, i) => (
                        <span
                          key={i}
                          className={seg.rule ? `tajweed-${seg.rule}` : undefined}
                        >
                          {seg.text}
                        </span>
                      ))}{' '}
                      <span
                        className="inline-block font-sans text-sm px-2 py-0.5 rounded-full align-middle mx-1"
                        style={{
                          backgroundColor: 'var(--accent-gold-soft)',
                          color: 'var(--accent-gold)',
                        }}
                      >
                        {toArabicDigits(ayah.numberInSurah)}
                      </span>
                      {ayah.sajda && (
                        <span
                          className="inline-block font-sans text-[11px] font-bold px-2 py-0.5 rounded-full align-middle mr-1"
                          style={{
                            backgroundColor: 'var(--brand-soft)',
                            color: 'var(--brand-primary)',
                          }}
                        >
                          ۩ سجدة
                        </span>
                      )}
                    </div>

                    {/* Ayah Meta & Quick Actions */}
                    <div className="flex flex-wrap items-center justify-between gap-2 mt-3 pt-2 border-t text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
                      <div className="flex items-center gap-2" style={{ color: 'var(--text-muted)' }}>
                        <span>صفحة {toArabicDigits(ayah.page)}</span>
                        <span>•</span>
                        <span>الجزء {toArabicDigits(ayah.juz)}</span>
                        {mutashabihat.length > 0 && (
                          <span
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-semibold"
                            style={{
                              backgroundColor: 'var(--accent-gold-soft)',
                              color: 'var(--accent-gold)',
                            }}
                          >
                            <AlertTriangle className="w-3 h-3" />
                            متشابهات
                          </span>
                        )}
                        {asbab.length > 0 && (
                          <span
                            className="px-2 py-0.5 rounded-full font-semibold"
                            style={{
                              backgroundColor: 'var(--accent-gold-soft)',
                              color: 'var(--accent-gold)',
                            }}
                          >
                            سبب نزول
                          </span>
                        )}
                        {hadiths.length > 0 && (
                          <span
                            className="px-2 py-0.5 rounded-full font-semibold"
                            style={{
                              backgroundColor: 'var(--brand-soft)',
                              color: 'var(--brand-primary)',
                            }}
                          >
                            حديث صحيح
                          </span>
                        )}
                        {lataif.length > 0 && (
                          <span
                            className="px-2 py-0.5 rounded-full font-semibold"
                            style={{
                              backgroundColor: 'var(--brand-soft)',
                              color: 'var(--brand-primary)',
                            }}
                          >
                            لماذا هنا؟
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => playAyahAtIndex(idx, true)}
                          className="p-1.5 rounded-lg hover:opacity-80 cursor-pointer"
                          style={{ color: 'var(--brand-primary)' }}
                          title="استماع لهذه الآية"
                        >
                          <Play className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() =>
                            onToggleBookmark({
                              surahNumber: currentSurah.number,
                              surahName: currentSurah.name,
                              ayahNumberInSurah: ayah.numberInSurah,
                              globalAyah: ayah.number,
                              createdAt: Date.now(),
                            })
                          }
                          className="p-1.5 rounded-lg hover:opacity-80 cursor-pointer"
                          style={{ color: isBookmarked ? 'var(--accent-gold)' : 'var(--text-muted)' }}
                          title="حفظ علامة"
                        >
                          <BookmarkIcon
                            className="w-4 h-4"
                            fill={isBookmarked ? 'currentColor' : 'none'}
                          />
                        </button>
                        <button
                          onClick={() =>
                            onAddToHifz(currentSurah.number, currentSurah.name, ayah.numberInSurah)
                          }
                          className="p-1.5 rounded-lg hover:opacity-80 cursor-pointer"
                          style={{ color: 'var(--text-muted)' }}
                          title="إضافة للمراجعة الذكية FSRS"
                        >
                          <Sparkles className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleCopyAyah(currentSurah, ayah)}
                          className="p-1.5 rounded-lg hover:opacity-80 cursor-pointer"
                          style={{ color: 'var(--text-muted)' }}
                          title="نسخ الآية"
                        >
                          {copiedId === ayah.number ? (
                            <Check className="w-4 h-4 text-emerald-600" />
                          ) : (
                            <Copy className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Expanded Comparative Tafsir, Asbab al-Nuzul, Hadiths, Lataif & Mutashabihat */}
                    {isSelected && (
                      <div className="mt-3 space-y-2.5 pt-3 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                          {tafsir && tafsir[ayah.number] && (
                            <div
                              className="p-3.5 rounded-xl text-sm leading-relaxed"
                              style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-secondary)' }}
                            >
                              <strong className="block text-xs mb-1" style={{ color: 'var(--brand-primary)' }}>
                                التفسير الميسر:
                              </strong>
                              {tafsir[ayah.number]}
                            </div>
                          )}
                          {tafsirJalalayn && tafsirJalalayn[ayah.number] && (
                            <div
                              className="p-3.5 rounded-xl text-sm leading-relaxed"
                              style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-secondary)' }}
                            >
                              <strong className="block text-xs mb-1" style={{ color: 'var(--accent-gold)' }}>
                                تفسير الجلالين:
                              </strong>
                              {tafsirJalalayn[ayah.number]}
                            </div>
                          )}
                        </div>

                        {asbab.map((s) => (
                          <div
                            key={s.id}
                            className="p-3.5 rounded-xl text-xs leading-relaxed border-r-4"
                            style={{
                              backgroundColor: 'var(--accent-gold-soft)',
                              borderRightColor: 'var(--accent-gold)',
                              color: 'var(--text-primary)',
                            }}
                          >
                            <strong className="block mb-1">سبب النزول — {s.title}:</strong>
                            <p>{s.reason}</p>
                            <span className="block mt-1 opacity-75">{s.source}</span>
                          </div>
                        ))}

                        {hadiths.map((h) => (
                          <div
                            key={h.id}
                            className="p-3.5 rounded-xl text-xs leading-relaxed border-r-4"
                            style={{
                              backgroundColor: 'var(--brand-soft)',
                              borderRightColor: 'var(--brand-primary)',
                              color: 'var(--text-primary)',
                            }}
                          >
                            <strong className="block mb-1" style={{ color: 'var(--brand-primary)' }}>
                              من السنة الصحيحة المرتبطة بالآية:
                            </strong>
                            <p className="font-medium">{h.hadith}</p>
                            <p className="mt-1 opacity-85">{h.connection}</p>
                            <span className="block mt-1 opacity-70">
                              عن {h.narrator} • {h.source}
                            </span>
                          </div>
                        ))}

                        {lataif.map((l) => (
                          <div
                            key={l.id}
                            className="p-3.5 rounded-xl text-xs leading-relaxed"
                            style={{
                              backgroundColor: 'var(--bg-surface)',
                              border: '1px dashed var(--accent-gold)',
                              color: 'var(--text-primary)',
                            }}
                          >
                            <strong className="block mb-1" style={{ color: 'var(--brand-primary)' }}>
                              لماذا ذُكر هذا هنا؟ — {l.question}
                            </strong>
                            <p style={{ color: 'var(--text-secondary)' }}>{l.answer}</p>
                            <span className="block mt-1 font-semibold" style={{ color: 'var(--accent-gold)' }}>
                              اللطيفة البلاغية: {l.rhetoricalPoint}
                            </span>
                          </div>
                        ))}

                        {mutashabihat.map((m) => (
                          <div
                            key={m.id}
                            className="p-3 rounded-xl text-xs leading-relaxed"
                            style={{ backgroundColor: 'var(--accent-gold-soft)', color: 'var(--text-primary)' }}
                          >
                            <strong>رادار المتشابهات: </strong>
                            {m.note}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
          )}
        </section>
      </div>
    </div>
  );
};
