import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Volume2, Square } from 'lucide-react';
import type {
  Bookmark,
  CityPreset,
  HifzCard,
  KhatmahState,
  NavTab,
  QuranData,
  ThemeMode,
} from './types';
import { storage } from './lib/storage';
import { createHifzCard } from './lib/fsrs';
import { listDownloadedSurahs } from './lib/audioCache';
import { computePrayerSchedule } from './lib/prayer';
import { DUA_AFTER_ADHAN, MUEZZINS, type Muezzin } from './data/muezzins';
import { RECITERS } from './data/reciters';
import { useQuranAudio } from './hooks/useQuranAudio';
import { GlobalAudioBar } from './components/GlobalAudioBar';
import { NightListeningMode } from './components/NightListeningMode';
import { getActiveOccasion, getHijriParts } from './data/ramadanAndOccasions';
import {
  initNativeAndroidChrome,
  isNativeAndroid,
  syncNativeAdhanSchedule,
  syncNativePrayerWidgetAndLockBar,
} from './lib/nativeAndroid';
import { APP_VERSION, checkForAppUpdate, type AppUpdateInfo } from './lib/updateCheck';
import {
  PRAYER_LABELS_AR,
  checkDueAdhan,
  getCachedAdhanUrl,
  showPrayerNotification,
  type AdhanSettings,
} from './lib/adhanEngine';
import { Layout } from './components/Layout';
import { HomeView } from './components/HomeView';
import { QuranReader } from './components/QuranReader';
import { TadabburView } from './components/TadabburView';
import { HifzView, type HifzSubTab } from './components/HifzView';
import { PrayerQiblaView } from './components/PrayerQiblaView';
import { AdhkarRuqyahView } from './components/AdhkarRuqyahView';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [theme, setTheme] = useState<ThemeMode>(() => storage.getTheme());
  const [fontSize, setFontSize] = useState<number>(() => storage.getFontSize());
  const [reciterId, setReciterId] = useState<string>(() => storage.getReciterId());
  const [bookmarks, setBookmarks] = useState<Bookmark[]>(() => storage.getBookmarks());
  const [lastRead, setLastRead] = useState(() => storage.getLastRead());
  const [khatmah, setKhatmah] = useState<KhatmahState>(() => storage.getKhatmah());
  const [hifzCards, setHifzCards] = useState<HifzCard[]>(() => storage.getHifzCards());
  const [city, setCity] = useState<CityPreset>(() => storage.getCity());
  const [adhkarProgress, setAdhkarProgress] = useState<Record<string, number>>(() =>
    storage.getAdhkarProgress()
  );
  const [tasbih, setTasbih] = useState(() => storage.getTasbih());
  const [adhanSettings, setAdhanSettings] = useState<AdhanSettings>(() =>
    storage.getAdhanSettings()
  );
  const [activeAdhanBanner, setActiveAdhanBanner] = useState<{
    title: string;
    muezzinName: string;
  } | null>(null);
  const adhanAudioRef = useRef<HTMLAudioElement | null>(null);
  const adhanObjUrlRef = useRef<string | null>(null);
  const firedAdhanKeysRef = useRef<Set<string>>(new Set());

  const activeReciter = useMemo(
    () => RECITERS.find((r) => r.id === reciterId) ?? RECITERS[0],
    [reciterId]
  );

  const handleUpdateLastRead = useCallback((surahNumber: number, ayahNumberInSurah: number) => {
    const next = { surahNumber, ayahNumberInSurah };
    setLastRead(next);
    storage.setLastRead(next);
  }, []);

  const [quran, setQuran] = useState<QuranData | null>(null);
  const quranAudio = useQuranAudio(activeReciter, handleUpdateLastRead, quran?.surahs);

  const handleOpenNightMode = (preferredSurahNumber?: number, preferredAyahIndex?: number) => {
    setNightModeOpen(true);
    if (!quran) return;

    // If audio is already active and no explicit override was passed, continue seamlessly!
    if (quranAudio.isActive && preferredSurahNumber === undefined && preferredAyahIndex === undefined) {
      if (!quranAudio.isPlaying) quranAudio.resume();
      return;
    }

    const targetNum = preferredSurahNumber ?? quranAudio.surah?.number ?? lastRead.surahNumber;
    const targetSurah = quran.surahs.find((s) => s.number === targetNum) ?? quran.surahs[0];
    if (!targetSurah) return;

    const targetIdx = preferredAyahIndex ?? 0;
    if (
      quranAudio.isActive &&
      quranAudio.surah?.number === targetSurah.number &&
      quranAudio.playingAyahIdx === targetIdx
    ) {
      if (!quranAudio.isPlaying) quranAudio.resume();
      return;
    }

    quranAudio.playAyah(targetSurah, targetIdx, true);
  };

  const [tafsir, setTafsir] = useState<Record<number, string> | null>(null);
  const [tafsirJalalayn, setTafsirJalalayn] = useState<Record<number, string> | null>(null);
  const [readerTarget, setReaderTarget] = useState<{ surah: number; ayah?: number }>({
    surah: lastRead.surahNumber,
    ayah: lastRead.ayahNumberInSurah,
  });
  const [hifzInitialTab, setHifzInitialTab] = useState<HifzSubTab>('tajweed');
  const [nightModeOpen, setNightModeOpen] = useState(false);
  const [ramadanMode, setRamadanMode] = useState<boolean>(() =>
    storage.getRamadanMode(getHijriParts().month === 9)
  );
  const [lockBarEnabled, setLockBarEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('mishkah_lock_bar') === 'true';
    } catch {
      return false;
    }
  });
  const [downloadedCount, setDownloadedCount] = useState(0);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(() => {
    if (isNativeAndroid()) return true;
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((navigator as Navigator & { standalone?: boolean }).standalone)
    );
  });
  const [toast, setToast] = useState<string | null>(null);

  const stopAdhanAudio = () => {
    if (adhanAudioRef.current) {
      adhanAudioRef.current.pause();
      adhanAudioRef.current.currentTime = 0;
    }
    setActiveAdhanBanner(null);
  };

  const playAdhanAudio = async (muezzin: Muezzin, title: string) => {
    try {
      if (adhanObjUrlRef.current) {
        URL.revokeObjectURL(adhanObjUrlRef.current);
        adhanObjUrlRef.current = null;
      }
      const cached = await getCachedAdhanUrl(muezzin.id);
      const src = cached ?? muezzin.url;
      if (cached) adhanObjUrlRef.current = cached;

      const audio = adhanAudioRef.current;
      if (!audio) return;
      audio.src = src;
      audio.volume = adhanSettings.volume;
      setActiveAdhanBanner({ title, muezzinName: muezzin.name });
      await audio.play();
    } catch {
      if (muezzin.fallbackUrl && adhanAudioRef.current) {
        try {
          adhanAudioRef.current.src = muezzin.fallbackUrl;
          adhanAudioRef.current.volume = adhanSettings.volume;
          await adhanAudioRef.current.play();
        } catch {
          showToast('تعذر تشغيل صوت الأذان — اضغط على الصفحة للسماح بالصوت');
          setActiveAdhanBanner(null);
        }
      } else {
        showToast('تعذر تشغيل صوت الأذان — تحقق من الاتصال أو احفظه دون إنترنت');
        setActiveAdhanBanner(null);
      }
    }
  };

  const [updateInfo, setUpdateInfo] = useState<AppUpdateInfo | null>(null);
  const [updateDismissed, setUpdateDismissed] = useState(false);

  // Native Android only: check GitHub Releases for a newer APK
  useEffect(() => {
    if (!isNativeAndroid()) return;
    checkForAppUpdate().then(setUpdateInfo);
  }, []);

  // Initialize native Android StatusBar & Adhan notification channel (no-op on web)
  useEffect(() => {
    initNativeAndroidChrome();
  }, []);

  // Sync native Android AlarmManager Adhan schedule whenever city or adhanSettings change
  useEffect(() => {
    syncNativeAdhanSchedule(city, adhanSettings).catch(() => {});
  }, [city, adhanSettings]);

  // Sync native Android Home Screen Prayer Widget + optional Lock Screen Prayer Bar
  useEffect(() => {
    syncNativePrayerWidgetAndLockBar(city, lockBarEnabled).catch(() => {});
  }, [city, lockBarEnabled]);

  // Global background Adhan scheduler (runs across all tabs)
  useEffect(() => {
    if (!adhanSettings.enabled) return;
    const timer = window.setInterval(() => {
      const now = new Date();
      const schedule = computePrayerSchedule(city.lat, city.lng, city.method, now);
      const trigger = checkDueAdhan(
        {
          fajr: schedule.fajr,
          dhuhr: schedule.dhuhr,
          asr: schedule.asr,
          maghrib: schedule.maghrib,
          isha: schedule.isha,
        },
        adhanSettings,
        now,
        firedAdhanKeysRef.current
      );
      if (!trigger) return;
      firedAdhanKeysRef.current.add(trigger.key);
      const prayerAr = PRAYER_LABELS_AR[trigger.prayer];
      const muezzin = MUEZZINS.find((m) => m.id === adhanSettings.muezzinId) ?? MUEZZINS[0];

      if (trigger.type === 'pre') {
        showPrayerNotification(
          `اقترب موعد صلاة ${prayerAr}`,
          `متبقي ${adhanSettings.preAlertMinutes} دقائق على أذان ${prayerAr}`
        );
        showToast(`متبقي ${adhanSettings.preAlertMinutes} دقائق على أذان ${prayerAr}`);
      } else {
        showPrayerNotification(
          `حان الآن موعد أذان ${prayerAr}`,
          `بصوت ${muezzin.name} — ${city.name}`
        );
        playAdhanAudio(muezzin, `حان الآن موعد أذان ${prayerAr}`);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [adhanSettings, city]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  // Apply theme to <html>
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    storage.setTheme(theme);
  }, [theme]);

  // Online/Offline & PWA Install listeners
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      setIsInstalled(true);
      setInstallPrompt(null);
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  // One-time daily occasion / Eid / Ramadan notification
  useEffect(() => {
    const occ = getActiveOccasion(new Date(), false);
    if (!occ) return;
    const todayKey = `mishkah_occ_notified_${new Date().toISOString().slice(0, 10)}`;
    try {
      if (localStorage.getItem(todayKey)) return;
      localStorage.setItem(todayKey, occ.id);
      showPrayerNotification(occ.title, occ.greeting);
    } catch {
      // ignore
    }
  }, []);

  // Load bundled offline-first Quran & Tafsir datasets
  useEffect(() => {
    fetch('/data/quran-uthmani.json')
      .then((r) => r.json())
      .then((data: QuranData) => setQuran(data))
      .catch(() => {});

    fetch('/data/tafsir-muyassar.json')
      .then((r) => r.json())
      .then((data: Record<number, string>) => setTafsir(data))
      .catch(() => {});

    fetch('/data/tafsir-jalalayn.json')
      .then((r) => r.json())
      .then((data: Record<number, string>) => setTafsirJalalayn(data))
      .catch(() => {});

    refreshDownloadedCount();
  }, []);

  const refreshDownloadedCount = () => {
    listDownloadedSurahs().then((list) => setDownloadedCount(list.length));
  };

  const handleInstallPwa = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    setInstallPrompt(null);
  };

  const handleOpenSurah = (surahNumber: number, ayahNumberInSurah?: number) => {
    setReaderTarget({ surah: surahNumber, ayah: ayahNumberInSurah });
    setActiveTab('quran');
  };

  const handleToggleBookmark = (b: Bookmark) => {
    const exists = bookmarks.some((x) => x.globalAyah === b.globalAyah);
    const next = exists
      ? bookmarks.filter((x) => x.globalAyah !== b.globalAyah)
      : [b, ...bookmarks];
    setBookmarks(next);
    storage.setBookmarks(next);
    showToast(exists ? 'تمت إزالة العلامة المرجعية' : 'تم حفظ العلامة المرجعية');
  };

  const handleAddToHifz = (surahNumber: number, surahName: string, ayahNum: number) => {
    const card = createHifzCard(surahNumber, surahName, ayahNum, ayahNum);
    if (hifzCards.some((c) => c.id === card.id)) {
      showToast('هذه الآية مضافة بالفعل إلى جدول المراجعة الذكية');
      return;
    }
    const next = [card, ...hifzCards];
    setHifzCards(next);
    storage.setHifzCards(next);
    showToast('تمت إضافة الآية إلى جدول الحفظ الذكي (FSRS)');
  };

  return (
    <Layout
      activeTab={activeTab}
      onTabChange={setActiveTab}
      theme={theme}
      onThemeChange={setTheme}
      isOnline={isOnline}
      canInstall={Boolean(installPrompt)}
      isInstalled={isInstalled}
      onInstallPwa={handleInstallPwa}
      ramadanMode={ramadanMode}
      onToggleRamadanMode={() => {
        const next = !ramadanMode;
        setRamadanMode(next);
        storage.setRamadanMode(next);
        showToast(next ? 'تم تفعيل وضع رمضان والمناسبات' : 'تم إيقاف وضع رمضان');
      }}
    >
      {activeTab === 'home' && (
        <HomeView
          quran={quran}
          tafsir={tafsir}
          city={city}
          lastRead={lastRead}
          khatmah={khatmah}
          hifzCards={hifzCards}
          downloadedCount={downloadedCount}
          onNavigate={setActiveTab}
          onOpenSurah={handleOpenSurah}
          onOpenTajweed={() => {
            setHifzInitialTab('tajweed');
            setActiveTab('hifz');
          }}
          quranAudio={quranAudio}
          reciterId={reciterId}
          onReciterChange={(id) => {
            setReciterId(id);
            storage.setReciterId(id);
            quranAudio.stop();
          }}
          onOpenNightMode={handleOpenNightMode}
          ramadanMode={ramadanMode}
        />
      )}

      {activeTab === 'quran' && (
        <QuranReader
          quran={quran}
          tafsir={tafsir}
          tafsirJalalayn={tafsirJalalayn}
          initialSurah={readerTarget.surah}
          initialAyah={readerTarget.ayah}
          fontSize={fontSize}
          onFontSizeChange={(n) => {
            setFontSize(n);
            storage.setFontSize(n);
          }}
          reciterId={reciterId}
          onReciterChange={(id) => {
            setReciterId(id);
            storage.setReciterId(id);
          }}
          bookmarks={bookmarks}
          onToggleBookmark={handleToggleBookmark}
          onUpdateLastRead={handleUpdateLastRead}
          onAddToHifz={handleAddToHifz}
          onDownloadedListChanged={refreshDownloadedCount}
          quranAudio={quranAudio}
          onOpenNightMode={handleOpenNightMode}
        />
      )}

      {activeTab === 'tadabbur' && (
        <TadabburView
          quran={quran}
          onOpenSurah={handleOpenSurah}
          onPlayFromAyah={(surah, ayahIdx) => quranAudio.playAyah(surah, ayahIdx, true)}
        />
      )}

      {activeTab === 'hifz' && (
        <HifzView
          quran={quran}
          hifzCards={hifzCards}
          onUpdateHifzCards={(next) => {
            setHifzCards(next);
            storage.setHifzCards(next);
          }}
          khatmah={khatmah}
          onUpdateKhatmah={(next) => {
            setKhatmah(next);
            storage.setKhatmah(next);
          }}
          onOpenSurah={handleOpenSurah}
          initialSubTab={hifzInitialTab}
        />
      )}

      {activeTab === 'prayer' && (
        <PrayerQiblaView
          city={city}
          onCityChange={(next) => {
            setCity(next);
            storage.setCity(next);
          }}
          adhanSettings={adhanSettings}
          onAdhanSettingsChange={(next) => {
            setAdhanSettings(next);
            storage.setAdhanSettings(next);
          }}
          isAdhanPlaying={Boolean(activeAdhanBanner)}
          onPreviewAdhan={(m) => playAdhanAudio(m, 'معاينة صوت الأذان')}
          onStopAdhan={stopAdhanAudio}
          lockBarEnabled={lockBarEnabled}
          onToggleLockBar={() => {
            const next = !lockBarEnabled;
            setLockBarEnabled(next);
            try {
              localStorage.setItem('mishkah_lock_bar', String(next));
            } catch {
              // ignore
            }
          }}
        />
      )}

      {activeTab === 'adhkar' && (
        <AdhkarRuqyahView
          surahs={quran?.surahs ?? []}
          defaultReciterId={reciterId}
          onStopMainAudio={() => quranAudio.stop()}
          adhkarProgress={adhkarProgress}
          onUpdateAdhkarProgress={(next) => {
            setAdhkarProgress(next);
            storage.setAdhkarProgress(next);
          }}
          tasbih={tasbih}
          onUpdateTasbih={(count, total) => {
            setTasbih({ count, total });
            storage.setTasbih(count, total);
          }}
        />
      )}

      <GlobalAudioBar
        audio={quranAudio}
        reciter={activeReciter}
        onOpenCurrentSurah={handleOpenSurah}
        onOpenNightMode={() => handleOpenNightMode()}
      />

      <NightListeningMode
        open={nightModeOpen}
        onClose={() => setNightModeOpen(false)}
        audio={quranAudio}
        reciter={activeReciter}
      />

      <audio
        ref={adhanAudioRef}
        onEnded={() => setActiveAdhanBanner(null)}
        preload="none"
      />

      {activeAdhanBanner && (
        <div
          className="fixed bottom-20 md:bottom-6 right-4 left-4 md:left-auto md:max-w-md z-50 mishkah-card mishkah-ornament-border p-4 space-y-2.5 shadow-2xl"
          role="alert"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center text-white animate-pulse"
                style={{ backgroundColor: 'var(--brand-primary)' }}
              >
                <Volume2 className="w-5 h-5" />
              </div>
              <div>
                <div className="font-bold text-sm" style={{ color: 'var(--brand-primary)' }}>
                  {activeAdhanBanner.title}
                </div>
                <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  {activeAdhanBanner.muezzinName}
                </div>
              </div>
            </div>
            <button
              onClick={stopAdhanAudio}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-red-600 cursor-pointer"
            >
              <Square className="w-3 h-3" />
              <span>إيقاف</span>
            </button>
          </div>
          <p
            className="font-amiri text-sm leading-relaxed p-2.5 rounded-xl"
            style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}
          >
            <strong className="font-sans text-[11px] block mb-0.5" style={{ color: 'var(--accent-gold)' }}>
              الدعاء بعد الأذان:
            </strong>
            {DUA_AFTER_ADHAN}
          </p>
        </div>
      )}

      {updateInfo && !updateDismissed && (
        <div
          className="fixed top-2 inset-x-3 z-[60] mishkah-card mishkah-ornament-border p-3 flex items-center justify-between gap-3 shadow-2xl"
          role="alert"
        >
          <div className="min-w-0 text-right">
            <div className="text-xs font-bold" style={{ color: 'var(--brand-primary)' }}>
              يتوفر إصدار جديد من مِشكاة ({updateInfo.latestVersion})
            </div>
            <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              إصدارك الحالي {APP_VERSION}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={updateInfo.downloadUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-xl text-xs font-bold text-white"
              style={{ backgroundColor: 'var(--brand-primary)' }}
            >
              تحميل التحديث
            </a>
            <button
              onClick={() => setUpdateDismissed(true)}
              className="px-2.5 py-1.5 rounded-xl text-xs font-bold border cursor-pointer"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
            >
              لاحقاً
            </button>
          </div>
        </div>
      )}

      {toast && (
        <div
          className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-2xl text-xs font-bold text-white shadow-xl"
          style={{ backgroundColor: 'var(--brand-primary)' }}
        >
          {toast}
        </div>
      )}
    </Layout>
  );
}

export default App;
