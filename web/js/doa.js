import { $, store, shuffle, sfx, confetti, topbar, ttsButton, certificate, playerName, esc } from './common.js?v=1.6.0';

// [ikon, situasi, arab, latin, arti, sumber]
const DOA = [
  ['🍽️', 'Sebelum makan', 'بِسْمِ اللهِ', 'Bismillah', 'Dengan menyebut nama Allah.', 'HR. Bukhari dan Muslim (perintah menyebut nama Allah sebelum makan)'],
  ['😋', 'Sesudah makan', 'الْحَمْدُ لِلَّهِ الَّذِي أَطْعَمَنِي هَذَا وَرَزَقَنِيهِ مِنْ غَيْرِ حَوْلٍ مِنِّي وَلَا قُوَّةٍ', "Alhamdulillahil-ladzi ath'amani hadza wa razaqanihi min ghairi haulin minni wa la quwwah", 'Segala puji bagi Allah yang telah memberiku makanan ini dan memberikannya kepadaku tanpa daya dan kekuatan dariku.', 'HR. Abu Dawud dan Tirmidzi'],
  ['🛏️', 'Sebelum tidur', 'بِاسْمِكَ اللَّهُمَّ أَمُوتُ وَأَحْيَا', 'Bismika Allahumma amutu wa ahya', 'Dengan nama-Mu ya Allah, aku mati dan aku hidup.', 'HR. Bukhari'],
  ['🌅', 'Bangun tidur', 'الْحَمْدُ لِلَّهِ الَّذِي أَحْيَانَا بَعْدَ مَا أَمَاتَنَا وَإِلَيْهِ النُّشُورُ', "Alhamdulillahil-ladzi ahyana ba'da ma amatana wa ilaihin-nusyur", 'Segala puji bagi Allah yang telah menghidupkan kami setelah mematikan kami, dan kepada-Nya kami akan kembali.', 'HR. Bukhari'],
  ['🚪', 'Masuk kamar mandi/WC', 'اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْخُبُثِ وَالْخَبَائِثِ', "Allahumma inni a'udzu bika minal khubutsi wal khaba'its", 'Ya Allah, aku berlindung kepada-Mu dari setan laki-laki dan setan perempuan.', 'HR. Bukhari dan Muslim'],
  ['✨', 'Keluar kamar mandi/WC', 'غُفْرَانَكَ', 'Ghufranaka', 'Aku memohon ampunan-Mu.', 'HR. Abu Dawud dan Tirmidzi'],
  ['🏠', 'Keluar rumah', 'بِسْمِ اللهِ تَوَكَّلْتُ عَلَى اللهِ، لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللهِ', "Bismillahi tawakkaltu 'alallah, la haula wa la quwwata illa billah", 'Dengan nama Allah, aku bertawakal kepada Allah. Tiada daya dan kekuatan kecuali dengan pertolongan Allah.', 'HR. Abu Dawud dan Tirmidzi'],
  ['🕌', 'Masuk masjid', 'اللَّهُمَّ افْتَحْ لِي أَبْوَابَ رَحْمَتِكَ', 'Allahummaftah li abwaba rahmatik', 'Ya Allah, bukakanlah untukku pintu-pintu rahmat-Mu.', 'HR. Muslim'],
  ['👣', 'Keluar masjid', 'اللَّهُمَّ إِنِّي أَسْأَلُكَ مِنْ فَضْلِكَ', "Allahumma inni as'aluka min fadhlik", 'Ya Allah, sesungguhnya aku memohon karunia-Mu.', 'HR. Muslim'],
  ['🚗', 'Naik kendaraan', 'سُبْحَانَ الَّذِي سَخَّرَ لَنَا هَذَا وَمَا كُنَّا لَهُ مُقْرِنِينَ وَإِنَّا إِلَى رَبِّنَا لَمُنْقَلِبُونَ', 'Subhanal-ladzi sakhkhara lana hadza wa ma kunna lahu muqrinin, wa inna ila rabbina lamunqalibun', 'Mahasuci Allah yang telah menundukkan (kendaraan) ini untuk kami, padahal sebelumnya kami tidak mampu menguasainya, dan sesungguhnya kami akan kembali kepada Tuhan kami.', 'QS. Az-Zukhruf: 13–14'],
  ['👨‍👩‍👧', 'Untuk kedua orang tua', 'رَبِّ ارْحَمْهُمَا كَمَا رَبَّيَانِي صَغِيرًا', 'Rabbirhamhuma kama rabbayani shaghira', 'Wahai Tuhanku, sayangilah keduanya sebagaimana mereka berdua telah mendidikku pada waktu kecil.', "QS. Al-Isra': 24"],
  ['🌍', 'Kebaikan dunia dan akhirat', 'رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ', "Rabbana atina fid-dunya hasanah wa fil-akhirati hasanah wa qina 'adzaban-nar", 'Ya Tuhan kami, berilah kami kebaikan di dunia dan kebaikan di akhirat, dan lindungilah kami dari azab neraka.', 'QS. Al-Baqarah: 201'],
  ['📚', 'Sebelum belajar (menuntut ilmu)', 'رَبِّ زِدْنِي عِلْمًا', "Rabbi zidni 'ilma", 'Ya Tuhanku, tambahkanlah ilmu kepadaku.', 'QS. Thaha: 114'],
  ['🪞', 'Bercermin', 'اللَّهُمَّ أَنْتَ حَسَّنْتَ خَلْقِي فَحَسِّنْ خُلُقِي', 'Allahumma anta hassanta khalqi fahassin khuluqi', 'Ya Allah, sebagaimana Engkau telah membaguskan rupaku, maka baguskanlah akhlakku.', 'HR. Ahmad'],
  ['🤧', 'Ketika bersin', 'الْحَمْدُ لِلَّهِ', 'Alhamdulillah', 'Segala puji bagi Allah. (Yang mendengar menjawab: "Yarhamukallah" — semoga Allah merahmatimu.)', 'HR. Bukhari'],
];
const done = store.get('doa_done', Array(DOA.length).fill(false));
topbar('Doa Harian');
const app = $('#app');

