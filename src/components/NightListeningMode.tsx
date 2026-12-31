import React, { useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  Square,
  RotateCcw,
  RotateCw,
  SkipForward,
  SkipBack,
  X,
  Eye,
  EyeOff,
  Timer,
  Palette,
  MoonStar,
} from 'lucide-react';
import type { Reciter } from '../types';
import { formatAudioClock, type QuranAudioController } from '../hooks/useQuranAudio';
import { cleanAyahText, toArabicDigits } from '../lib/arabic';

interface AmbientPalette {
  id: string;
  name: string;
  bgTop: string;
  bgBottom: string;
  orbs: Array<{ r: number; g: number; b: number; alpha: number }>;
  particleColor: string;
}

const AMBIENT_PALETTES: AmbientPalette[] = [
  {
    id: 'fajr',
    name: 'سكينة الفجر',
    bgTop: '#04120e',
    bgBottom: '#071b24',
    orbs: [
      { r: 22, g: 185, b: 138, alpha: 0.55 },
      { r: 232, g: 182, b: 92, alpha: 0.45 },
      { r: 34, g: 132, b: 188, alpha: 0.5 },
      { r: 16, g: 148, b: 112, alpha: 0.48 },
      { r: 116, g: 92, b: 196, alpha: 0.35 },
    ],
    particleColor: 'rgba(255, 236, 179, 0.7)',
  },
  {
    id: 'mihrab',
    name: 'نور المحراب',
    bgTop: '#120a04',
    bgBottom: '#081410',
    orbs: [
      { r: 235, g: 162, b: 64, alpha: 0.55 },
      { r: 192, g: 96, b: 48, alpha: 0.48 },
      { r: 248, g: 212, b: 128, alpha: 0.42 },
      { r: 28, g: 145, b: 112, alpha: 0.42 },
      { r: 168, g: 112, b: 46, alpha: 0.45 },
    ],
    particleColor: 'rgba(255, 224, 150, 0.75)',
  },
  {
    id: 'sahar',
    name: 'هدوء السحر',
    bgTop: '#060a1c',
    bgBottom: '#110820',
    orbs: [
      { r: 78, g: 122, b: 235, alpha: 0.55 },
      { r: 158, g: 92, b: 224, alpha: 0.48 },
      { r: 42, g: 178, b: 196, alpha: 0.46 },
      { r: 112, g: 88, b: 212, alpha: 0.45 },
      { r: 218, g: 164, b: 112, alpha: 0.32 },
    ],
    particleColor: 'rgba(191, 219, 254, 0.75)',
  },
  {
    id: 'qamar',
    name: 'صفاء القمر',
    bgTop: '#041218',
    bgBottom: '#071c1b',
    orbs: [
      { r: 45, g: 204, b: 192, alpha: 0.52 },
      { r: 96, g: 165, b: 240, alpha: 0.46 },
      { r: 152, g: 232, b: 212, alpha: 0.38 },
      { r: 34, g: 158, b: 148, alpha: 0.48 },
      { r: 224, g: 196, b: 132, alpha: 0.34 },
    ],
    particleColor: 'rgba(204, 251, 241, 0.75)',
  },
];

interface NightListeningModeProps {
  open: boolean;
  onClose: () => void;
  audio: QuranAudioController;
  reciter: Reciter;
}

