# Petualangan Rukun Islam — proyek Unity (WebGL)

Game edukasi 3D orang-ketiga bertema **Rukun Islam**. Pemain menjelajahi taman dengan
**Paviliun Rukun Islam** di tengah dan **5 gerbang** yang dibuka berurutan. Tiap gerbang
berisi penjelasan + dalil, misi interaktif, lalu kuis. Setiap rukun yang selesai
menyalakan satu tiang paviliun; setelah kelimanya selesai, pemain mendapat **sertifikat**.

Seluruh dunia dibangun dari kode (primitif Unity), jadi **tidak butuh aset tambahan**,
ukuran build kecil, dan siap dimainkan di browser (desktop & HP).

## Isi misi

| # | Rukun | Misi | Materi yang diajarkan |
|---|-------|------|-----------------------|
| 1 | Syahadat | Sentuh 6 cahaya berisi potongan kalimat syahadat **sesuai urutan** | Lafaz & arti dua kalimat syahadat, tauhid & kerasulan |
| 2 | Shalat | Kunjungi 5 waktu shalat sesuai urutan; **matahari bergerak** mengikuti waktunya | 5 waktu, rakaat (2-4-4-3-4 = 17), awal waktu, wudhu |
| 3 | Zakat | Bawa karung beras dari Lumbung Zakat ke rumah **fakir, miskin, gharim** | Zakat fitrah (1 sha' ≈ 2,5 kg/3,5 L), 8 asnaf, zakat mal 2,5% |
| 4 | Puasa | Bertahan dari Imsak sampai Maghrib (60 dtk): kumpulkan amal baik, hindari godaan (marah, ghibah, bohong, makan siang) | Waktu puasa, sahur, menjaga lisan, tujuan takwa |
| 5 | Haji | Kenakan ihram, **tawaf 7 putaran berlawanan jarum jam** dari sudut Hajar Aswad, lalu **sa'i 7 kali** Shafa–Marwah | Syarat mampu, tawaf, sa'i, wukuf 9 Dzulhijjah, kisah Siti Hajar |

Kuis: 3 soal acak dari bank 4 soal per rukun (`Scripts/QuizBank.cs`). Jawaban salah boleh diulang,
skor dihitung dari jawaban benar pada percobaan pertama. Progres tersimpan otomatis (PlayerPrefs/IndexedDB).

## Cara pakai

**Kebutuhan:** Unity **2022.3 LTS** atau **Unity 6** (Built-in maupun URP) + modul **WebGL Build Support** (pasang via Unity Hub ▸ Installs ▸ Add modules).

1. Buat proyek baru di Unity Hub (template **3D** atau **3D (URP)**).
2. Salin folder `unity/Assets/RukunIslam` dari repo ini ke folder `Assets` proyek.
3. Di menu Unity: **Rukun Islam ▸ 1. Setup Scene & WebGL**. Langkah ini membuat material, scene `Assets/RukunIslam/Scenes/RukunIslam.unity`, dan mengatur WebGL.
4. Tekan **Play** untuk mencoba.
5. **Rukun Islam ▸ 2. Build WebGL** → hasilnya di folder `Builds/WebGL` (di root proyek).

## Kontrol

- **WASD / panah**: berjalan · **Shift**: lari · **seret mouse**: putar kamera · **scroll**: zoom
- **E / Enter**: masuk gerbang · **Esc**: keluar dari misi
- HP/tablet: aktifkan **"Kontrol sentuh"** (tombol arah + putar kamera di layar). Di perangkat mobile otomatis aktif.

## Hosting

Hasil `Builds/WebGL` adalah file statis. Build memakai Gzip + decompression fallback, jadi bisa di-host di server statis mana pun
(Nginx, itch.io, GitHub Pages, Netlify, Cloudflare Pages) tanpa header khusus. Untuk produksi, lihat `../deploy/server/README.md`.
Uji lokal: `cd Builds/WebGL && python3 -m http.server 8080`.

## Struktur kode

```
Assets/RukunIslam/
├─ Editor/RukunIslamSetup.cs   menu Setup & Build WebGL
└─ Scripts/
   ├─ RIBootstrap.cs           titik masuk (satu-satunya komponen di scene)
   ├─ WorldBuilder.cs          taman, paviliun, gerbang, pohon, pemain
   ├─ GameManager.cs           alur game + seluruh UI (IMGUI, tanpa paket tambahan)
   ├─ PlayerController.cs      gerak pemain (CharacterController)
   ├─ CameraRig.cs             kamera orang-ketiga
   ├─ RIInput.cs               input lama/baru + kontrol sentuh
   ├─ RIMat.cs, WorldLabel.cs  material & label melayang
   ├─ QuizBank.cs              bank soal (mudah ditambah)
   └─ Zones/                   Zone.cs + 5 misi rukun
```

## Menyesuaikan

- **Tambah/ubah soal:** edit `QuizBank.cs` (ubah `PerQuiz` untuk jumlah soal per kuis).
- **Ubah teks materi & dalil:** properti `IntroBody`, `Dalil`, `Mission`, `CompletionBody` di tiap file zona.
- **Durasi/kesulitan puasa:** `Duration`, `Need` di `PuasaZone.cs`.
- **Teks Arab:** UI memakai font bawaan (Latin). Untuk huruf Arab, gunakan TextMeshPro + font Arab dan pustaka *Arabic shaping* (mis. RTLTMPro).

> Catatan: materi ditulis ringkas untuk anak/pemula. Sebaiknya direview oleh ustadz/dewan syariah sebelum dipublikasikan luas.
