import { useCallback, useEffect, useRef, useState } from 'react';
import type { Reciter, Surah } from '../types';
import { getAyahAudioUrl } from '../data/reciters';
import { getCachedAyahAudioUrl } from '../lib/audioCache';
import {
  listenNativeQuranMediaCommands,
  stopNativeQuranService,
  updateNativeQuranNotification,
} from '../lib/nativeAndroid';
import { toArabicDigits } from '../lib/arabic';

export interface QuranAudioController {
  isPlaying: boolean;
  isActive: boolean;
  surah: Surah | null;
  playingAyahIdx: number | null;
  currentTime: number;
  duration: number;
  audioStatus: string;
  repeatEnabled: boolean;
  repeatTimes: number | null; // null = infinite loop on current ayah
  currentRepeat: number;
  shadowingMode: boolean;
  playbackRate: number;
  setRepeatEnabled: React.Dispatch<React.SetStateAction<boolean>>;
  setRepeatTimes: React.Dispatch<React.SetStateAction<number | null>>;
  setShadowingMode: React.Dispatch<React.SetStateAction<boolean>>;
  cyclePlaybackRate: () => void;
  playAyah: (surah: Surah, idx: number, resetRepeat?: boolean) => Promise<void>;
  pause: () => void;
  resume: () => void;
  togglePlayPause: (fallbackSurah?: Surah) => void;
  stop: () => void;
  seekBy: (deltaSeconds: number) => void;
  seekTo: (seconds: number) => void;
  nextAyah: () => void;
  prevAyah: () => void;
}

interface PreloadedEntry {
  key: string;
  src: string;
  isObjectUrl: boolean;
  fromOfflineCache: boolean;
}

