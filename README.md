# Game Edukasi Islami — Petualangan Rukun Islam, Rukun Iman, dan lainnya

Kumpulan game edukasi Islami gratis yang dimainkan langsung di browser (komputer maupun HP), plus **Kuis Live** untuk majelis dan kelas.

**Main sekarang:** https://game.santosoid.com

| Kategori | Game | Isi |
|---|---|---|
| Petualangan 3D | **Rukun Islam** (`/play.html#islam`) | Syahadat, Shalat (siklus matahari), Zakat, Puasa, Haji |
| | **Rukun Iman** (`/play.html#iman`) | Allah (Asmaul Husna), Malaikat, Kitab, Rasul (25 nabi), Hari Akhir, Qada & Qadar |
| | **Manasik Haji & Umrah** (`/play.html#manasik`) | Ihram & talbiyah, wukuf, mabit Muzdalifah, melontar jumrah, tawaf ifadhah, sa'i & tahallul |
| Mini game | **Huruf Hijaiyah** | 29 huruf + membaca fathah/kasrah/dhammah, 4 level |
| | **Asmaul Husna** | Kartu memori 99 nama Allah beserta artinya, 17 level |
| | **Doa Harian** | 15 doa: cocokkan situasi lalu susun lafaznya (Arab, latin, arti, sumber) |
| | **Wudhu & Shalat** | Urutan wudhu, rukun wudhu, gerakan & bacaan shalat |
| Sirah | **Sirah Nabawiyah** (`/sirah.html`) | 13 bab dari Tahun Gajah hingga wafatnya Nabi ﷺ: diorama 3D, kisah per adegan, hikmah, kuis. Nabi ﷺ dan tokoh mulia tampil sebagai kaligrafi nama (tanpa wajah/tubuh) |
| Edisi spesial | **Edisi Ramadhan** | 30 hari misi: pelajaran, kuis, dan checklist amalan |
| | **Jejak Hijrah** | Peta perjalanan Makkah → Gua Tsur → Quba → Madinah dengan kisah & kuis |
| Bermain bersama | Game 3D | Pemain lain di mode yang sama tampil berjalan & menjalankan misi (nama + karakter saja, tanpa chat). Bisa dimatikan di ⚙️ Pengaturan |
| Majelis & kelas | **Kuis Live** (`/live.html`) | Ustadz/guru menampilkan soal di layar, jamaah menjawab dari HP (kode + QR), skor kecepatan, soal bawaan atau buatan sendiri |

Fitur bersama: sertifikat PNG, progres tersimpan di browser, narasi suara (Web Speech API), mode anak, ukuran huruf, kontrol sentuh,
kualitas grafis otomatis, panah & pilar penunjuk tujuan, efek suara/partikel/confetti, buku catatan materi.

**Adab visual:** malaikat dan para nabi tidak digambarkan; mereka hanya diwakili nama, cahaya, dan simbol.
Gambaran alam akhirat hanyalah simbol untuk belajar.

> Materi ditulis ringkas untuk anak dan pemula. Masukan dan koreksi dari asatidz sangat diharapkan — silakan buka *issue*.

## Struktur repo

```
web/                 Situs yang sedang live (tanpa build step)
  index.html         Menu utama (hub) semua game
  play.html, game.js Mesin 3D Three.js: mode Rukun Islam, Rukun Iman, Manasik
  *.html + js/       Mini game, Edisi Ramadhan, Jejak Hijrah, Kuis Live (js/common.js = utilitas bersama)
live/server.js       Server Kuis Live (Node tanpa dependensi, SSE + JSON)
web/vendor/fonts/    Amiri (subset huruf Arab, lisensi SIL OFL) untuk kaligrafi Sirah
live/world.js        Dunia bersama game 3D: posisi pemain lain (POST ±4x/detik, SSE 5x/detik, 30 pemain per dunia)
tools/               build-live-bank.mjs: membuat bank soal Kuis Live dari soal-soal game
unity/Assets/        Proyek Unity (Rukun Islam): skrip C# + menu Setup & Build WebGL. Lihat unity/README.md.
deploy/server/       Deploy produksi: Nginx + Kuis Live (docker compose), rilis via symlink, skrip reverse proxy/TLS
deploy/docker/       Alternatif: image Docker mandiri berisi situs statis
```

## Jalankan lokal
```bash
cd web && python3 -m http.server 8080          # semua game kecuali Kuis Live
# Kuis Live butuh server + proxy /api/live — paling mudah dengan docker compose di deploy/server (lihat README di sana)
```
Harus lewat server HTTP (bukan `file://`) karena memakai ES module.

## Ubah isi
- **Game 3D** (`web/game.js`): soal `QUIZ`, `QUIZ_IMAN`, `QUIZ_MANASIK`; materi & dalil di properti `intro`, `dalil`, `mission`, `completion` tiap kelas zona; pengaturan mode di `MODES`.
- **Mini game**: data ada di bagian atas tiap file `web/js/*.js` (`H`, `AH`, `DOA`, `WUDHU`, `DAYS`, `STOPS`, ...).
- **Bank soal Kuis Live**: jalankan `node tools/build-live-bank.mjs` setelah mengubah soal game.

Setelah mengubah, naikkan `?v=` pada skrip/CSS di halaman HTML agar browser pemain mengambil file terbaru.

## Deploy
- **Produksi (rilis tanpa restart):** lihat [`deploy/server/README.md`](deploy/server/README.md).
- **Image Docker mandiri:**
  ```bash
  docker build -f deploy/docker/Dockerfile -t rukun-islam-iman-game .
  docker run -d -p 8080:8080 rukun-islam-iman-game
  ```
Server cukup kecil: situs statis + satu proses Node kecil untuk Kuis Live (masing-masing dibatasi 128 MB RAM).
Game berjalan di perangkat pemain; game 3D sekitar 250 KB (gzip), mini game di bawah 60 KB.

## Kredit
- [Three.js](https://threejs.org) r170 — lisensi MIT (`web/vendor/LICENSE-three.txt`).
- [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) oleh Kazuhiko Arase — lisensi MIT (`web/vendor/LICENSE-qrcode.txt`).
- Dibuat oleh SentraOps untuk dakwah dan edukasi.
