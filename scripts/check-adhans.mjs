import { MUEZZINS } from '../src/data/muezzins.ts';

async function main() {
  let failures = 0;
  for (const m of MUEZZINS) {
    const start = Date.now();
    const res = await fetch(m.url, { method: 'HEAD' });
    const ms = Date.now() - start;
    const sizeKb = Math.round(Number(res.headers.get('content-length') || 0) / 1024);
    console.log(`${m.id.padEnd(12)} | ${res.ok ? 'OK' : 'FAIL'} (${res.status}, ${ms}ms, ${sizeKb}KB) | ${m.name}`);
    if (!res.ok) failures++;
  }
  console.log(`\nTotal Muezzin URL failures: ${failures}`);
  if (failures > 0) process.exit(1);
}
main();