export const NightListeningMode: React.FC<NightListeningModeProps> = ({
  open,
  onClose,
  audio,
  reciter,
}) => {
  const [paletteIdx, setPaletteIdx] = useState(0);
  const [pureLights, setPureLights] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [sleepMinutes, setSleepMinutes] = useState<number>(0);
  const [sleepRemainingSec, setSleepRemainingSec] = useState<number>(0);
  const hideTimerRef = useRef<number | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isPlayingRef = useRef(audio.isPlaying);
  isPlayingRef.current = audio.isPlaying;

  const palette = AMBIENT_PALETTES[paletteIdx];

  const bumpControls = () => {
    setControlsVisible(true);
    if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    hideTimerRef.current = window.setTimeout(() => {
      setControlsVisible(false);
    }, 5000);
  };

  // Real 60fps Luminous Overlapping Aurora Lights + Gentle Floating Starlight Particles
  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    // 5 smooth drifting light orbs with distinct harmonic orbits
    const orbs = palette.orbs.map((col, idx) => ({
      col,
      phaseX: idx * 1.45,
      phaseY: idx * 2.1 + 0.8,
      speedX: 0.22 + idx * 0.055,
      speedY: 0.18 + idx * 0.048,
      radiusScale: 0.36 + (idx % 3) * 0.09,
    }));

    // 42 soft twinkling starlight / lantern dust particles
    const particles = Array.from({ length: 42 }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 0.9 + Math.random() * 2.1,
      vy: -0.12 - Math.random() * 0.28,
      vx: (Math.random() - 0.5) * 0.16,
      phase: i * 0.7,
    }));

    let t = 0;

    const render = () => {
      // Smoothly advance time (gentler drift when paused, richer flow when playing)
      t += isPlayingRef.current ? 0.011 : 0.004;

      // 1. Deep serene vertical gradient background
      const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
      bgGrad.addColorStop(0, palette.bgTop);
      bgGrad.addColorStop(1, palette.bgBottom);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // 2. Overlapping luminous aurora orbs blended with 'screen'
      ctx.globalCompositeOperation = 'screen';
      const minDim = Math.min(width, height);

      for (const orb of orbs) {
        const cx = width * (0.5 + 0.34 * Math.sin(t * orb.speedX + orb.phaseX));
        const cy = height * (0.5 + 0.3 * Math.cos(t * orb.speedY + orb.phaseY));
        const pulse = 1 + 0.14 * Math.sin(t * 0.9 + orb.phaseX);
        const radius = minDim * orb.radiusScale * pulse;

        const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
        const { r, g, b, alpha } = orb.col;
        grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${alpha})`);
        grad.addColorStop(0.45, `rgba(${r}, ${g}, ${b}, ${alpha * 0.45})`);
        grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. Flowing translucent aurora silk wave across the center
      ctx.save();
      const waveGrad = ctx.createLinearGradient(0, height * 0.35, width, height * 0.65);
      const c0 = palette.orbs[0];
      const c1 = palette.orbs[1];
      waveGrad.addColorStop(0, `rgba(${c0.r}, ${c0.g}, ${c0.b}, 0)`);
      waveGrad.addColorStop(0.35, `rgba(${c0.r}, ${c0.g}, ${c0.b}, 0.16)`);
      waveGrad.addColorStop(0.65, `rgba(${c1.r}, ${c1.g}, ${c1.b}, 0.18)`);
      waveGrad.addColorStop(1, `rgba(${c1.r}, ${c1.g}, ${c1.b}, 0)`);
      ctx.fillStyle = waveGrad;
      ctx.beginPath();
      ctx.moveTo(0, height * 0.55);
      for (let x = 0; x <= width; x += 40) {
        const y =
          height * 0.5 +
          Math.sin(x * 0.0035 + t * 0.9) * (height * 0.08) +
          Math.cos(x * 0.002 - t * 0.6) * (height * 0.05);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(width, height);
      ctx.lineTo(0, height);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 4. Gentle floating starlight particles
      ctx.globalCompositeOperation = 'lighter';
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.y < -10) {
          p.y = height + 10;
          p.x = Math.random() * width;
        }
        if (p.x < -10) p.x = width + 10;
        if (p.x > width + 10) p.x = -10;

        const twinkle = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2.1 + p.phase));
        ctx.fillStyle = palette.particleColor.replace(/[\d.]+\)$/, `${twinkle.toFixed(2)})`);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      animId = window.requestAnimationFrame(render);
    };

    animId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, [open, palette]);

  useEffect(() => {
    if (!open) return;
    bumpControls();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === ' ') {
        e.preventDefault();
        audio.togglePlayPause();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    let wakeLock: { release: () => Promise<void> } | null = null;
    const navWithWake = navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
    };
    navWithWake.wakeLock?.request('screen').then((wl) => {
      wakeLock = wl;
    }).catch(() => {});

    return () => {
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
      window.removeEventListener('keydown', onKeyDown);
      wakeLock?.release().catch(() => {});
    };
  }, [open]);

  // Sleep timer countdown
  useEffect(() => {
    if (!open || sleepMinutes <= 0) {
      setSleepRemainingSec(0);
      return;
    }
    setSleepRemainingSec(sleepMinutes * 60);
    const interval = window.setInterval(() => {
      setSleepRemainingSec((prev) => {
        if (prev <= 1) {
          audio.pause();
          setSleepMinutes(0);
          window.clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [open, sleepMinutes]);

  if (!open) return null;

  const currentAyah =
    audio.surah && audio.playingAyahIdx !== null
      ? audio.surah.ayahs[audio.playingAyahIdx]
      : null;

  const cycleSleepTimer = () => {
    setSleepMinutes((m) => (m === 0 ? 15 : m === 15 ? 30 : m === 30 ? 60 : 0));
    bumpControls();
  };

  return (
    <div
      className="fixed inset-0 z-[100] overflow-hidden flex flex-col justify-between select-none"
      style={{ backgroundColor: palette.bgTop }}
      onMouseMove={bumpControls}
      onTouchStart={bumpControls}
      onClick={bumpControls}
      role="dialog"
      aria-modal="true"
      aria-label="وضع الاستماع الليلي الخاشع"
    >
      {/* Live 60fps Luminous Overlapping Ambient Lights Canvas */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full pointer-events-none"
      />

      {/* Top Bar */}
      <header
        className={`relative z-10 p-4 sm:p-6 flex flex-wrap items-center justify-between gap-3 transition-opacity duration-500 ${
          controlsVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 text-white/95">
          <MoonStar className="w-5 h-5 text-amber-200" />
          <div>
            <div className="text-sm font-bold">وضع الاستماع الليلي</div>
            <div className="text-[11px] text-white/70">
              {palette.name} • {reciter.name}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              setPaletteIdx((i) => (i + 1) % AMBIENT_PALETTES.length);
              bumpControls();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold text-white bg-black/35 hover:bg-black/50 backdrop-blur-md border border-white/20 cursor-pointer"
            title="تبديل ألوان الإضاءة الهادئة"
          >
            <Palette className="w-3.5 h-3.5 text-amber-200" />
            <span>{palette.name}</span>
          </button>

          <button
            onClick={() => {
              setPureLights((p) => !p);
              bumpControls();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold text-white bg-black/35 hover:bg-black/50 backdrop-blur-md border border-white/20 cursor-pointer"
            title="إخفاء أو إظهار نص الآية"
          >
            {pureLights ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span>{pureLights ? 'إظهار الآية' : 'أضواء صافية فقط'}</span>
          </button>

          <button
            onClick={cycleSleepTimer}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold text-white bg-black/35 hover:bg-black/50 backdrop-blur-md border border-white/20 cursor-pointer"
            title="مؤقت النوم التلقائي"
          >
            <Timer className="w-3.5 h-3.5 text-amber-200" />
            <span>
              {sleepRemainingSec > 0 ? formatAudioClock(sleepRemainingSec) : 'مؤقت النوم'}
            </span>
          </button>

          <button
            onClick={onClose}
            className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full text-xs font-bold text-white bg-white/20 hover:bg-white/30 backdrop-blur-md border border-white/25 cursor-pointer"
            aria-label="إغلاق وضع الاستماع الليلي"
          >
            <X className="w-4 h-4" />
            <span>خروج</span>
          </button>
        </div>
      </header>

      {/* Center Sanctuary Content */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 text-center max-w-4xl mx-auto">
        {!pureLights ? (
          <div className="space-y-6 transition-all duration-700">
            <div className="space-y-1.5">
              <h2 className="font-amiri text-3xl sm:text-5xl font-bold text-amber-100 drop-shadow-[0_2px_18px_rgba(0,0,0,0.5)]">
                {audio.surah ? audio.surah.name : 'القرآن الكريم'}
              </h2>
              <p className="text-xs sm:text-sm text-white/75">
                {reciter.name}
                {currentAyah ? ` • الآية ${toArabicDigits(currentAyah.numberInSurah)}` : ''}
              </p>
            </div>

            {currentAyah && audio.surah ? (
              <p className="font-quran text-2xl sm:text-4xl leading-[2.4] text-white/95 drop-shadow-[0_4px_24px_rgba(0,0,0,0.6)] max-w-3xl">
                ﴿ {cleanAyahText(audio.surah.number, currentAyah.numberInSurah, currentAyah.text)} ﴾
              </p>
            ) : (
              <p className="text-sm text-white/70">
                اضغط تشغيل للبدء في تلاوة خاشعة وهادئة
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-2 opacity-60">
            <div className="w-3 h-3 mx-auto rounded-full bg-amber-200 animate-pulse shadow-[0_0_20px_rgba(253,230,138,0.8)]" />
            <p className="font-amiri text-lg text-white/80">
              {audio.surah ? audio.surah.name : ''}
            </p>
          </div>
        )}
      </main>

      {/* Bottom Calm Floating Controls */}
      <footer
        className={`relative z-10 p-5 sm:p-7 max-w-2xl w-full mx-auto space-y-3 transition-opacity duration-500 ${
          controlsVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 text-xs font-mono text-white/75" dir="ltr">
          <span>{formatAudioClock(audio.currentTime)}</span>
          <input
            type="range"
            min={0}
            max={audio.duration > 0 ? audio.duration : 1}
            step={0.1}
            value={Math.min(audio.currentTime, audio.duration || 1)}
            onChange={(e) => {
              audio.seekTo(Number(e.target.value));
              bumpControls();
            }}
            aria-label="شريط تقدم التلاوة الليلي"
            className="flex-1 h-1.5 accent-amber-300 cursor-pointer"
          />
          <span>{formatAudioClock(audio.duration)}</span>
        </div>

        <div className="flex items-center justify-center gap-2 sm:gap-3">
          <button
            onClick={() => {
              audio.prevAyah();
              bumpControls();
            }}
            className="p-2.5 rounded-full text-white bg-black/35 hover:bg-black/55 backdrop-blur-md border border-white/15 cursor-pointer"
            title="الآية السابقة"
          >
            <SkipForward className="w-4 h-4" />
          </button>

          <button
            onClick={() => {
              audio.seekBy(-5);
              bumpControls();
            }}
            className="px-3 py-2 rounded-full text-xs font-bold text-white bg-black/35 hover:bg-black/55 backdrop-blur-md border border-white/15 inline-flex items-center gap-1 cursor-pointer"
            title="تأخير 5 ثوانٍ"
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span>5-</span>
          </button>

          <button
            onClick={() => {
              audio.togglePlayPause();
              bumpControls();
            }}
            className="px-6 py-3 rounded-full text-sm font-bold text-emerald-950 bg-amber-200 hover:bg-amber-100 shadow-lg inline-flex items-center gap-2 cursor-pointer"
          >
            {audio.isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
            <span>{audio.isPlaying ? 'إيقاف مؤقت' : 'استماع'}</span>
          </button>

          <button
            onClick={() => {
              audio.stop();
              bumpControls();
            }}
            className="p-3 rounded-full text-white bg-red-600/90 hover:bg-red-600 backdrop-blur-md cursor-pointer"
            title="إيقاف كامل"
            aria-label="إيقاف كامل"
          >
            <Square className="w-4 h-4" />
          </button>

          <button
            onClick={() => {
              audio.seekBy(5);
              bumpControls();
            }}
            className="px-3 py-2 rounded-full text-xs font-bold text-white bg-black/35 hover:bg-black/55 backdrop-blur-md border border-white/15 inline-flex items-center gap-1 cursor-pointer"
            title="تقديم 5 ثوانٍ"
          >
            <span>5+</span>
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() => {
              audio.nextAyah();
              bumpControls();
            }}
            className="p-2.5 rounded-full text-white bg-black/35 hover:bg-black/55 backdrop-blur-md border border-white/15 cursor-pointer"
            title="الآية التالية"
          >
            <SkipBack className="w-4 h-4" />
          </button>
        </div>
      </footer>
    </div>
  );
};
