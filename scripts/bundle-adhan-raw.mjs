import fs from 'node:fs/promises';
import path from 'node:path';

const BASE = 'https://cdn.jsdelivr.net/gh/abodehq/Athan-MP3@master/Sounds/';
const OUT = path.resolve('android/app/src/main/res/raw');

const FILES = {
  adhan_alafasy: 'Athan Mishary Alafasi.mp3',
  adhan_abdulbasit: 'Athan Abed Albase6.mp3',
  adhan_refaat: 'Athan Mohammad Ref3at.mp3',
  adhan_minshawi: 'Athan Mohammad Almenshawy.mp3',
  adhan_qatami: 'Athan Nasser Alqatami.mp3',
  adhan_nuaina: 'Athan Ahmad Nuyne3.mp3',
  adhan_zahrani: 'Athan Mansoor Az-Zahrani.mp3',
};

await fs.mkdir(OUT, { recursive: true });
for (const [name, file] of Object.entries(FILES)) {
  const res = await fetch(BASE + encodeURIComponent(file));
  if (!res.ok) throw new Error(`${file}: HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  await fs.writeFile(path.join(OUT, `${name}.mp3`), buf);
  console.log(name, buf.length, 'bytes');
}
