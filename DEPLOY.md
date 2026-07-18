# SHIELDED·WALL — Kalıcı Yayın Kılavuzu (Ubuntu 24.04 VPS)

Bu kılavuz, prototipi kendi Mac'inden alıp **7/24 çalışan, alan adlı, HTTPS'li** bir siteye
dönüştürür. Sırayla ilerle; her adımın sonunda "kontrol" satırı var.

> Yer tutucular: `YOURUSER` (sunucu kullanıcı adın), `SERVER_IP` (sunucunun IP'si),
> `your-domain.com` (aldığın alan adı). Bunları kendi değerlerinle değiştir.

---

## 0) Yayınlamadan önce iki şeyi bil

1. **Para güvenliği.** İtiraf ücretleri site cüzdanına birikir; yani açık bir sunucuda
   **gerçek para tutan bir seed** olacak. Riski azalt: bakiyeyi düşük tut, biriken parayı
   düzenli olarak kişisel cüzdanına süpür (bkz. "Bakım"). Süpürmeyi **tek bir cüzdandan**
   yap (örn. Mac'teki Zingo PC), aynı anda iki yerden harcama yapma.
2. **İçerik sorumluluğu.** Duvar anonim ve herkese açık. Uygunsuz/yasadışı içerik gelebilir
   ve yayıncı olarak sen sorumlu olursun. Bu paket **/admin** panelinde gizle/geri-al
   düğmeleri getirir — panelini düzenli kontrol et.

---

## 1) VPS oluştur

- Bir sağlayıcı seç: **Hetzner Cloud** (ör. CPX11, ~4€/ay) iyi ve ucuz. Alternatif: DigitalOcean, Vultr.
- Sunucu tipi: en küçük paylaşımlı vCPU yeterli (2GB RAM ideal — zingo-cli derlemesi için).
- İşletim sistemi: **Ubuntu 24.04 LTS**.
- Oluştururken **SSH anahtarını** ekle (parola yerine anahtar giriş çok daha güvenli).
- Oluşunca sana bir **SERVER_IP** verilir.

**Kontrol:** Mac terminalinden bağlanabiliyor musun:
```
ssh root@SERVER_IP
```

---

## 2) Alan adını sunucuya yönlendir

Alan adını aldığın yerde (DNS ayarları) iki **A kaydı** ekle:

| Tür | İsim | Değer |
|-----|------|-------|
| A   | @    | SERVER_IP |
| A   | www  | SERVER_IP |

DNS'in yayılması birkaç dakika–birkaç saat sürebilir. Bunu şimdi yap ki Caddy adımına
gelince hazır olsun.

**Kontrol:** `ping your-domain.com` → SERVER_IP dönmeli (yayıldıysa).

---

## 3) Kullanıcı + güvenlik duvarı

`root` olarak bağlıyken, günlük kullanım için ayrı bir kullanıcı aç ve duvarı ayarla:

```
adduser YOURUSER
usermod -aG sudo YOURUSER
ufw allow OpenSSH
ufw allow 80
ufw allow 443
ufw --force enable
```

SSH anahtarını yeni kullanıcıya taşı (root ile anahtar girdiyseysen):
```
rsync --archive --chown=YOURUSER:YOURUSER ~/.ssh /home/YOURUSER
```

Şimdi çık ve yeni kullanıcı ile gir:
```
exit
ssh YOURUSER@SERVER_IP
```

**Kontrol:** `whoami` → `YOURUSER` yazmalı.

---

## 4) Node.js 22 (LTS) kur

```
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs
node -v
```

**Kontrol:** `node -v` → `v22.x` gibi bir şey.

---

## 5) Derleme araçları + Rust + zingo-cli

```
sudo apt-get update
sudo apt-get install -y build-essential pkg-config libssl-dev protobuf-compiler git unzip
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y
source "$HOME/.cargo/env"
rustc --version
```

zingo-cli'yi indir ve derle (birkaç dakika sürer):
```
cd ~
git clone https://github.com/zingolabs/zingolib.git
cd zingolib
cargo build --release --package zingo-cli
```

**Kontrol:** Şu dosya var olmalı:
```
ls -la ~/zingolib/target/release/zingo-cli
```

---

## 6) Site cüzdanını sunucuda geri yükle + senkronla

Cüzdanı, Mac'te oluşturduğun **aynı 24 kelimelik seed** ile geri yükle. Seed'i buraya
yaparken dikkatli ol; komut geçmişinde kalmaması için sonda ek adım var.

```
cd ~/zingolib
./target/release/zingo-cli --data-dir ~/zingo-site-data --birthday 3350000 --seed "KELIME1 KELIME2 ... KELIME24" --waitsync messages
```

Bu, cüzdanı kurar, senkronlar ve gelen memo'ları JSON olarak döker (test memo'nu görmelisin).

Seed'i kabuk geçmişinden temizle:
```
history -d $(history 1)
```

**Kontrol:** Yukarıdaki komut `"value_transfers": [...]` içeren bir JSON bastıysa tamam.

---

## 7) Uygulamayı sunucuya yükle

**Mac'inde** yeni bir terminal aç ve zip'i sunucuya kopyala:
```
scp ~/Downloads/shielded-wall-backend.zip YOURUSER@SERVER_IP:~/
```

**Sunucuda** aç ve kur:
```
cd ~
unzip -o shielded-wall-backend.zip
cd shielded-wall-backend
npm install
```

`.env` dosyasını oluştur (kendi değerlerinle). Önce güçlü bir admin anahtarı üret ve **not al**:
```
openssl rand -hex 32
```

Sonra `.env`'i yaz (YOURUSER ve ADMIN_TOKEN'ı değiştir):
```
cat > .env << 'EOF'
PORT=4000
MODE=cli
SITE_ADDRESS=u1vd5zdxt3j4krugtq9fmt39qf8y94tatz4uwzsnxdvp57jq4zvtcv5rf2trm4lx0n3k5q9uewa6e0wl2dl6jqyyqq50eplx2jgqmkn3ch
CONFESS_AMOUNT=0.0001
POLL_INTERVAL_MS=30000
LIGHTCLIENT_CMD=/home/YOURUSER/zingolib/target/release/zingo-cli
LIGHTCLIENT_DATADIR=/home/YOURUSER/zingo-site-data
LIGHTWALLETD=https://zec.rocks:443
ADMIN_TOKEN=BURAYA_URETTIGIN_UZUN_ANAHTAR
EOF
```

