import type { CityPreset } from '../types';

export const CITY_PRESETS: CityPreset[] = [
  { name: 'القاهرة', country: 'مصر', lat: 30.0444, lng: 31.2357, method: 'Egyptian' },
  { name: 'الإسكندرية', country: 'مصر', lat: 31.2001, lng: 29.9187, method: 'Egyptian' },
  { name: 'مكة المكرمة', country: 'السعودية', lat: 21.4225, lng: 39.8262, method: 'UmmAlQura' },
  { name: 'المدينة المنورة', country: 'السعودية', lat: 24.4672, lng: 39.6111, method: 'UmmAlQura' },
  { name: 'الرياض', country: 'السعودية', lat: 24.7136, lng: 46.6753, method: 'UmmAlQura' },
  { name: 'جدة', country: 'السعودية', lat: 21.4858, lng: 39.1925, method: 'UmmAlQura' },
  { name: 'القدس', country: 'فلسطين', lat: 31.7683, lng: 35.2137, method: 'MuslimWorldLeague' },
  { name: 'عمّان', country: 'الأردن', lat: 31.9539, lng: 35.9106, method: 'MuslimWorldLeague' },
  { name: 'دبي', country: 'الإمارات', lat: 25.2048, lng: 55.2708, method: 'Dubai' },
  { name: 'الدوحة', country: 'قطر', lat: 25.2854, lng: 51.531, method: 'Qatar' },
  { name: 'الكويت', country: 'الكويت', lat: 29.3759, lng: 47.9774, method: 'Kuwait' },
  { name: 'الرباط', country: 'المغرب', lat: 34.0209, lng: -6.8416, method: 'MuslimWorldLeague' },
  { name: 'الجزائر', country: 'الجزائر', lat: 36.7538, lng: 3.0588, method: 'MuslimWorldLeague' },
  { name: 'تونس', country: 'تونس', lat: 36.8065, lng: 10.1815, method: 'MuslimWorldLeague' },
  { name: 'بغداد', country: 'العراق', lat: 33.3152, lng: 44.3661, method: 'MuslimWorldLeague' },
  { name: 'دمشق', country: 'سوريا', lat: 33.5138, lng: 36.2765, method: 'MuslimWorldLeague' },
  { name: 'إسطنبول', country: 'تركيا', lat: 41.0082, lng: 28.9784, method: 'MuslimWorldLeague' },
  { name: 'لندن', country: 'بريطانيا', lat: 51.5072, lng: -0.1276, method: 'MuslimWorldLeague' },
  { name: 'نيويورك', country: 'أمريكا', lat: 40.7128, lng: -74.006, method: 'NorthAmerica' },
  { name: 'كوالالمبور', country: 'ماليزيا', lat: 3.139, lng: 101.6869, method: 'MuslimWorldLeague' },
];

const EXTRA_KNOWN_CITIES: Array<{ name: string; country: string; lat: number; lng: number }> = [
  { name: 'الجيزة', country: 'مصر', lat: 30.0131, lng: 31.2089 },
  { name: 'المنصورة', country: 'مصر', lat: 31.0409, lng: 31.3785 },
  { name: 'طنطا', country: 'مصر', lat: 30.7865, lng: 31.0004 },
  { name: 'الزقازيق', country: 'مصر', lat: 30.5877, lng: 31.502 },
  { name: 'أسيوط', country: 'مصر', lat: 27.1809, lng: 31.1837 },
  { name: 'أسوان', country: 'مصر', lat: 24.0889, lng: 32.8998 },
  { name: 'شرم الشيخ', country: 'مصر', lat: 27.9158, lng: 34.33 },
  { name: 'الغردقة', country: 'مصر', lat: 27.2579, lng: 33.8116 },
  { name: 'الدمام', country: 'السعودية', lat: 26.4207, lng: 50.0888 },
  { name: 'الخبر', country: 'السعودية', lat: 26.2172, lng: 50.1971 },
  { name: 'الطائف', country: 'السعودية', lat: 21.2703, lng: 40.4158 },
  { name: 'أبها', country: 'السعودية', lat: 18.2164, lng: 42.5053 },
  { name: 'أبوظبي', country: 'الإمارات', lat: 24.4539, lng: 54.3773 },
  { name: 'الشارقة', country: 'الإمارات', lat: 25.3463, lng: 55.4209 },
  { name: 'مسقط', country: 'عُمان', lat: 23.588, lng: 58.3829 },
  { name: 'المنامة', country: 'البحرين', lat: 26.2285, lng: 50.586 },
  { name: 'بيروت', country: 'لبنان', lat: 33.8938, lng: 35.5018 },
  { name: 'الخرطوم', country: 'السودان', lat: 15.5007, lng: 32.5599 },
  { name: 'طرابلس', country: 'ليبيا', lat: 32.8872, lng: 13.1913 },
  { name: 'الدار البيضاء', country: 'المغرب', lat: 33.5731, lng: -7.5898 },
  { name: 'صنعاء', country: 'اليمن', lat: 15.3694, lng: 44.191 },
];

/**
 * Instant offline nearest-city resolver from GPS coordinates.
 */
export function findNearestCityOffline(lat: number, lng: number): { name: string; country: string } {
  const all = [...CITY_PRESETS, ...EXTRA_KNOWN_CITIES];
  let best = all[0];
  let bestDistSq = Number.POSITIVE_INFINITY;
  for (const c of all) {
    const dLat = c.lat - lat;
    const dLng = c.lng - lng;
    const distSq = dLat * dLat + dLng * dLng;
    if (distSq < bestDistSq) {
      bestDistSq = distSq;
      best = c;
    }
  }
  return { name: best.name, country: best.country };
}

/**
 * Resolves a human-readable Arabic city name from GPS coordinates:
 * tries OpenStreetMap Nominatim (Arabic) with a short timeout,
 * and falls back seamlessly to the nearest known city offline.
 */
export async function resolveArabicCityFromCoords(
  lat: number,
  lng: number
): Promise<{ name: string; country: string }> {
  const fallback = findNearestCityOffline(lat, lng);
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&zoom=10&accept-language=ar`,
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (!res.ok) return fallback;
    const data = (await res.json()) as {
      address?: {
        city?: string;
        town?: string;
        village?: string;
        state?: string;
        county?: string;
        country?: string;
      };
    };
    const addr = data?.address;
    const resolvedName =
      addr?.city || addr?.town || addr?.state || addr?.county || addr?.village;
    if (resolvedName) {
      return {
        name: resolvedName.replace(/^محافظة\s+/, '').trim(),
        country: addr?.country || fallback.country,
      };
    }
  } catch {
    // Offline or timeout — use offline nearest city
  }
  return fallback;
}
