import 'dotenv/config';

export const config = {
  port: Number(process.env.PORT || 4000),
  mode: (process.env.MODE || 'mock').toLowerCase(), // 'mock' | 'cli'
  siteAddress: process.env.SITE_ADDRESS || 'u1vd5zdxt3j4krugtq9fmt39qf8y94tatz4uwzsnxdvp57jq4zvtcv5rf2trm4lx0n3k5q9uewa6e0wl2dl6jqyyqq50eplx2jgqmkn3ch',
  confessAmount: process.env.CONFESS_AMOUNT || '0.0001',
  pollIntervalMs: Number(process.env.POLL_INTERVAL_MS || 10000),

  // Admin (gizle/sil) paneli için gizli anahtar. Boşsa admin uçları kapalıdır.
  adminToken: process.env.ADMIN_TOKEN || '',

  // cli modu
  lightClientCmd: process.env.LIGHTCLIENT_CMD || '',
  lightClientDataDir: process.env.LIGHTCLIENT_DATADIR || './wallet-data',
  lightwalletd: process.env.LIGHTWALLETD || 'https://zec.rocks:443',
  viewingKey: process.env.VIEWING_KEY || '',
  birthdayHeight: Number(process.env.BIRTHDAY_HEIGHT || 0),
};

// Tutar -> kademe (0=Fısıltı, 1=Sinyal, 2=Yayın, 3=Fener)
// Frontend'deki TIERS ile aynı sırayı kullanır.
export const TIER_THRESHOLDS = [
  { idx: 0, label: 'Fısıltı', min: 0 },
  { idx: 1, label: 'Sinyal',  min: 0.01 },
  { idx: 2, label: 'Yayın',   min: 0.1 },
  { idx: 3, label: 'Fener',   min: 1 },
];

export function tierFromAmount(amountZec) {
  const a = Number(amountZec) || 0;
  let tier = 0;
  for (const t of TIER_THRESHOLDS) {
    if (a + 1e-9 >= t.min) tier = t.idx;
  }
  return tier;
}