export function useQuranAudio(
  reciter: Reciter,
  onAyahChanged?: (surahNumber: number, ayahNumberInSurah: number) => void,
  allSurahs?: Surah[]
): QuranAudioController {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const activeObjectUrlRef = useRef<string | null>(null);
  const preloadedRef = useRef<PreloadedEntry | null>(null);
  const preloadAbortRef = useRef<AbortController | null>(null);
  const shadowingTimerRef = useRef<number | null>(null);

  const [surah, setSurah] = useState<Surah | null>(null);
  const [playingAyahIdx, setPlayingAyahIdx] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [audioStatus, setAudioStatus] = useState('');
  const [repeatEnabled, setRepeatEnabled] = useState<boolean>(false);
  const [repeatTimes, setRepeatTimes] = useState<number | null>(null);
  const [currentRepeat, setCurrentRepeat] = useState<number>(1);
  const [shadowingMode, setShadowingMode] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);

  // Refs for latest state inside audio event callbacks
  const stateRef = useRef({
    surah,
    playingAyahIdx,
    repeatEnabled,
    repeatTimes,
    currentRepeat,
    shadowingMode,
    playbackRate,
    reciter,
    allSurahs,
  });
  stateRef.current = {
    surah,
    playingAyahIdx,
    repeatEnabled,
    repeatTimes,
    currentRepeat,
    shadowingMode,
    playbackRate,
    reciter,
    allSurahs,
  };

  const clearTimers = () => {
    if (shadowingTimerRef.current) {
      window.clearTimeout(shadowingTimerRef.current);
      shadowingTimerRef.current = null;
    }
  };

  const clearPreloaded = () => {
    preloadAbortRef.current?.abort();
    preloadAbortRef.current = null;
    if (preloadedRef.current?.isObjectUrl) {
      URL.revokeObjectURL(preloadedRef.current.src);
    }
    preloadedRef.current = null;
  };

  /**
   * Gapless Preloader: fetches the next ayah MP3 into memory as a local Blob URL
   * while the current ayah is playing, eliminating network gaps between ayahs.
   */
  const preloadNextAyah = useCallback(async (targetSurah: Surah, nextIdx: number) => {
    clearPreloaded();
    if (nextIdx < 0 || nextIdx >= targetSurah.ayahs.length) return;

    const nextAyahObj = targetSurah.ayahs[nextIdx];
    const activeReciter = stateRef.current.reciter;
    const key = `${activeReciter.id}:${nextAyahObj.number}`;

    const controller = new AbortController();
    preloadAbortRef.current = controller;

    try {
      // 1. Check IndexedDB offline store first
      const cachedUrl = await getCachedAyahAudioUrl(activeReciter.id, nextAyahObj.number);
      if (controller.signal.aborted) {
        if (cachedUrl) URL.revokeObjectURL(cachedUrl);
        return;
      }
      if (cachedUrl) {
        preloadedRef.current = {
          key,
          src: cachedUrl,
          isObjectUrl: true,
          fromOfflineCache: true,
        };
        return;
      }

      // 2. Fetch into RAM blob in background for instant gapless transition
      const primaryUrl = getAyahAudioUrl(
        activeReciter,
        nextAyahObj.number,
        targetSurah.number,
        nextAyahObj.numberInSurah,
        false
      );
      let res = await fetch(primaryUrl, { signal: controller.signal });
      if (!res.ok) {
        const fallbackUrl = getAyahAudioUrl(
          activeReciter,
          nextAyahObj.number,
          targetSurah.number,
          nextAyahObj.numberInSurah,
          true
        );
        res = await fetch(fallbackUrl, { signal: controller.signal });
      }
      if (!res.ok || controller.signal.aborted) return;

      const blob = await res.blob();
      if (controller.signal.aborted) return;

      const objUrl = URL.createObjectURL(blob);
      preloadedRef.current = {
        key,
        src: objUrl,
        isObjectUrl: true,
        fromOfflineCache: false,
      };
    } catch {
      // Ignore abort or transient preload errors; playAyah handles direct streaming fallback
    }
  }, []);

  const stop = useCallback(() => {
    clearTimers();
    clearPreloaded();
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
      audio.removeAttribute('src');
    }
    if (activeObjectUrlRef.current) {
      URL.revokeObjectURL(activeObjectUrlRef.current);
      activeObjectUrlRef.current = null;
    }
    setIsPlaying(false);
    setPlayingAyahIdx(null);
    setCurrentTime(0);
    setDuration(0);
    setAudioStatus('');
    stopNativeQuranService();
  }, []);

  const playAyah = useCallback(
    async (targetSurah: Surah, idx: number, resetRepeat = true) => {
      if (idx < 0 || idx >= targetSurah.ayahs.length) {
        setIsPlaying(false);
        setPlayingAyahIdx(null);
        return;
      }

      clearTimers();
      const ayah = targetSurah.ayahs[idx];
      const activeReciter = stateRef.current.reciter;
      const key = `${activeReciter.id}:${ayah.number}`;

      setSurah(targetSurah);
      setPlayingAyahIdx(idx);
      if (resetRepeat) setCurrentRepeat(1);
      onAyahChanged?.(targetSurah.number, ayah.numberInSurah);

      if (activeObjectUrlRef.current) {
        URL.revokeObjectURL(activeObjectUrlRef.current);
        activeObjectUrlRef.current = null;
      }

      let src: string | null = null;
      let usedPreload = false;

      // 1. Instant handoff from RAM preloader if already buffered!
      if (preloadedRef.current && preloadedRef.current.key === key) {
        const entry = preloadedRef.current;
        preloadedRef.current = null; // transfer ownership to activeObjectUrlRef
        src = entry.src;
        if (entry.isObjectUrl) activeObjectUrlRef.current = entry.src;
        usedPreload = true;
        setAudioStatus(
          entry.fromOfflineCache ? 'تشغيل محلي (دون إنترنت)' : 'تلاوة متصلة (محمّلة مسبقاً)'
        );
      } else {
        // 2. Check IndexedDB offline cache
        const cachedUrl = await getCachedAyahAudioUrl(activeReciter.id, ayah.number);
        if (cachedUrl) {
          activeObjectUrlRef.current = cachedUrl;
          src = cachedUrl;
          setAudioStatus('تشغيل محلي (دون إنترنت)');
        } else {
          // 3. Direct streaming URL
          src = getAyahAudioUrl(
            activeReciter,
            ayah.number,
            targetSurah.number,
            ayah.numberInSurah,
            false
          );
          setAudioStatus('بث مباشر');
        }
      }

      const audio = audioRef.current;
      if (!audio || !src) return;

      audio.src = src;
      audio.playbackRate = stateRef.current.playbackRate;
      try {
        await audio.play();
        setIsPlaying(true);
        // Immediately preload the next ayah (or Ayah 1 of the next Surah) in background!
        if (idx + 1 < targetSurah.ayahs.length) {
          preloadNextAyah(targetSurah, idx + 1);
        } else if (stateRef.current.allSurahs && stateRef.current.allSurahs.length > 0) {
          const nextNum = targetSurah.number >= 114 ? 1 : targetSurah.number + 1;
          const nextSurah = stateRef.current.allSurahs.find((s) => s.number === nextNum);
          if (nextSurah) preloadNextAyah(nextSurah, 0);
        }
      } catch {
        if (!usedPreload && !activeObjectUrlRef.current) {
          const fallback = getAyahAudioUrl(
            activeReciter,
            ayah.number,
            targetSurah.number,
            ayah.numberInSurah,
            true
          );
          audio.src = fallback;
          audio.playbackRate = stateRef.current.playbackRate;
          try {
            await audio.play();
            setIsPlaying(true);
            setAudioStatus('بث مباشر (مصدر بديل)');
            preloadNextAyah(targetSurah, idx + 1);
          } catch {
            setIsPlaying(false);
            setAudioStatus('تعذر التشغيل — تحقق من الاتصال أو حمّل السورة محلياً');
          }
        }
      }
    },
    [onAyahChanged, preloadNextAyah]
  );

  // Initialize single persistent HTMLAudioElement
  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'auto';
    audioRef.current = audio;

    const onTimeUpdate = () => {
      setCurrentTime(audio.currentTime || 0);
      if (Number.isFinite(audio.duration)) {
        setDuration(audio.duration);
      }
    };

    const onLoadedMetadata = () => {
      if (Number.isFinite(audio.duration)) {
        setDuration(audio.duration);
      }
    };

    const onEnded = () => {
      const st = stateRef.current;
      if (st.playingAyahIdx === null || !st.surah) return;

      const proceed = () => {
        if (
          st.repeatEnabled &&
          (st.repeatTimes === null || st.currentRepeat < st.repeatTimes)
        ) {
          setCurrentRepeat((r) => r + 1);
          // Replaying same ayah instantaneously from buffer!
          audio.currentTime = 0;
          audio.play().catch(() => {});
        } else if (st.playingAyahIdx! + 1 < st.surah!.ayahs.length) {
          playAyah(st.surah!, st.playingAyahIdx! + 1, true);
        } else if (st.allSurahs && st.allSurahs.length > 0) {
          // Seamless auto-continuation to the next Surah (wraps 114 -> 1 for sleep-timer Night Mode)
          const nextNum = st.surah!.number >= 114 ? 1 : st.surah!.number + 1;
          const nextSurah = st.allSurahs.find((s) => s.number === nextNum);
          if (nextSurah) {
            playAyah(nextSurah, 0, true);
          } else {
            setIsPlaying(false);
            setPlayingAyahIdx(null);
          }
        } else {
          setIsPlaying(false);
          setPlayingAyahIdx(null);
        }
      };

      if (st.shadowingMode) {
        const pauseMs = Math.min(12000, Math.max(2500, (audio.duration || 3) * 1000));
        setAudioStatus('دورك الآن في الترديد...');
        shadowingTimerRef.current = window.setTimeout(proceed, pauseMs);
      } else {
        proceed();
      }
    };

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('loadedmetadata', onLoadedMetadata);
    audio.addEventListener('ended', onEnded);

    return () => {
      clearTimers();
      clearPreloaded();
      audio.pause();
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('loadedmetadata', onLoadedMetadata);
      audio.removeEventListener('ended', onEnded);
      if (activeObjectUrlRef.current) URL.revokeObjectURL(activeObjectUrlRef.current);
    };
  }, [playAyah]);

  const pause = useCallback(() => {
    clearTimers();
    audioRef.current?.pause();
    setIsPlaying(false);
  }, []);

  const resume = useCallback(() => {
    const audio = audioRef.current;
    if (audio && audio.src) {
      audio
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => {});
    }
  }, []);

  const togglePlayPause = useCallback(
    (fallbackSurah?: Surah) => {
      const audio = audioRef.current;
      if (isPlaying) {
        pause();
      } else if (playingAyahIdx !== null && audio?.src) {
        resume();
      } else if (fallbackSurah) {
        playAyah(fallbackSurah, 0, true);
      } else if (surah) {
        playAyah(surah, 0, true);
      }
    },
    [isPlaying, pause, playingAyahIdx, resume, playAyah, surah]
  );

  const seekBy = useCallback((deltaSeconds: number) => {
    const audio = audioRef.current;
    if (!audio || !audio.src) return;
    const maxDur = Number.isFinite(audio.duration) ? audio.duration : 9999;
    const target = Math.max(0, Math.min(maxDur, audio.currentTime + deltaSeconds));
    audio.currentTime = target;
    setCurrentTime(target);
  }, []);

  const seekTo = useCallback((seconds: number) => {
    const audio = audioRef.current;
    if (!audio || !audio.src) return;
    audio.currentTime = Math.max(0, seconds);
    setCurrentTime(Math.max(0, seconds));
  }, []);

  const nextAyah = useCallback(() => {
    if (!surah) return;
    const nextIdx = (playingAyahIdx ?? -1) + 1;
    if (nextIdx < surah.ayahs.length) {
      playAyah(surah, nextIdx, true);
    }
  }, [surah, playingAyahIdx, playAyah]);

  const prevAyah = useCallback(() => {
    if (!surah) return;
    const prevIdx = Math.max(0, (playingAyahIdx ?? 0) - 1);
    playAyah(surah, prevIdx, true);
  }, [surah, playingAyahIdx, playAyah]);

  const cyclePlaybackRate = useCallback(() => {
    setPlaybackRate((prev) => {
      const next = prev === 1 ? 1.25 : prev === 1.25 ? 0.75 : 1;
      if (audioRef.current) audioRef.current.playbackRate = next;
      return next;
    });
  }, []);

  // Sync Foreground Lock Screen Media Service + Web MediaSession (Bluetooth/Car/Lock Screen)
  useEffect(() => {
    if (!surah || playingAyahIdx === null) {
      stopNativeQuranService();
      return;
    }
    const ayahNum = surah.ayahs[playingAyahIdx]?.numberInSurah ?? 1;
    const title = `${surah.name} • الآية ${toArabicDigits(ayahNum)}`;
    updateNativeQuranNotification(title, reciter.name, isPlaying);

    if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
      try {
        navigator.mediaSession.metadata = new MediaMetadata({
          title,
          artist: reciter.name,
          album: 'مِشكاة — القرآن الكريم',
        });
        navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
        navigator.mediaSession.setActionHandler('play', resume);
        navigator.mediaSession.setActionHandler('pause', pause);
        navigator.mediaSession.setActionHandler('previoustrack', prevAyah);
        navigator.mediaSession.setActionHandler('nexttrack', nextAyah);
        navigator.mediaSession.setActionHandler('stop', stop);
      } catch {
        // Ignore on unsupported browsers
      }
    }
  }, [surah, playingAyahIdx, reciter.name, isPlaying, resume, pause, prevAyah, nextAyah, stop]);

  // Listen to native Android Lock Screen media notification buttons
  useEffect(() => {
    return listenNativeQuranMediaCommands((action) => {
      if (action === 'toggle') togglePlayPause();
      else if (action === 'next') nextAyah();
      else if (action === 'prev') prevAyah();
      else if (action === 'stop') stop();
    });
  }, [togglePlayPause, nextAyah, prevAyah, stop]);

  return {
    isPlaying,
    isActive: playingAyahIdx !== null && surah !== null,
    surah,
    playingAyahIdx,
    currentTime,
    duration,
    audioStatus,
    repeatEnabled,
    repeatTimes,
    currentRepeat,
    shadowingMode,
    playbackRate,
    setRepeatEnabled,
    setRepeatTimes,
    setShadowingMode,
    cyclePlaybackRate,
    playAyah,
    pause,
    resume,
    togglePlayPause,
    stop,
    seekBy,
    seekTo,
    nextAyah,
    prevAyah,
  };
}

export function formatAudioClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
