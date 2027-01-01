import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  Square,
  SkipForward,
  SkipBack,
  Headphones,
  ListMusic,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';
import type { Surah } from '../types';
import { RECITERS, getAyahAudioUrl } from '../data/reciters';
import {
  buildRuqyahQueue,
  getActiveRuqyahSections,
  type RuqyahMode,
  type RuqyahTrackItem,
} from '../data/ruqyahPlaylist';
import { getCachedAyahAudioUrl } from '../lib/audioCache';
import { toArabicDigits } from '../lib/arabic';
import {
  listenNativeQuranMediaCommands,
  updateNativeQuranNotification,
  stopNativeQuranService,
} from '../lib/nativeAndroid';

interface RuqyahAudioPlayerProps {
  surahs: Surah[];
  defaultReciterId: string;
  onBeforePlay?: () => void;
}

export const RuqyahAudioPlayer: React.FC<RuqyahAudioPlayerProps> = ({
  surahs,
  defaultReciterId,
  onBeforePlay,
}) => {
  const [reciterId, setReciterId] = useState(defaultReciterId || RECITERS[0].id);
  const [mode, setMode] = useState<RuqyahMode>('full');
  const [currentIdx, setCurrentIdx] = useState<number>(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [completedAll, setCompletedAll] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [showList, setShowList] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const preloadRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const preloadObjUrlRef = useRef<string | null>(null);
  const preloadKeyRef = useRef<string>('');
  const playReqIdRef = useRef(0);
  const isPlayingRef = useRef(false);
  const currentIdxRef = useRef(-1);

  const reciter = useMemo(
    () => RECITERS.find((r) => r.id === reciterId) ?? RECITERS[0],
    [reciterId]
  );

  const queue = useMemo(() => buildRuqyahQueue(surahs, mode), [surahs, mode]);
  const activeSections = useMemo(() => getActiveRuqyahSections(mode), [mode]);

  const queueRef = useRef<RuqyahTrackItem[]>(queue);
  const reciterRef = useRef(reciter);

  useEffect(() => {
    queueRef.current = queue;
  }, [queue]);

  useEffect(() => {
    reciterRef.current = reciter;
  }, [reciter]);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    currentIdxRef.current = currentIdx;
  }, [currentIdx]);

  const revokeUrl = (ref: React.MutableRefObject<string | null>) => {
    if (ref.current) {
      URL.revokeObjectURL(ref.current);
      ref.current = null;
    }
  };

  const preloadNextTrack = useCallback(async (nextIndex: number) => {
    const q = queueRef.current;
    const item = q[nextIndex];
    if (!item) return;

    const r = reciterRef.current;
    const key = `${r.id}:${item.globalAyahNumber}`;
    if (preloadKeyRef.current === key) return;
    preloadKeyRef.current = key;

    if (!preloadRef.current) {
      preloadRef.current = new Audio();
      preloadRef.current.preload = 'auto';
    }

    revokeUrl(preloadObjUrlRef);
    const cached = await getCachedAyahAudioUrl(r.id, item.globalAyahNumber);
    if (preloadKeyRef.current !== key) {
      if (cached) URL.revokeObjectURL(cached);
      return;
    }
    if (cached) {
      preloadObjUrlRef.current = cached;
      preloadRef.current.src = cached;
    } else {
      preloadRef.current.src = getAyahAudioUrl(
        r,
        item.globalAyahNumber,
        item.surahNumber,
        item.ayahNumberInSurah,
        false
      );
    }
    try {
      preloadRef.current.load();
    } catch {
      // ignore
    }
  }, []);

  const updateSystemMedia = useCallback((item: RuqyahTrackItem | null, playing: boolean) => {
    const r = reciterRef.current;
    if (!item) {
      stopNativeQuranService().catch(() => {});
      if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
        try {
          navigator.mediaSession.playbackState = 'none';
        } catch {
          // ignore
        }
      }
      return;
    }

    const title = `الرقية الشرعية — ${item.sectionTitle}`;
    const subtitle =
      item.repeatTotal > 1
        ? `${r.name} • تكرار ${toArabicDigits(item.repeatIndex)}/${toArabicDigits(item.repeatTotal)}`
        : `${r.name} • الآية ${toArabicDigits(item.ayahNumberInSurah)}`;

    updateNativeQuranNotification(title, subtitle, playing).catch(() => {});

    if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
      try {
        navigator.mediaSession.metadata = new MediaMetadata({
          title,
          artist: subtitle,
          album: 'مِشكاة — الرقية الشرعية بالقرآن الكريم',
        });
        navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
      } catch {
        // ignore
      }
    }
  }, []);

  const playAtIndex = useCallback(
    async (index: number, useFallback = false) => {
      const q = queueRef.current;
      if (index < 0 || index >= q.length) {
        setIsPlaying(false);
        setIsLoading(false);
        setCompletedAll(index >= q.length && q.length > 0);
        setCurrentIdx(-1);
        updateSystemMedia(null, false);
        return;
      }

      if (!useFallback) {
        onBeforePlay?.();
      }

      const item = q[index];
      const r = reciterRef.current;
      const reqId = ++playReqIdRef.current;

      setCompletedAll(false);
      setErrorMsg('');
      setCurrentIdx(index);
      setIsLoading(true);

      if (!audioRef.current) {
        audioRef.current = new Audio();
        audioRef.current.preload = 'auto';
      }
      const audio = audioRef.current;

      const key = `${r.id}:${item.globalAyahNumber}`;
      let src: string;

      if (!useFallback && preloadKeyRef.current === key && preloadObjUrlRef.current) {
        revokeUrl(objectUrlRef);
        objectUrlRef.current = preloadObjUrlRef.current;
        preloadObjUrlRef.current = null;
        preloadKeyRef.current = '';
        src = objectUrlRef.current;
      } else {
        revokeUrl(objectUrlRef);
        const cached = !useFallback
          ? await getCachedAyahAudioUrl(r.id, item.globalAyahNumber)
          : null;
        if (playReqIdRef.current !== reqId) {
          if (cached) URL.revokeObjectURL(cached);
          return;
        }
        if (cached) {
          objectUrlRef.current = cached;
          src = cached;
        } else {
          src = getAyahAudioUrl(
            r,
            item.globalAyahNumber,
            item.surahNumber,
            item.ayahNumberInSurah,
            useFallback
          );
        }
      }

      audio.onended = () => {
        if (playReqIdRef.current !== reqId) return;
        playAtIndex(index + 1, false);
      };

      audio.onerror = () => {
        if (playReqIdRef.current !== reqId) return;
        if (!useFallback) {
          playAtIndex(index, true);
        } else {
          setIsLoading(false);
          setIsPlaying(false);
          setErrorMsg('تعذر تحميل صوت هذه الآية — تحقق من الاتصال أو جرّب قارئاً آخر.');
          updateSystemMedia(item, false);
        }
      };

      audio.src = src;
      try {
        await audio.play();
        if (playReqIdRef.current !== reqId) return;
        setIsLoading(false);
        setIsPlaying(true);
        updateSystemMedia(item, true);
        preloadNextTrack(index + 1);
      } catch {
        if (playReqIdRef.current !== reqId) return;
        if (!useFallback) {
          playAtIndex(index, true);
        } else {
          setIsLoading(false);
          setIsPlaying(false);
          setErrorMsg('تعذر بدء التلاوة — اضغط تشغيل مرة أخرى.');
          updateSystemMedia(item, false);
        }
      }
    },
    [onBeforePlay, preloadNextTrack, updateSystemMedia]
  );

  const handleStop = useCallback(() => {
    playReqIdRef.current++;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.removeAttribute('src');
      audioRef.current.load();
    }
    revokeUrl(objectUrlRef);
    revokeUrl(preloadObjUrlRef);
    preloadKeyRef.current = '';
    setIsPlaying(false);
    setIsLoading(false);
    setCurrentIdx(-1);
    setErrorMsg('');
    updateSystemMedia(null, false);
  }, [updateSystemMedia]);

  const handleTogglePlay = useCallback(() => {
    if (currentIdxRef.current < 0) {
      playAtIndex(0, false);
      return;
    }
    const audio = audioRef.current;
    const item = queueRef.current[currentIdxRef.current] ?? null;
    if (!audio) {
      playAtIndex(currentIdxRef.current, false);
      return;
    }
    if (isPlayingRef.current) {
      audio.pause();
      setIsPlaying(false);
      updateSystemMedia(item, false);
    } else {
      onBeforePlay?.();
      audio
        .play()
        .then(() => {
          setIsPlaying(true);
          updateSystemMedia(item, true);
        })
        .catch(() => {
          playAtIndex(currentIdxRef.current, false);
        });
    }
  }, [onBeforePlay, playAtIndex, updateSystemMedia]);

  const jumpToSection = useCallback(
    (direction: 'next' | 'prev') => {
      const q = queueRef.current;
      if (q.length === 0) return;
      const idx = currentIdxRef.current;
      if (idx < 0) {
        playAtIndex(0, false);
        return;
      }
      const curSecId = q[idx].sectionId;
      if (direction === 'next') {
        const nextIdx = q.findIndex((t, i) => i > idx && t.sectionId !== curSecId);
        if (nextIdx >= 0) {
          playAtIndex(nextIdx, false);
        }
      } else {
        // Find start of current section; if already at start, go to previous section
        let startOfCur = idx;
        while (startOfCur > 0 && q[startOfCur - 1].sectionId === curSecId) {
          startOfCur--;
        }
        if (idx > startOfCur) {
          playAtIndex(startOfCur, false);
        } else if (startOfCur > 0) {
          const prevSecId = q[startOfCur - 1].sectionId;
          let startOfPrev = startOfCur - 1;
          while (startOfPrev > 0 && q[startOfPrev - 1].sectionId === prevSecId) {
            startOfPrev--;
          }
          playAtIndex(startOfPrev, false);
        }
      }
    },
    [playAtIndex]
  );

  // Listen to native Android lock-screen media buttons while Ruqyah is active
  useEffect(() => {
    if (currentIdx < 0) return;
    const unsub = listenNativeQuranMediaCommands((action) => {
      if (currentIdxRef.current < 0) return;
      if (action === 'toggle') handleTogglePlay();
      else if (action === 'next') jumpToSection('next');
      else if (action === 'prev') jumpToSection('prev');
      else if (action === 'stop') handleStop();
    });
    return unsub;
  }, [currentIdx >= 0, handleTogglePlay, jumpToSection, handleStop]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      playReqIdRef.current++;
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.removeAttribute('src');
      }
      revokeUrl(objectUrlRef);
      revokeUrl(preloadObjUrlRef);
      if (currentIdxRef.current >= 0) {
        stopNativeQuranService().catch(() => {});
      }
    };
  }, []);

  const currentTrack = currentIdx >= 0 ? queue[currentIdx] : null;
  const progressPct =
    currentTrack && queue.length > 0
      ? Math.round(((currentIdx + 1) / queue.length) * 100)
      : 0;

  return (
    <div
      className="mishkah-card mishkah-ornament-border p-5 sm:p-6 space-y-4"
      style={{
        background:
          'linear-gradient(145deg, var(--bg-surface) 0%, var(--brand-soft) 100%)',
      }}
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className="w-11 h-11 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-md"
            style={{ backgroundColor: 'var(--brand-primary)' }}
          >
            <Headphones className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-base sm:text-lg" style={{ color: 'var(--brand-primary)' }}>
              الرقية الشرعية الصوتية — قرآن خالص
            </h3>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              آيات الرقية مرتّبة ومكرّرة على المأثور بدون أي فواصل أو مقدمات دعائية — اختر القارئ واضغط بدء.
            </p>
          </div>
        </div>

        {/* Mode toggle: Full vs Short */}
        <div
          className="inline-flex p-1 rounded-xl border self-start sm:self-auto shrink-0"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          {(
            [
              { id: 'full', label: 'الرقية الكاملة' },
              { id: 'short', label: 'المختصرة' },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                if (mode === m.id) return;
                handleStop();
                setMode(m.id);
              }}
              className="px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors"
              style={{
                backgroundColor: mode === m.id ? 'var(--brand-primary)' : 'transparent',
                color: mode === m.id ? '#fff' : 'var(--text-secondary)',
              }}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Reciter Selector + Primary Controls */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
        <div className="md:col-span-5">
          <label
            className="block text-xs font-semibold mb-1"
            style={{ color: 'var(--text-secondary)' }}
          >
            اختر القارئ ({toArabicDigits(RECITERS.length)} قرّاء)
          </label>
          <select
            aria-label="اختيار قارئ الرقية الشرعية"
            value={reciterId}
            onChange={(e) => {
              const nextId = e.target.value;
              setReciterId(nextId);
              const nextReciter = RECITERS.find((r) => r.id === nextId) ?? RECITERS[0];
              reciterRef.current = nextReciter;
              preloadKeyRef.current = '';
              if (currentIdxRef.current >= 0 && isPlayingRef.current) {
                playAtIndex(currentIdxRef.current, false);
              }
            }}
            className="w-full px-3.5 py-2.5 rounded-xl border text-sm font-semibold"
            style={{
              backgroundColor: 'var(--bg-surface)',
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

        <div className="md:col-span-7 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleTogglePlay}
            disabled={queue.length === 0}
            className="flex-1 min-w-[160px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer shadow-sm disabled:opacity-50"
            style={{ backgroundColor: 'var(--brand-primary)' }}
          >
            {isLoading ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : isPlaying ? (
              <Pause className="w-4 h-4" />
            ) : (
              <Play className="w-4 h-4" />
            )}
            <span>
              {isLoading
                ? 'جاري التحميل...'
                : isPlaying
                  ? 'إيقاف مؤقت'
                  : currentIdx >= 0
                    ? 'متابعة الرقية'
                    : 'بدء الرقية الصوتية'}
            </span>
          </button>

          {currentIdx >= 0 && (
            <>
              <button
                type="button"
                onClick={() => jumpToSection('prev')}
                className="p-2.5 rounded-xl border cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
                title="المقطع السابق"
              >
                <SkipForward className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => jumpToSection('next')}
                className="p-2.5 rounded-xl border cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
                title="المقطع التالي"
              >
                <SkipBack className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleStop}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold text-white bg-red-600 cursor-pointer"
                title="إيقاف نهائي"
              >
                <Square className="w-3.5 h-3.5" />
                <span>إيقاف</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Live Synchronized Ayah Display */}
      {currentTrack && (
        <div
          className="p-4 sm:p-5 rounded-2xl border space-y-3"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--brand-primary)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 font-bold" style={{ color: 'var(--brand-primary)' }}>
              <span>{currentTrack.sectionTitle}</span>
              {currentTrack.repeatTotal > 1 && (
                <span
                  className="px-2 py-0.5 rounded-full text-[11px] font-bold"
                  style={{
                    backgroundColor: 'var(--accent-gold-soft)',
                    color: 'var(--accent-gold)',
                  }}
                >
                  تكرار {toArabicDigits(currentTrack.repeatIndex)} من{' '}
                  {toArabicDigits(currentTrack.repeatTotal)}
                </span>
              )}
            </div>
            <span style={{ color: 'var(--text-muted)' }}>
              {currentTrack.surahName} • الآية {toArabicDigits(currentTrack.ayahNumberInSurah)} (
              {toArabicDigits(currentIdx + 1)} / {toArabicDigits(queue.length)})
            </span>
          </div>

          <p className="font-quran text-2xl sm:text-3xl leading-[2.3] text-center py-1">
            {currentTrack.ayahText}
          </p>

          {/* Progress Bar */}
          <div className="space-y-1">
            <div
              className="w-full h-2 rounded-full overflow-hidden"
              style={{ backgroundColor: 'var(--bg-elevated)' }}
            >
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${progressPct}%`,
                  backgroundColor: 'var(--brand-primary)',
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Completed Banner */}
      {completedAll && (
        <div
          className="p-3.5 rounded-xl border flex items-center gap-2 text-xs font-bold"
          style={{
            backgroundColor: 'rgba(16, 185, 129, 0.12)',
            borderColor: 'rgba(16, 185, 129, 0.35)',
            color: '#047857',
          }}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>تمت تلاوة الرقية الشرعية كاملة بحمد الله — نسأل الله الشفاء والعافية والسكينة.</span>
        </div>
      )}

      {/* Error Message */}
      {errorMsg && (
        <div className="p-3 rounded-xl text-xs font-semibold bg-amber-500/15 text-amber-700">
          {errorMsg}
        </div>
      )}

      {/* Collapsible Ordered Ruqyah Sections List */}
      <div className="pt-1">
        <button
          type="button"
          onClick={() => setShowList((v) => !v)}
          className="inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer"
          style={{ color: 'var(--brand-primary)' }}
        >
          <ListMusic className="w-4 h-4" />
          <span>
            ترتيب آيات الرقية ({toArabicDigits(activeSections.length)} موضعاً •{' '}
            {toArabicDigits(queue.length)} آية مع التكرار)
          </span>
          {showList ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>

        {showList && (
          <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {activeSections.map((sec, idx) => {
              const rep = mode === 'full' ? sec.repeatFull : sec.repeatShort;
              const isActive = currentTrack?.sectionId === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => {
                    const firstTrackIdx = queue.findIndex((t) => t.sectionId === sec.id);
                    if (firstTrackIdx >= 0) {
                      playAtIndex(firstTrackIdx, false);
                    }
                  }}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-right text-xs cursor-pointer transition-all"
                  style={{
                    backgroundColor: isActive ? 'var(--brand-primary)' : 'var(--bg-surface)',
                    borderColor: isActive ? 'var(--brand-primary)' : 'var(--border-subtle)',
                    color: isActive ? '#fff' : 'var(--text-primary)',
                  }}
                >
                  <span className="truncate font-semibold">
                    {toArabicDigits(idx + 1)}. {sec.title}
                  </span>
                  {rep > 1 && (
                    <span
                      className="px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 whitespace-nowrap"
                      style={{
                        backgroundColor: isActive
                          ? 'rgba(255,255,255,0.2)'
                          : 'var(--accent-gold-soft)',
                        color: isActive ? '#fff' : 'var(--accent-gold)',
                      }}
                    >
                      × {toArabicDigits(rep)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
