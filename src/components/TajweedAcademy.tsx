import React, { useRef, useState } from 'react';
import {
  GraduationCap,
  Volume2,
  Square,
  CheckCircle2,
  BookOpen,
  Award,
  Sparkles,
  HelpCircle,
} from 'lucide-react';
import { TAJWEED_LESSONS, type TajweedExample } from '../data/tajweedLessons';
import { RECITERS, getAyahAudioUrl } from '../data/reciters';
import { toArabicDigits } from '../lib/arabic';

const COMPLETED_KEY = 'mishkah_tajweed_completed';

function loadCompleted(): string[] {
  try {
    return JSON.parse(localStorage.getItem(COMPLETED_KEY) || '[]');
  } catch {
    return [];
  }
}

interface TajweedAcademyProps {
  onOpenSurah: (surahNumber: number, ayahNumberInSurah?: number) => void;
}

export const TajweedAcademy: React.FC<TajweedAcademyProps> = ({ onOpenSurah }) => {
  const [selectedId, setSelectedId] = useState<string>(TAJWEED_LESSONS[0].id);
  const [completedIds, setCompletedIds] = useState<string[]>(() => loadCompleted());
  const [playingKey, setPlayingKey] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Use Sheikh Al-Husary (educational gold standard for Tajweed!)
  const husary = RECITERS.find((r) => r.id === 'ar.husary') ?? RECITERS[0];
  const activeLesson =
    TAJWEED_LESSONS.find((l) => l.id === selectedId) ?? TAJWEED_LESSONS[0];

  const markCompleted = (id: string) => {
    if (completedIds.includes(id)) return;
    const next = [...completedIds, id];
    setCompletedIds(next);
    try {
      localStorage.setItem(COMPLETED_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handlePlayExample = async (ex: TajweedExample) => {
    const key = `${ex.surahNumber}:${ex.ayahNumberInSurah}`;
    const audio = audioRef.current;
    if (!audio) return;

    if (playingKey === key) {
      audio.pause();
      setPlayingKey(null);
      return;
    }

    const url = getAyahAudioUrl(husary, ex.globalAyah, ex.surahNumber, ex.ayahNumberInSurah, false);
    audio.src = url;
    try {
      setPlayingKey(key);
      await audio.play();
    } catch {
      const fallback = getAyahAudioUrl(husary, ex.globalAyah, ex.surahNumber, ex.ayahNumberInSurah, true);
      audio.src = fallback;
      try {
        await audio.play();
      } catch {
        setPlayingKey(null);
      }
    }
  };

  const masteryPct = Math.round((completedIds.length / TAJWEED_LESSONS.length) * 100);

  return (
    <div className="space-y-6">
      <audio ref={audioRef} onEnded={() => setPlayingKey(null)} preload="none" />

      {/* Progress Header Banner */}
      <div className="mishkah-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div
            className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: 'var(--brand-soft)', color: 'var(--brand-primary)' }}
          >
            <GraduationCap className="w-6 h-6" />
          </div>
          <div>
            <h3 className="font-bold text-lg">أكاديمية تعليم أحكام التلاوة والتجويد</h3>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              منهج متدرج في 5 مستويات مع أمثلة قرآنية مسموعة بصوت الشيخ الحصري واختبارات تطبيقية.
            </p>
          </div>
        </div>

        <div className="min-w-[180px] space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="flex items-center gap-1" style={{ color: 'var(--accent-gold)' }}>
              <Award className="w-4 h-4" />
              تقدمك في المنهج
            </span>
            <span style={{ color: 'var(--brand-primary)' }}>
              {toArabicDigits(completedIds.length)} / {toArabicDigits(TAJWEED_LESSONS.length)} ({toArabicDigits(masteryPct)}%)
            </span>
          </div>
          <div className="w-full h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-elevated)' }}>
            <div
              className="h-full rounded-full transition-all"
              style={{ width: `${masteryPct}%`, backgroundColor: 'var(--brand-primary)' }}
            />
          </div>
        </div>
      </div>

      {/* Main Split: Lessons List + Active Lesson Detail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Curriculum Sidebar */}
        <aside className="lg:col-span-4 mishkah-card p-3 space-y-1.5">
          {TAJWEED_LESSONS.map((lesson, idx) => {
            const active = lesson.id === activeLesson.id;
            const done = completedIds.includes(lesson.id);
            return (
              <button
                key={lesson.id}
                onClick={() => setSelectedId(lesson.id)}
                className="w-full text-right p-3 rounded-xl transition-all cursor-pointer flex items-start justify-between gap-2"
                style={{
                  backgroundColor: active ? 'var(--brand-primary)' : 'transparent',
                  color: active ? '#fff' : 'var(--text-primary)',
                }}
              >
                <div className="space-y-0.5">
                  <div
                    className="text-[10px] font-semibold"
                    style={{ color: active ? 'rgba(255,255,255,0.75)' : 'var(--accent-gold)' }}
                  >
                    {lesson.levelLabel}
                  </div>
                  <div className="text-sm font-bold leading-snug">
                    {toArabicDigits(idx + 1)}. {lesson.title}
                  </div>
                </div>
                {done && (
                  <CheckCircle2
                    className="w-4 h-4 shrink-0 mt-1"
                    style={{ color: active ? '#fde68a' : '#15803d' }}
                  />
                )}
              </button>
            );
          })}
        </aside>

        {/* Active Lesson Content */}
        <section className="lg:col-span-8 space-y-5">
          <div className="mishkah-card mishkah-ornament-border p-6 space-y-5">
            <div className="space-y-2 pb-4 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className="text-xs font-bold px-3 py-1 rounded-full"
                  style={{ backgroundColor: 'var(--accent-gold-soft)', color: 'var(--accent-gold)' }}
                >
                  {activeLesson.levelLabel}
                </span>
                {activeLesson.durationHint && (
                  <span
                    className="text-xs font-bold px-3 py-1 rounded-full"
                    style={{ backgroundColor: 'var(--brand-soft)', color: 'var(--brand-primary)' }}
                  >
                    الزمن: {activeLesson.durationHint}
                  </span>
                )}
              </div>
              <h2 className="font-amiri text-3xl font-bold" style={{ color: 'var(--brand-primary)' }}>
                {activeLesson.title}
              </h2>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                {activeLesson.summary}
              </p>
              {activeLesson.letters && (
                <div
                  className="p-3 rounded-xl text-sm font-bold"
                  style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--brand-primary)' }}
                >
                  {activeLesson.letters}
                </div>
              )}
            </div>

            {/* Key Rules */}
            <div className="space-y-2">
              <h4 className="font-bold text-sm flex items-center gap-1.5">
                <Sparkles className="w-4 h-4" style={{ color: 'var(--accent-gold)' }} />
                <span>الضوابط والقواعد الأساسية:</span>
              </h4>
              <ul className="space-y-2">
                {activeLesson.rules.map((r, i) => (
                  <li
                    key={i}
                    className="text-sm leading-relaxed p-3 rounded-xl"
                    style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-primary)' }}
                  >
                    • {r}
                  </li>
                ))}
              </ul>
            </div>

            {/* Practical Pronunciation Guide */}
            <div
              className="p-4 rounded-2xl border-r-4 text-sm leading-relaxed"
              style={{
                backgroundColor: 'var(--brand-soft)',
                borderRightColor: 'var(--brand-primary)',
              }}
            >
              <strong className="block text-xs mb-1" style={{ color: 'var(--brand-primary)' }}>
                التطبيق العملي وكيفية النطق السليم:
              </strong>
              {activeLesson.howToPronounce}
            </div>

            {/* Interactive Audio Quranic Examples */}
            <div className="space-y-3">
              <h4 className="font-bold text-sm">أمثلة قرآنية مسموعة (بصوت الشيخ الحصري):</h4>
              <div className="space-y-3">
                {activeLesson.examples.map((ex) => {
                  const key = `${ex.surahNumber}:${ex.ayahNumberInSurah}`;
                  const isPlaying = playingKey === key;
                  return (
                    <div
                      key={key}
                      className="p-4 rounded-2xl border space-y-2.5"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: isPlaying ? 'var(--brand-primary)' : 'var(--border-subtle)',
                      }}
                    >
                      <p className="font-quran text-2xl leading-[2.2]">﴿ {ex.phrase} ﴾</p>
                      <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                        {ex.explanation}
                      </p>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <span className="text-xs font-bold" style={{ color: 'var(--text-muted)' }}>
                          سورة {ex.surahName} — الآية {toArabicDigits(ex.ayahNumberInSurah)}
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handlePlayExample(ex)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-white cursor-pointer"
                            style={{ backgroundColor: isPlaying ? '#dc2626' : 'var(--brand-primary)' }}
                          >
                            {isPlaying ? <Square className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                            <span>{isPlaying ? 'إيقاف' : 'استمع للتطبيق'}</span>
                          </button>
                          <button
                            onClick={() => onOpenSurah(ex.surahNumber, ex.ayahNumberInSurah)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer"
                            style={{
                              borderColor: 'var(--border-subtle)',
                              backgroundColor: 'var(--bg-elevated)',
                              color: 'var(--text-primary)',
                            }}
                          >
                            <BookOpen className="w-3.5 h-3.5" />
                            <span>في المصحف</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Interactive Quiz */}
            <div className="space-y-3 pt-4 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
              <h4 className="font-bold text-sm flex items-center gap-1.5">
                <HelpCircle className="w-4 h-4" style={{ color: 'var(--brand-primary)' }} />
                <span>اختبر فهمك للدرس:</span>
              </h4>

              {activeLesson.quiz.map((q) => {
                const picked = answers[q.id];
                const answered = picked !== undefined;
                const isCorrect = picked === q.correctIndex;

                return (
                  <div
                    key={q.id}
                    className="p-4 rounded-2xl space-y-3"
                    style={{ backgroundColor: 'var(--bg-elevated)' }}
                  >
                    <p className="font-bold text-sm">{q.question}</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {q.options.map((opt, idx) => {
                        let bg = 'var(--bg-surface)';
                        let border = 'var(--border-subtle)';
                        let color = 'var(--text-primary)';
                        if (answered) {
                          if (idx === q.correctIndex) {
                            bg = 'rgba(21, 128, 61, 0.14)';
                            border = '#15803d';
                            color = '#15803d';
                          } else if (idx === picked) {
                            bg = 'rgba(220, 38, 38, 0.12)';
                            border = '#dc2626';
                            color = '#dc2626';
                          }
                        }
                        return (
                          <button
                            key={idx}
                            onClick={() => {
                              setAnswers((prev) => ({ ...prev, [q.id]: idx }));
                              if (idx === q.correctIndex) {
                                markCompleted(activeLesson.id);
                              }
                            }}
                            className="p-3 rounded-xl border text-right text-xs font-bold cursor-pointer transition-all"
                            style={{ backgroundColor: bg, borderColor: border, color }}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    {answered && (
                      <div
                        className="text-xs leading-relaxed p-3 rounded-xl font-medium"
                        style={{
                          backgroundColor: isCorrect
                            ? 'rgba(21, 128, 61, 0.12)'
                            : 'rgba(217, 119, 6, 0.14)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        <strong>{isCorrect ? 'أحسنت! إجابة صحيحة — ' : 'توضيح: '}</strong>
                        {q.explanation}
                      </div>
                    )}
                  </div>
                );
              })}

              <div className="flex justify-end pt-1">
                <button
                  onClick={() => markCompleted(activeLesson.id)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer"
                  style={{
                    backgroundColor: completedIds.includes(activeLesson.id)
                      ? '#15803d'
                      : 'var(--brand-primary)',
                  }}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {completedIds.includes(activeLesson.id)
                      ? 'تم إتمام هذا الدرس'
                      : 'تحديد الدرس كمكتمل'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
