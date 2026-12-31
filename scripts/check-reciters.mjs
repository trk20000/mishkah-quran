import { RECITERS, getAyahAudioUrl } from '../src/data/reciters.ts';

async function checkUrl(url) {
  const start = Date.now();
  try {
    const res = await fetch(url, { method: 'HEAD' });
    return {
      ok: res.ok,
      status: res.status,
      ms: Date.now() - start,
      contentType: res.headers.get('content-type') || '',
    };
  } catch (err) {
    return { ok: false, status: 0, ms: Date.now() - start, error: String(err.message || err) };
  }
}

async function main() {
  console.log('Checking Live Audio CDN Health for all 7 Reciters (Primary + Fallback)...\n');
  let failures = 0;
  for (const r of RECITERS) {
    const primary = getAyahAudioUrl(r, 262, 2, 255, false);
    const fallback = getAyahAudioUrl(r, 262, 2, 255, true);
    const [pRes, fRes] = await Promise.all([checkUrl(primary), checkUrl(fallback)]);
    console.log(
      `${r.id.padEnd(22)} | Primary: ${pRes.ok ? 'OK' : 'FAIL'} (${pRes.status}, ${pRes.ms}ms) | Fallback: ${fRes.ok ? 'OK' : 'FAIL'} (${fRes.status}, ${fRes.ms}ms)`
    );
    if (!pRes.ok) {
      console.log(`   -> Primary URL failed: ${primary}`);
      failures++;
    }
    if (!fRes.ok) {
      console.log(`   -> Fallback URL failed: ${fallback}`);
      failures++;
    }
  }
  console.log(`\nTotal endpoint failures: ${failures}`);
  if (failures > 0) process.exit(1);
}

main();
