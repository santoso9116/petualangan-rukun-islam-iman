# Deploy produksi: Nginx container + rilis via symlink

Cara yang dipakai di https://game.santosoid.com.

```
Pemain → reverse proxy (TLS, certbot) → server-game:8093 → container nginx:alpine → releases/current/
```

## Pasang sekali (di server game)
```bash
sudo mkdir -p /opt/game && sudo chown $USER /opt/game
cp docker-compose.yml nginx.conf deploy.sh /opt/game/
mkdir -p /opt/game/releases/00000000-placeholder /opt/game/incoming
echo '<html><body>Segera hadir</body></html>' > /opt/game/releases/00000000-placeholder/index.html
ln -sfn 00000000-placeholder /opt/game/releases/current
cd /opt/game && sh deploy.sh up
```
Lalu di server reverse proxy: `sudo DOMAIN=game.example.com UPSTREAM=<ip-server-game>:8093 bash setup-reverse-proxy.sh`.

## Rilis versi baru
```bash
# dari repo ini (versi web):
tar -czf webgl-$(date +%Y%m%d-%H%M).tgz -C web index.html game.js vendor
scp webgl-*.tgz <server-game>:/opt/game/incoming/
ssh <server-game> 'cd /opt/game && sh deploy.sh release incoming/webgl-<ts>.tgz'
```
Build Unity WebGL (isi folder `Builds/WebGL`) dirilis dengan cara yang sama.

## Perintah lain
- `sh deploy.sh status` — rilis aktif & status container
- `sh deploy.sh rollback` — kembali ke rilis sebelumnya (tanpa restart)

Catatan: naikkan `game.js?v=` di `web/index.html` setiap rilis agar browser tidak memakai file lama dari cache.
