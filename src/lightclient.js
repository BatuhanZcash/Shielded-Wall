import { execFile } from 'child_process';
import { promisify } from 'util';
import { readFile } from 'fs/promises';
import { fileURLToPath } from 'url';
import path from 'path';
import { config } from './config.js';

const execFileP = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Gelen shielded işlemleri normalize edilmiş biçimde döndürür:
 *   [{ txid, amountZec, memo, time }]
 */
export async function getIncoming() {
  if (config.mode === 'cli') return getIncomingFromCli();
  return getIncomingFromMock();
}

// ---------------- MOCK MODU ----------------
async function getIncomingFromMock() {
  try {
    const p = path.join(__dirname, '..', 'mock-incoming.json');
    const raw = await readFile(p, 'utf-8');
    const list = JSON.parse(raw);
    return list.map((x) => ({
      txid: String(x.txid),
      amountZec: Number(x.amount),
      memo: String(x.memo ?? ''),
      time: Number(x.time || Math.floor(Date.now() / 1000)),
    }));
  } catch (err) {
    console.error('[mock] mock-incoming.json okunamadı:', err.message);
    return [];
  }
}

// ---------------- CLI MODU (zingo-cli) ----------------
// zingo-cli `messages` komutunu çalıştırır. Bu komut önce cüzdanı senkronlar
// (--waitsync), sonra gelen memo'ları JSON olarak döker:
//   { "value_transfers": [ { txid, datetime, kind, value(zatoshi), memos[] } ] }
async function getIncomingFromCli() {
  const args = ['--data-dir', config.lightClientDataDir, '--waitsync', 'messages'];

  let out;
  try {
    const res = await execFileP(config.lightClientCmd, args, { maxBuffer: 64 * 1024 * 1024 });
    out = res.stdout || '';
  } catch (err) {
    console.error('[cli] messages hatası:', err.message);
    return [];
  }

  // Çıktıda JSON'dan önce/sonra "Launching sync task..." gibi satırlar var; JSON'u ayıkla
  const start = out.indexOf('{');
  const end = out.lastIndexOf('}');
  if (start < 0 || end < 0) {
    console.error('[cli] JSON bulunamadı. Çıktının başı:', out.slice(0, 200));
    return [];
  }
  let parsed;
  try {
    parsed = JSON.parse(out.slice(start, end + 1));
  } catch (e) {
    console.error('[cli] JSON parse hatası:', e.message);
    return [];
  }

  const list = parsed.value_transfers || [];
  const incoming = [];
  for (const it of list) {
    if (it.kind !== 'received') continue;                 // sadece bize GELEN
    const memos = (it.memos || []).filter(m => m && String(m).trim());
    if (!memos.length) continue;                          // memo'suz işlemleri atla
    incoming.push({
      txid: String(it.txid),
      amountZec: Number(it.value) / 1e8,                  // zatoshi -> ZEC
      memo: memos.join('\n').trim(),
      time: Number(it.datetime) || Math.floor(Date.now() / 1000),
    });
  }
  return incoming;
}
