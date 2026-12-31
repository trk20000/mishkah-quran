import React, { useState } from 'react';
import {
  Moon,
  Sparkles,
  ChevronRight,
  ChevronLeft,
  Copy,
  Check,
  CheckCircle2,
  Circle,
  Clock,
  PartyPopper,
  RotateCcw,
} from 'lucide-react';
import {
  EID_TASBIHAT,
  RAMADAN_DAILY_DUAS,
  RAMADAN_WORSHIP_TASKS,
  getActiveOccasion,
  getHijriParts,
} from '../data/ramadanAndOccasions';
import { formatCountdown, formatTimeArabic, type PrayerSchedule } from '../lib/prayer';
import { toArabicDigits } from '../lib/arabic';

const WORSHIP_STORAGE_KEY = 'mishkah_ramadan_worship';

function loadTodayWorship(): Record<string, boolean> {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const saved = JSON.parse(localStorage.getItem(WORSHIP_STORAGE_KEY) || '{}');
    return saved.date === today ? saved.tasks || {} : {};
  } catch {
    return {};
  }
}

interface RamadanSanctuaryProps {
  ramadanMode: boolean;
  schedule: PrayerSchedule;
  now: Date;
}

export const RamadanSanctuary: React.FC<RamadanSanctuaryProps> = ({
  ramadanMode,
  schedule,
  now,
}) => {
  const hijri = getHijriParts(now);
  const occasion = getActiveOccasion(now, ramadanMode);

  const defaultDay = hijri.month === 9 ? Math.min(30, Math.max(1, hijri.day)) : 1;
  const [selectedDay, setSelectedDay] = useState<number>(defaultDay);
  const [activeSubTab, setActiveSubTab] = useState<'dua' | 'worship' | 'eid'>('dua');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [worship, setWorship] = useState<Record<string, boolean>>(() => loadTodayWorship());
  const [eidCounts, setEidCounts] = useState<Record<string, number>>({});

  // If Ramadan mode is OFF and there's no active occasion today, show nothing!
  if (!ramadanMode && !occasion) {
    return null;
  }

  const toggleWorship = (id: string) => {
    const next = { ...worship, [id]: !worship[id] };
    setWorship(next);
    try {
      localStorage.setItem(
        WORSHIP_STORAGE_KEY,
        JSON.stringify({ date: new Date().toISOString().slice(0, 10), tasks: next })
      );
    } catch {
      // ignore
    }
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  // Imsak = Fajr - 10 minutes, Iftar = Maghrib
  const imsakTime = new Date(schedule.fajr.getTime() - 10 * 60_000);
  const isBeforeMaghrib = now.getTime() < schedule.maghrib.getTime() && now.getTime() >= schedule.fajr.getTime();
  const nextFastLabel = isBeforeMaghrib ? 'الوقت المتبقي للإفطار (المغرب)' : 'موعد الإمساك القادم';
  const nextFastTarget = isBeforeMaghrib
    ? schedule.maghrib
    : now.getTime() < imsakTime.getTime()
      ? imsakTime
      : new Date(imsakTime.getTime() + 24 * 60 * 60 * 1000);

  const dayDua = RAMADAN_DAILY_DUAS[selectedDay - 1] ?? RAMADAN_DAILY_DUAS[0];
  const completedWorship = RAMADAN_WORSHIP_TASKS.filter((t) => worship[t.id]).length;

  return (
    <section className="space-y-4">
      {/* Occasion / Eid / Ramadan Greeting Banner */}
      {occasion && (
        <div
          className="relative overflow-hidden rounded-3xl p-5 sm:p-6 border shadow-lg"
          style={{
            background:
              'linear-gradient(135deg, rgba(184, 138, 68, 0.18) 0%, rgba(15, 76, 58, 0.14) 100%)',
            borderColor: 'var(--accent-gold)',
          }}
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full" style={{ backgroundColor: 'var(--accent-gold-soft)', color: 'var(--accent-gold)' }}>
                {occasion.isEid ? <PartyPopper className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                <span>{occasion.title}</span>
              </div>
              <h3 className="font-amiri text-2xl sm:text-3xl font-bold" style={{ color: 'var(--brand-primary)' }}>
                {occasion.greeting}
              </h3>
              <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
                {occasion.virtue}
              </p>
              {occasion.suggestedDhikr && (
                <p className="font-amiri text-base font-semibold pt-1" style={{ color: 'var(--accent-gold)' }}>
                  ✦ {occasion.suggestedDhikr}
                </p>
              )}
            </div>

            {ramadanMode && (
              <div
                className="p-4 rounded-2xl border min-w-[230px] text-center space-y-1"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="text-[11px] font-semibold flex items-center justify-center gap-1" style={{ color: 'var(--accent-gold)' }}>
                  <Clock className="w-3.5 h-3.5" />
                  <span>{nextFastLabel}</span>
                </div>
                <div className="text-2xl font-mono font-bold" dir="ltr" style={{ color: 'var(--brand-primary)' }}>
                  {formatCountdown(nextFastTarget, now)}
                </div>
                <div className="text-[11px] flex items-center justify-center gap-3 pt-1" style={{ color: 'var(--text-muted)' }}>
                  <span>الإمساك: {formatTimeArabic(imsakTime)}</span>
                  <span>•</span>
                  <span>الإفطار: {formatTimeArabic(schedule.maghrib)}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Full Ramadan & Eid Interactive Panel (shown when Ramadan Mode is ON or during Eid) */}
      {(ramadanMode || occasion?.isEid) && (
        <div className="mishkah-card p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-bold text-base sm:text-lg flex items-center gap-2" style={{ color: 'var(--brand-primary)' }}>
              <Sparkles className="w-5 h-5" style={{ color: 'var(--accent-gold)' }} />
              <span>واحة رمضان وتكبيرات الأعياد</span>
            </h3>

            <div
              className="inline-flex flex-wrap p-1 rounded-2xl border gap-1"
              style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
            >
              {[
                { id: 'dua', label: 'أدعية أيام رمضان (30)' },
                { id: 'eid', label: 'تكبيرات وتسبيحات الأعياد' },
                { id: 'worship', label: `عبادات يومك (${toArabicDigits(completedWorship)}/${toArabicDigits(RAMADAN_WORSHIP_TASKS.length)})` },
              ].map((t) => (
                <button
                  key={t.id}
                  onClick={() => setActiveSubTab(t.id as typeof activeSubTab)}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-all"
                  style={{
                    backgroundColor: activeSubTab === t.id ? 'var(--brand-primary)' : 'transparent',
                    color: activeSubTab === t.id ? '#fff' : 'var(--text-secondary)',
                  }}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* SUB-TAB 1: 30 Daily Duas of Ramadan */}
          {activeSubTab === 'dua' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setSelectedDay((d) => (d > 1 ? d - 1 : 30))}
                    className="p-2 rounded-xl border cursor-pointer"
                    style={{ borderColor: 'var(--border-subtle)' }}
                    title="اليوم السابق"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <select
                    aria-label="اختيار يوم رمضان"
                    value={selectedDay}
                    onChange={(e) => setSelectedDay(Number(e.target.value))}
                    className="px-3 py-1.5 rounded-xl border text-xs font-bold"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--brand-primary)',
                    }}
                  >
                    {RAMADAN_DAILY_DUAS.map((d) => (
                      <option key={d.day} value={d.day}>
                        اليوم {toArabicDigits(d.day)} — {d.title}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={() => setSelectedDay((d) => (d < 30 ? d + 1 : 1))}
                    className="p-2 rounded-xl border cursor-pointer"
                    style={{ borderColor: 'var(--border-subtle)' }}
                    title="اليوم التالي"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                </div>

                <button
                  onClick={() => handleCopy(`ramadan-${dayDua.day}`, `${dayDua.dua}\n(${dayDua.source})`)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer"
                  style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
                >
                  {copiedId === `ramadan-${dayDua.day}` ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span>نُسخ الدعاء</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>نسخ ومشاركة</span>
                    </>
                  )}
                </button>
              </div>

              <div
                className="p-5 sm:p-6 rounded-2xl text-center space-y-3 border"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <span className="text-xs font-bold" style={{ color: 'var(--accent-gold)' }}>
                  دعاء اليوم {toArabicDigits(dayDua.day)} من رمضان — {dayDua.title}
                </span>
                <p className="font-amiri text-2xl sm:text-3xl leading-[2.2] max-w-3xl mx-auto">
                  {dayDua.dua}
                </p>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  المصدر: {dayDua.source}
                </p>
              </div>
            </div>
          )}

          {/* SUB-TAB 2: Eid Takbirat & Seasonal Tasbihat */}
          {activeSubTab === 'eid' && (
            <div className="space-y-3">
              <div className="flex justify-end">
                <button
                  onClick={() => setEidCounts({})}
                  className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-1 rounded-xl border cursor-pointer"
                  style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>تصفير العدادات</span>
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {EID_TASBIHAT.map((item) => {
                  const done = eidCounts[item.id] ?? 0;
                  const completed = done >= item.count;
                  return (
                    <div
                      key={item.id}
                      onClick={() => {
                        if (!completed) {
                          setEidCounts((p) => ({ ...p, [item.id]: done + 1 }));
                        }
                      }}
                      className="p-4 rounded-2xl border flex flex-col justify-between gap-3 cursor-pointer select-none"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: completed ? 'var(--brand-primary)' : 'var(--border-subtle)',
                      }}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="font-bold text-sm" style={{ color: 'var(--brand-primary)' }}>
                            {item.title}
                          </h4>
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full" style={{ backgroundColor: 'var(--accent-gold-soft)', color: 'var(--accent-gold)' }}>
                            {item.occasion}
                          </span>
                        </div>
                        <p className="font-amiri text-xl leading-[2]">{item.text}</p>
                      </div>
                      <div className="flex items-center justify-between gap-3 pt-2 border-t text-[11px]" style={{ borderColor: 'var(--border-subtle)' }}>
                        <span className="min-w-0 flex-1 leading-relaxed" style={{ color: 'var(--text-muted)' }}>{item.source}</span>
                        <span
                          className="px-2.5 py-0.5 rounded-full font-bold text-white shrink-0 whitespace-nowrap"
                          style={{ backgroundColor: completed ? '#15803d' : 'var(--brand-primary)' }}
                        >
                          {toArabicDigits(done)} / {toArabicDigits(item.count)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* SUB-TAB 3: Ramadan Daily Worship Checklist */}
          {activeSubTab === 'worship' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {RAMADAN_WORSHIP_TASKS.map((task) => {
                const checked = Boolean(worship[task.id]);
                return (
                  <button
                    key={task.id}
                    onClick={() => toggleWorship(task.id)}
                    className="p-3.5 rounded-2xl border flex items-center gap-2.5 text-right text-xs font-bold cursor-pointer transition-all"
                    style={{
                      backgroundColor: checked ? 'var(--brand-soft)' : 'var(--bg-elevated)',
                      borderColor: checked ? 'var(--brand-primary)' : 'var(--border-subtle)',
                      color: checked ? 'var(--brand-primary)' : 'var(--text-primary)',
                    }}
                  >
                    {checked ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                    ) : (
                      <Circle className="w-4 h-4 shrink-0 opacity-50" />
                    )}
                    <span>{task.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
