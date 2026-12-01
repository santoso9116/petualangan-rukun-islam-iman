import { $, store, shuffle, sfx, confetti, topbar, certificate, playerName, esc } from './common.js?v=1.2.0';

// 99 Asmaul Husna (urutan riwayat Tirmidzi yang umum diajarkan) dengan arti singkat yang dibuat unik per nama.
const AH = [
  ['Ar-Rahman', 'Maha Pengasih'], ['Ar-Rahim', 'Maha Penyayang'], ['Al-Malik', 'Maha Merajai'], ['Al-Quddus', 'Maha Suci'],
  ['As-Salam', 'Maha Pemberi Kesejahteraan'], ["Al-Mu'min", 'Maha Pemberi Keamanan'], ['Al-Muhaimin', 'Maha Mengawasi'], ["Al-'Aziz", 'Maha Perkasa'],
  ['Al-Jabbar', 'Maha Memiliki Kegagahan'], ['Al-Mutakabbir', 'Maha Memiliki Kebesaran'], ['Al-Khaliq', 'Maha Pencipta'], ["Al-Bari'", 'Maha Mengadakan'],
  ['Al-Mushawwir', 'Maha Pembentuk Rupa'], ['Al-Ghaffar', 'Maha Pengampun'], ['Al-Qahhar', 'Maha Menundukkan'], ['Al-Wahhab', 'Maha Pemberi Karunia'],
  ['Ar-Razzaq', 'Maha Pemberi Rezeki'], ['Al-Fattah', 'Maha Pembuka Rahmat'], ["Al-'Alim", 'Maha Mengetahui'], ['Al-Qabidh', 'Maha Menyempitkan'],
  ['Al-Basith', 'Maha Melapangkan'], ['Al-Khafidh', 'Maha Merendahkan'], ["Ar-Rafi'", 'Maha Meninggikan'], ["Al-Mu'izz", 'Maha Memuliakan'],
  ['Al-Mudzill', 'Maha Menghinakan'], ["As-Sami'", 'Maha Mendengar'], ['Al-Bashir', 'Maha Melihat'], ['Al-Hakam', 'Maha Menetapkan Hukum'],
  ["Al-'Adl", 'Maha Adil'], ['Al-Lathif', 'Maha Lembut'], ['Al-Khabir', 'Maha Mengenal'], ['Al-Halim', 'Maha Penyantun'],
  ["Al-'Azhim", 'Maha Agung'], ['Al-Ghafur', 'Maha Pemberi Ampunan'], ['Asy-Syakur', 'Maha Pembalas Kebaikan'], ["Al-'Aliy", 'Maha Tinggi'],
  ['Al-Kabir', 'Maha Besar'], ['Al-Hafizh', 'Maha Memelihara'], ['Al-Muqit', 'Maha Pemberi Kecukupan'], ['Al-Hasib', 'Maha Membuat Perhitungan'],
  ['Al-Jalil', 'Maha Luhur'], ['Al-Karim', 'Maha Pemurah'], ['Ar-Raqib', 'Maha Mengawasi Setiap Saat'], ['Al-Mujib', 'Maha Mengabulkan'],
  ["Al-Wasi'", 'Maha Luas'], ['Al-Hakim', 'Maha Bijaksana'], ['Al-Wadud', 'Maha Mencintai'], ['Al-Majid', 'Maha Mulia'],
  ["Al-Ba'its", 'Maha Membangkitkan'], ['Asy-Syahid', 'Maha Menyaksikan'], ['Al-Haqq', 'Maha Benar'], ['Al-Wakil', 'Maha Mewakili'],
  ['Al-Qawiyy', 'Maha Kuat'], ['Al-Matin', 'Maha Kokoh'], ['Al-Waliyy', 'Maha Melindungi'], ['Al-Hamid', 'Maha Terpuji'],
  ['Al-Muhshi', 'Maha Menghitung'], ["Al-Mubdi'", 'Maha Memulai'], ["Al-Mu'id", 'Maha Mengembalikan'], ['Al-Muhyi', 'Maha Menghidupkan'],
  ['Al-Mumit', 'Maha Mematikan'], ['Al-Hayy', 'Maha Hidup'], ['Al-Qayyum', 'Maha Berdiri Sendiri'], ['Al-Wajid', 'Maha Menemukan'],
  ['Al-Majid (Al-Maajid)', 'Maha Mulia lagi Sempurna'], ['Al-Wahid', 'Maha Tunggal'], ['Al-Ahad', 'Maha Esa'], ['Ash-Shamad', 'Tempat Bergantung Segala Sesuatu'],
  ['Al-Qadir', 'Maha Kuasa'], ['Al-Muqtadir', 'Maha Berkuasa Penuh'], ['Al-Muqaddim', 'Maha Mendahulukan'], ["Al-Mu'akhkhir", 'Maha Mengakhirkan'],
  ['Al-Awwal', 'Maha Awal'], ['Al-Akhir', 'Maha Akhir'], ['Azh-Zhahir', 'Maha Nyata'], ['Al-Bathin', 'Maha Tersembunyi'],
  ['Al-Wali', 'Maha Memerintah'], ["Al-Muta'ali", 'Maha Tinggi di Atas Segalanya'], ['Al-Barr', 'Maha Dermawan'], ['At-Tawwab', 'Maha Penerima Tobat'],
  ['Al-Muntaqim', 'Maha Pemberi Balasan'], ["Al-'Afuww", 'Maha Pemaaf'], ["Ar-Ra'uf", 'Maha Belas Kasih'], ['Malikul Mulk', 'Pemilik Kerajaan'],
  ['Dzul Jalali wal Ikram', 'Pemilik Kebesaran dan Kemuliaan'], ['Al-Muqsith', 'Maha Seimbang dalam Keadilan'], ["Al-Jami'", 'Maha Mengumpulkan'], ['Al-Ghaniyy', 'Maha Kaya'],
  ['Al-Mughni', 'Maha Pemberi Kekayaan'], ["Al-Mani'", 'Maha Mencegah'], ['Adh-Dharr', 'Maha Pemberi Mudarat'], ["An-Nafi'", 'Maha Pemberi Manfaat'],
  ['An-Nur', 'Maha Bercahaya'], ['Al-Hadi', 'Maha Pemberi Petunjuk'], ["Al-Badi'", 'Maha Pencipta yang Tiada Tara'], ['Al-Baqi', 'Maha Kekal'],
  ['Al-Warits', 'Maha Pewaris'], ['Ar-Rasyid', 'Maha Pemberi Bimbingan'], ['Ash-Shabur', 'Maha Sabar'],
];
const PER = 6;
const LV = Math.ceil(AH.length / PER);
const stars = store.get('ah_stars', {});
topbar('Asmaul Husna');
const app = $('#app');

