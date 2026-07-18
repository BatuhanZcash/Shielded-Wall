// Basit JSON dosya deposu (native bağımlılık YOK).
// Tek "node" modeli: her itiraf ve her yanıt benzersiz id'li bir düğümdür.
//   - Kök düğüm (itiraf): parentId = null
//   - Yanıt: parentId = yanıtlanan düğümün id'si (itiraf VEYA başka bir yanıt)
// Böylece Hacker News gibi sınırsız derinlikte iç içe yanıt mümkün olur.
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_FILE = path.join(__dirname, '..', 'wall-data.json');

let data = { nodes: [], seq: 0 };

if (existsSync(DB_FILE)) {
  try {
    const loaded = JSON.parse(readFileSync(DB_FILE, 'utf-8'));
    if (Array.isArray(loaded.nodes)) {
      // Zaten yeni format
      data = { nodes: loaded.nodes, seq: loaded.seq || loaded.nodes.reduce((m, n) => Math.max(m, n.id), 0) };
    } else if (Array.isArray(loaded.confessions)) {
      // ESKİ format -> yeni node modeline taşı (itiraflar önce, sonra yanıtlar)
      const nodes = [];
      let seq = 0;
      const confMap = {}; // eski confession id -> yeni node id
      for (const c of [...loaded.confessions].sort((a, b) => a.id - b.id)) {
        const id = ++seq;
        confMap[c.id] = id;
        nodes.push({ id, txid: c.txid, parentId: null, text: c.text, amount: c.amount, tier: c.tier, created_at: c.created_at, hidden: !!c.hidden });
      }
      for (const r of [...(loaded.replies || [])].sort((a, b) => a.created_at - b.created_at)) {
        const id = ++seq;
        nodes.push({ id, txid: r.txid, parentId: confMap[r.confession_id] ?? null, text: r.text, amount: r.amount, tier: r.tier, created_at: r.created_at, hidden: !!r.hidden });
      }
      data = { nodes, seq };
      console.log(`[db] Eski veri yeni node modeline taşındı: ${nodes.length} düğüm.`);
      persist();
    }
  } catch { /* bozuksa boş başla */ }
}

function persist() { writeFileSync(DB_FILE, JSON.stringify(data, null, 2)); }

const seen = new Set(data.nodes.map(n => n.txid));
const idSet = new Set(data.nodes.map(n => n.id));

export function txSeen(txid) { return seen.has(txid); }

// Yeni bir düğüm ekle. parentId null ise kök itiraf; doluysa yanıt.
// parentId bulunamazsa (geçersiz hedef) düğüm kök itiraf olarak eklenir (ödeme kaybolmasın).
export function addNode({ txid, parentId, text, amount, tier, created_at }) {
  if (seen.has(txid)) return;
  let parent = parentId ?? null;
  if (parent !== null && !idSet.has(parent)) {
    console.warn(`[db] parentId #${parent} bulunamadı; kök itiraf olarak ekleniyor.`);
    parent = null;
  }
  const id = ++data.seq;
  data.nodes.push({ id, txid, parentId: parent, text, amount, tier, created_at, hidden: false });
  seen.add(txid); idSet.add(id); persist();
  return id;
}

// Bir düğümü (ve genel görünümde alt ağacını) gizle/göster.
export function setHidden(id, hidden) {
  const node = data.nodes.find(n => n.id === Number(id));
  if (!node) return false;
  node.hidden = !!hidden;
  persist();
  return true;
}

function hhmm(unixSec) {
  const d = new Date(unixSec * 1000);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function childrenOf(parentId) {
  return data.nodes.filter(n => n.parentId === parentId);
}

// HERKESE AÇIK duvar: gizli düğümler ve tüm alt ağaçları ayıklanır.
export function getWall() {
  const build = (node) => ({
    id: node.id, tier: node.tier, ts: hhmm(node.created_at), text: node.text,
    replies: childrenOf(node.id)
      .filter(c => !c.hidden)
      .sort((a, b) => a.created_at - b.created_at)
      .map(build),
  });
  return data.nodes
    .filter(n => n.parentId === null && !n.hidden)
    .sort((a, b) => b.tier - a.tier || b.created_at - a.created_at)
    .map(build);
}

// ADMIN görünümü: her şey dahil (gizliler de), hidden bayrağıyla.
export function getWallAdmin() {
  const build = (node) => ({
    id: node.id, tier: node.tier, ts: hhmm(node.created_at), text: node.text,
    hidden: !!node.hidden, txid: node.txid,
    replies: childrenOf(node.id)
      .sort((a, b) => a.created_at - b.created_at)
      .map(build),
  });
  return data.nodes
    .filter(n => n.parentId === null)
    .sort((a, b) => b.created_at - a.created_at)
    .map(build);
}

// İstatistik: görünür kök itiraflar ve görünür yanıtlar.
export function getStats() {
  const visible = data.nodes.filter(n => !n.hidden);
  return {
    confessions: visible.filter(n => n.parentId === null).length,
    replies: visible.filter(n => n.parentId !== null).length,
  };
}

export default data;
