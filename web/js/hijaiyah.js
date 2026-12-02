import { $, store, shuffle, sfx, toast, confetti, topbar, ttsButton, certificate, playerName } from './common.js?v=1.6.0';

// 29 huruf hijaiyah: [huruf, nama, konsonan untuk membaca harakat]
const H = [
  ['ا', 'Alif', ''], ['ب', 'Ba', 'b'], ['ت', 'Ta', 't'], ['ث', 'Tsa', 'ts'], ['ج', 'Jim', 'j'], ['ح', 'Ha', 'h'], ['خ', 'Kha', 'kh'],
  ['د', 'Dal', 'd'], ['ذ', 'Dzal', 'dz'], ['ر', 'Ra', 'r'], ['ز', 'Zai', 'z'], ['س', 'Sin', 's'], ['ش', 'Syin', 'sy'], ['ص', 'Shad', 'sh'],
  ['ض', 'Dhad', 'dh'], ['ط', 'Tha', 'th'], ['ظ', 'Zha', 'zh'], ['ع', "'Ain", "'"], ['غ', 'Ghain', 'gh'], ['ف', 'Fa', 'f'], ['ق', 'Qaf', 'q'],
  ['ك', 'Kaf', 'k'], ['ل', 'Lam', 'l'], ['م', 'Mim', 'm'], ['ن', 'Nun', 'n'], ['و', 'Wau', 'w'], ['ه', "Ha'", 'h'], ['ء', 'Hamzah', ''], ['ي', 'Ya', 'y'],
];
const HARAKAT = [['َ', 'a', 'fathah'], ['ِ', 'i', 'kasrah'], ['ُ', 'u', 'dhammah']];
const LEVELS = [
  { t: 'Kenali Huruf 1', d: 'Alif sampai Dhad: lihat hurufnya, pilih namanya.', kind: 'name', pool: H.slice(0, 15) },
  { t: 'Kenali Huruf 2', d: 'Tha sampai Ya: lihat hurufnya, pilih namanya.', kind: 'name', pool: H.slice(15) },
  { t: 'Cari Huruf', d: 'Baca namanya, temukan hurufnya di antara 4 pilihan.', kind: 'find', pool: H },
  { t: 'Baca Harakat', d: 'Fathah (a), kasrah (i), dhammah (u): bagaimana cara membacanya?', kind: 'harakat', pool: H.filter((h) => h[2]) },
];
const N = 10;
const stars = store.get('hj_stars', {});
topbar('Huruf Hijaiyah');
const app = $('#app');

function menu() {
  app.innerHTML = `<h1>Huruf Hijaiyah</h1><p class="sub">Belajar mengenal 29 huruf hijaiyah — bekal membaca Al-Qur'an.</p>
    <div class="panel"><div class="ar center" style="font-size:2.1em;letter-spacing:6px">${H.map((h) => h[0]).join(' ')}</div></div>
    <div class="grid">${LEVELS.map((l, i) => {
      const open = i === 0 || stars[i - 1];
      return `<button class="tile" data-l="${i}" ${open ? '' : 'disabled style="opacity:.5"'}>
        <span class="t">Level ${i + 1}: ${l.t}</span><span class="d">${l.d}</span>
        <span class="p">${stars[i] ? '★'.repeat(stars[i]) + '☆'.repeat(3 - stars[i]) : open ? 'Siap dimainkan' : '🔒 Selesaikan level sebelumnya'}</span></button>`;
    }).join('')}</div>
    ${Object.keys(stars).length === LEVELS.length ? '<div class="row"><button class="btn gold" id="cert">Unduh Sertifikat</button></div>' : ''}`;
  app.querySelectorAll('[data-l]').forEach((b) => { b.onclick = () => play(+b.dataset.l); });
  const c = $('#cert');
  if (c) c.onclick = () => certificate({ title: 'Huruf Hijaiyah', name: playerName(), line1: 'telah menyelesaikan seluruh level', line2: 'Mengenal 29 Huruf Hijaiyah & Harakat', file: 'sertifikat-hijaiyah' });
}

