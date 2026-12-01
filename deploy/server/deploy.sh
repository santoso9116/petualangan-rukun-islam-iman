#!/bin/sh
# Pemakaian (di /opt/game):
#   sh deploy.sh up                 -> pastikan container jalan (idempoten)
#   sh deploy.sh release <tar.gz>   -> rilis build WebGL baru (isi = isi folder Builds/WebGL)
#   sh deploy.sh rollback           -> kembali ke rilis sebelumnya
#   sh deploy.sh status
set -eu
cd "$(dirname "$0")"
exec 9>.deploy.lock
flock -n 9 || { echo "deploy lain sedang berjalan" >&2; exit 1; }
REL=releases
health() { i=0; while [ $i -lt 30 ]; do
  if curl -fsS -m 3 http://127.0.0.1:8093/healthz >/dev/null 2>&1; then return 0; fi
  i=$((i+1)); sleep 2; done; return 1; }
case "${1:-status}" in
  up)
    mkdir -p "$REL"
    [ -e "$REL/current" ] || { echo "current belum ada" >&2; exit 1; }
    docker compose -p game up -d
    health && echo "OK: game-web sehat" || { echo "GAGAL: health" >&2; exit 1; } ;;
  release)
    tarball="$2"; ts=$(date +%Y%m%d-%H%M%S); dest="$REL/$ts"
    mkdir -p "$dest"; tar -xzf "$tarball" -C "$dest"
    # Bila tar berisi satu folder (mis. WebGL/), naikkan isinya
    if [ ! -f "$dest/index.html" ] && [ "$(ls -A "$dest" | wc -l)" = 1 ] && [ -f "$dest"/*/index.html ]; then
      sub=$(ls "$dest"); mv "$dest/$sub"/* "$dest/$sub"/.[!.]* "$dest"/ 2>/dev/null || true; rmdir "$dest/$sub" 2>/dev/null || true; fi
    [ -f "$dest/index.html" ] || { echo "index.html tidak ada di build — batal" >&2; rm -rf "$dest"; exit 1; }
    echo "$ts $(basename "$tarball")" > "$dest/release.txt"
    prev=$(readlink "$REL/current" 2>/dev/null || true)
    [ -n "$prev" ] && echo "$prev" > "$REL/previous"
    ln -sfn "$ts" "$REL/current.tmp" && mv -T "$REL/current.tmp" "$REL/current"
    if curl -fsS -m 5 http://127.0.0.1:8093/ | grep -qi '<html'; then echo "OK: rilis $ts aktif (sebelumnya: ${prev:-none})"
    else echo "GAGAL verifikasi — rollback" >&2; [ -n "$prev" ] && ln -sfn "$prev" "$REL/current"; exit 1; fi
    # simpan 3 rilis terakhir
    ls -1d "$REL"/2* 2>/dev/null | sort | head -n -3 | while read d; do [ "$(basename "$d")" = "$(readlink "$REL/current")" ] || rm -rf "$d"; done ;;
  rollback)
    prev=$(cat "$REL/previous"); cur=$(readlink "$REL/current")
    ln -sfn "$prev" "$REL/current"; echo "$cur" > "$REL/previous"; echo "OK: current -> $prev" ;;
  status)
    echo "current=$(readlink "$REL/current" 2>/dev/null) previous=$(cat "$REL/previous" 2>/dev/null)"
    docker ps --filter name=game-web --format '{{.Names}} {{.Status}} {{.Ports}}' ;;
esac
