import { $, store, shuffle, sfx, confetti, topbar, ttsButton, certificate, playerName, esc, toast } from './common.js?v=1.2.0';

// [judul, materi (HTML), soal, [jawaban benar, pengecoh1, pengecoh2]]
const DAYS = [
  ['Marhaban ya Ramadhan', 'Ramadhan adalah bulan diturunkannya Al-Qur\'an sebagai petunjuk bagi manusia (QS. Al-Baqarah: 185). Mari sambut dengan hati gembira dan niat memperbaiki diri.', "Al-Qur'an pertama kali diturunkan pada bulan...", ['Ramadhan', 'Syawal', 'Muharram']],
  ['Niat Puasa', 'Puasa Ramadhan adalah puasa wajib, sehingga niatnya dilakukan pada malam hari sebelum terbit fajar. Niat tempatnya di hati.', 'Niat puasa Ramadhan dilakukan...', ['Pada malam hari sebelum fajar', 'Siang hari setelah Dzuhur', 'Sore hari menjelang Maghrib']],
  ['Berkah Sahur', 'Nabi saw. bersabda: "Makan sahurlah kalian, karena dalam sahur ada keberkahan." (HR. Bukhari dan Muslim). Sahur juga memberi kekuatan untuk berpuasa.', 'Mengapa kita dianjurkan makan sahur?', ['Karena di dalamnya ada keberkahan', 'Supaya bisa tidur lagi', 'Karena wajib makan banyak']],
  ['Menyegerakan Berbuka', 'Manusia senantiasa dalam kebaikan selama menyegerakan berbuka (HR. Bukhari dan Muslim). Doa berbuka: <i>"Dzahabazh-zhama\'u wabtallatil-\'uruqu wa tsabatal-ajru insya Allah"</i> (HR. Abu Dawud).', 'Sunnah ketika waktu berbuka tiba adalah...', ['Menyegerakan berbuka', 'Menunda sampai Isya', 'Langsung makan berat sebanyak-banyaknya']],
  ['Yang Membatalkan Puasa', 'Puasa batal karena makan dan minum dengan sengaja, muntah dengan sengaja, serta haid atau nifas. Orang yang lupa lalu makan atau minum, puasanya tetap sah (HR. Bukhari dan Muslim).', 'Jika lupa lalu makan saat berpuasa, maka...', ['Puasanya tetap sah, lanjutkan berpuasa', 'Puasanya batal dan harus diganti', 'Boleh terus makan sampai Maghrib']],
  ['Menjaga Lisan', 'Nabi saw. bersabda: "Barang siapa tidak meninggalkan perkataan dusta dan perbuatan dusta, Allah tidak butuh ia meninggalkan makan dan minumnya." (HR. Bukhari)', 'Agar puasa sempurna, selain menahan lapar kita juga harus...', ['Menjaga lisan dari dusta dan ghibah', 'Banyak tidur seharian', 'Bermain game sepanjang hari']],
  ['Shalat Tarawih', '"Barang siapa melaksanakan shalat malam di bulan Ramadhan karena iman dan mengharap pahala, diampuni dosa-dosanya yang telah lalu." (HR. Bukhari dan Muslim)', 'Shalat sunnah yang khas di malam Ramadhan adalah...', ['Shalat Tarawih', 'Shalat Idul Adha', 'Shalat Gerhana']],
  ['Tadarus Al-Qur\'an', 'Malaikat Jibril menemui Nabi saw. setiap malam di bulan Ramadhan untuk bertadarus Al-Qur\'an (HR. Bukhari). Targetkan membaca Al-Qur\'an setiap hari.', 'Nabi saw. bertadarus Al-Qur\'an di bulan Ramadhan bersama...', ['Malaikat Jibril', 'Malaikat Mikail', 'Malaikat Israfil']],
  ['Gemar Bersedekah', 'Rasulullah saw. adalah orang yang paling dermawan, dan beliau lebih dermawan lagi di bulan Ramadhan (HR. Bukhari). Sedekah tidak harus besar: senyum pun bernilai sedekah.', 'Di bulan Ramadhan, Nabi saw. menjadi...', ['Semakin dermawan', 'Semakin pelit', 'Tidak bersedekah']],
  ['Memberi Makan Berbuka', '"Siapa yang memberi makan orang yang berpuasa untuk berbuka, baginya pahala seperti orang yang berpuasa itu tanpa mengurangi pahalanya sedikit pun." (HR. Tirmidzi)', 'Pahala memberi makan orang yang berbuka puasa adalah...', ['Seperti pahala orang yang berpuasa itu', 'Tidak ada pahalanya', 'Mengurangi pahala orang yang berpuasa']],
  ['Puasa adalah Perisai', 'Puasa adalah perisai. Jika ada yang mengajak bertengkar, katakanlah: "Aku sedang berpuasa." (HR. Bukhari dan Muslim)', 'Jika diajak bertengkar saat berpuasa, sebaiknya kita...', ['Berkata "Aku sedang berpuasa"', 'Membalas lebih keras', 'Pergi sambil marah-marah']],
  ['Doa Orang Berpuasa', 'Ada tiga doa yang tidak tertolak, salah satunya doa orang yang berpuasa hingga ia berbuka (HR. Tirmidzi). Perbanyak doa untuk diri, orang tua, dan sesama.', 'Doa siapa yang disebut tidak tertolak hingga ia berbuka?', ['Orang yang berpuasa', 'Orang yang tidur', 'Orang yang marah']],
  ['Berbakti kepada Orang Tua', 'Allah memerintahkan agar kita tidak menyembah selain Dia dan berbuat baik kepada kedua orang tua (QS. Al-Isra\': 23). Bantu orang tua menyiapkan sahur dan berbuka!', 'Perintah berbuat baik kepada orang tua disebut dalam QS. Al-Isra\' ayat...', ['23', '1', '110']],
  ['Pintu Ar-Rayyan', 'Di surga ada pintu bernama Ar-Rayyan yang khusus dimasuki orang-orang yang berpuasa (HR. Bukhari dan Muslim).', 'Nama pintu surga khusus bagi orang yang berpuasa adalah...', ['Ar-Rayyan', 'Al-Firdaus', 'As-Salam']],
  ['Nuzulul Qur\'an', 'Wahyu pertama, QS. Al-\'Alaq ayat 1–5 ("Iqra\'"), turun kepada Nabi saw. di Gua Hira pada bulan Ramadhan.', 'Ayat Al-Qur\'an yang pertama kali turun adalah...', ["QS. Al-'Alaq: 1–5", 'QS. Al-Fatihah: 1–7', 'QS. An-Nas: 1–6']],
  ['Kemenangan Badar', 'Perang Badar terjadi pada 17 Ramadhan tahun 2 Hijriah. Dengan pertolongan Allah, kaum muslimin yang sedikit menang atas pasukan yang jauh lebih besar.', 'Perang Badar terjadi pada bulan...', ['Ramadhan', 'Syawal', 'Rajab']],
  ['Shalat Berjamaah', 'Shalat berjamaah lebih utama 27 derajat daripada shalat sendirian (HR. Bukhari dan Muslim). Ramaikan masjid di bulan Ramadhan!', 'Keutamaan shalat berjamaah dibanding shalat sendirian adalah...', ['27 derajat', '2 derajat', '100 derajat']],
  ['Bersih dan Sehat', 'Bersuci adalah sebagian dari iman (HR. Muslim). Saat berpuasa, jaga kebersihan, minum cukup saat sahur dan berbuka, serta makan makanan bergizi.', 'Menurut hadis riwayat Muslim, bersuci adalah...', ['Sebagian dari iman', 'Tidak penting', 'Hanya untuk orang dewasa']],
  ['Keringanan (Rukhsah)', 'Orang yang sakit atau dalam perjalanan boleh tidak berpuasa, lalu menggantinya di hari lain (QS. Al-Baqarah: 184). Islam itu mudah.', 'Orang sakit yang tidak berpuasa wajib...', ['Mengganti (qadha) di hari lain', 'Tidak perlu berbuat apa-apa', 'Puasa dua kali lipat besok']],
  ['Menahan Amarah', 'Ciri orang bertakwa di antaranya menahan amarah dan memaafkan kesalahan orang lain (QS. Ali \'Imran: 134).', 'Orang bertakwa ketika marah akan...', ['Menahan amarah dan memaafkan', 'Membalas dendam', 'Memutus silaturahim']],
  ['Sepuluh Malam Terakhir', 'Nabi saw. beri\'tikaf di masjid pada sepuluh hari terakhir Ramadhan dan lebih bersungguh-sungguh beribadah (HR. Bukhari dan Muslim).', "Ibadah berdiam diri di masjid pada akhir Ramadhan disebut...", ["I'tikaf", 'Tawaf', "Sa'i"]],
  ['Lailatul Qadar', '"Lailatul Qadar itu lebih baik daripada seribu bulan." (QS. Al-Qadr: 3). Malaikat turun membawa rahmat hingga terbit fajar.', 'Lailatul Qadar lebih baik daripada...', ['Seribu bulan', 'Seratus hari', 'Sepuluh tahun']],
  ['Doa Lailatul Qadar', 'Nabi saw. mengajarkan Aisyah r.a. doa: <i>"Allahumma innaka \'afuwwun tuhibbul \'afwa fa\'fu \'anni"</i> — Ya Allah, Engkau Maha Pemaaf dan menyukai pemaafan, maka maafkanlah aku. (HR. Tirmidzi)', 'Doa yang diajarkan Nabi saw. untuk malam Lailatul Qadar berisi permohonan...', ['Ampunan/maaf dari Allah', 'Harta yang banyak', 'Kemenangan lomba']],
  ['Malam-malam Ganjil', 'Carilah Lailatul Qadar pada malam-malam ganjil di sepuluh malam terakhir Ramadhan (HR. Bukhari).', 'Lailatul Qadar dianjurkan dicari pada...', ['Malam ganjil sepuluh malam terakhir', 'Malam pertama Ramadhan', 'Siang hari Idul Fitri']],
  ['Zakat Fitrah', 'Zakat fitrah wajib bagi setiap muslim, sebesar 1 sha\' makanan pokok (sekitar 2,5 kg beras), ditunaikan sebelum shalat Idul Fitri (HR. Bukhari dan Muslim).', 'Zakat fitrah ditunaikan paling lambat...', ['Sebelum shalat Idul Fitri', 'Setelah Idul Adha', 'Akhir tahun']],
  ['Berbagi dengan Fakir Miskin', 'Zakat fitrah menyucikan orang yang berpuasa dari perkataan sia-sia dan menjadi makanan bagi orang miskin (HR. Abu Dawud).', 'Salah satu tujuan zakat fitrah adalah...', ['Memberi makan orang miskin', 'Membeli baju baru', 'Mengadakan pesta']],
  ['Silaturahim', '"Siapa yang ingin dilapangkan rezekinya dan dipanjangkan umurnya, hendaklah ia menyambung silaturahim." (HR. Bukhari dan Muslim)', 'Menyambung silaturahim dapat...', ['Melapangkan rezeki', 'Memutus rezeki', 'Membatalkan puasa']],
  ['Istiqamah Setelah Ramadhan', 'Siapa yang berpuasa Ramadhan lalu mengikutinya dengan puasa enam hari di bulan Syawal, seperti berpuasa setahun (HR. Muslim).', 'Puasa sunnah setelah Idul Fitri yang pahalanya seperti puasa setahun adalah...', ['Puasa 6 hari di bulan Syawal', 'Puasa Arafah', 'Puasa Asyura']],
  ['Malam Takbiran', 'Allah memerintahkan kita menyempurnakan bilangan puasa dan mengagungkan-Nya (QS. Al-Baqarah: 185). Lafaz takbir: <i>"Allahu Akbar, Allahu Akbar, la ilaha illallahu wallahu akbar, Allahu Akbar wa lillahil hamd."</i>', 'Pada malam Idul Fitri kita mengumandangkan...', ['Takbir', 'Talbiyah', 'Adzan saja']],
  ['Idul Fitri', 'Idul Fitri jatuh pada 1 Syawal. Sebelum berangkat shalat Id, Nabi saw. makan beberapa butir kurma (HR. Bukhari). Saling mendoakan: <i>"Taqabbalallahu minna wa minkum."</i>', 'Sebelum berangkat shalat Idul Fitri, disunnahkan...', ['Makan terlebih dahulu (misalnya kurma)', 'Berpuasa', 'Tidur kembali']],
];
const AMAL = ['🍽️ Puasa / latihan puasa', '🕌 Shalat 5 waktu', '🌙 Tarawih', '📖 Tadarus', '💝 Sedekah', '😊 Berbuat baik'];
const state = store.get('rmd_days', {});
let start = store.get('rmd_start', null);
let free = store.get('rmd_free', false);
topbar('Edisi Ramadhan');
const app = $('#app');

