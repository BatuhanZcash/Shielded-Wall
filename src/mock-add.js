// Kullanım örnekleri:
//   node src/mock-add.js 0.1 "Yeni bir itiraf metni"
//   node src/mock-add.js 0.05 "RE:#2:bir yanıt"
//   node src/mock-add.js 0.001 "TIP:#2"
//
// mock-incoming.json'a yeni bir sahte işlem ekler; scanner bir sonraki turda alır.
import { readFile, writeFile } from 'fs/promises';
import { fileURLToPath } from 'url';
import path from 'path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const p = path.join(__dirname, '..', 'mock-incoming.json');

const amount = process.argv[2];
const memo = process.argv[3];

if (!amount || !memo) {
  console.log('Kullanım: node src/mock-add.js <tutar> "<memo>"');
  process.exit(1);
}

const list = JSON.parse(await readFile(p, 'utf-8'));
const txid = 'mocktx-' + Date.now();
list.push({ txid, amount: Number(amount), memo, time: Math.floor(Date.now() / 1000) });
await writeFile(p, JSON.stringify(list, null, 2));
console.log(`Eklendi: ${txid}  (${amount} ZEC)  "${memo}"`);
