import { $, store, shuffle, sfx, confetti, topbar, ttsButton, certificate, playerName, esc } from './common.js?v=1.6.0';

// Peta skematis (bukan skala). [nama, x, y, kisah (HTML), soal, [benar, pengecoh, pengecoh]]
const STOPS = [
  ['Makkah: Malam Hijrah', 150, 470, 'Kaum Quraisy bersepakat untuk membunuh Nabi saw. Atas perintah Allah, Nabi keluar dari rumahnya pada malam hari, sementara <b>Ali bin Abi Thalib</b> tidur di tempat tidur beliau. Allah menggagalkan tipu daya mereka (QS. Al-Anfal: 30).', 'Siapakah yang tidur di tempat tidur Nabi saw. pada malam hijrah?', ['Ali bin Abi Thalib', 'Umar bin Khattab', 'Utsman bin Affan']],
  ['Gua Tsur', 215, 515, 'Nabi saw. dan <b>Abu Bakar Ash-Shiddiq</b> bersembunyi di Gua Tsur selama tiga malam. Ketika para pengejar sampai di mulut gua dan Abu Bakar cemas, Nabi bersabda: <i>"Jangan bersedih, sesungguhnya Allah bersama kita."</i> (QS. At-Taubah: 40)', 'Siapa sahabat yang menemani Nabi saw. di Gua Tsur?', ['Abu Bakar Ash-Shiddiq', 'Bilal bin Rabah', 'Khalid bin Walid']],
  ['Jalur Pantai', 120, 360, 'Setelah keadaan aman, rombongan berangkat dipandu <b>Abdullah bin Uraiqith</b>, penunjuk jalan yang mengenal rute. Mereka menempuh jalur menyusuri pantai yang jarang dilalui orang agar tidak terkejar.', 'Mengapa rombongan hijrah memilih jalur yang tidak biasa?', ['Agar tidak terkejar kaum Quraisy', 'Karena ingin berwisata', 'Karena jalan biasa sedang diperbaiki']],
  ['Kejaran Suraqah', 175, 260, 'Quraisy menjanjikan hadiah <b>100 ekor unta</b> bagi yang dapat menangkap Nabi. <b>Suraqah bin Malik</b> mengejar dengan kudanya, tetapi kaki kudanya terperosok ke pasir berkali-kali. Ia pun sadar Nabi dilindungi Allah dan meminta jaminan keamanan (HR. Bukhari).', 'Berapa hadiah yang dijanjikan Quraisy bagi penangkap Nabi saw.?', ['100 ekor unta', '10 keping emas', '1.000 ekor kambing']],
  ['Quba', 330, 150, 'Nabi saw. tiba di Quba, dekat Madinah, dan tinggal beberapa hari. Di sana beliau membangun <b>Masjid Quba</b>, masjid pertama yang dibangun dalam Islam, didirikan atas dasar takwa (QS. At-Taubah: 108).', 'Masjid pertama yang dibangun Nabi saw. adalah...', ['Masjid Quba', 'Masjidil Haram', 'Masjid Al-Aqsa']],
  ['Madinah', 400, 95, 'Penduduk Yatsrib menyambut Nabi saw. dengan gembira, dan kota itu kemudian dikenal sebagai <b>Madinah</b>. Di tempat unta beliau berhenti, dibangunlah <b>Masjid Nabawi</b>. Sementara itu Nabi tinggal di rumah <b>Abu Ayyub Al-Anshari</b>.', 'Masjid yang dibangun Nabi saw. di Madinah, tempat unta beliau berhenti, adalah...', ['Masjid Nabawi', 'Masjid Quba', 'Masjid Qiblatain']],
  ['Persaudaraan', 470, 175, 'Nabi saw. mempersaudarakan kaum <b>Muhajirin</b> (pendatang dari Makkah) dan <b>Anshar</b> (penolong dari Madinah). Kaum Anshar dengan ikhlas berbagi rumah dan harta (QS. Al-Hasyr: 9). Peristiwa hijrah (622 M) kemudian dijadikan awal <b>kalender Hijriah</b> pada masa Khalifah Umar bin Khattab.', 'Kalender Hijriah dihitung mulai dari peristiwa...', ['Hijrah Nabi saw. ke Madinah', 'Kelahiran Nabi saw.', 'Perang Badar']],
];
const done = store.get('hjr_done', STOPS.map(() => false));
topbar('Jejak Hijrah');
const app = $('#app');
let pos = Math.min(done.findIndex((d) => !d) === -1 ? STOPS.length - 1 : done.findIndex((d) => !d), STOPS.length - 1);

function pathD() { return STOPS.map((s, i) => `${i ? 'L' : 'M'}${s[1]},${s[2]}`).join(' '); }

