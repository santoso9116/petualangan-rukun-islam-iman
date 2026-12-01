#!/usr/bin/env bash
# Pasang rute reverse proxy Nginx + sertifikat Let's Encrypt untuk game ini.
# Jalankan DI server reverse proxy (yang menerima trafik publik 80/443):
#
#   sudo DOMAIN=game.example.com UPSTREAM=<ip-server-game>:8093 bash setup-reverse-proxy.sh
#
set -euo pipefail
DOMAIN="${DOMAIN:?Set DOMAIN, mis. game.example.com}"
UPSTREAM="${UPSTREAM:?Set UPSTREAM, mis. 192.0.2.10:8093}"
TS=$(date +%Y%m%d-%H%M%S)

if [ -d /etc/nginx/sites-available ]; then
  CONF=/etc/nginx/sites-available/$DOMAIN; LINK=/etc/nginx/sites-enabled/$DOMAIN
else
  CONF=/etc/nginx/conf.d/$DOMAIN.conf; LINK=""
fi
[ -e "$CONF" ] && cp -p "$CONF" "$CONF.bak-$TS" && echo "backup: $CONF.bak-$TS"

curl -fsS -m 5 "http://$UPSTREAM/healthz" >/dev/null && echo "upstream OK" || { echo "upstream $UPSTREAM tidak terjangkau — batal" >&2; exit 1; }

cat > "$CONF" <<NGX
# $DOMAIN — game web statis — dibuat $TS
server {
    listen 80;
    listen [::]:80;
    server_name $DOMAIN;

    location / {
        proxy_pass http://$UPSTREAM;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_read_timeout 120s;
        gzip off;   # file terkompresi diteruskan apa adanya
    }
}
NGX
[ -n "$LINK" ] && ln -sfn "$CONF" "$LINK"

nginx -t
systemctl reload nginx
echo "HTTP aktif. Memasang sertifikat..."
if command -v certbot >/dev/null 2>&1; then
  certbot --nginx -d "$DOMAIN" --redirect --non-interactive --agree-tos --keep-until-expiring
  nginx -t && systemctl reload nginx
else
  echo "certbot tidak ditemukan — pasang sertifikat TLS secara manual." >&2
fi
curl -sI -m 10 "https://$DOMAIN/healthz" | head -1 || true
echo "ROLLBACK: sudo rm -f $CONF ${LINK:-} && sudo nginx -t && sudo systemctl reload nginx"