function makeQ(L) {
  const pool = shuffle(L.pool);
  return pool.slice(0, N).map((h) => {
    if (L.kind === 'harakat') {
      const hk = HARAKAT[Math.floor(Math.random() * 3)];
      const reading = h[2] === "'" ? "'" + hk[1] : h[2] + hk[1];
      const opts = HARAKAT.map((x) => (h[2] === "'" ? "'" + x[1] : h[2] + x[1]));
      return { show: h[0] + hk[0], ask: `Huruf <b>${h[1]}</b> berharakat <b>${hk[2]}</b> dibaca...`, opts: shuffle(opts), ans: reading, big: true, ex: `${h[1]} + ${hk[2]} dibaca "<b>${reading}</b>".` };
    }
    const others = shuffle(H.filter((x) => x !== h)).slice(0, 3);
    if (L.kind === 'find') return { show: h[1], ask: 'Manakah huruf ini?', opts: shuffle([h, ...others]).map((x) => x[0]), ans: h[0], arOpts: true, ex: `Huruf ${h[1]} ditulis <span class="ar">${h[0]}</span>.` };
    const nameOthers = shuffle(L.pool.filter((x) => x !== h)).slice(0, 3);
    return { show: h[0], ask: 'Apa nama huruf ini?', opts: shuffle([h, ...nameOthers]).map((x) => x[1]), ans: h[1], big: true, ex: `Ini huruf <b>${h[1]}</b>.` };
  });
}

function play(li) {
  const L = LEVELS[li], qs = makeQ(L);
  let i = 0, score = 0, locked = false;
  const show = () => {
    const q = qs[i];
    app.innerHTML = `<div class="panel fade-in">
      <div class="sub">Level ${li + 1}: ${L.t} · Soal ${i + 1}/${qs.length} · Benar ${score}</div>
      <div class="bar" style="margin:10px 0"><i style="width:${(i / qs.length) * 100}%"></i></div>
      <div class="center ${q.big ? 'ar' : ''}" style="font-size:${q.big ? '6em' : '2.4em'};font-weight:800;color:var(--gold);margin:6px 0" id="glyph">${q.show}</div>
      <p class="center">${q.ask}</p>
      <div class="grid" style="grid-template-columns:repeat(2,1fr)">${q.opts.map((o) =>
        `<button class="btn opt ${q.arOpts ? 'ar' : ''}" style="text-align:center;font-size:${q.arOpts ? '2.4em' : '1.3em'}" data-o="${o}">${o}</button>`).join('')}</div>
      <p id="fb" class="center" style="min-height:1.6em"></p></div>`;
    app.querySelectorAll('[data-o]').forEach((b) => {
      b.onclick = () => {
        if (locked) return;
        locked = true;
        const ok = b.dataset.o === q.ans;
        b.classList.add(ok ? 'right' : 'wrong');
        if (!ok) { app.querySelector(`[data-o="${CSS.escape(q.ans)}"]`).classList.add('right'); sfx.bad(); $('#glyph').classList.add('shake'); }
        else { score++; sfx.good(); $('#glyph').classList.add('pop'); }
        $('#fb').innerHTML = (ok ? '✅ Benar! ' : '❌ Belum tepat. ') + q.ex;
        setTimeout(() => { locked = false; i++; if (i < qs.length) show(); else done(); }, ok ? 900 : 1700);
      };
    });
  };
  const done = () => {
    const s = score >= 9 ? 3 : score >= 7 ? 2 : score >= 5 ? 1 : 0;
    if (s && s > (stars[li] || 0)) { stars[li] = s; store.set('hj_stars', stars); }
    if (s) { sfx.win(); confetti(s * 30); }
    app.innerHTML = `<div class="panel center fade-in"><h1>${s ? 'MasyaAllah!' : 'Ayo coba lagi!'}</h1>
      <div style="font-size:3em;color:var(--gold)">${'★'.repeat(s)}${'☆'.repeat(3 - s)}</div>
      <p>Benar <b>${score}</b> dari ${qs.length} soal. ${s ? '' : 'Butuh minimal 5 jawaban benar untuk lanjut.'}</p>
      <div class="row"><button class="btn" id="again">Ulangi</button>${s && li + 1 < LEVELS.length ? '<button class="btn gold" id="next">Level Berikutnya</button>' : ''}<button class="btn alt" id="menu">Pilih Level</button></div></div>`;
    $('#again').onclick = () => play(li);
    $('#menu').onclick = menu;
    const nx = $('#next'); if (nx) nx.onclick = () => play(li + 1);
  };
  show();
}
menu();
