import {
  CalculationMethod,
  Coordinates,
  PrayerTimes,
  Qibla,
  Prayer,
  Madhab,
} from 'adhan';
import type { CityPreset } from '../types';

export interface PrayerSchedule {
  fajr: Date;
  sunrise: Date;
  dhuhr: Date;
  asr: Date;
  maghrib: Date;
  isha: Date;
  currentPrayer: string;
  nextPrayer: string;
  nextPrayerTime: Date | null;
  qiblaDirection: number;
}

export function getCalculationParams(method: CityPreset['method']) {
  switch (method) {
    case 'Egyptian':
      return CalculationMethod.Egyptian();
    case 'UmmAlQura':
      return CalculationMethod.UmmAlQura();
    case 'Karachi':
      return CalculationMethod.Karachi();
    case 'NorthAmerica':
      return CalculationMethod.NorthAmerica();
    case 'Dubai':
      return CalculationMethod.Dubai();
    case 'Kuwait':
      return CalculationMethod.Kuwait();
    case 'Qatar':
      return CalculationMethod.Qatar();
    case 'MuslimWorldLeague':
    default:
      return CalculationMethod.MuslimWorldLeague();
  }
}

export function prayerKeyToArabic(prayer: (typeof Prayer)[keyof typeof Prayer]): string {
  switch (prayer) {
    case Prayer.Fajr:
      return 'الفجر';
    case Prayer.Sunrise:
      return 'الشروق';
    case Prayer.Dhuhr:
      return 'الظهر';
    case Prayer.Asr:
      return 'العصر';
    case Prayer.Maghrib:
      return 'المغرب';
    case Prayer.Isha:
      return 'العشاء';
    default:
      return 'الفجر';
  }
}

export function computePrayerSchedule(
  lat: number,
  lng: number,
  method: CityPreset['method'] = 'Egyptian',
  date = new Date(),
  hanafiAsr = false
): PrayerSchedule {
  const coordinates = new Coordinates(lat, lng);
  const params = getCalculationParams(method);
  if (hanafiAsr) {
    params.madhab = Madhab.Hanafi;
  }

  const times = new PrayerTimes(coordinates, date, params);
  const current = times.currentPrayer(date);
  let next = times.nextPrayer(date);
  let nextTime = times.timeForPrayer(next);

  // If after Isha, compute tomorrow's Fajr
  if (!nextTime || next === Prayer.None) {
    const tomorrow = new Date(date.getTime() + 24 * 60 * 60 * 1000);
    const tomorrowTimes = new PrayerTimes(coordinates, tomorrow, params);
    next = Prayer.Fajr;
    nextTime = tomorrowTimes.fajr;
  }

  const qiblaDirection = Number(Qibla(coordinates).toFixed(1));

  return {
    fajr: times.fajr,
    sunrise: times.sunrise,
    dhuhr: times.dhuhr,
    asr: times.asr,
    maghrib: times.maghrib,
    isha: times.isha,
    currentPrayer: prayerKeyToArabic(current),
    nextPrayer: prayerKeyToArabic(next),
    nextPrayerTime: nextTime,
    qiblaDirection,
  };
}

export function formatTimeArabic(date: Date): string {
  return new Intl.DateTimeFormat('ar-EG', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

export function getHijriDateArabic(date = new Date()): string {
  try {
    return new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat('ar-EG', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(date);
  }
}

export function formatCountdown(target: Date | null, now = new Date()): string {
  if (!target) return '--:--:--';
  const diff = Math.max(0, Math.floor((target.getTime() - now.getTime()) / 1000));
  const hours = Math.floor(diff / 3600);
  const mins = Math.floor((diff % 3600) / 60);
  const secs = diff % 60;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