function menu() {
  app.innerHTML = `<h1>Asmaul Husna</h1>
    <p class="sub">"Allah memiliki Asmaul Husna (nama-nama yang terbaik), maka bermohonlah kepada-Nya dengan menyebut nama-nama itu." (QS. Al-A'raf: 180)</p>
    <div class="panel center">Balik dua kartu: cocokkan <b>nama</b> dengan <b>artinya</b>. ${LV} level × ${PER} nama = 99 Asmaul Husna.
      <div class="bar" style="margin-top:10px"><i style="width:${(Object.keys(stars).length / LV) * 100}%"></i></div>
      <small class="muted">${Object.keys(stars).length} dari ${LV} level selesai</small></div>
    <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(150px,1fr))">${Array.from({ length: LV }, (_, i) => {
      const open = i === 0 || stars[i - 1] || stars[i];
      const from = i * PER + 1, to = Math.min(AH.length, (i + 1) * PER);
      return `<button class="tile" data-l="${i}" ${open ? '' : 'disabled style="opacity:.5"'}><span class="t">Level ${i + 1}</span>
        <span class="d">Nama ke-${from}–${to}</span><span class="p">${stars[i] ? '★'.repeat(stars[i]) + '☆'.repeat(3 - stars[i]) : open ? 'Main' : '🔒'}</span></button>`;
    }).join('')}</div>
    <div class="row"><button class="btn alt" id="list">Lihat Daftar 99 Nama</button>${Object.keys(stars).length >= LV ? '<button class="btn gold" id="cert">Unduh Sertifikat</button>' : ''}</div>`;
  app.querySelectorAll('[data-l]').forEach((b) => { b.onclick = () => play(+b.dataset.l); });
  $('#list').onclick = list;
  const c = $('#cert');
  if (c) c.onclick = () => certificate({ title: 'Asmaul Husna', name: playerName(), line1: 'telah mengenal', line2: '99 Asmaul Husna beserta artinya', file: 'sertifikat-asmaul-husna' });
}

