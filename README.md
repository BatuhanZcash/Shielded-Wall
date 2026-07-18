# Shielded Wall

An anonymous confession wall backed by [Zcash](https://z.cash) shielded memos.
People post by sending a tiny shielded transaction whose encrypted **memo** carries
the message; the site reads incoming memos with a **view-only key** and renders them
on a public wall. Replies (and replies to replies, arbitrarily deep) work the same way.

Live instance: https://shieldedwall.org

---

## How it works

```
Browser (client-side only)                 Zcash network
+--------------------------+
| user types a message     |
|  -> memo built in JS     |   shielded tx (ZIP-321 QR)
|  -> QR code rendered      | ----------------------------->  shielded pool
+--------------------------+        (memo travels encrypted)
                                                   |
                                                   v
                              +-----------------------------------+
                              | backend: zingo-cli + VIEW-ONLY key|
                              | trial-decrypts incoming memos     |
                              | parses confession / reply         |
                              | stores + serves the wall (JSON)   |
                              +-----------------------------------+
```

- Each message (confession or reply) becomes a **node** with a unique id.
  A reply targets a node id via a `RE:#<id>:...` memo, so threads can nest to
  any depth (Hacker-News style).
- Amount tiers change how brightly a post is framed on the wall — a way to make
  spam costly and let a sender emphasize a post. The ZEC is a fee/donation to the
  instance; it is **not** returned.

## Architecture & trust model (read this)

An honest description of what the design does and does **not** protect.

- **Messages are composed entirely in the browser.** The frontend never POSTs the
  message text anywhere. Memo encoding and QR generation happen client-side in
  JavaScript; the only calls to the server are read-only `GET`s for the wall,
  config, and stats. You can verify this in `public/index.html` (`buildZcashUri`,
  `base64url`, `renderQR`) — there is no request that sends the message to the server.
- **On-chain privacy** comes from Zcash: the memo is encrypted in the shielded pool
  and the sender is not revealed on-chain.
- **The instance is centralized.** The operator runs the server and holds the
  wallet that receives posts. If the operator goes away, that instance dies. This
  is a prototype, not a decentralized protocol. The wallet should be kept at a low
  balance and swept regularly.
- **You must trust the operator's served code.** As with any hosted web app, a
  malicious operator could serve modified JavaScript. Mitigations on the roadmap:
  static hosting + Subresource Integrity, and this open-source repo so the served
  code can be audited. The backend only ever needs a **view-only key**, never a
  spending key, to read memos.

Contributions that push this toward a trust-minimized design (client-only builds,
reproducible/pinned assets, operator-less variants) are welcome.

## Amount tiers

| Tier | Amount | Frame |
|------|--------|-------|
| Whisper | 0.0001 ZEC | dim |
| Signal | 0.01 ZEC | cyan glow |
| Broadcast | 0.1 ZEC | strong yellow glow |
| Beacon | 1 ZEC | pulsing yellow/pink |

## Run locally (mock mode — no wallet needed)

```bash
npm install
cp .env.example .env      # MODE defaults to mock
npm start                 # http://localhost:4000
```

Add fake incoming memos to see the wall react:

```bash
node src/mock-add.js 0.1 "a confession"
node src/mock-add.js 0.01 "RE:#1:a reply to it"
node src/mock-add.js 0.001 "RE:#2:a reply to the reply"
```

## Run against the real chain (cli mode)

Needs [`zingolib`](https://github.com/zingolabs/zingolib)'s `zingo-cli` built from
source. The backend calls `zingo-cli ... messages` on an interval, decrypts incoming
memos with the wallet restored from your **site wallet's seed** (a dedicated,
low-balance wallet — not a personal one), and ingests them.

Set in `.env`:

```
MODE=cli
SITE_ADDRESS=<your unified address>
LIGHTCLIENT_CMD=/path/to/zingo-cli
LIGHTCLIENT_DATADIR=/path/to/wallet-data-dir
ADMIN_TOKEN=<long random string>   # openssl rand -hex 32
```

Full production walkthrough (Ubuntu VPS, zingo-cli build, wallet restore, pm2,
Caddy/HTTPS) is in [`DEPLOY.md`](./DEPLOY.md).

## Moderation

Posts publish automatically. An operator-only panel at `/admin` (protected by
`ADMIN_TOKEN`) can hide/restore any node. Hiding a node also hides its subtree from
the public wall; the on-chain transaction is never affected.

## API

| Endpoint | Auth | Description |
|----------|------|-------------|
| `GET /api/wall` | - | Nested tree of visible confessions and replies |
| `GET /api/config` | - | Site address, base amount, tier thresholds |
| `GET /api/stats` | - | Visible confession / reply counts |
| `GET /api/health` | - | Health + mode |
| `GET /api/admin/wall` | Bearer | All nodes incl. hidden |
| `POST /api/admin/hide` | Bearer | `{ id, hidden }` |

## Security notes

- Never commit `.env` (it holds `ADMIN_TOKEN`). It is gitignored.
- The backend needs only a **view-only key**. Keep spending keys off any server.
- Keep the receiving wallet at a low balance; sweep funds from a separate wallet.

## License

MIT — see [`LICENSE`](./LICENSE).
