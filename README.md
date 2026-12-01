# Petualangan Rukun Islam & Rukun Iman

Game 3D edukasi Islami yang bisa dimainkan langsung di browser, di komputer maupun HP.
Saat dibuka, pemain memilih **Rukun Islam** (5 misi) atau **Rukun Iman** (6 misi). Setiap rukun punya gerbang sendiri
berisi penjelasan dan dalil, misi interaktif, lalu kuis singkat. Setelah semua rukun selesai, pemain mendapat sertifikat.

**Main sekarang:** https://game.santosoid.com — tautan langsung: [`/#islam`](https://game.santosoid.com/#islam) · [`/#iman`](https://game.santosoid.com/#iman)

## Isi game

### Rukun Islam
| # | Rukun | Misi |
|---|---|---|
| 1 | Syahadat | Rangkai potongan dua kalimat syahadat sesuai urutan |
| 2 | Shalat | Kunjungi 5 waktu shalat berurutan; langit & matahari ikut berubah; hitung 17 rakaat |
| 3 | Zakat | Antar beras zakat fitrah dari lumbung ke rumah fakir, miskin, dan gharim |
| 4 | Puasa | Bertahan dari Imsak hingga Maghrib: kumpulkan amal baik, hindari godaan |
| 5 | Haji | Berihram, tawaf 7 putaran berlawanan arah jarum jam, lalu sa'i 7 kali Shafa–Marwah |

### Rukun Iman
| # | Rukun | Misi |
|---|---|---|
| 1 | Allah | Tafakur: temukan 6 tanda kebesaran Allah dan kenali Asmaul Husna |
| 2 | Malaikat | Cocokkan tugas dengan nama 10 malaikat yang wajib diketahui |
| 3 | Kitab-kitab | Perpustakaan: urutkan Taurat → Zabur → Injil → Al-Qur'an |
| 4 | Rasul-rasul | Telusuri jejak 25 nabi & rasul berurutan, lalu kumpulkan 4 sifat wajib rasul |
| 5 | Hari Akhir | Lalui barzakh → ba'ats → mahsyar → hisab → mizan (dengan bekal amal saleh) → shirath |
| 6 | Qada & Qadar | Ikhtiar (menyiram tanaman), doa, lalu tawakal; hasilnya mengajarkan syukur atau sabar |

Fitur lain: kuis 3 soal acak per rukun, sertifikat yang bisa diunduh (PNG), joystick sentuh untuk HP, progres tersimpan di browser,
teks Arab untuk kalimat syahadat.

**Adab visual:** malaikat dan para nabi tidak digambarkan; mereka hanya diwakili nama, cahaya, dan simbol.
Gambaran alam akhirat hanyalah simbol untuk belajar.

> Materi ditulis ringkas untuk anak dan pemula. Masukan dan koreksi dari asatidz sangat diharapkan — silakan buka *issue*.

## Struktur repo

```
web/            Versi web 3D (Three.js) — yang sedang live. Tanpa build step.
unity/Assets/   Proyek Unity (Rukun Islam): skrip C# + menu Setup & Build WebGL. Lihat unity/README.md.
deploy/server/  Deploy produksi: container Nginx + rilis via symlink + skrip reverse proxy/TLS.
deploy/docker/  Alternatif: image Docker mandiri berisi game.
```

## Jalankan lokal (versi web)
```bash
cd web
python3 -m http.server 8080
# buka http://localhost:8080
```
Harus lewat server HTTP (bukan `file://`) karena memakai ES module.

## Ubah isi
Semua ada di `web/game.js`:
- **Soal kuis:** `QUIZ` (Rukun Islam) dan `QUIZ_IMAN` (Rukun Iman).
- **Teks materi & dalil:** properti `intro`, `dalil`, `mission`, `completion` di tiap kelas zona (`SyahadatZone`, `AllahZone`, ...).
- **Judul, warna, daftar rukun:** objek `MODES`.

Setelah mengubah, naikkan versi `game.js?v=` di `web/index.html` agar browser pemain mengambil file terbaru.

## Deploy
- **Produksi (rilis tanpa restart):** lihat [`deploy/server/README.md`](deploy/server/README.md).
- **Image Docker mandiri:**
  ```bash
  docker build -f deploy/docker/Dockerfile -t rukun-islam-iman-game .
  docker run -d -p 8080:8080 rukun-islam-iman-game
  ```
Server cukup kecil (situs statis): 1 vCPU / 512 MB sudah lebih dari cukup; game berjalan di perangkat pemain.
Ukuran unduhan sekitar 245 KB (gzip).

## Kredit
- [Three.js](https://threejs.org) r170 — lisensi MIT (`web/vendor/LICENSE-three.txt`).
- Dibuat oleh SentraOps untuk dakwah dan edukasi.