function menu() {
  const n = done.filter(Boolean).length;
  app.innerHTML = `<h1>Doa Harian</h1><p class="sub">Pilih doa untuk dipelajari. Selesaikan kedua tantangannya untuk mendapat ✅.</p>
    <div class="panel"><div class="bar"><i style="width:${(n / DOA.length) * 100}%"></i></div><p class="center muted" style="margin:8px 0 0">${n} dari ${DOA.length} doa dikuasai</p></div>
    <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(200px,1fr))">${DOA.map((d, i) =>
      `<button class="tile" data-i="${i}"><span class="ic">${d[0]}</span><span class="t">${esc(d[1])}</span><span class="p">${done[i] ? '✅ Dikuasai' : 'Pelajari'}</span></button>`).join('')}</div>
    <div class="row"><button class="btn alt" id="rand">🎲 Tantangan Acak</button>${n === DOA.length ? '<button class="btn gold" id="cert">Unduh Sertifikat</button>' : ''}</div>`;
  app.querySelectorAll('[data-i]').forEach((b) => { b.onclick = () => step1(+b.dataset.i); });
  $('#rand').onclick = () => step1(Math.floor(Math.random() * DOA.length));
  const c = $('#cert');
  if (c) c.onclick = () => certificate({ title: 'Doa Harian', name: playerName(), line1: 'telah mempelajari', line2: `${DOA.length} doa sehari-hari`, file: 'sertifikat-doa-harian' });
}

