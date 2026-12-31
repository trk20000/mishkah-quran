import React, { useState } from 'react';
import {
  Sparkles,
  Plus,
  CheckCircle2,
  Eye,
  EyeOff,
  AlertTriangle,
  BookOpen,
  Trash2,
  ArrowLeft,
  Calendar,
} from 'lucide-react';
import type { HifzCard, KhatmahState, QuranData } from '../types';
import { createHifzCard, getCardRetentionPercent, reviewHifzCard, type ReviewRating } from '../lib/fsrs';
import { MUTASHABIHAT_DATA } from '../data/mutashabihat';
import { toArabicDigits } from '../lib/arabic';
import { TajweedAcademy } from './TajweedAcademy';

export type HifzSubTab = 'fsrs' | 'tajweed' | 'mutashabihat' | 'khatmah';

interface HifzViewProps {
  quran: QuranData | null;
  hifzCards: HifzCard[];
  onUpdateHifzCards: (cards: HifzCard[]) => void;
  khatmah: KhatmahState;
  onUpdateKhatmah: (k: KhatmahState) => void;
  onOpenSurah: (surahNumber: number, ayahNumberInSurah?: number) => void;
  initialSubTab?: HifzSubTab;
}

export const HifzView: React.FC<HifzViewProps> = ({
  quran,
  hifzCards,
  onUpdateHifzCards,
  khatmah,
  onUpdateKhatmah,
  onOpenSurah,
  initialSubTab = 'fsrs',
}) => {
  const [subTab, setSubTab] = useState<HifzSubTab>(initialSubTab);

  React.useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);
  const [newSurahNum, setNewSurahNum] = useState(67);
  const [fromAyah, setFromAyah] = useState(1);
  const [toAyah, setToAyah] = useState(5);
  const [activeReviewId, setActiveReviewId] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);

  const now = Date.now();
  const dueCards = hifzCards.filter((c) => c.due <= now);
  const selectedNewSurah = quran?.surahs.find((s) => s.number === newSurahNum);

  const handleAddCard = () => {
    if (!selectedNewSurah) return;
    const maxAyah = selectedNewSurah.ayahs.length;
    const safeFrom = Math.max(1, Math.min(fromAyah, maxAyah));
    const safeTo = Math.max(safeFrom, Math.min(toAyah, maxAyah));
    const card = createHifzCard(selectedNewSurah.number, selectedNewSurah.name, safeFrom, safeTo);
    if (hifzCards.some((c) => c.id === card.id)) return;
    onUpdateHifzCards([card, ...hifzCards]);
  };

  const handleRate = (card: HifzCard, rating: ReviewRating) => {
    const updated = reviewHifzCard(card, rating);
    onUpdateHifzCards(hifzCards.map((c) => (c.id === card.id ? updated : c)));
    setActiveReviewId(null);
    setRevealed(false);
  };

  const handleDeleteCard = (id: string) => {
    onUpdateHifzCards(hifzCards.filter((c) => c.id !== id));
    if (activeReviewId === id) setActiveReviewId(null);
  };

  const activeCard = hifzCards.find((c) => c.id === activeReviewId);
  const activeCardSurah = activeCard
    ? quran?.surahs.find((s) => s.number === activeCard.surahNumber)
    : null;
  const activeCardAyahs = activeCardSurah
    ? activeCardSurah.ayahs.filter(
        (a) => a.numberInSurah >= (activeCard?.fromAyah ?? 1) && a.numberInSurah <= (activeCard?.toAyah ?? 1)
      )
    : [];

  // Khatmah calculations
  const remainingPages = Math.max(0, 604 - khatmah.currentPage);
  const dailyPages = Math.max(1, Math.ceil(604 / khatmah.targetDays));
  const pagesPerPrayer = (dailyPages / 5).toFixed(1);
  const khatmahPercent = Math.min(100, Math.round((khatmah.currentPage / 604) * 100));

  return (
    <div className="space-y-6">
      {/* Header & Sub-tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <Sparkles className="w-6 h-6" style={{ color: 'var(--accent-gold)' }} />
            <span>الحفظ الذكي، تعليم التجويد، والختمة</span>
          </h2>
          <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
            تعلّم أحكام التلاوة بالتطبيق الصوتي، وثبّت حفظك بخوارزمية FSRS ورادار المتشابهات والختمة الذكية.
          </p>
        </div>

        <div className="inline-flex flex-wrap p-1 rounded-2xl border gap-1" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
          {[
            { id: 'tajweed', label: 'تعليم التجويد' },
            { id: 'fsrs', label: `المراجعة الذكية (${toArabicDigits(dueCards.length)})` },
            { id: 'mutashabihat', label: 'رادار المتشابهات' },
            { id: 'khatmah', label: 'الختمة الذكية' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id as HifzSubTab)}
              className="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer"
              style={{
                backgroundColor: subTab === t.id ? 'var(--brand-primary)' : 'transparent',
                color: subTab === t.id ? '#fff' : 'var(--text-secondary)',
              }}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 0: Tajweed Academy */}
      {subTab === 'tajweed' && <TajweedAcademy onOpenSurah={onOpenSurah} />}

      {/* TAB 1: FSRS Smart Memorization */}
      {subTab === 'fsrs' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Add New Segment */}
          <div className="mishkah-card p-5 space-y-4 h-fit">
            <h3 className="font-bold text-base flex items-center gap-2">
              <Plus className="w-4 h-4" style={{ color: 'var(--brand-primary)' }} />
              <span>إضافة مقطع للحفظ والمراجعة</span>
            </h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                  السورة
                </label>
                <select
                  value={newSurahNum}
                  onChange={(e) => {
                    const num = Number(e.target.value);
                    setNewSurahNum(num);
                    setFromAyah(1);
                    const s = quran?.surahs.find((x) => x.number === num);
                    setToAyah(Math.min(10, s?.ayahs.length ?? 5));
                  }}
                  className="w-full px-3 py-2 rounded-xl border text-sm"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {quran?.surahs.map((s) => (
                    <option key={s.number} value={s.number}>
                      {toArabicDigits(s.number)}. {s.name} ({toArabicDigits(s.ayahs.length)} آية)
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                    من الآية
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={selectedNewSurah?.ayahs.length ?? 286}
                    value={fromAyah}
                    onChange={(e) => setFromAyah(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border text-sm"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                    إلى الآية
                  </label>
                  <input
                    type="number"
                    min={fromAyah}
                    max={selectedNewSurah?.ayahs.length ?? 286}
                    value={toAyah}
                    onChange={(e) => setToAyah(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border text-sm"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </div>
              </div>
              <button
                onClick={handleAddCard}
                className="w-full py-2.5 rounded-xl text-sm font-semibold text-white cursor-pointer transition-opacity hover:opacity-95"
                style={{ backgroundColor: 'var(--brand-primary)' }}
              >
                إضافة إلى جدول FSRS
              </button>
            </div>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              تحسب خوارزمية FSRS موعد المراجعة الأمثل لكل مقطع تلقائياً بناءً على مدى ثبات حفظك، فتمنع تفلّت المحفوظ بأقل مجهود.
            </p>
          </div>

          {/* Review Area & Cards */}
          <div className="lg:col-span-2 space-y-4">
            {activeCard && activeCardSurah && (
              <div className="mishkah-card mishkah-ornament-border p-6 space-y-5">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs font-semibold" style={{ color: 'var(--accent-gold)' }}>
                      جلسة التسميع والمراجعة
                    </span>
                    <h3 className="text-lg font-bold">
                      {activeCard.surahName} — الآيات {toArabicDigits(activeCard.fromAyah)} إلى {toArabicDigits(activeCard.toAyah)}
                    </h3>
                  </div>
                  <button
                    onClick={() => setRevealed(!revealed)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    {revealed ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    <span>{revealed ? 'إخفاء الآيات' : 'إظهار للتحقق'}</span>
                  </button>
                </div>

                <div
                  className="p-5 rounded-2xl min-h-[140px] flex items-center justify-center text-center"
                  style={{ backgroundColor: 'var(--bg-elevated)' }}
                >
                  {revealed ? (
                    <p className="font-quran text-2xl leading-[2.4]">
                      {activeCardAyahs.map((a) => (
                        <span key={a.number}>
                          {a.text}{' '}
                          <span className="text-base mx-1" style={{ color: 'var(--accent-gold)' }}>
                            ﴿{toArabicDigits(a.numberInSurah)}﴾
                          </span>{' '}
                        </span>
                      ))}
                    </p>
                  ) : (
                    <div className="space-y-2">
                      <p className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
                        سمّع المقطع غيباً الآن، ثم اضغط «إظهار للتحقق» لمقارنة تلاوتك.
                      </p>
                      <button
                        onClick={() => setRevealed(true)}
                        className="px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
                        style={{ backgroundColor: 'var(--brand-primary)' }}
                      >
                        كشف الآيات
                      </button>
                    </div>
                  )}
                </div>

                {revealed && (
                  <div className="space-y-2">
                    <p className="text-xs text-center font-medium" style={{ color: 'var(--text-secondary)' }}>
                      كيف كان مستوى تثبيتك لهذا المقطع؟
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {[
                        { rating: 1 as ReviewRating, label: 'إعادة (نسيت)', color: '#dc2626' },
                        { rating: 2 as ReviewRating, label: 'صعب (ترددت)', color: '#d97706' },
                        { rating: 3 as ReviewRating, label: 'جيد (مضبوط)', color: '#0f4c3a' },
                        { rating: 4 as ReviewRating, label: 'متقن جداً', color: '#0284c7' },
                      ].map((btn) => (
                        <button
                          key={btn.rating}
                          onClick={() => handleRate(activeCard, btn.rating)}
                          className="py-2.5 px-3 rounded-xl text-xs font-bold text-white cursor-pointer transition-transform hover:scale-[1.02]"
                          style={{ backgroundColor: btn.color }}
                        >
                          {btn.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* List of Cards */}
            {hifzCards.length === 0 ? (
              <div className="mishkah-card p-8 text-center space-y-2">
                <CheckCircle2 className="w-10 h-10 mx-auto opacity-40" style={{ color: 'var(--brand-primary)' }} />
                <h4 className="font-bold">لا توجد مقاطع حفظ مضافة بعد</h4>
                <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                  أضف أول مقطع من اليمين (مثلاً سورة الملك ١–٥) ليبدأ محرك FSRS في جدولة مراجعتك الذكية.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {hifzCards.map((card) => {
                  const isDue = card.due <= now;
                  const retention = getCardRetentionPercent(card, now);
                  const daysUntil = Math.max(0, Math.ceil((card.due - now) / (1000 * 60 * 60 * 24)));
                  return (
                    <div
                      key={card.id}
                      className="mishkah-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold text-base">{card.surahName}</h4>
                          <span className="text-xs px-2 py-0.5 rounded-full" style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}>
                            الآيات {toArabicDigits(card.fromAyah)} – {toArabicDigits(card.toAyah)}
                          </span>
                          {isDue && (
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600">
                              مستحق الآن
                            </span>
                          )}
                        </div>
                        <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                          مرات المراجعة: {toArabicDigits(card.reps)} • قوة الثبات: {toArabicDigits(retention)}% •{' '}
                          {isDue ? 'جاهز للتسميع' : `المراجعة القادمة خلال ${toArabicDigits(daysUntil)} يوم`}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => {
                            setActiveReviewId(card.id);
                            setRevealed(false);
                          }}
                          className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
                          style={{ backgroundColor: 'var(--brand-primary)' }}
                        >
                          سمّع الآن
                        </button>
                        <button
                          onClick={() => onOpenSurah(card.surahNumber, card.fromAyah)}
                          className="p-2 rounded-xl border cursor-pointer"
                          style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
                          title="فتح في المصحف"
                        >
                          <BookOpen className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteCard(card.id)}
                          className="p-2 rounded-xl border cursor-pointer text-red-500"
                          style={{ borderColor: 'var(--border-subtle)' }}
                          title="حذف"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Mutashabihat Radar */}
      {subTab === 'mutashabihat' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {MUTASHABIHAT_DATA.map((item) => (
            <div key={item.id} className="mishkah-card p-5 space-y-3">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--accent-gold)' }} />
                <div>
                  <h3 className="font-quran text-xl font-bold leading-relaxed">{item.phrase}</h3>
                  <p className="text-xs leading-relaxed mt-1 p-2.5 rounded-xl" style={{ backgroundColor: 'var(--accent-gold-soft)', color: 'var(--text-primary)' }}>
                    <strong>الضابط الفارق: </strong>
                    {item.note}
                  </p>
                </div>
              </div>
              <div className="space-y-2 pt-1">
                {item.occurrences.map((occ) => (
                  <button
                    key={`${item.id}-${occ.globalAyah}`}
                    onClick={() => onOpenSurah(occ.surahNumber, occ.ayahNumberInSurah)}
                    className="w-full text-right p-3 rounded-xl border flex items-center justify-between gap-2 transition-colors cursor-pointer hover:opacity-90"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <div>
                      <span className="text-xs font-bold" style={{ color: 'var(--brand-primary)' }}>
                        سورة {occ.surahName} — آية {toArabicDigits(occ.ayahNumberInSurah)}
                      </span>
                      <p className="font-quran text-base mt-0.5">{occ.snippet}</p>
                    </div>
                    <ArrowLeft className="w-4 h-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 3: Smart Khatmah */}
      {subTab === 'khatmah' && (
        <div className="mishkah-card p-6 max-w-2xl mx-auto space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Calendar className="w-5 h-5" style={{ color: 'var(--brand-primary)' }} />
              <h3 className="text-lg font-bold">خطة الختمة القرآنية الذكية</h3>
            </div>
            <span className="text-lg font-bold" style={{ color: 'var(--brand-primary)' }}>
              {toArabicDigits(khatmahPercent)}%
            </span>
          </div>

          <div className="w-full h-3 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-elevated)' }}>
            <div
              className="h-full rounded-full transition-all"
              style={{ width: `${khatmahPercent}%`, backgroundColor: 'var(--brand-primary)' }}
            />
          </div>

          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="p-3 rounded-2xl" style={{ backgroundColor: 'var(--bg-elevated)' }}>
              <div className="text-xs" style={{ color: 'var(--text-muted)' }}>الصفحة الحالية</div>
              <div className="text-xl font-bold mt-1">{toArabicDigits(khatmah.currentPage)}</div>
            </div>
            <div className="p-3 rounded-2xl" style={{ backgroundColor: 'var(--bg-elevated)' }}>
              <div className="text-xs" style={{ color: 'var(--text-muted)' }}>المتبقي للختم</div>
              <div className="text-xl font-bold mt-1">{toArabicDigits(remainingPages)} صفحة</div>
            </div>
            <div className="p-3 rounded-2xl" style={{ backgroundColor: 'var(--bg-elevated)' }}>
              <div className="text-xs" style={{ color: 'var(--text-muted)' }}>الورد لكل صلاة</div>
              <div className="text-xl font-bold mt-1">{pagesPerPrayer} صفحة</div>
            </div>
          </div>

          <div className="space-y-3">
            <label className="block text-sm font-semibold">مدة الختمة المستهدفة (بالأيام)</label>
            <div className="grid grid-cols-4 gap-2">
              {[15, 30, 60, 90].map((days) => (
                <button
                  key={days}
                  onClick={() => onUpdateKhatmah({ ...khatmah, targetDays: days })}
                  className="py-2 rounded-xl text-xs font-bold border cursor-pointer"
                  style={{
                    backgroundColor: khatmah.targetDays === days ? 'var(--brand-primary)' : 'var(--bg-elevated)',
                    color: khatmah.targetDays === days ? '#fff' : 'var(--text-primary)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  {toArabicDigits(days)} يوماً
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-semibold">
              تحديث الصفحة التي وصلت إليها (1 – 604)
            </label>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min={1}
                max={604}
                value={khatmah.currentPage}
                onChange={(e) =>
                  onUpdateKhatmah({
                    ...khatmah,
                    currentPage: Number(e.target.value),
                    lastReadDate: new Date().toISOString().slice(0, 10),
                  })
                }
                className="flex-1 accent-emerald-700"
              />
              <button
                onClick={() =>
                  onUpdateKhatmah({
                    ...khatmah,
                    currentPage: Math.min(604, khatmah.currentPage + dailyPages),
                    lastReadDate: new Date().toISOString().slice(0, 10),
                  })
                }
                className="px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer shrink-0"
                style={{ backgroundColor: 'var(--brand-primary)' }}
              >
                + أتممت ورد اليوم ({toArabicDigits(dailyPages)} ص)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
