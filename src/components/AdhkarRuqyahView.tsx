import React, { useState } from 'react';
import {
  Heart,
  Shield,
  BookHeart,
  RotateCcw,
  CheckCircle2,
  Copy,
  Check,
  Sparkles,
} from 'lucide-react';
import { ADHKAR_CATEGORIES, ADHKAR_DATA } from '../data/adhkar';
import { RUQYAH_DATA } from '../data/ruqyah';
import { DUA_CATEGORIES, DUAS_DATA } from '../data/duas';
import { toArabicDigits } from '../lib/arabic';
import type { Surah } from '../types';
import { RuqyahAudioPlayer } from './RuqyahAudioPlayer';

interface AdhkarRuqyahViewProps {
  surahs: Surah[];
  defaultReciterId: string;
  onStopMainAudio?: () => void;
  adhkarProgress: Record<string, number>;
  onUpdateAdhkarProgress: (next: Record<string, number>) => void;
  tasbih: { count: number; total: number };
  onUpdateTasbih: (count: number, total: number) => void;
}

const TASBIH_PHRASES = [
  'سُبْحَانَ اللَّهِ',
  'الْحَمْدُ لِلَّهِ',
  'اللَّهُ أَكْبَرُ',
  'لَا إِلَهَ إِلَّا اللَّهُ',
  'أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ',
  'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ',
  'اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ',
];

