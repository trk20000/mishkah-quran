export const APP_VERSION: string =
  typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '0.0.0';

const RELEASES_API = 'https://api.github.com/repos/trk20000/mishkah-quran/releases/latest';

export interface AppUpdateInfo {
  latestVersion: string;
  downloadUrl: string;
  pageUrl: string;
}

function parseVersion(v: string): number[] {
  return v
    .replace(/^v/i, '')
    .split('.')
    .map((n) => Number.parseInt(n, 10) || 0);
}

export function isNewerVersion(latest: string, current: string): boolean {
  const a = parseVersion(latest);
  const b = parseVersion(current);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = a[i] ?? 0;
    const y = b[i] ?? 0;
    if (x > y) return true;
    if (x < y) return false;
  }
  return false;
}

/**
 * Checks GitHub Releases for a newer Android APK. Silent on any failure (offline-safe).
 */
export async function checkForAppUpdate(): Promise<AppUpdateInfo | null> {
  try {
    const res = await fetch(RELEASES_API, { headers: { Accept: 'application/vnd.github+json' } });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      tag_name?: string;
      html_url?: string;
      assets?: Array<{ name: string; browser_download_url: string }>;
    };
    const latest = data.tag_name ?? '';
    if (!latest || !isNewerVersion(latest, APP_VERSION)) return null;
    const apk = data.assets?.find((a) => a.name.toLowerCase().endsWith('.apk'));
    return {
      latestVersion: latest.replace(/^v/i, ''),
      downloadUrl: apk?.browser_download_url ?? data.html_url ?? '',
      pageUrl: data.html_url ?? '',
    };
  } catch {
    return null;
  }
}
