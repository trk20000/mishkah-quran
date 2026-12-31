import React, { useMemo, useState } from 'react';
import {
  Search,
  BookOpen,
  ScrollText,
  MessageSquareQuote,
  Lightbulb,
  BarChart3,
  ArrowLeft,
  Sparkles,
  History,
  Play,
} from 'lucide-react';
import type { Ayah, QuranData, Surah } from '../types';
import { CONCEPTUAL_TOPICS, normalizeArabic, toArabicDigits } from '../lib/arabic';
import { PROPHET_STORIES, type ProphetStory } from '../data/prophetStories';
import { ASBAB_AL_NUZUL } from '../data/asbabAlNuzul';
import { AYAH_HADITHS } from '../data/ayahHadiths';
import { AYAH_LATAIF } from '../data/ayahLataif';

interface TadabburViewProps {
  quran: QuranData | null;
  onOpenSurah: (surahNumber: number, ayahNumberInSurah?: number) => void;
  onPlayFromAyah: (surah: Surah, ayahIndex: number) => void;
}

type StudioTab = 'search' | 'stories' | 'asbab' | 'hadiths' | 'lataif';

const SAMPLE_QUESTIONS = [
  'استخلص قصة سيدنا موسى من كل القرآن',
  'ما المواضع التي ذُكر فيها الصبر؟',
  'لماذا قُدِّم السمع على البصر؟',
  'سبب نزول تحويل القبلة',
  'أحاديث عن آية الكرسي',
  'الرزق',
];

