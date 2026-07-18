import { getIncoming } from './lightclient.js';
import { parseMemo } from './parser.js';
import { tierFromAmount, config } from './config.js';
import { txSeen, addNode } from './db.js';

let running = false;

export async function scanOnce() {
  if (running) return;
  running = true;
  try {
    const incoming = await getIncoming();
    let added = 0;

    for (const tx of incoming) {
      if (!tx.txid || txSeen(tx.txid)) continue;

      const parsed = parseMemo(tx.memo);
      const tier = tierFromAmount(tx.amountZec);
      const created_at = tx.time;

      if (parsed.kind === 'confession') {
        addNode({ txid: tx.txid, parentId: null, text: parsed.text, amount: tx.amountZec, tier, created_at });
        added++;
      } else if (parsed.kind === 'reply') {
        addNode({ txid: tx.txid, parentId: parsed.parentId, text: parsed.text, amount: tx.amountZec, tier, created_at });
        added++;
      }
      // 'empty' -> atla
    }

    if (added > 0) console.log(`[scanner] ${added} yeni kayıt eklendi.`);
  } catch (err) {
    console.error('[scanner] hata:', err.message);
  } finally {
    running = false;
  }
}

export function startScanner() {
  console.log(`[scanner] mod=${config.mode}, her ${config.pollIntervalMs} ms'de bir dinleniyor...`);
  scanOnce();
  setInterval(scanOnce, config.pollIntervalMs);
}
