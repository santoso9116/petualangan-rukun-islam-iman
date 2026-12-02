import { $, store, shuffle, sfx, confetti, topbar, ttsButton, certificate, playerName, esc } from './common.js?v=1.6.0';

const WUDHU = [
  ['🤲', 'Niat'], ['👐', 'Membasuh kedua telapak tangan'], ['💧', 'Berkumur-kumur'], ['👃', 'Membersihkan hidung (istinsyaq)'],
  ['🙂', 'Membasuh muka'], ['💪', 'Membasuh kedua tangan sampai siku'], ['🧑', 'Mengusap sebagian kepala'], ['👂', 'Mengusap kedua telinga'],
  ['🦶', 'Membasuh kedua kaki sampai mata kaki'],
];
const RUKUN_WUDHU = [0, 4, 5, 6, 8]; // + tertib
const SHALAT = [
  ['🧍', 'Niat dan takbiratul ihram'], ['📖', "Berdiri membaca Al-Fatihah"], ['🙇', "Rukuk"], ['🧍‍♂️', "I'tidal (bangkit dari rukuk)"],
  ['🛐', 'Sujud'], ['🧎', 'Duduk di antara dua sujud'], ['🛐', 'Sujud kedua'], ['🧎‍♂️', 'Duduk tasyahud akhir'], ['👋', 'Salam'],
];
const BACAAN = [
  ['Takbiratul ihram', 'Allahu Akbar'],
  ['Rukuk', "Subhana rabbiyal 'azhim"],
  ["I'tidal", "Sami'allahu liman hamidah, rabbana lakal hamd"],
  ['Sujud', "Subhana rabbiyal a'la"],
  ['Duduk di antara dua sujud', "Rabbighfirli warhamni wajburni warfa'ni warzuqni wahdini wa 'afini wa'fu 'anni"],
  ['Salam', "Assalamu'alaikum wa rahmatullah"],
];
const STAGES = [
  { t: 'Urutan Wudhu', d: 'Ketuk langkah wudhu sesuai urutannya.', run: () => order(0, 'Urutkan langkah wudhu', WUDHU, wudhuInfo) },
  { t: 'Rukun Wudhu', d: 'Pilih langkah yang termasuk rukun (wajib) wudhu.', run: rukun },
  { t: 'Gerakan Shalat', d: 'Urutkan gerakan shalat dalam satu rakaat hingga salam.', run: () => order(2, 'Urutkan gerakan shalat', SHALAT, shalatInfo) },
  { t: 'Bacaan Shalat', d: 'Cocokkan gerakan dengan bacaannya.', run: bacaan },
];
const done = store.get('ws_done', [false, false, false, false]);
topbar('Wudhu & Shalat');
const app = $('#app');

function menu() {
  app.innerHTML = `<h1>Wudhu & Shalat</h1>
    <p class="sub">"Shalat adalah tiang agama." Sebelum shalat, kita bersuci dengan wudhu.</p>
    <div class="grid">${STAGES.map((s, i) => `<button class="tile" data-s="${i}"><span class="t">Tahap ${i + 1}: ${s.t}</span><span class="d">${s.d}</span><span class="p">${done[i] ? '✅ Selesai' : 'Mulai'}</span></button>`).join('')}</div>
    <p class="center muted"><small>Mengikuti tata cara yang umum diajarkan di Indonesia (mazhab Syafi'i).</small></p>
    ${done.every(Boolean) ? '<div class="row"><button class="btn gold" id="cert">Unduh Sertifikat</button></div>' : ''}`;
  app.querySelectorAll('[data-s]').forEach((b) => { b.onclick = () => STAGES[+b.dataset.s].run(); });
  const c = $('#cert');
  if (c) c.onclick = () => certificate({ title: 'Wudhu & Shalat', name: playerName(), line1: 'telah mempelajari', line2: 'Tata Cara Wudhu, Gerakan dan Bacaan Shalat', file: 'sertifikat-wudhu-shalat' });
}

function complete(idx, html) {
  const first = !done[idx];
  done[idx] = true; store.set('ws_done', done);
  sfx.win(); if (first) confetti(50);
  app.innerHTML = `<div class="panel fade-in"><h1>MasyaAllah!</h1>${html}<div class="center">${ttsButton(() => html)}</div>
    <div class="row">${idx + 1 < STAGES.length ? `<button class="btn gold" id="next">Tahap ${idx + 2}</button>` : ''}<button class="btn alt" id="menu">Menu</button></div></div>`;
  const nx = $('#next'); if (nx) nx.onclick = () => STAGES[idx + 1].run();
  $('#menu').onclick = menu;
}

