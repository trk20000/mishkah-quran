import React, { useEffect, useState } from 'react';
import {
  Compass,
  MapPin,
  Clock,
  Navigation,
  RefreshCw,
  Bell,
  BellOff,
  Volume2,
  Square,
  Download,
  CheckCircle2,
} from 'lucide-react';
import type { CityPreset } from '../types';
import { CITY_PRESETS, resolveArabicCityFromCoords } from '../data/cities';
import { MUEZZINS, type Muezzin } from '../data/muezzins';
import {
  PRAYER_LABELS_AR,
  downloadAdhanOffline,
  isAdhanCached,
  isBundledOfflineMuezzin,
  requestNotificationPermission,
  type AdhanSettings,
  type ObligatoryPrayerKey,
} from '../lib/adhanEngine';
import {
  computePrayerSchedule,
  formatCountdown,
  formatTimeArabic,
  getHijriDateArabic,
} from '../lib/prayer';
import { toArabicDigits } from '../lib/arabic';
import { formatBytesArabic } from '../lib/audioCache';
import {
  checkNativeAdhanPermissions,
  isNativeAndroid,
  openNativeBatterySettings,
  openNativeExactAlarmSettings,
  scheduleNativeTestAdhan,
  type NativeAdhanPermissions,
} from '../lib/nativeAndroid';

interface PrayerQiblaViewProps {
  city: CityPreset;
  onCityChange: (city: CityPreset) => void;
  adhanSettings: AdhanSettings;
  onAdhanSettingsChange: (next: AdhanSettings) => void;
  isAdhanPlaying: boolean;
  onPreviewAdhan: (muezzin: Muezzin) => void;
  onStopAdhan: () => void;
  lockBarEnabled: boolean;
  onToggleLockBar: () => void;
}