function stripQuestionNoise(raw: string): string {
  return normalizeArabic(raw)
    .replace(
      /\b(ما|هي|المواضع|التي|الذي|ذكر|ذُكر|فيها|فيه|في|القران|الكريم|استخلص|قصه|سيدنا|من|كل|اشرحلي|اشرح|لي|لماذا|عن|سبب|نزول|احاديث|حديث)\b/g,
      ' '
    )
    .replace(/[؟?.,!]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export const TadabburView: React.FC<TadabburViewProps> = ({ quran, onOpenSurah, onPlayFromAyah }) => {
  const [tab, setTab] = useState<StudioTab>('search');
  const [query, setQuery] = useState('');
  const [selectedStoryId, setSelectedStoryId] = useState<string>('musa');
  const [filterText, setFilterText] = useState('');

  // Smart Analytical Search Engine (100% offline!)
  const analysis = useMemo(() => {
    const raw = query.trim();
    if (!quran || raw.length < 2) return null;

    const normRaw = normalizeArabic(raw);
    const cleanedCore = stripQuestionNoise(raw);

    // 1. Check if user is asking for a Prophet Story
    const matchedStory: ProphetStory | undefined = PROPHET_STORIES.find((st) =>
      st.searchAliases.some(
        (alias) => normRaw.includes(normalizeArabic(alias)) || cleanedCore.includes(normalizeArabic(alias))
      )
    );

    // 2. Check Lataif ("Why was this mentioned here?")
    const matchedLataif = AYAH_LATAIF.filter((l) => {
      const hay = normalizeArabic(`${l.question} ${l.answer} ${l.rhetoricalPoint} ${l.surahName}`);
      return (
        hay.includes(normRaw) ||
        (cleanedCore.length >= 2 && cleanedCore.split(' ').some((w) => w.length >= 3 && hay.includes(w)))
      );
    });

    // 3. Check Asbab al-Nuzul
    const matchedAsbab = ASBAB_AL_NUZUL.filter((s) => {
      const hay = normalizeArabic(`${s.title} ${s.reason} ${s.surahName}`);
      return (
        hay.includes(normRaw) ||
        (cleanedCore.length >= 2 && cleanedCore.split(' ').some((w) => w.length >= 3 && hay.includes(w)))
      );
    });

    // 4. Check Authentic Hadiths linked to ayahs
    const matchedHadiths = AYAH_HADITHS.filter((h) => {
      const hay = normalizeArabic(`${h.hadith} ${h.connection} ${h.surahName}`);
      return (
        hay.includes(normRaw) ||
        (cleanedCore.length >= 2 && cleanedCore.split(' ').some((w) => w.length >= 3 && hay.includes(w)))
      );
    });

    // 5. Full Quran Concordance & Distribution Analytics
    const searchKey = cleanedCore.length >= 2 ? cleanedCore : normRaw;
    const expandedTerms = [searchKey];
    for (const [topic, keywords] of Object.entries(CONCEPTUAL_TOPICS)) {
      if (
        normalizeArabic(topic).includes(searchKey) ||
        searchKey.includes(normalizeArabic(topic))
      ) {
        expandedTerms.push(...keywords.map(normalizeArabic));
      }
    }

    const matches: Array<{ surah: Surah; ayah: Ayah }> = [];
    const surahCounts = new Map<number, { surah: Surah; count: number }>();
    let meccanCount = 0;
    let medinanCount = 0;

    for (const surah of quran.surahs) {
      for (const ayah of surah.ayahs) {
        const normText = normalizeArabic(ayah.text);
        if (expandedTerms.some((t) => t.length >= 2 && normText.includes(t))) {
          matches.push({ surah, ayah });
          if (surah.revelationType === 'Meccan') meccanCount++;
          else medinanCount++;

          const prev = surahCounts.get(surah.number);
          surahCounts.set(surah.number, { surah, count: (prev?.count ?? 0) + 1 });
        }
      }
    }

    const topSurahs = Array.from(surahCounts.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    return {
      searchKey,
      matchedStory,
      matchedLataif,
      matchedAsbab,
      matchedHadiths,
      matches,
      totalMatches: matches.length,
      surahsCount: surahCounts.size,
      meccanCount,
      medinanCount,
      topSurahs,
    };
  }, [quran, query]);

  const activeStory =
    PROPHET_STORIES.find((s) => s.id === selectedStoryId) ?? PROPHET_STORIES[0];

  const normFilter = normalizeArabic(filterText);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <Sparkles className="w-6 h-6" style={{ color: 'var(--accent-gold)' }} />
            <span>موسوعة التدبر والبحث التحليلي</span>
          </h2>
          <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
            بحث تحليلي وإحصائي، استخلاص قصص الأنبياء مرتبة زمنياً، أسباب النزول، الأحاديث الصحيحة، ولطائف «لماذا ذُكر هذا هنا؟» — 100% دون إنترنت.
          </p>
        </div>

        <div
          className="inline-flex flex-wrap p-1 rounded-2xl border gap-1"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          {[
            { id: 'search', label: 'البحث التحليلي', icon: Search },
            { id: 'stories', label: 'قصص الأنبياء', icon: ScrollText },
            { id: 'asbab', label: 'أسباب النزول', icon: History },
            { id: 'hadiths', label: 'السنة والآيات', icon: MessageSquareQuote },
            { id: 'lataif', label: 'لماذا هنا؟', icon: Lightbulb },
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id as StudioTab)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--brand-primary)' : 'transparent',
                  color: active ? '#fff' : 'var(--text-secondary)',
                }}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: ANALYTICAL SEARCH & Q&A */}
      {tab === 'search' && (
        <div className="space-y-5">
          <div className="mishkah-card p-5 space-y-4">
            <div className="relative">
              <Search
                className="w-5 h-5 absolute right-4 top-1/2 -translate-y-1/2"
                style={{ color: 'var(--text-muted)' }}
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="اسأل أو ابحث: مثل «استخلص قصة سيدنا موسى» أو «ما المواضع التي ذكر فيها الصبر؟» أو «لماذا قدم السمع على البصر؟»..."
                className="w-full pr-12 pl-4 py-3.5 rounded-2xl border text-sm font-medium"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                جرّب أسئلة متقدمة:
              </span>
              {SAMPLE_QUESTIONS.map((q) => (
                <button
                  key={q}
                  onClick={() => setQuery(q)}
                  className="px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-colors"
                  style={{
                    backgroundColor: 'var(--brand-soft)',
                    color: 'var(--brand-primary)',
                  }}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          {analysis && (
            <div className="space-y-5">
              {/* Matched Story Callout */}
              {analysis.matchedStory && (
                <div className="mishkah-card mishkah-ornament-border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <span className="text-xs font-bold" style={{ color: 'var(--accent-gold)' }}>
                      مستخلص القصة القرآنية الكاملة
                    </span>
                    <h3 className="text-lg font-bold" style={{ color: 'var(--brand-primary)' }}>
                      {analysis.matchedStory.title}
                    </h3>
                    <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                      {analysis.matchedStory.overview} ({toArabicDigits(analysis.matchedStory.stages.length)} مراحل مرتبة زمنياً عبر السور)
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      setSelectedStoryId(analysis.matchedStory!.id);
                      setTab('stories');
                    }}
                    className="px-4 py-2.5 rounded-xl text-xs font-bold text-white shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
                    style={{ backgroundColor: 'var(--brand-primary)' }}
                  >
                    <span>عرض القصة المستخلصة كاملة</span>
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Matched Lataif ("Why here?") */}
              {analysis.matchedLataif.length > 0 && (
                <div className="space-y-3">
                  <h3 className="font-bold text-sm flex items-center gap-2" style={{ color: 'var(--brand-primary)' }}>
                    <Lightbulb className="w-4 h-4" />
                    <span>إجابات «لماذا ذُكر هذا هنا؟» والتناسب القرآني</span>
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {analysis.matchedLataif.map((item) => (
                      <div key={item.id} className="mishkah-card p-4 space-y-2">
                        <div className="font-bold text-sm" style={{ color: 'var(--brand-primary)' }}>
                          {item.question}
                        </div>
                        <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                          {item.answer}
                        </p>
                        <div className="flex items-center justify-between pt-2 text-[11px]">
                          <span style={{ color: 'var(--accent-gold)' }}>{item.rhetoricalPoint}</span>
                          <button
                            onClick={() => onOpenSurah(item.surahNumber, item.ayahNumberInSurah)}
                            className="font-bold cursor-pointer hover:underline"
                            style={{ color: 'var(--brand-primary)' }}
                          >
                            {item.surahName}: {toArabicDigits(item.ayahNumberInSurah)} ←
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Matched Asbab & Hadiths */}
              {(analysis.matchedAsbab.length > 0 || analysis.matchedHadiths.length > 0) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {analysis.matchedAsbab.slice(0, 4).map((s) => (
                    <div key={s.id} className="mishkah-card p-4 space-y-2 border-r-4" style={{ borderRightColor: 'var(--accent-gold)' }}>
                      <span className="text-[11px] font-bold" style={{ color: 'var(--accent-gold)' }}>
                        سبب النزول • سورة {s.surahName} ({toArabicDigits(s.ayahNumberInSurah)})
                      </span>
                      <h4 className="font-bold text-sm">{s.title}</h4>
                      <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{s.reason}</p>
                      <div className="flex items-center justify-between text-[11px] pt-1">
                        <span style={{ color: 'var(--text-muted)' }}>{s.source}</span>
                        <button
                          onClick={() => onOpenSurah(s.surahNumber, s.ayahNumberInSurah)}
                          className="font-bold cursor-pointer"
                          style={{ color: 'var(--brand-primary)' }}
                        >
                          الآية ←
                        </button>
                      </div>
                    </div>
                  ))}
                  {analysis.matchedHadiths.slice(0, 4).map((h) => (
                    <div key={h.id} className="mishkah-card p-4 space-y-2 border-r-4" style={{ borderRightColor: 'var(--brand-primary)' }}>
                      <span className="text-[11px] font-bold" style={{ color: 'var(--brand-primary)' }}>
                        من السنة الصحيحة • سورة {h.surahName} ({toArabicDigits(h.ayahNumberInSurah)})
                      </span>
                      <p className="text-xs leading-relaxed font-medium">{h.hadith}</p>
                      <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>{h.connection}</p>
                      <div className="flex items-center justify-between text-[11px] pt-1">
                        <span style={{ color: 'var(--text-muted)' }}>{h.source}</span>
                        <button
                          onClick={() => onOpenSurah(h.surahNumber, h.ayahNumberInSurah)}
                          className="font-bold cursor-pointer"
                          style={{ color: 'var(--brand-primary)' }}
                        >
                          الآية ←
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Concordance Distribution Analytics */}
              {analysis.totalMatches > 0 && (
                <div className="mishkah-card p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-bold text-sm flex items-center gap-2">
                      <BarChart3 className="w-4 h-4" style={{ color: 'var(--brand-primary)' }} />
                      <span>إحصائية وتوزيع المواضع في القرآن لـ «{analysis.searchKey}»</span>
                    </h3>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="px-2.5 py-1 rounded-full font-bold" style={{ backgroundColor: 'var(--brand-soft)', color: 'var(--brand-primary)' }}>
                        {toArabicDigits(analysis.totalMatches)} آية
                      </span>
                      <span className="px-2.5 py-1 rounded-full font-bold" style={{ backgroundColor: 'var(--accent-gold-soft)', color: 'var(--accent-gold)' }}>
                        في {toArabicDigits(analysis.surahsCount)} سورة
                      </span>
                      <span className="px-2.5 py-1 rounded-full" style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}>
                        مكي: {toArabicDigits(analysis.meccanCount)} • مدني: {toArabicDigits(analysis.medinanCount)}
                      </span>
                    </div>
                  </div>

                  {/* Top Surahs Distribution Bars */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {analysis.topSurahs.map(({ surah, count }) => (
                      <div
                        key={surah.number}
                        className="p-2.5 rounded-xl border text-xs"
                        style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                      >
                        <div className="flex items-center justify-between font-bold mb-1">
                          <span>{surah.name}</span>
                          <span style={{ color: 'var(--brand-primary)' }}>{toArabicDigits(count)}</span>
                        </div>
                        <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--border-subtle)' }}>
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.max(12, Math.round((count / analysis.topSurahs[0].count) * 100))}%`,
                              backgroundColor: 'var(--brand-primary)',
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Matching Ayahs List */}
                  <div className="space-y-2 max-h-[420px] overflow-y-auto pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                    {analysis.matches.slice(0, 40).map(({ surah, ayah }) => (
                      <div
                        key={ayah.number}
                        className="w-full text-right p-3.5 rounded-xl border transition-colors space-y-2"
                        style={{
                          backgroundColor: 'var(--bg-elevated)',
                          borderColor: 'var(--border-subtle)',
                        }}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-bold" style={{ color: 'var(--brand-primary)' }}>
                            {surah.name} — الآية {toArabicDigits(ayah.numberInSurah)} ({surah.revelationType === 'Meccan' ? 'مكية' : 'مدنية'} • الجزء {toArabicDigits(ayah.juz)})
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => onPlayFromAyah(surah, ayah.numberInSurah - 1)}
                              className="px-2.5 py-1 rounded-lg text-[11px] font-bold text-white inline-flex items-center gap-1 cursor-pointer"
                              style={{ backgroundColor: 'var(--brand-primary)' }}
                            >
                              <Play className="w-3 h-3" />
                              <span>ابدأ الاستماع منها</span>
                            </button>
                            <button
                              onClick={() => onOpenSurah(surah.number, ayah.numberInSurah)}
                              className="px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer"
                              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
                            >
                              في المصحف
                            </button>
                          </div>
                        </div>
                        <p className="font-quran text-xl leading-[2.2]">{ayah.text}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: CHRONOLOGICAL PROPHET STORIES EXTRACTOR */}
      {tab === 'stories' && (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2">
            {PROPHET_STORIES.map((st) => (
              <button
                key={st.id}
                onClick={() => setSelectedStoryId(st.id)}
                className="px-4 py-2 rounded-xl text-xs font-bold border cursor-pointer transition-all"
                style={{
                  backgroundColor:
                    selectedStoryId === st.id ? 'var(--brand-primary)' : 'var(--bg-surface)',
                  color: selectedStoryId === st.id ? '#fff' : 'var(--text-primary)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                {st.prophetName}
              </button>
            ))}
          </div>

          <div className="mishkah-card mishkah-ornament-border p-6 space-y-4">
            <h3 className="text-xl font-bold" style={{ color: 'var(--brand-primary)' }}>
              {activeStory.title}
            </h3>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {activeStory.overview}
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              {activeStory.keyLessons.map((lesson, i) => (
                <span
                  key={i}
                  className="text-xs px-3 py-1.5 rounded-xl"
                  style={{ backgroundColor: 'var(--accent-gold-soft)', color: 'var(--text-primary)' }}
                >
                  ✦ {lesson}
                </span>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            {activeStory.stages.map((stage, idx) => {
              const surah = quran?.surahs.find((s) => s.number === stage.surahNumber);
              const ayahs =
                surah?.ayahs.filter(
                  (a) => a.numberInSurah >= stage.fromAyah && a.numberInSurah <= stage.toAyah
                ) ?? [];

              return (
                <div key={idx} className="mishkah-card p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="font-bold text-base" style={{ color: 'var(--brand-primary)' }}>
                        {stage.stageTitle}
                      </h4>
                      <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                        {stage.summary}
                      </p>
                    </div>
                    <button
                      onClick={() => onOpenSurah(stage.surahNumber, stage.fromAyah)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer"
                      style={{
                        backgroundColor: 'var(--brand-soft)',
                        borderColor: 'var(--brand-primary)',
                        color: 'var(--brand-primary)',
                      }}
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>
                        سورة {stage.surahName} ({toArabicDigits(stage.fromAyah)}–{toArabicDigits(stage.toAyah)})
                      </span>
                    </button>
                  </div>

                  {ayahs.length > 0 && (
                    <div
                      className="p-4 rounded-2xl font-quran text-xl sm:text-2xl leading-[2.4]"
                      style={{ backgroundColor: 'var(--bg-elevated)' }}
                    >
                      {ayahs.map((a) => (
                        <span key={a.number}>
                          {a.text.replace(/^\uFEFF/, '')}{' '}
                          <span className="text-sm mx-1" style={{ color: 'var(--accent-gold)' }}>
                            ﴿{toArabicDigits(a.numberInSurah)}﴾
                          </span>{' '}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: ASBAB AL-NUZUL */}
      {tab === 'asbab' && (
        <div className="space-y-4">
          <input
            type="text"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="ابحث في أسباب النزول (باسم السورة أو الموضوع مثل: القبلة، التيمم، الكوثر، الضحى)..."
            className="w-full px-4 py-2.5 rounded-xl border text-sm"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {ASBAB_AL_NUZUL.filter(
              (s) =>
                !normFilter ||
                normalizeArabic(`${s.title} ${s.reason} ${s.surahName}`).includes(normFilter)
            ).map((item) => (
              <div key={item.id} className="mishkah-card p-5 flex flex-col justify-between gap-3">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold px-2.5 py-0.5 rounded-full" style={{ backgroundColor: 'var(--accent-gold-soft)', color: 'var(--accent-gold)' }}>
                      سورة {item.surahName} — الآية {toArabicDigits(item.ayahNumberInSurah)}
                    </span>
                  </div>
                  <h3 className="font-bold text-base" style={{ color: 'var(--brand-primary)' }}>
                    {item.title}
                  </h3>
                  <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    {item.reason}
                  </p>
                </div>
                <div className="flex items-center justify-between pt-3 border-t text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
                  <span style={{ color: 'var(--text-muted)' }}>{item.source}</span>
                  <button
                    onClick={() => onOpenSurah(item.surahNumber, item.ayahNumberInSurah)}
                    className="font-bold cursor-pointer hover:underline"
                    style={{ color: 'var(--brand-primary)' }}
                  >
                    اقرأ الآية ←
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: AUTHENTIC HADITHS LINKED TO AYAHS */}
      {tab === 'hadiths' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {AYAH_HADITHS.map((item) => (
            <div key={item.id} className="mishkah-card p-5 flex flex-col justify-between gap-3">
              <div className="space-y-2.5">
                <span className="inline-block text-xs font-bold px-2.5 py-0.5 rounded-full" style={{ backgroundColor: 'var(--brand-soft)', color: 'var(--brand-primary)' }}>
                  سورة {item.surahName} — الآية {toArabicDigits(item.ayahNumberInSurah)}
                </span>
                <p className="font-amiri text-xl leading-[2]">{item.hadith}</p>
                <p className="text-xs p-3 rounded-xl" style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}>
                  <strong>وجه الارتباط بالآية: </strong>
                  {item.connection}
                </p>
              </div>
              <div className="flex items-center justify-between pt-3 border-t text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
                <span style={{ color: 'var(--text-muted)' }}>
                  عن {item.narrator} • {item.source}
                </span>
                <button
                  onClick={() => onOpenSurah(item.surahNumber, item.ayahNumberInSurah)}
                  className="font-bold cursor-pointer hover:underline"
                  style={{ color: 'var(--brand-primary)' }}
                >
                  افتح الآية ←
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 5: LATAIF ("WHY WAS THIS MENTIONED HERE?") */}
      {tab === 'lataif' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {AYAH_LATAIF.map((item) => (
            <div key={item.id} className="mishkah-card p-5 flex flex-col justify-between gap-3">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold px-2.5 py-0.5 rounded-full" style={{ backgroundColor: 'var(--accent-gold-soft)', color: 'var(--accent-gold)' }}>
                    سورة {item.surahName} — الآية {toArabicDigits(item.ayahNumberInSurah)}
                  </span>
                  <Lightbulb className="w-4 h-4" style={{ color: 'var(--accent-gold)' }} />
                </div>
                <h3 className="font-bold text-base leading-snug" style={{ color: 'var(--brand-primary)' }}>
                  {item.question}
                </h3>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {item.answer}
                </p>
              </div>
              <div className="flex items-center justify-between pt-3 border-t text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
                <span className="font-medium" style={{ color: 'var(--accent-gold)' }}>
                  {item.rhetoricalPoint}
                </span>
                <button
                  onClick={() => onOpenSurah(item.surahNumber, item.ayahNumberInSurah)}
                  className="font-bold cursor-pointer hover:underline"
                  style={{ color: 'var(--brand-primary)' }}
                >
                  تأمل الآية ←
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