function order(idx, title, items, info) {
  let next = 0, mistakes = 0;
  const pool = shuffle(items.map((_, k) => k));
  const render = () => {
    app.innerHTML = `<div class="panel fade-in"><div class="sub">Tahap ${idx + 1} · Kesalahan: ${mistakes}</div><h2 class="center">${title}</h2>
      <ol style="line-height:1.9;min-height:40px">${items.slice(0, next).map((x) => `<li>${x[0]} ${esc(x[1])}</li>`).join('')}</ol>
      <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(200px,1fr))">${pool.filter((k) => k >= next).map((k) =>
        `<button class="btn alt" data-k="${k}" style="text-align:left">${items[k][0]} ${esc(items[k][1])}</button>`).join('')}</div></div>`;
    app.querySelectorAll('[data-k]').forEach((b) => {
      b.onclick = () => {
        if (+b.dataset.k === next) { next++; sfx.tap(); if (next === items.length) complete(idx, info(mistakes)); else render(); }
        else { mistakes++; sfx.bad(); b.classList.add('shake'); setTimeout(() => b.classList.remove('shake'), 400); app.querySelector('.sub').textContent = `Tahap ${idx + 1} · Kesalahan: ${mistakes}`; }
      };
    });
  };
  render();
}
const wudhuInfo = (m) => `<p>Kamu berhasil mengurutkan wudhu${m ? ` (dengan ${m} kesalahan)` : ' tanpa kesalahan'}:</p>
  <ol>${WUDHU.map((x) => `<li>${esc(x[1])}</li>`).join('')}</ol>
  <p>Setelah wudhu, berdoalah: <b>"Asyhadu an la ilaha illallah wahdahu la syarika lah, wa asyhadu anna Muhammadan 'abduhu wa rasuluh."</b>
  (Aku bersaksi bahwa tiada Tuhan selain Allah Yang Maha Esa, tiada sekutu bagi-Nya, dan aku bersaksi bahwa Muhammad adalah hamba dan utusan-Nya — HR. Muslim)</p>`;
const shalatInfo = (m) => `<p>Kamu berhasil mengurutkan gerakan shalat${m ? ` (dengan ${m} kesalahan)` : ' tanpa kesalahan'}:</p>
  <ol>${SHALAT.map((x) => `<li>${esc(x[1])}</li>`).join('')}</ol>
  <p>Pada shalat dua rakaat atau lebih, setelah sujud kedua kita berdiri lagi untuk rakaat berikutnya, dan duduk tasyahud awal pada rakaat kedua (untuk shalat 3–4 rakaat).</p>`;

function rukun() {
  const sel = new Set();
  const render = (msg = '') => {
    app.innerHTML = `<div class="panel fade-in"><div class="sub">Tahap 2</div><h2 class="center">Mana yang termasuk rukun (wajib) wudhu?</h2>
      <p class="center muted">Pilih semua yang wajib, lalu tekan Periksa. (Ada 5 pilihan yang benar.)</p>
      <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(200px,1fr))">${WUDHU.map((x, k) =>
        `<button class="btn ${sel.has(k) ? 'gold' : 'alt'}" data-k="${k}" style="text-align:left">${sel.has(k) ? '☑' : '☐'} ${esc(x[1])}</button>`).join('')}</div>
      <p class="center" id="fb">${msg}</p><div class="row"><button class="btn" id="chk">Periksa</button></div></div>`;
    app.querySelectorAll('[data-k]').forEach((b) => { b.onclick = () => { const k = +b.dataset.k; sel.has(k) ? sel.delete(k) : sel.add(k); sfx.tap(); render(); }; });
    $('#chk').onclick = () => {
      const ok = RUKUN_WUDHU.every((k) => sel.has(k)) && sel.size === RUKUN_WUDHU.length;
      if (ok) complete(1, `<p>Benar! Rukun wudhu ada <b>6</b>:</p><ol><li>Niat</li><li>Membasuh muka</li><li>Membasuh kedua tangan sampai siku</li><li>Mengusap sebagian kepala</li><li>Membasuh kedua kaki sampai mata kaki</li><li><b>Tertib</b> (berurutan)</li></ol>
        <p>Langkah lainnya (membasuh telapak tangan, berkumur, istinsyaq, mengusap telinga) adalah <b>sunnah</b>: berpahala bila dikerjakan.</p>`);
      else { sfx.bad(); const miss = RUKUN_WUDHU.filter((k) => !sel.has(k)).length, extra = [...sel].filter((k) => !RUKUN_WUDHU.includes(k)).length; render(`Belum tepat: ${miss} rukun belum dipilih, ${extra} pilihan bukan rukun. Coba lagi!`); }
    };
  };
  render();
}

function bacaan() {
  const qs = shuffle(BACAAN.map((_, k) => k));
  let i = 0, wrong = 0;
  const show = () => {
    const k = qs[i], opts = shuffle([k, ...shuffle(BACAAN.map((_, j) => j).filter((j) => j !== k)).slice(0, 2)]);
    app.innerHTML = `<div class="panel fade-in"><div class="sub">Tahap 4 · Soal ${i + 1}/${qs.length}</div>
      <h2 class="center">Apa bacaan saat <span style="color:var(--gold)">${esc(BACAAN[k][0])}</span>?</h2>
      ${opts.map((j) => `<button class="btn opt" data-j="${j}">${esc(BACAAN[j][1])}</button>`).join('')}</div>`;
    let locked = false;
    app.querySelectorAll('[data-j]').forEach((b) => {
      b.onclick = () => {
        if (locked) return;
        if (+b.dataset.j === k) { locked = true; b.classList.add('right'); sfx.good(); setTimeout(() => { i++; if (i < qs.length) show(); else complete(3, bacaanInfo(wrong)); }, 700); }
        else { wrong++; b.classList.add('wrong'); sfx.bad(); }
      };
    });
  };
  show();
}
const bacaanInfo = (w) => `<p>Kamu sudah mengenal bacaan pokok shalat${w ? ` (dengan ${w} kesalahan)` : ''}:</p>
  <ul>${BACAAN.map(([g, b]) => `<li><b>${esc(g)}</b>: ${esc(b)}</li>`).join('')}</ul>
  <p class="muted"><small>Bacaan lain (doa iftitah, Al-Fatihah, tasyahud, shalawat) dipelajari bersama guru mengaji.</small></p>`;
menu();