export const PrayerQiblaView: React.FC<PrayerQiblaViewProps> = ({
  city,
  onCityChange,
  adhanSettings,
  onAdhanSettingsChange,
  isAdhanPlaying,
  onPreviewAdhan,
  onStopAdhan,
  lockBarEnabled,
  onToggleLockBar,
}) => {
  const [now, setNow] = useState(() => new Date());
  const [hanafiAsr, setHanafiAsr] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState('');
  const [compassHeading, setCompassHeading] = useState<number | null>(null);
  const [compassActive, setCompassActive] = useState(false);
  const [notifStatus, setNotifStatus] = useState<string>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );
  const [adhanCached, setAdhanCached] = useState(false);
  const [downloadingAdhan, setDownloadingAdhan] = useState(false);
  const [adhanNote, setAdhanNote] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [nativePerms, setNativePerms] = useState<NativeAdhanPermissions | null>(null);
  const [testCountdown, setTestCountdown] = useState<number>(0);

  const isAndroidApp = isNativeAndroid();

  useEffect(() => {
    if (!isAndroidApp) return;
    const refreshPerms = () => {
      checkNativeAdhanPermissions().then((res) => {
        if (res) setNativePerms(res);
      });
    };
    refreshPerms();
    const onFocus = () => refreshPerms();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [isAndroidApp, adhanSettings.enabled]);

  useEffect(() => {
    if (testCountdown <= 0) return;
    const t = setTimeout(() => setTestCountdown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [testCountdown]);

  const handleScheduleTestAdhan = async () => {
    const res = await scheduleNativeTestAdhan(selectedMuezzin.id, 10);
    if (res) {
      setTestCountdown(10);
      setAdhanNote({
        type: 'success',
        text: 'تمت جدولة أذان تجريبي بعد ١٠ ثوانٍ — يمكنك قفل الشاشة الآن للتأكد من عمل الأذان تلقائياً!',
      });
    }
  };

  const selectedMuezzin = MUEZZINS.find((m) => m.id === adhanSettings.muezzinId) ?? MUEZZINS[0];
  const isBundledNative = isBundledOfflineMuezzin(selectedMuezzin.id);

  useEffect(() => {
    let mounted = true;
    setAdhanNote(null);
    isAdhanCached(selectedMuezzin.id).then((ok) => {
      if (mounted) setAdhanCached(ok);
    });
    return () => {
      mounted = false;
    };
  }, [selectedMuezzin.id]);

  const handleToggleAdhanMaster = async () => {
    const nextEnabled = !adhanSettings.enabled;
    if (nextEnabled) {
      const perm = await requestNotificationPermission();
      setNotifStatus(perm);
    }
    onAdhanSettingsChange({ ...adhanSettings, enabled: nextEnabled });
  };

  const handleDownloadAdhan = async () => {
    if (downloadingAdhan) return;
    setDownloadingAdhan(true);
    setAdhanNote(null);
    try {
      const bytes = await downloadAdhanOffline(selectedMuezzin);
      setAdhanCached(true);
      setAdhanNote({
        type: 'success',
        text:
          bytes > 0
            ? `تم حفظ أذان ${selectedMuezzin.name} للعمل دون إنترنت (${formatBytesArabic(bytes)})`
            : `صوت ${selectedMuezzin.name} مُدمج بالفعل داخل التطبيق للعمل دون إنترنت`,
      });
    } catch {
      setAdhanNote({
        type: 'error',
        text: 'تعذر تحميل صوت الأذان حالياً — تحقق من اتصال الإنترنت وحاول مجدداً',
      });
    } finally {
      setDownloadingAdhan(false);
    }
  };

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const schedule = computePrayerSchedule(city.lat, city.lng, city.method, now, hanafiAsr);
  const hijriDate = getHijriDateArabic(now);
  const countdown = formatCountdown(schedule.nextPrayerTime, now);

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      setLocError('المتصفح لا يدعم تحديد الموقع التلقائي.');
      return;
    }
    setLocating(true);
    setLocError('');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const resolved = await resolveArabicCityFromCoords(lat, lng);
        onCityChange({
          name: resolved.name,
          country: resolved.country,
          lat,
          lng,
          method: city.method,
        });
        setLocating(false);
      },
      () => {
        setLocError('تعذر الوصول للموقع الجغرافي. يمكنك اختيار مدينتك من القائمة.');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const enableCompass = async () => {
    try {
      const DeviceOrientationEventWithPerm = DeviceOrientationEvent as unknown as {
        requestPermission?: () => Promise<'granted' | 'denied'>;
      };
      if (typeof DeviceOrientationEventWithPerm?.requestPermission === 'function') {
        const perm = await DeviceOrientationEventWithPerm.requestPermission();
        if (perm !== 'granted') return;
      }
      setCompassActive(true);
    } catch {
      setCompassActive(true);
    }
  };

  useEffect(() => {
    if (!compassActive) return;
    const handler = (ev: DeviceOrientationEvent) => {
      const webkitHeading = (ev as DeviceOrientationEvent & { webkitCompassHeading?: number })
        .webkitCompassHeading;
      if (typeof webkitHeading === 'number') {
        setCompassHeading(webkitHeading);
      } else if (typeof ev.alpha === 'number') {
        setCompassHeading((360 - ev.alpha) % 360);
      }
    };
    window.addEventListener('deviceorientation', handler, true);
    return () => window.removeEventListener('deviceorientation', handler, true);
  }, [compassActive]);

  const relativeQiblaRotation =
    compassHeading !== null
      ? (schedule.qiblaDirection - compassHeading + 360) % 360
      : schedule.qiblaDirection;

  const prayerRows = [
    { key: 'الفجر', time: schedule.fajr },
    { key: 'الشروق', time: schedule.sunrise },
    { key: 'الظهر', time: schedule.dhuhr },
    { key: 'العصر', time: schedule.asr },
    { key: 'المغرب', time: schedule.maghrib },
    { key: 'العشاء', time: schedule.isha },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <Compass className="w-6 h-6" style={{ color: 'var(--brand-primary)' }} />
            <span>مواقيت الصلاة واتجاه القبلة</span>
          </h2>
          <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
            حساب فلكي دقيق يعمل محلياً دون إنترنت • {hijriDate}
          </p>
        </div>

        <button
          onClick={handleLocateMe}
          disabled={locating}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer self-start"
          style={{ backgroundColor: 'var(--brand-primary)' }}
        >
          {locating ? <RefreshCw className="w-4 h-4 animate-spin" /> : <MapPin className="w-4 h-4" />}
          <span>تحديد موقعي تلقائياً (GPS)</span>
        </button>
      </div>

      {locError && (
        <div className="p-3 rounded-xl text-xs bg-amber-500/15 text-amber-700">{locError}</div>
      )}

      {/* Location & Method Controls */}
      <div className="mishkah-card p-4 grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
        <div>
          <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
            المدينة
          </label>
          <select
            value={CITY_PRESETS.find((c) => c.name === city.name) ? city.name : 'custom'}
            onChange={(e) => {
              const preset = CITY_PRESETS.find((c) => c.name === e.target.value);
              if (preset) onCityChange(preset);
            }}
            className="w-full px-3 py-2 rounded-xl border text-sm"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            {CITY_PRESETS.map((c) => (
              <option key={c.name} value={c.name}>
                {c.name} — {c.country}
              </option>
            ))}
            {!CITY_PRESETS.some((c) => c.name === city.name) && (
              <option value="custom">{city.name} ({city.country})</option>
            )}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
            طريقة الحساب المعتمدة
          </label>
          <select
            value={city.method}
            onChange={(e) =>
              onCityChange({ ...city, method: e.target.value as CityPreset['method'] })
            }
            className="w-full px-3 py-2 rounded-xl border text-sm"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <option value="Egyptian">الهيئة المصرية العامة للمساحة</option>
            <option value="UmmAlQura">تقويم أم القرى (مكة المكرمة)</option>
            <option value="MuslimWorldLeague">رابطة العالم الإسلامي</option>
            <option value="Dubai">دبي والإمارات</option>
            <option value="Qatar">قطر</option>
            <option value="Kuwait">الكويت</option>
            <option value="Karachi">جامعة العلوم الإسلامية (كراتشي)</option>
            <option value="NorthAmerica">أمريكا الشمالية (ISNA)</option>
          </select>
        </div>

        <label className="flex items-center gap-2.5 p-2.5 rounded-xl border cursor-pointer text-xs font-semibold" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-elevated)' }}>
          <input
            type="checkbox"
            checked={hanafiAsr}
            onChange={(e) => setHanafiAsr(e.target.checked)}
            className="accent-emerald-700 w-4 h-4"
          />
          <span>حساب وقت العصر على المذهب الحنفي</span>
        </label>
      </div>

      {/* Main Split: Prayer Times + Qibla Compass */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Prayer Times Card */}
        <div className="lg:col-span-7 mishkah-card p-6 space-y-5">
          <div className="flex items-center justify-between pb-4 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
            <div>
              <span className="text-xs font-semibold" style={{ color: 'var(--accent-gold)' }}>
                الصلاة القادمة
              </span>
              <h3 className="text-2xl font-bold mt-0.5" style={{ color: 'var(--brand-primary)' }}>
                {schedule.nextPrayer}
              </h3>
            </div>
            <div className="text-left">
              <div className="text-xs" style={{ color: 'var(--text-muted)' }}>الوقت المتبقي</div>
              <div className="text-2xl font-mono font-bold mt-0.5" dir="ltr">
                {countdown}
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            {prayerRows.map((row) => {
              const isNext = row.key === schedule.nextPrayer;
              return (
                <div
                  key={row.key}
                  className="flex items-center justify-between p-3.5 rounded-2xl border transition-all"
                  style={{
                    backgroundColor: isNext ? 'var(--brand-soft)' : 'var(--bg-elevated)',
                    borderColor: isNext ? 'var(--brand-primary)' : 'var(--border-subtle)',
                  }}
                >
                  <div className="flex items-center gap-3">
                    <Clock
                      className="w-4 h-4"
                      style={{ color: isNext ? 'var(--brand-primary)' : 'var(--text-muted)' }}
                    />
                    <span className="font-bold text-base">{row.key}</span>
                    {isNext && (
                      <span
                        className="text-[10px] font-bold px-2 py-0.5 rounded-full text-white"
                        style={{ backgroundColor: 'var(--brand-primary)' }}
                      >
                        التالية
                      </span>
                    )}
                  </div>
                  <span className="font-bold text-base" style={{ color: isNext ? 'var(--brand-primary)' : 'var(--text-primary)' }}>
                    {formatTimeArabic(row.time)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Live Qibla Compass Card */}
        <div className="lg:col-span-5 mishkah-card p-6 flex flex-col items-center justify-between text-center space-y-5">
          <div>
            <h3 className="text-lg font-bold">بوصلة القبلة الشريفة</h3>
            <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
              الزاوية نحو الكعبة المشرفة من {city.name}:{' '}
              <strong style={{ color: 'var(--brand-primary)' }}>
                {toArabicDigits(schedule.qiblaDirection)}°
              </strong>{' '}
              مع عقارب الساعة من الشمال
            </p>
          </div>

          {/* Visual Compass */}
          <div className="relative w-60 h-60 flex items-center justify-center">
            <div
              className="absolute inset-0 rounded-full border-4 flex items-center justify-center"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-elevated)',
              }}
            >
              <span className="absolute top-2.5 text-xs font-bold" style={{ color: 'var(--brand-primary)' }}>ش</span>
              <span className="absolute bottom-2.5 text-xs font-bold" style={{ color: 'var(--text-muted)' }}>ج</span>
              <span className="absolute right-3 text-xs font-bold" style={{ color: 'var(--text-muted)' }}>ق</span>
              <span className="absolute left-3 text-xs font-bold" style={{ color: 'var(--text-muted)' }}>غ</span>
            </div>

            {/* Rotating Qibla Pointer */}
            <div
              className="w-44 h-44 flex items-center justify-center transition-transform duration-300 ease-out"
              style={{ transform: `rotate(${relativeQiblaRotation}deg)` }}
            >
              <div className="flex flex-col items-center -translate-y-6">
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center shadow-lg text-white mb-1"
                  style={{ backgroundColor: 'var(--brand-primary)' }}
                  title="اتجاه الكعبة المشرفة"
                >
                  <Navigation className="w-5 h-5" />
                </div>
                <div
                  className="w-1 h-16 rounded-full"
                  style={{ backgroundColor: 'var(--accent-gold)' }}
                />
              </div>
            </div>

            <div
              className="w-4 h-4 rounded-full z-10 border-2"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--brand-primary)' }}
            />
          </div>

          <div className="space-y-2 w-full">
            <button
              onClick={enableCompass}
              className="w-full py-2.5 px-4 rounded-xl text-xs font-bold border cursor-pointer transition-colors"
              style={{
                backgroundColor: compassActive ? 'var(--brand-soft)' : 'var(--bg-elevated)',
                borderColor: compassActive ? 'var(--brand-primary)' : 'var(--border-subtle)',
                color: compassActive ? 'var(--brand-primary)' : 'var(--text-primary)',
              }}
            >
              {compassActive
                ? compassHeading !== null
                  ? `البوصلة الحية مفعّلة (${toArabicDigits(Math.round(compassHeading))}°)`
                  : 'تم تفعيل مستشعر البوصلة (تعمل على الهواتف الذكية)'
                : 'تفعيل البوصلة الحية للهاتف'}
            </button>
            <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              على أجهزة الحاسوب يُشير السهم إلى زاوية القبلة الدقيقة نسبةً للشمال الجغرافي.
            </p>
          </div>
        </div>
      </div>

      {/* Adhan Reminders & Famous Muezzins Studio */}
      <section className="mishkah-card p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
          <div>
            <h3 className="text-lg font-bold flex items-center gap-2" style={{ color: 'var(--brand-primary)' }}>
              {adhanSettings.enabled ? <Bell className="w-5 h-5" /> : <BellOff className="w-5 h-5" />}
              <span>تفعيل التذكير بالأذان بأصوات مشاهير المشايخ</span>
            </h3>
            <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
              يعمل تلقائياً عند دخول وقت الصلاة مع إشعار النظام ودعاء ما بعد الأذان، ويدعم الحفظ دون إنترنت.
            </p>
          </div>

          <button
            onClick={handleToggleAdhanMaster}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer self-start transition-all"
            style={{
              backgroundColor: adhanSettings.enabled ? '#15803d' : 'var(--brand-primary)',
            }}
          >
            {adhanSettings.enabled ? <Bell className="w-4 h-4" /> : <BellOff className="w-4 h-4" />}
            <span>{adhanSettings.enabled ? 'التذكير بالأذان مفعّل' : 'تفعيل التذكير بالأذان'}</span>
          </button>
        </div>

        {/* Muezzin Selector + Preview + Offline Save */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
          <div className="lg:col-span-5">
            <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              اختر صوت المؤذن / الشيخ ({toArabicDigits(MUEZZINS.length)} أصوات)
            </label>
            <select
              aria-label="اختيار صوت المؤذن"
              value={adhanSettings.muezzinId}
              onChange={(e) => {
                if (isAdhanPlaying) onStopAdhan();
                onAdhanSettingsChange({ ...adhanSettings, muezzinId: e.target.value });
              }}
              className="w-full px-3.5 py-2.5 rounded-xl border text-sm font-semibold"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              {MUEZZINS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} — {m.subtitle}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-3">
            <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              تنبيه قبل الأذان
            </label>
            <select
              aria-label="تنبيه قبل الأذان"
              value={adhanSettings.preAlertMinutes}
              onChange={(e) =>
                onAdhanSettingsChange({
                  ...adhanSettings,
                  preAlertMinutes: Number(e.target.value) as AdhanSettings['preAlertMinutes'],
                })
              }
              className="w-full px-3.5 py-2.5 rounded-xl border text-sm"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <option value={0}>عند وقت الأذان فقط</option>
              <option value={5}>قبل الأذان بـ 5 دقائق</option>
              <option value={10}>قبل الأذان بـ 10 دقائق</option>
              <option value={15}>قبل الأذان بـ 15 دقيقة</option>
            </select>
          </div>

          <div className="lg:col-span-4 flex flex-wrap items-center gap-2">
            <button
              onClick={() => (isAdhanPlaying ? onStopAdhan() : onPreviewAdhan(selectedMuezzin))}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer"
              style={{ backgroundColor: isAdhanPlaying ? '#dc2626' : 'var(--brand-primary)' }}
            >
              {isAdhanPlaying ? <Square className="w-3.5 h-3.5" /> : <Volume2 className="w-4 h-4" />}
              <span>{isAdhanPlaying ? 'إيقاف الأذان' : 'تجربة الصوت'}</span>
            </button>

            {adhanCached ? (
              <span className="inline-flex items-center gap-1 px-3 py-2.5 rounded-xl text-xs font-bold text-emerald-600 border" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-elevated)' }}>
                <CheckCircle2 className="w-4 h-4" />
                <span>{isBundledNative ? 'مُدمج دون إنترنت' : 'محفوظ دون إنترنت'}</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={handleDownloadAdhan}
                disabled={downloadingAdhan}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold border cursor-pointer disabled:opacity-60"
                style={{
                  backgroundColor: 'var(--brand-soft)',
                  borderColor: 'var(--brand-primary)',
                  color: 'var(--brand-primary)',
                }}
              >
                {downloadingAdhan ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>{downloadingAdhan ? 'جاري الحفظ...' : 'حفظ دون إنترنت'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Inline immediate feedback right below the download button */}
        {adhanNote && (
          <div
            className="px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 border"
            style={{
              backgroundColor:
                adhanNote.type === 'success' ? 'rgba(16, 185, 129, 0.12)' : 'rgba(245, 158, 11, 0.14)',
              borderColor:
                adhanNote.type === 'success' ? 'rgba(16, 185, 129, 0.35)' : 'rgba(245, 158, 11, 0.4)',
              color: adhanNote.type === 'success' ? '#047857' : '#b45309',
            }}
          >
            {adhanNote.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <BellOff className="w-4 h-4 shrink-0" />
            )}
            <span>{adhanNote.text}</span>
          </div>
        )}

        {/* Per-Prayer Toggles */}
        <div className="space-y-2">
          <div className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
            الصلوات المفعّل لها الأذان:
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as ObligatoryPrayerKey[]).map((key) => {
              const active = adhanSettings.prayers[key];
              return (
                <button
                  key={key}
                  onClick={() =>
                    onAdhanSettingsChange({
                      ...adhanSettings,
                      prayers: { ...adhanSettings.prayers, [key]: !active },
                    })
                  }
                  className="flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-xs font-bold cursor-pointer transition-all"
                  style={{
                    backgroundColor: active ? 'var(--brand-soft)' : 'var(--bg-elevated)',
                    borderColor: active ? 'var(--brand-primary)' : 'var(--border-subtle)',
                    color: active ? 'var(--brand-primary)' : 'var(--text-muted)',
                  }}
                >
                  <span>{PRAYER_LABELS_AR[key]}</span>
                  {active ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Native Android Adhan Reliability Diagnostics & 10-Second Lock-Screen Test */}
        {isAndroidApp && (
          <div
            className="p-4 rounded-2xl border space-y-3"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold" style={{ color: 'var(--brand-primary)' }}>
                  ضمان عمل الأذان في الخلفية وعند قفل الشاشة (أندرويد)
                </div>
                <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                  يستخدم التطبيق منبّه النظام الدقيق (AlarmClock) ليعمل الأذان حتى عند إغلاق التطبيق أو قفل الشاشة.
                </p>
              </div>
              <button
                type="button"
                onClick={handleScheduleTestAdhan}
                disabled={testCountdown > 0}
                className="px-3.5 py-2 rounded-xl text-xs font-bold text-white shrink-0 cursor-pointer disabled:opacity-60"
                style={{ backgroundColor: 'var(--brand-primary)' }}
              >
                {testCountdown > 0
                  ? `سيرنّ الأذان خلال ${toArabicDigits(testCountdown)} ث...`
                  : 'تجربة الأذان التلقائي (بعد ١٠ ث)'}
              </button>
            </div>

            {nativePerms && (!nativePerms.exactAlarmAllowed || !nativePerms.batteryExempt || !nativePerms.notificationsEnabled) && (
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t text-[11px]" style={{ borderColor: 'var(--border-subtle)' }}>
                {!nativePerms.exactAlarmAllowed && (
                  <button
                    type="button"
                    onClick={() => openNativeExactAlarmSettings()}
                    className="px-3 py-1.5 rounded-xl font-bold bg-amber-500/20 text-amber-800 border border-amber-500/40 cursor-pointer"
                  >
                    ⚠ تفعيل إذن المنبّه الدقيق
                  </button>
                )}
                {!nativePerms.batteryExempt && (
                  <button
                    type="button"
                    onClick={() => openNativeBatterySettings()}
                    className="px-3 py-1.5 rounded-xl font-bold bg-amber-500/20 text-amber-800 border border-amber-500/40 cursor-pointer"
                  >
                    ⚡ استثناء مِشكاة من توفير البطارية (مهم لهواتف هونر/سامسونج)
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Lock Screen Prayer Bar + Home Widget Info (Android) */}
        <div
          className="p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="space-y-1">
            <div className="text-xs font-bold" style={{ color: 'var(--brand-primary)' }}>
              شريط مواقيت الصلاة على شاشة القفل + ويدجت الشاشة الرئيسية
            </div>
            <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              يمكنك إظهار مواقيت الصلوات الخمس بشكل ثابت على شاشة القفل، كما يمكنك إضافة <strong>ويدجت «مِشكاة»</strong> للشاشة الرئيسية بالضغط المطول على شاشة هاتفك ← Widgets ← مِشكاة.
            </p>
          </div>
          <button
            onClick={onToggleLockBar}
            className="px-4 py-2 rounded-xl text-xs font-bold shrink-0 cursor-pointer transition-colors"
            style={{
              backgroundColor: lockBarEnabled ? 'var(--brand-primary)' : 'var(--bg-surface)',
              color: lockBarEnabled ? '#fff' : 'var(--text-primary)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            {lockBarEnabled ? 'شريط شاشة القفل مفعّل ✓' : 'تفعيل شريط شاشة القفل'}
          </button>
        </div>

        {/* Volume & Status */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="flex items-center gap-2">
            <Volume2 className="w-4 h-4" style={{ color: 'var(--text-muted)' }} />
            <span>مستوى الصوت:</span>
            <input
              type="range"
              min={0.2}
              max={1}
              step={0.1}
              value={adhanSettings.volume}
              onChange={(e) =>
                onAdhanSettingsChange({ ...adhanSettings, volume: Number(e.target.value) })
              }
              className="w-28 accent-emerald-700"
            />
            <span className="font-mono">{toArabicDigits(Math.round(adhanSettings.volume * 100))}%</span>
          </div>
          <span style={{ color: 'var(--text-muted)' }}>
            {notifStatus === 'granted'
              ? 'إشعارات المتصفح مفعّلة بنجاح'
              : notifStatus === 'denied'
                ? 'إشعارات المتصفح محجوبة — سيُشغّل الأذان صوتياً عند فتح التطبيق'
                : 'اضغط «تفعيل التذكير بالأذان» لمنح إذن الإشعارات'}
          </span>
        </div>
      </section>
    </div>
  );
};
