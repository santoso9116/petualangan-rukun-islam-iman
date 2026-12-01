# Deploy produksi: Nginx container + rilis via symlink

Cara yang dipakai di https://game.santosoid.com.

```
Pemain → reverse proxy (TLS, certbot) → server-game:8093 → game-web (nginx:alpine) → releases/current/   (situs statis)
                                                              └→ /api/live/ → game-live (node:22-alpine)   (Kuis Live, SSE)
```
`game-live` tidak mem-publish port; hanya diakses lewat `game-web`. Data kuis hanya di memori (ruangan dihapus otomatis setelah 45 menit tidak aktif).

## Pasang sekali (di server game)
```bash
sudo mkdir -p /opt/game && sudo chown $USER /opt/game
cp docker-compose.yml nginx.conf deploy.sh /opt/game/
mkdir -p /opt/game/live && cp ../../live/server.js /opt/game/live/
mkdir -p /opt/game/releases/00000000-placeholder /opt/game/incoming
echo '<html><body>Segera hadir</body></html>' > /opt/game/releases/00000000-placeholder/index.html
ln -sfn 00000000-placeholder /opt/game/releases/current
cd /opt/game && sh deploy.sh up
```
Lalu di server reverse proxy: `sudo DOMAIN=game.example.com UPSTREAM=<ip-server-game>:8093 bash setup-reverse-proxy.sh`.

## Rilis versi baru
```bash
# dari repo ini (versi web):
tar -czf webgl-$(date +%Y%m%d-%H%M).tgz -C web .
scp webgl-*.tgz <server-game>:/opt/game/incoming/
ssh <server-game> 'cd /opt/game && sh deploy.sh release incoming/webgl-<ts>.tgz'
```
Build Unity WebGL (isi folder `Builds/WebGL`) dirilis dengan cara yang sama.

## Perbarui server Kuis Live
```bash
scp ../../live/server.js <server-game>:/opt/game/live/server.js
ssh <server-game> 'cd /opt/game && docker compose -p game restart live'
```
Reverse proxy publik tidak perlu diubah: Kuis Live memakai SSE + POST biasa (tanpa WebSocket), dan `game-web`
mengirim header `X-Accel-Buffering: no` agar proxy di depannya tidak menahan aliran data.
Atur `TRUSTED_HOPS` di `docker-compose.yml` = jumlah proxy di depan `game-live` (default produksi: 2) agar pembatas laju memakai IP asli peserta.

## Perintah lain
- `sh deploy.sh status` — rilis aktif & status container
- `sh deploy.sh rollback` — kembali ke rilis sebelumnya (tanpa restart)

Catatan: naikkan `?v=` pada file JS/CSS di halaman HTML setiap rilis agar browser tidak memakai file lama dari cache.
