import { $, store, esc, settings, saveSettings, playerName, setPlayerName } from './common.js?v=1.6.0';

const cnt = (k, n) => { const d = store.get(k, []); return [Array.isArray(d) ? d.filter(Boolean).length : 0, n]; };
const objCnt = (k, n) => { const d = store.get(k, {}); return [Object.keys(d || {}).length, n]; };
const prog = ([a, b], unit = 'selesai') => a ? `${a}/${b} ${unit}` : 'Belum dimainkan';

const SECTIONS = [
  ['🗺️ Petualangan 3D', [
    { href: 'play.html#islam', ic: '🕌', t: 'Rukun Islam', d: '5 gerbang: Syahadat, Shalat, Zakat, Puasa, Haji.', p: () => prog(cnt('ri_done', 5)) },
    { href: 'play.html#iman', ic: '✨', t: 'Rukun Iman', d: '6 gerbang: Allah, Malaikat, Kitab, Rasul, Hari Akhir, Qada & Qadar.', p: () => prog(cnt('rm_done', 6)) },
    { href: 'play.html#manasik', ic: '🕋', t: 'Manasik Haji & Umrah', d: 'Ihram, wukuf, mabit, melontar jumrah, tawaf, sa\'i, tahallul.', p: () => prog(cnt('mh_done', 6)), tag: 'BARU' },
  ]],
  ['🎯 Mini Game', [
    { href: 'hijaiyah.html', ic: 'ب', t: 'Huruf Hijaiyah', d: 'Kenali 29 huruf hijaiyah dan cara membacanya dengan harakat.', p: () => prog(objCnt('hj_stars', 4), 'level'), tag: 'BARU' },
    { href: 'asmaul-husna.html', ic: '💎', t: 'Asmaul Husna', d: 'Kartu memori 99 nama Allah beserta artinya.', p: () => prog(objCnt('ah_stars', 17), 'level'), tag: 'BARU' },
    { href: 'doa.html', ic: '🤲', t: 'Doa Harian', d: 'Cocokkan situasi dengan doanya, lalu susun lafaznya.', p: () => prog(cnt('doa_done', 15), 'doa'), tag: 'BARU' },
    { href: 'wudhu-shalat.html', ic: '💧', t: 'Wudhu & Shalat', d: 'Urutkan tata cara wudhu dan gerakan shalat beserta bacaannya.', p: () => prog(cnt('ws_done', 4), 'tahap'), tag: 'BARU' },
  ]],
  ['📜 Sirah Nabawiyah', [
    { href: 'sirah.html', ic: '📜', t: 'Sirah Nabawiyah', d: 'Perjalanan hidup Rasulullah ﷺ dari Tahun Gajah hingga wafat: 13 bab dengan diorama 3D, kisah, hikmah, dan kuis.', p: () => prog(cnt('srh_done', 13), 'bab'), tag: 'BARU' },
  ]],
  ['⭐ Edisi Spesial', [
    { href: 'ramadhan.html', ic: '🏮', t: 'Edisi Ramadhan', d: '30 hari misi harian: amalan, kisah, dan kuis menuju Idul Fitri.', p: () => prog(objCnt('rmd_days', 30), 'hari'), tag: 'BARU' },
    { href: 'hijrah.html', ic: '🐪', t: 'Jejak Hijrah', d: 'Perjalanan hijrah dari Makkah ke Madinah dengan kisah di setiap titik.', p: () => prog(cnt('hjr_done', 7), 'titik'), tag: 'BARU' },
  ]],
  ['📣 Untuk Majelis & Kelas', [
    { href: 'live.html', ic: '📺', t: 'Kuis Live', d: 'Ustadz/guru menampilkan soal di layar, jamaah menjawab dari HP. Skor langsung!', p: () => 'Untuk 2–200 peserta', tag: 'BARU' },
  ]],
];

function render() {
  $('#hub').innerHTML = SECTIONS.map(([sec, items]) => `
    <div class="sec">${sec}</div>
    <div class="grid">${items.map((g) => `
      <a class="tile fade-in" href="./${g.href}">
        <span class="ic">${g.ic}</span>
        <span class="t">${esc(g.t)}${g.tag ? `<span class="tag">${g.tag}</span>` : ''}</span>
        <span class="d">${esc(g.d)}</span>
        <span class="p">${g.p()}</span>
      </a>`).join('')}</div>`).join('');
}
render();

const nm = $('#nm');
nm.value = playerName();
nm.addEventListener('input', () => setPlayerName(nm.value));
$('#fontBtn').onclick = () => { settings.fs = settings.fs >= 1.3 ? 1 : +(settings.fs + 0.15).toFixed(2); saveSettings(); };
const sb = $('#soundBtn');
const sbl = () => { sb.textContent = settings.sound ? '🔔 Suara: nyala' : '🔕 Suara: mati'; };
sbl(); sb.onclick = () => { settings.sound = !settings.sound; saveSettings(); sbl(); };
addEventListener('pageshow', render);
