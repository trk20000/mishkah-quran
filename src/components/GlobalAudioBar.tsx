import React from 'react';
import {
  Play,
  Pause,
  Square,
  RotateCcw,
  RotateCw,
  SkipForward,
  SkipBack,
  Volume2,
  MoonStar,
} from 'lucide-react';
import type { Reciter } from '../types';
import { formatAudioClock, type QuranAudioController } from '../hooks/useQuranAudio';
import { toArabicDigits } from '../lib/arabic';

interface GlobalAudioBarProps {
  audio: QuranAudioController;
  reciter: Reciter;
  onOpenCurrentSurah: (surahNumber: number, ayahNumberInSurah: number) => void;
  onOpenNightMode: () => void;
}

export const GlobalAudioBar: React.FC<GlobalAudioBarProps> = ({
  audio,
  reciter,
  onOpenCurrentSurah,
  onOpenNightMode,
}) => {
  if (!audio.isActive || !audio.surah || audio.playingAyahIdx === null) {
    return null;
  }

  const currentAyah = audio.surah.ayahs[audio.playingAyahIdx];

  return (
    <div
      className="fixed bottom-[64px] lg:bottom-4 inset-x-3 lg:inset-x-auto lg:left-1/2 lg:-translate-x-1/2 lg:w-[760px] z-40 mishkah-card p-3 sm:p-3.5 shadow-2xl border"
      style={{
        borderColor: 'var(--brand-primary)',
        backgroundColor: 'color-mix(in srgb, var(--bg-surface) 96%, transparent)',
      }}
      aria-label="المشغل الصوتي السريع للقرآن الكريم"
    >
      <div className="flex flex-col gap-2">
        {/* Top Row: Track Info + Transport Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            onClick={() =>
              currentAyah && onOpenCurrentSurah(audio.surah!.number, currentAyah.numberInSurah)
            }
            className="flex items-center gap-2.5 text-right cursor-pointer min-w-0"
          >
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center text-white shrink-0"
              style={{ backgroundColor: 'var(--brand-primary)' }}
            >
              <Volume2 className="w-4 h-4" />
            </div>
            <div className="truncate">
              <div className="text-xs sm:text-sm font-bold truncate" style={{ color: 'var(--brand-primary)' }}>
                {audio.surah.name} — الآية {toArabicDigits(currentAyah?.numberInSurah ?? 1)}
              </div>
              <div className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
                {reciter.name} {audio.audioStatus ? `• ${audio.audioStatus}` : ''}
              </div>
            </div>
          </button>

          {/* Full Transport Controls */}
          <div className="flex items-center gap-1">
            <button
              onClick={audio.prevAyah}
              className="p-2 rounded-xl border cursor-pointer"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              title="الآية السابقة"
              aria-label="الآية السابقة"
            >
              <SkipForward className="w-4 h-4" />
            </button>

            <button
              onClick={() => audio.seekBy(-5)}
              className="px-2 py-1.5 rounded-xl border text-[11px] font-bold inline-flex items-center gap-0.5 cursor-pointer"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              title="تأخير 5 ثوانٍ"
              aria-label="تأخير 5 ثوانٍ"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>5-</span>
            </button>

            <button
              onClick={() => audio.togglePlayPause()}
              className="px-3.5 py-2 rounded-xl text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              style={{ backgroundColor: 'var(--brand-primary)' }}
              title={audio.isPlaying ? 'إيقاف مؤقت' : 'استئناف التلاوة'}
              aria-label={audio.isPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
            >
              {audio.isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              <span className="hidden sm:inline">{audio.isPlaying ? 'إيقاف مؤقت' : 'متابعة'}</span>
            </button>

            <button
              onClick={audio.stop}
              className="px-2.5 py-2 rounded-xl text-white text-xs font-bold inline-flex items-center gap-1 bg-red-600 cursor-pointer"
              title="إيقاف كامل"
              aria-label="إيقاف كامل"
            >
              <Square className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">إيقاف</span>
            </button>

            <button
              onClick={() => audio.seekBy(5)}
              className="px-2 py-1.5 rounded-xl border text-[11px] font-bold inline-flex items-center gap-0.5 cursor-pointer"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              title="تقديم 5 ثوانٍ"
              aria-label="تقديم 5 ثوانٍ"
            >
              <span>5+</span>
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={audio.nextAyah}
              className="p-2 rounded-xl border cursor-pointer"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              title="الآية التالية"
              aria-label="الآية التالية"
            >
              <SkipBack className="w-4 h-4" />
            </button>

            <button
              onClick={onOpenNightMode}
              className="p-2 rounded-xl border cursor-pointer"
              style={{
                backgroundColor: 'var(--accent-gold-soft)',
                borderColor: 'var(--accent-gold)',
                color: 'var(--accent-gold)',
              }}
              title="وضع الاستماع الليلي (أضواء خافتة)"
              aria-label="وضع الاستماع الليلي"
            >
              <MoonStar className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Seekable Progress Bar */}
        <div className="flex items-center gap-2 text-[11px] font-mono" dir="ltr" style={{ color: 'var(--text-muted)' }}>
          <span>{formatAudioClock(audio.currentTime)}</span>
          <input
            type="range"
            min={0}
            max={audio.duration > 0 ? audio.duration : 1}
            step={0.1}
            value={Math.min(audio.currentTime, audio.duration || 1)}
            onChange={(e) => audio.seekTo(Number(e.target.value))}
            aria-label="شريط التقدم الصوتي"
            className="flex-1 h-1.5 accent-emerald-700 cursor-pointer"
          />
          <span>{formatAudioClock(audio.duration)}</span>
        </div>
      </div>
    </div>
  );
};