`.env`'i sadece sen okuyabil:
```
chmod 600 .env
```

**Kontrol:** `cat .env` → MODE=cli, doğru yollar, ADMIN_TOKEN dolu.

---

## 8) pm2 ile 7/24 çalıştır

```
sudo npm install -g pm2
pm2 start ecosystem.config.cjs
pm2 save
pm2 startup
```

Son komut sana `sudo env PATH=... pm2 startup systemd -u YOURUSER ...` diye bir satır
verir — onu **kopyalayıp çalıştır** (sunucu yeniden başlarsa uygulama otomatik açılsın diye).

**Kontrol:**
```
pm2 status
curl -s http://localhost:4000/api/health
```
`{"ok":true,"mode":"cli"}` dönmeli. Logları görmek için: `pm2 logs shielded-wall`

---

## 9) Caddy ile HTTPS

```
sudo apt-get install -y debian-keyring debian-archive-keyring apt-transport-https curl
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list
sudo apt-get update
sudo apt-get install -y caddy
```

Caddy yapılandırmasını yaz (alan adını değiştir):
```
sudo tee /etc/caddy/Caddyfile > /dev/null << 'EOF'
your-domain.com, www.your-domain.com {
    encode zstd gzip
    reverse_proxy localhost:4000
}
EOF
sudo systemctl reload caddy
```

Caddy, Let's Encrypt sertifikasını **otomatik** alır (DNS'in yayılmış olması gerekir).

**Kontrol:** Tarayıcıda `https://your-domain.com` → duvar açılmalı, kilit ikonu yeşil.

---

## 10) Bitti — doğrula

- **Site:** `https://your-domain.com`
- **Admin:** `https://your-domain.com/admin` → admin anahtarını gir → itirafları gizle/geri-al.
- **Gerçek tur:** telefondan bir itiraf gönder, ~1-2 dk sonra duvarda belir.

---

## Bakım

**Biriken parayı süpür (önemli).** Site cüzdanındaki ZEC'i düzenli olarak kişisel cüzdanına
gönder. Bunu **Mac'teki Zingo PC** üzerinden yap (aynı seed). Sunucudaki kopya sadece okur.

**Loglar:** `pm2 logs shielded-wall`
**Yeniden başlat:** `pm2 restart shielded-wall`
**Güncelleme:** yeni zip'i scp ile at, `unzip -o`, `npm install`, `pm2 restart shielded-wall`.
(`.env` ve `wall-data.json` korunur — zip onları içermez.)

**Yedek:**
- Seed'in 24 kelimesi (çevrimdışı, güvenli yerde).
- `~/shielded-wall-backend/wall-data.json` (itiraf verisi) — ara sıra Mac'ine indir:
  `scp YOURUSER@SERVER_IP:~/shielded-wall-backend/wall-data.json ~/Desktop/`

**Güvenlik:**
- SSH'a sadece anahtarla gir (parola girişini kapat).
- `ADMIN_TOKEN`'ı kimseyle paylaşma; sızarsa `openssl rand -hex 32` ile yenile, `.env`'i
  güncelle, `pm2 restart shielded-wall`.
- Site cüzdanını düşük bakiyeli tut.

---

## Sorun giderme

- **Site açılmıyor:** `pm2 status` çalışıyor mu? `pm2 logs` ne diyor? 4000 portu:
  `curl -s http://localhost:4000/api/health`.
- **HTTPS gelmiyor:** DNS yayıldı mı (`ping your-domain.com`)? `sudo journalctl -u caddy -n 50`.
- **İtiraf duvara düşmüyor:** `pm2 logs` içinde `[scanner]` satırlarına bak. `[cli]` hatası
  varsa genelde `.env`'deki yol yanlıştır (LIGHTCLIENT_CMD / LIGHTCLIENT_DATADIR).
- **zingo-cli derleme hatası:** `source "$HOME/.cargo/env"` çalıştırdın mı? protobuf-compiler
  kurulu mu?