export const AdhkarRuqyahView: React.FC<AdhkarRuqyahViewProps> = ({
  surahs,
  defaultReciterId,
  onStopMainAudio,
  adhkarProgress,
  onUpdateAdhkarProgress,
  tasbih,
  onUpdateTasbih,
}) => {
  const [section, setSection] = useState<'adhkar' | 'ruqyah' | 'duas' | 'tasbih'>('adhkar');
  const [adhkarCat, setAdhkarCat] = useState<string>('morning');
  const [duaCat, setDuaCat] = useState<string>('all');
  const [ruqyahCounts, setRuqyahCounts] = useState<Record<string, number>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [tasbihPhraseIdx, setTasbihPhraseIdx] = useState(0);
  const [tasbihTarget, setTasbihTarget] = useState(33);

  const vibrateLight = () => {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(18);
    }
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  const filteredAdhkar = ADHKAR_DATA.filter((d) => d.category === adhkarCat);
  const filteredDuas =
    duaCat === 'all' ? DUAS_DATA : DUAS_DATA.filter((d) => d.category === duaCat);

  const handleDhikrTap = (id: string, max: number) => {
    const current = adhkarProgress[id] ?? 0;
    if (current >= max) return;
    vibrateLight();
    onUpdateAdhkarProgress({ ...adhkarProgress, [id]: current + 1 });
  };

  const handleTasbihTap = () => {
    vibrateLight();
    const nextCount = tasbih.count + 1;
    onUpdateTasbih(nextCount, tasbih.total + 1);
  };

  return (
    <div className="space-y-6">
      {/* Header & Section Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <Heart className="w-6 h-6" style={{ color: 'var(--brand-primary)' }} />
            <span>حصن المسلم، الرقية، والأدعية</span>
          </h2>
          <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
            أذكار وأوراد صحيحة موثّقة من الكتاب والسنة، مع مسبحة هادئة تعمل دون إنترنت.
          </p>
        </div>

        <div
          className="inline-flex flex-wrap p-1 rounded-2xl border gap-1"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          {[
            { id: 'adhkar', label: 'الأذكار والأوراد', icon: Heart },
            { id: 'ruqyah', label: 'الرقية الشرعية', icon: Shield },
            { id: 'duas', label: 'الأدعية الجامعة', icon: BookHeart },
            { id: 'tasbih', label: 'المسبحة', icon: Sparkles },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = section === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setSection(tab.id as typeof section)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--brand-primary)' : 'transparent',
                  color: active ? '#fff' : 'var(--text-secondary)',
                }}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* SECTION 1: ADHKAR */}
      {section === 'adhkar' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              {ADHKAR_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setAdhkarCat(cat.id)}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer transition-colors"
                  style={{
                    backgroundColor:
                      adhkarCat === cat.id ? 'var(--brand-soft)' : 'var(--bg-surface)',
                    borderColor:
                      adhkarCat === cat.id ? 'var(--brand-primary)' : 'var(--border-subtle)',
                    color:
                      adhkarCat === cat.id ? 'var(--brand-primary)' : 'var(--text-secondary)',
                  }}
                >
                  {cat.label}
                </button>
              ))}
            </div>
            <button
              onClick={() => onUpdateAdhkarProgress({})}
              className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-xl border cursor-pointer"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>تصفير عداد اليوم</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredAdhkar.map((item) => {
              const done = adhkarProgress[item.id] ?? 0;
              const completed = done >= item.count;
              const pct = Math.min(100, Math.round((done / item.count) * 100));

              return (
                <div
                  key={item.id}
                  onClick={() => handleDhikrTap(item.id, item.count)}
                  className="mishkah-card p-5 flex flex-col justify-between gap-4 cursor-pointer transition-all hover:scale-[1.005] select-none"
                  style={{
                    borderColor: completed ? 'var(--brand-primary)' : 'var(--border-subtle)',
                    opacity: completed ? 0.78 : 1,
                  }}
                >
                  <div className="space-y-3">
                    <p className="font-amiri text-xl leading-[2.1]">{item.text}</p>
                    <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                      <strong style={{ color: 'var(--accent-gold)' }}>الفضل: </strong>
                      {item.virtue}
                    </p>
                  </div>

                  <div className="space-y-2.5 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                    <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-elevated)' }}>
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${pct}%`, backgroundColor: 'var(--brand-primary)' }}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <span className="min-w-0 flex-1 leading-relaxed" style={{ color: 'var(--text-muted)' }}>{item.source}</span>
                      <div className="flex items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => handleCopy(item.id, item.text)}
                          className="p-1.5 rounded-lg cursor-pointer shrink-0"
                          style={{ color: 'var(--text-muted)' }}
                          title="نسخ الذكر"
                        >
                          {copiedId === item.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          onClick={() => handleDhikrTap(item.id, item.count)}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-bold text-white cursor-pointer shrink-0 whitespace-nowrap"
                          style={{
                            backgroundColor: completed ? '#15803d' : 'var(--brand-primary)',
                          }}
                        >
                          {completed && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                          <span>
                            {toArabicDigits(done)} / {toArabicDigits(item.count)}
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION 2: RUQYAH SHARI'AH */}
      {section === 'ruqyah' && (
        <div className="space-y-4">
          <RuqyahAudioPlayer
            surahs={surahs}
            defaultReciterId={defaultReciterId}
            onBeforePlay={onStopMainAudio}
          />

          <div className="mishkah-card p-4 text-xs leading-relaxed" style={{ backgroundColor: 'var(--accent-gold-soft)' }}>
            <strong>تنبيه مهم: </strong>
            الرقية الشرعية من القرآن الكريم والأدعية النبوية الصحيحة يُقرأ بها بيقين وتوكل على الله الشافي، مع الأخذ بالأسباب الطبية المشروعة.
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {RUQYAH_DATA.map((item) => {
              const done = ruqyahCounts[item.id] ?? 0;
              const completed = done >= item.count;
              return (
                <div
                  key={item.id}
                  onClick={() => {
                    if (!completed) {
                      vibrateLight();
                      setRuqyahCounts((p) => ({ ...p, [item.id]: done + 1 }));
                    }
                  }}
                  className="mishkah-card p-5 flex flex-col justify-between gap-4 cursor-pointer select-none"
                  style={{
                    borderColor: completed ? 'var(--brand-primary)' : 'var(--border-subtle)',
                  }}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-bold text-base" style={{ color: 'var(--brand-primary)' }}>
                        {item.title}
                      </h3>
                      <span
                        className="text-[11px] font-semibold px-2 py-0.5 rounded-full"
                        style={{
                          backgroundColor:
                            item.type === 'quran' ? 'var(--brand-soft)' : 'var(--accent-gold-soft)',
                          color:
                            item.type === 'quran' ? 'var(--brand-primary)' : 'var(--accent-gold)',
                        }}
                      >
                        {item.type === 'quran' ? 'من القرآن' : 'من السنة'}
                      </span>
                    </div>
                    <p
                      className={`${
                        item.type === 'quran' ? 'font-quran text-2xl leading-[2.3]' : 'font-amiri text-xl leading-[2]'
                      } whitespace-pre-line`}
                    >
                      {item.text}
                    </p>
                    {item.note && (
                      <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                        {item.note}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-3 border-t text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
                    <span className="min-w-0 flex-1 leading-relaxed" style={{ color: 'var(--text-muted)' }}>{item.source}</span>
                    <span
                      className="px-3 py-1 rounded-full font-bold text-white shrink-0 whitespace-nowrap"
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

      {/* SECTION 3: DUAS */}
      {section === 'duas' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {DUA_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setDuaCat(cat.id)}
                className="px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer"
                style={{
                  backgroundColor: duaCat === cat.id ? 'var(--brand-soft)' : 'var(--bg-surface)',
                  borderColor: duaCat === cat.id ? 'var(--brand-primary)' : 'var(--border-subtle)',
                  color: duaCat === cat.id ? 'var(--brand-primary)' : 'var(--text-secondary)',
                }}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredDuas.map((dua) => (
              <div key={dua.id} className="mishkah-card p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <h3 className="font-bold text-base" style={{ color: 'var(--brand-primary)' }}>
                    {dua.title}
                  </h3>
                  <p className="font-amiri text-xl leading-[2.1]">{dua.text}</p>
                </div>
                <div className="flex items-center justify-between pt-3 border-t text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
                  <span style={{ color: 'var(--text-muted)' }}>{dua.source}</span>
                  <button
                    onClick={() => handleCopy(dua.id, `${dua.text}\n— ${dua.source}`)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border cursor-pointer"
                    style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
                  >
                    {copiedId === dua.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span>نُسخ</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>نسخ</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SECTION 4: ELECTRONIC TASBIH */}
      {section === 'tasbih' && (
        <div className="mishkah-card mishkah-ornament-border p-8 max-w-xl mx-auto text-center space-y-6">
          <div className="space-y-2">
            <label className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
              اختر الذكر
            </label>
            <select
              value={tasbihPhraseIdx}
              onChange={(e) => {
                setTasbihPhraseIdx(Number(e.target.value));
                onUpdateTasbih(0, tasbih.total);
              }}
              className="w-full px-4 py-2.5 rounded-xl border text-center font-amiri text-xl font-bold"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              {TASBIH_PHRASES.map((p, idx) => (
                <option key={idx} value={idx}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-center gap-2">
            {[33, 100, 1000].map((target) => (
              <button
                key={target}
                onClick={() => setTasbihTarget(target)}
                className="px-3 py-1 rounded-full text-xs font-bold border cursor-pointer"
                style={{
                  backgroundColor: tasbihTarget === target ? 'var(--brand-primary)' : 'var(--bg-elevated)',
                  color: tasbihTarget === target ? '#fff' : 'var(--text-secondary)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                هدف: {toArabicDigits(target)}
              </button>
            ))}
          </div>

          {/* Big Tactile Counter Button */}
          <button
            onClick={handleTasbihTap}
            className="w-52 h-52 mx-auto rounded-full flex flex-col items-center justify-center shadow-2xl transition-transform active:scale-95 cursor-pointer border-8"
            style={{
              backgroundColor: 'var(--brand-primary)',
              borderColor: 'var(--accent-gold)',
              color: '#fff',
            }}
          >
            <span className="text-5xl font-bold font-mono">{toArabicDigits(tasbih.count)}</span>
            <span className="text-xs text-emerald-100 mt-2">
              من {toArabicDigits(tasbihTarget)} • اضغط للتسبيح
            </span>
          </button>

          <div className="flex items-center justify-between pt-4 border-t text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
            <span style={{ color: 'var(--text-secondary)' }}>
              إجمالي تسبيحاتك المحفوظة: <strong>{toArabicDigits(tasbih.total)}</strong>
            </span>
            <button
              onClick={() => onUpdateTasbih(0, tasbih.total)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border cursor-pointer"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>تصفير الجلسة</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