const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
function unlockedUntil() {
  if (free) return 30;
  if (!start) return 0;
  const s = new Date(start); s.setHours(0, 0, 0, 0);
  return Math.min(30, Math.floor((today() - s) / 86400000) + 1);
}
const isDone = (n) => state[n] && state[n].quiz && (state[n].amal || []).filter(Boolean).length >= 3;

function home() {
  const u = unlockedUntil(), n = Object.keys(state).filter((k) => isDone(+k)).length;
  app.innerHTML = `<h1>🏮 Edisi Ramadhan</h1>
    <p class="sub">30 hari misi: kenali satu pelajaran, jawab kuisnya, dan centang minimal 3 amalan. Nyalakan ke-30 lentera!</p>
    ${!start && !free ? `<div class="panel center"><p>Satu hari baru terbuka setiap hari sejak kamu mulai. Mulai di 1 Ramadhan agar sejalan!</p>
      <div class="row"><button class="btn gold" id="go">Mulai Hari Ini</button><button class="btn alt" id="free">Mode Latihan (buka semua)</button></div></div>` : ''}
    <div class="panel"><div class="bar"><i style="width:${(n / 30) * 100}%"></i></div><p class="center muted" style="margin:8px 0 0">${n} dari 30 lentera menyala</p></div>
    <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(92px,1fr))">${DAYS.map((d, i) => {
      const k = i + 1, open = k <= u;
      return `<button class="tile" data-d="${k}" ${open ? '' : 'disabled style="opacity:.45"'} title="${esc(d[0])}" style="align-items:center;text-align:center">
        <span class="ic" style="filter:${isDone(k) ? 'none' : 'grayscale(1) brightness(.7)'}">🏮</span><span class="t" style="font-size:1em">Hari ${k}</span>
        <span class="p">${isDone(k) ? 'Menyala' : open ? 'Buka' : '🔒'}</span></button>`;
    }).join('')}</div>
    <div class="row">${start || free ? `<button class="btn alt" id="toggle">${free ? 'Kembali ke mode harian' : 'Mode Latihan (buka semua)'}</button>` : ''}
      ${n === 30 ? '<button class="btn gold" id="cert">Unduh Sertifikat Ramadhan</button>' : ''}</div>`;
  const go = $('#go'); if (go) go.onclick = () => { start = today().toISOString(); store.set('rmd_start', start); toast('Marhaban ya Ramadhan! Hari 1 sudah terbuka.'); home(); };
  const fr = $('#free'); if (fr) fr.onclick = () => { free = true; store.set('rmd_free', true); home(); };
  const tg = $('#toggle'); if (tg) tg.onclick = () => { free = !free; store.set('rmd_free', free); if (!free && !start) { start = today().toISOString(); store.set('rmd_start', start); } home(); };
  const c = $('#cert'); if (c) c.onclick = () => certificate({ title: 'Edisi Ramadhan', name: playerName(), line1: 'telah menyelesaikan', line2: '30 Hari Misi Ramadhan', file: 'sertifikat-ramadhan' });
  app.querySelectorAll('[data-d]').forEach((b) => { b.onclick = () => day(+b.dataset.d); });
}

