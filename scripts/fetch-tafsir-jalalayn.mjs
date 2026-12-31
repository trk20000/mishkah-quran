import fs from 'node:fs/promises';
import path from 'node:path';

const DATA_DIR = path.resolve(process.cwd(), 'public', 'data');

async function main() {
  console.log('Fetching Tafsir Al-Jalalayn (ar.jalalayn)...');
  const res = await fetch('https://api.alquran.cloud/v1/quran/ar.jalalayn');
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  if (json.code !== 200 || !json.data?.surahs) throw new Error('Invalid API response');

  const map = {};
  let count = 0;
  for (const s of json.data.surahs) {
    for (const a of s.ayahs) {
      map[a.number] = a.text;
      count++;
    }
  }
  if (count !== 6236) {
    throw new Error(`Expected 6236 tafsir entries, got ${count}`);
  }
  await fs.writeFile(path.join(DATA_DIR, 'tafsir-jalalayn.json'), JSON.stringify(map), 'utf-8');
  console.log(`Verified & saved tafsir-jalalayn.json (${count} ayahs).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
