import express from 'express';
import { fileURLToPath } from 'url';
import path from 'path';
import { config, TIER_THRESHOLDS } from './config.js';
import { getWall, getStats, getWallAdmin, setHidden } from './db.js';
import { startScanner } from './scanner.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

// CORS + JSON gövde
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});
app.use(express.json());

// public/ klasörünü servis et (frontend + admin paneli buradan gelir)
app.use(express.static(path.join(__dirname, '..', 'public'), { extensions: ['html'] }));

// --- HERKESE AÇIK API ---

app.get('/api/config', (req, res) => {
  res.json({
    address: config.siteAddress,
    confessAmount: config.confessAmount,
    tiers: TIER_THRESHOLDS,
  });
});

app.get('/api/wall', (req, res) => {
  res.json({ confessions: getWall() });
});

app.get('/api/stats', (req, res) => {
  res.json(getStats());
});

app.get('/api/health', (req, res) => res.json({ ok: true, mode: config.mode }));

// --- ADMIN API (token korumalı) ---

function requireAdmin(req, res, next) {
  if (!config.adminToken) {
    return res.status(503).json({ error: 'Admin kapalı: ADMIN_TOKEN ayarlı değil.' });
  }
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (token !== config.adminToken) {
    return res.status(401).json({ error: 'Yetkisiz.' });
  }
  next();
}

// Tüm itiraflar (gizlenenler dahil) - moderasyon için
app.get('/api/admin/wall', requireAdmin, (req, res) => {
  res.json({ confessions: getWallAdmin() });
});

// Gizle/göster: { id, hidden: true|false }
app.post('/api/admin/hide', requireAdmin, (req, res) => {
  const { id, hidden } = req.body || {};
  if (id == null) {
    return res.status(400).json({ error: 'id gerekli.' });
  }
  const ok = setHidden(id, hidden !== false); // varsayılan: gizle
  res.json({ ok });
});

app.listen(config.port, () => {
  console.log(`\n  SHIELDED·WALL backend`);
  console.log(`  → http://localhost:${config.port}`);
  console.log(`  → API: /api/wall  /api/config  /api/stats`);
  console.log(`  → Admin: /admin  ${config.adminToken ? '(token ayarlı)' : '(ADMIN_TOKEN yok — admin kapalı)'}\n`);
  startScanner();
});