function day(k) {
  const [title, body, q, ans] = DAYS[k - 1];
  const st = state[k] || (state[k] = { quiz: false, amal: AMAL.map(() => false) });
  const opts = shuffle(ans);
  const lesson = `<h2 class="center">Hari ${k}: ${esc(title)}</h2><p>${body}</p>`;
  app.innerHTML = `<div class="panel fade-in">${lesson}<div class="center">${ttsButton(() => lesson)}</div></div>
    <div class="panel"><h2>🧠 Kuis hari ini</h2><p>${esc(q)}</p>
      ${opts.map((o) => `<button class="btn opt ${st.quiz && o === ans[0] ? 'right' : ''}" data-o="${esc(o)}">${esc(o)}</button>`).join('')}<p id="fb"></p></div>
    <div class="panel"><h2>✅ Amalan hari ini</h2><p class="muted">Centang yang sudah kamu kerjakan (minimal 3). Jujur ya!</p>
      <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(180px,1fr))">${AMAL.map((a, i) => `<button class="btn ${st.amal[i] ? 'gold' : 'alt'}" data-a="${i}">${st.amal[i] ? '☑' : '☐'} ${a}</button>`).join('')}</div></div>
    <div class="row"><button class="btn alt" id="back">← Semua Hari</button>${k < 30 ? `<button class="btn" id="nextd">Hari ${k + 1} →</button>` : ''}</div>`;
  const save = () => { store.set('rmd_days', state); if (isDone(k) && !st.celebrated) { st.celebrated = true; store.set('rmd_days', state); sfx.win(); confetti(k === 30 ? 120 : 40); toast(`Lentera hari ke-${k} menyala! 🏮`, 'good', true); } };
  app.querySelectorAll('[data-o]').forEach((b) => {
    b.onclick = () => {
      if (st.quiz) return;
      if (b.dataset.o === ans[0]) { st.quiz = true; b.classList.add('right'); sfx.good(); $('#fb').textContent = 'Benar! MasyaAllah.'; save(); }
      else { b.classList.add('wrong'); sfx.bad(); $('#fb').textContent = 'Belum tepat, baca lagi pelajarannya ya.'; }
    };
  });
  app.querySelectorAll('[data-a]').forEach((b) => {
    b.onclick = () => { const i = +b.dataset.a; st.amal[i] = !st.amal[i]; b.className = 'btn ' + (st.amal[i] ? 'gold' : 'alt'); b.textContent = (st.amal[i] ? '☑ ' : '☐ ') + AMAL[i]; sfx.tap(); save(); };
  });
  $('#back').onclick = home;
  const nx = $('#nextd');
  if (nx) { if (k + 1 > unlockedUntil()) { nx.disabled = true; nx.textContent = `Hari ${k + 1} terbuka besok`; } else nx.onclick = () => day(k + 1); }
  scrollTo(0, 0);
}
home();