function render() {
  const all = done.every(Boolean);
  app.innerHTML = `<h1>🐪 Jejak Hijrah</h1><p class="sub">Ikuti perjalanan hijrah Nabi saw. dari Makkah ke Madinah (622 M). Peta ini skematis, bukan skala sebenarnya.</p>
    <div class="panel" style="padding:8px"><svg viewBox="0 0 600 580" style="width:100%;height:auto;display:block" role="img" aria-label="Peta perjalanan hijrah">
      <defs><linearGradient id="sea" x1="0" x2="1"><stop offset="0" stop-color="#1b4f7a"/><stop offset="1" stop-color="#2a6a9a"/></linearGradient></defs>
      <rect x="0" y="0" width="600" height="580" fill="#d9c08a"/>
      <path d="M0,0 L70,0 L55,120 L80,260 L60,400 L90,580 L0,580 Z" fill="url(#sea)"/>
      <text x="22" y="300" fill="#d6ecff" font-size="15" transform="rotate(-90 22 300)">Laut Merah</text>
      <g fill="#c4a56c" opacity=".7"><ellipse cx="300" cy="380" rx="110" ry="40"/><ellipse cx="470" cy="330" rx="90" ry="30"/><ellipse cx="260" cy="250" rx="60" ry="22"/></g>
      <path d="${pathD()}" fill="none" stroke="#7a5a2a" stroke-width="4" stroke-dasharray="10 8"/>
      <path id="walked" d="${STOPS.slice(0, pos + 1).map((s, i) => `${i ? 'L' : 'M'}${s[1]},${s[2]}`).join(' ')}" fill="none" stroke="#0f7a45" stroke-width="5"/>
      ${STOPS.map((s, i) => `<g class="stop" data-i="${i}" style="cursor:${i <= pos ? 'pointer' : 'default'}">
        <circle cx="${s[1]}" cy="${s[2]}" r="13" fill="${done[i] ? '#0f7a45' : i === pos ? '#ffcc47' : '#8a7a5a'}" stroke="#fff" stroke-width="3"/>
        <text x="${s[1] > 420 ? s[1] - 18 : s[1] + 18}" y="${s[2] + 5}" text-anchor="${s[1] > 420 ? 'end' : 'start'}" font-size="15" font-weight="700" fill="#2a1a00">${i + 1}. ${esc(s[0])}</text></g>`).join('')}
      <text id="camel" x="${STOPS[pos][1]}" y="${STOPS[pos][2] - 18}" font-size="30" text-anchor="middle">🐪</text>
    </svg></div>
    <div id="card"></div>
    ${all ? '<div class="row"><button class="btn gold" id="cert">Unduh Sertifikat</button></div>' : ''}`;
  app.querySelectorAll('.stop').forEach((g) => { g.onclick = () => { const i = +g.dataset.i; if (i <= pos) story(i); }; });
  const c = $('#cert'); if (c) c.onclick = () => certificate({ title: 'Jejak Hijrah', name: playerName(), line1: 'telah menelusuri', line2: 'Perjalanan Hijrah Nabi saw. dari Makkah ke Madinah', file: 'sertifikat-jejak-hijrah' });
  story(pos);
}

function moveCamel(from, to, cb) {
  const camel = $('#camel'), a = STOPS[from], b = STOPS[to], t0 = performance.now(), D = 1400;
  const step = (t) => {
    const k = Math.min(1, (t - t0) / D), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    camel.setAttribute('x', a[1] + (b[1] - a[1]) * e); camel.setAttribute('y', a[2] + (b[2] - a[2]) * e - 18);
    if (k < 1) requestAnimationFrame(step); else cb();
  };
  requestAnimationFrame(step);
}

function story(i) {
  const s = STOPS[i], opts = shuffle(s[5]);
  const html = `<h2>${i + 1}. ${esc(s[0])}</h2><p>${s[3]}</p>`;
  $('#card').innerHTML = `<div class="panel fade-in">${html}${ttsButton(() => html)}
    <h3 style="margin-top:14px">🧠 ${esc(s[4])}</h3>${opts.map((o) => `<button class="btn opt ${done[i] && o === s[5][0] ? 'right' : ''}" data-o="${esc(o)}">${esc(o)}</button>`).join('')}
    <p id="fb"></p><div class="row" id="nav"></div></div>`;
  const nav = () => {
    if (done[i] && i + 1 < STOPS.length) {
      $('#nav').innerHTML = '<button class="btn gold" id="go">Lanjutkan perjalanan →</button>';
      $('#go').onclick = () => { $('#go').disabled = true; if (pos < i + 1) pos = i + 1; moveCamel(i, i + 1, render); };
    } else if (done.every(Boolean)) $('#nav').innerHTML = '<p class="center">🎉 Alhamdulillah, perjalanan hijrah selesai! Semoga kita bisa berhijrah menjadi pribadi yang lebih baik.</p>';
  };
  app.querySelectorAll('#card [data-o]').forEach((b) => {
    b.onclick = () => {
      if (done[i]) return;
      if (b.dataset.o === s[5][0]) {
        done[i] = true; store.set('hjr_done', done); b.classList.add('right'); sfx.good(); $('#fb').textContent = 'Benar!';
        if (done.every(Boolean)) { sfx.win(); confetti(100); }
        nav();
      } else { b.classList.add('wrong'); sfx.bad(); $('#fb').textContent = 'Belum tepat, baca lagi kisahnya.'; }
    };
  });
  nav();
}
render();