function step1(i) {
  const d = DOA[i];
  const opts = shuffle([i, ...shuffle(DOA.map((_, k) => k).filter((k) => k !== i)).slice(0, 2)]);
  app.innerHTML = `<div class="panel fade-in"><div class="sub">Tantangan 1 dari 2</div>
    <h2 class="center">${d[0]} ${esc(d[1])}</h2><p class="center">Doa manakah yang dibaca saat <b>${esc(d[1].toLowerCase())}</b>?</p>
    ${opts.map((k) => `<button class="btn opt" data-k="${k}">${esc(DOA[k][3])}</button>`).join('')}<p id="fb"></p></div>`;
  let locked = false;
  app.querySelectorAll('[data-k]').forEach((b) => {
    b.onclick = () => {
      if (locked) return;
      if (+b.dataset.k === i) {
        locked = true; b.classList.add('right'); sfx.good();
        setTimeout(() => step2(i), 800);
      } else { b.classList.add('wrong'); sfx.bad(); $('#fb').innerHTML = `Itu doa <b>${esc(DOA[+b.dataset.k][1].toLowerCase())}</b>. Coba lagi!`; }
    };
  });
}

function chunks(latin) {
  const w = latin.split(/\s+/);
  if (w.length < 3) return null;
  const size = Math.ceil(w.length / 6), out = [];
  for (let k = 0; k < w.length; k += size) out.push(w.slice(k, k + size).join(' '));
  return out;
}

function step2(i) {
  const d = DOA[i], parts = chunks(d[3]);
  if (!parts) { finish(i); return; }
  let placed = [];
  const order = shuffle(parts.map((_, k) => k));
  const render = () => {
    app.innerHTML = `<div class="panel fade-in"><div class="sub">Tantangan 2 dari 2</div>
      <h2 class="center">${d[0]} Susun lafaz doa ${esc(d[1].toLowerCase())}</h2>
      <div class="panel" style="min-height:64px;background:#0b2a22;font-size:1.15em;line-height:1.8" id="ans">${placed.map((k) => `<span class="chip on" style="margin:3px;display:inline-block">${esc(parts[k])}</span>`).join(' ') || '<span class="muted">Ketuk potongan di bawah sesuai urutan...</span>'}</div>
      <div class="chipline" style="gap:8px">${order.filter((k) => !placed.includes(k)).map((k) => `<button class="btn alt" data-p="${k}" style="flex:0 0 auto">${esc(parts[k])}</button>`).join('')}</div>
      <div class="row"><button class="btn alt" id="hint">💡 Lihat lafaz</button></div></div>`;
    app.querySelectorAll('[data-p]').forEach((b) => {
      b.onclick = () => {
        const k = +b.dataset.p;
        if (k === placed.length) { placed.push(k); sfx.tap(); if (placed.length === parts.length) { sfx.good(); setTimeout(() => finish(i), 500); } else render(); }
        else { b.classList.add('shake'); sfx.bad(); setTimeout(() => b.classList.remove('shake'), 400); }
      };
    });
    $('#hint').onclick = () => { $('#hint').outerHTML = `<p class="center muted">${esc(d[3])}</p>`; };
  };
  render();
}

function finish(i) {
  const d = DOA[i];
  const first = !done[i];
  done[i] = true; store.set('doa_done', done);
  if (first) { sfx.win(); confetti(40); }
  const html = `<h2 class="center">${d[0]} Doa ${esc(d[1].toLowerCase())}</h2>
    <div class="ar center" style="font-size:2em;color:var(--gold)">${d[2]}</div>
    <p class="center"><b>${esc(d[3])}</b></p><p class="center">Artinya: "${esc(d[4])}"</p><p class="center muted"><small>${esc(d[5])}</small></p>`;
  app.innerHTML = `<div class="panel fade-in">${html}<div class="center">${ttsButton(() => html)}</div>
    <div class="row"><button class="btn" id="next">Doa Berikutnya</button><button class="btn alt" id="menu">Daftar Doa</button></div></div>`;
  $('#next').onclick = () => step1((i + 1) % DOA.length);
  $('#menu').onclick = menu;
}
menu();