function list() {
  app.innerHTML = `<h1>99 Asmaul Husna</h1><div class="panel"><ol style="columns:2 260px;margin:0;padding-left:28px;line-height:1.7">
    ${AH.map(([n, m]) => `<li><b>${esc(n)}</b> — ${esc(m)}</li>`).join('')}</ol></div>
    <div class="row"><button class="btn" id="back">Kembali</button></div>`;
  $('#back').onclick = menu;
  scrollTo(0, 0);
}

function play(li) {
  const names = AH.slice(li * PER, (li + 1) * PER).map((x, k) => ({ id: li * PER + k, n: x[0], m: x[1] }));
  const cards = shuffle(names.flatMap((x) => [{ id: x.id, txt: x.n, kind: 'n' }, { id: x.id, txt: x.m, kind: 'm' }]));
  let open = [], matched = 0, moves = 0, busy = false;
  app.innerHTML = `<div class="sub">Level ${li + 1} · Cocokkan nama dengan artinya</div>
    <p class="center" id="st">Langkah: 0 · Pasangan: 0/${names.length}</p>
    <div id="board" class="grid" style="grid-template-columns:repeat(auto-fill,minmax(min(140px,30vw),1fr))">${cards.map((c, i) =>
      `<button class="btn mcard" data-i="${i}" style="min-height:96px;background:#17463b;font-size:1em"><span>❓</span></button>`).join('')}</div>`;
  const st = $('#st');
  app.querySelectorAll('.mcard').forEach((b) => {
    b.onclick = () => {
      const i = +b.dataset.i, c = cards[i];
      if (busy || c.done || open.includes(i)) return;
      sfx.tap();
      b.innerHTML = `<span style="${c.kind === 'n' ? 'color:var(--gold);font-weight:800' : 'font-weight:600'}">${esc(c.txt)}</span>`;
      b.style.background = c.kind === 'n' ? '#24504a' : '#2a3f5a';
      b.classList.add('pop');
      open.push(i);
      if (open.length < 2) return;
      moves++;
      const [a, d] = open.map((k) => cards[k]);
      if (a.id === d.id && a.kind !== d.kind) {
        a.done = d.done = true; matched++; sfx.good();
        open.forEach((k) => { const el = app.querySelector(`[data-i="${k}"]`); el.style.background = '#239a4c'; });
        open = [];
        if (matched === names.length) setTimeout(() => done(li, moves, names), 500);
      } else {
        busy = true; sfx.bad();
        setTimeout(() => { open.forEach((k) => { const el = app.querySelector(`[data-i="${k}"]`); el.innerHTML = '<span>❓</span>'; el.style.background = '#17463b'; el.classList.remove('pop'); }); open = []; busy = false; }, 900);
      }
      st.textContent = `Langkah: ${moves} · Pasangan: ${matched}/${names.length}`;
    };
  });
}

function done(li, moves, names) {
  const n = names.length, s = moves <= n + 3 ? 3 : moves <= n + 7 ? 2 : 1;
  if (s > (stars[li] || 0)) { stars[li] = s; store.set('ah_stars', stars); }
  sfx.win(); confetti(40 * s);
  app.innerHTML = `<div class="panel center fade-in"><h1>MasyaAllah!</h1><div style="font-size:3em;color:var(--gold)">${'★'.repeat(s)}${'☆'.repeat(3 - s)}</div>
    <p>Selesai dalam <b>${moves}</b> langkah. Mari hafalkan:</p>
    <div style="text-align:left;max-width:520px;margin:0 auto;line-height:1.9">${names.map((x) => `${x.id + 1}. <b style="color:var(--gold)">${esc(x.n)}</b> — ${esc(x.m)}`).join('<br>')}</div>
    <div class="row"><button class="btn" id="again">Ulangi</button>${li + 1 < LV ? '<button class="btn gold" id="next">Level Berikutnya</button>' : ''}<button class="btn alt" id="menu">Pilih Level</button></div></div>`;
  $('#again').onclick = () => play(li);
  $('#menu').onclick = menu;
  const nx = $('#next'); if (nx) nx.onclick = () => play(li + 1);
}
menu();
