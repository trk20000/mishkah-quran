import fs from 'node:fs/promises';
import path from 'node:path';

const DATA_DIR = path.resolve(process.cwd(), 'public', 'data');

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} fetching ${url}`);
  }
  const json = await res.json();
  if (json.code !== 200 || !json.data) {
    throw new Error(`Invalid API response from ${url}`);
  }
  return json.data;
}

async function main() {
  await fs.mkdir(DATA_DIR, { recursive: true });

  console.log('Fetching verified Uthmani Quran text (114 Surahs, 6,236 Ayahs)...');
  const uthmani = await fetchJson('https://api.alquran.cloud/v1/quran/quran-uthmani');

  // Strict integrity checks before writing
  if (!Array.isArray(uthmani.surahs) || uthmani.surahs.length !== 114) {
    throw new Error(`Expected 114 surahs, got ${uthmani.surahs?.length}`);
  }

  let totalAyahs = 0;
  const compactSurahs = uthmani.surahs.map((s) => {
    totalAyahs += s.ayahs.length;
    return {
      number: s.number,
      name: s.name,
      englishName: s.englishName,
      revelationType: s.revelationType,
      ayahs: s.ayahs.map((a) => ({
        number: a.number,
        numberInSurah: a.numberInSurah,
        text: a.text,
        juz: a.juz,
        page: a.page,
        hizbQuarter: a.hizbQuarter,
        sajda: Boolean(a.sajda),
      })),
    };
  });

  if (totalAyahs !== 6236) {
    throw new Error(`Quran integrity error: expected 6236 ayahs, got ${totalAyahs}`);
  }

  await fs.writeFile(
    path.join(DATA_DIR, 'quran-uthmani.json'),
    JSON.stringify({ surahs: compactSurahs }),
    'utf-8'
  );
  console.log(`Verified & saved quran-uthmani.json (${compactSurahs.length} surahs, ${totalAyahs} ayahs).`);

  console.log('Fetching Tafsir Al-Muyassar (ar.muyassar)...');
  const tafsir = await fetchJson('https://api.alquran.cloud/v1/quran/ar.muyassar');
  const tafsirMap = {};
  let tafsirCount = 0;
  for (const s of tafsir.surahs) {
    for (const a of s.ayahs) {
      tafsirMap[a.number] = a.text;
      tafsirCount++;
    }
  }
  if (tafsirCount !== 6236) {
    throw new Error(`Tafsir integrity error: expected 6236 entries, got ${tafsirCount}`);
  }
  await fs.writeFile(
    path.join(DATA_DIR, 'tafsir-muyassar.json'),
    JSON.stringify(tafsirMap),
    'utf-8'
  );
  console.log(`Verified & saved tafsir-muyassar.json (${tafsirCount} ayahs).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
