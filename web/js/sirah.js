// Sirah Nabawiyah: daftar bab -> diorama 3D per adegan -> hikmah -> kuis.
// Adab: Nabi Muhammad ﷺ dan tokoh-tokoh mulia tidak digambarkan wajah/tubuhnya; hanya kaligrafi nama.
import * as THREE from '../vendor/three.module.min.js';
import { $, esc, store, shuffle, sfx, vibrate, confetti, topbar, ttsButton, stopSpeak, certificate, playerName, toast } from './common.js?v=1.6.0';
import { CHAPTERS, ACTORS, PLACES } from './sirah-data.js?v=1.6.1';

const V3 = THREE.Vector3;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const deltaRad = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
const N = CHAPTERS.length;
// ﷺ adalah huruf Arab (RTL): dibungkus isolasi arah agar angka/tanda baca di sekitarnya tidak terbalik di HTML.
const iso = (s) => (typeof s === 'string' ? s.replace(/ﷺ/g, '\u2068ﷺ\u2069') : s);
for (const c of CHAPTERS) {
  c.title = iso(c.title); c.hikmah = iso(c.hikmah);
  for (const b of c.beats) b.t = iso(b.t);
  c.quiz = c.quiz.map((q) => q.map(iso));
}
const done = (() => { const d = store.get('srh_done', []); return CHAPTERS.map((_, i) => !!(Array.isArray(d) && d[i])); })();
const stars = (() => { const d = store.get('srh_stars', []); return CHAPTERS.map((_, i) => (Array.isArray(d) && +d[i]) || 0); })();
const save = () => { store.set('srh_done', done); store.set('srh_stars', stars); };

topbar('Sirah Nabawiyah');
const app = $('#app');

// ------------------------------------------------------------------ font kaligrafi
const AR_FONT = 'SirahAmiri';
const fontReady = (async () => {
  try {
    const f = new FontFace(AR_FONT, "url('./vendor/fonts/amiri-bold-ar.woff2') format('woff2')");
    await f.load(); document.fonts.add(f);
  } catch (e) { /* fallback ke font sistem */ }
})();

// ------------------------------------------------------------------ menu daftar bab
function menu() {
  stopStage();
  const total = done.filter(Boolean).length;
  const eras = [...new Set(CHAPTERS.map((c) => c.era))];
  app.innerHTML = `
    <h1>📜 Sirah Nabawiyah</h1>
    <p class="sub">Perjalanan hidup Rasulullah ﷺ dari sebelum kelahiran hingga wafat, dalam ${N} bab.</p>
    <div class="panel adab">
      <div class="callig"><span class="m">محمد</span><span class="s">صلى الله عليه وسلم</span></div>
      <p>Sebagai adab, Nabi Muhammad ﷺ, para nabi, malaikat, keluarga, dan sahabat <b>tidak digambarkan wajah maupun tubuhnya</b>. Mereka hadir sebagai kaligrafi nama. Nabi ﷺ ditandai dengan kaligrafi emas di atas.</p>
      <div class="bar"><i style="width:${(total / N) * 100}%"></i></div>
      <p class="small">${total}/${N} bab selesai${total === N ? ' · <b>Masya Allah, semua bab tuntas!</b>' : ''}</p>
      ${total === N ? '<div class="row"><button class="btn gold" id="cert">🏅 Unduh Sertifikat</button></div>' : ''}
    </div>
    ${eras.map((era) => `<div class="sec">${esc(era)}</div><div class="grid">
      ${CHAPTERS.map((c, i) => c.era !== era ? '' : `<button class="tile ch fade-in ${done[i] ? 'done' : ''}" data-i="${i}">
        <span class="ic">${c.ic}</span><span class="t">${i + 1}. ${esc(c.title)}</span>
        <span class="d">${esc(c.time)} · ${c.beats.length} adegan · 3 soal</span>
        <span class="p">${done[i] ? '✅ Selesai ' + '⭐'.repeat(stars[i]) : i === done.indexOf(false) ? '▶ Lanjutkan di sini' : 'Belum dibaca'}</span>
      </button>`).join('')}</div>`).join('')}
    <p class="small center" style="margin-top:22px">Rujukan: Al-Qur'an, Shahih Bukhari & Muslim, dan kitab sirah <i>Ar-Rahiq Al-Makhtum</i>. Peta dan diorama bersifat ilustratif, bukan skala sebenarnya.</p>`;
  app.querySelectorAll('.ch').forEach((b) => { b.onclick = () => openChapter(+b.dataset.i); });
  const c = $('#cert');
  if (c) c.onclick = () => certificate({ title: 'Sirah Nabawiyah', name: playerName(), line1: 'telah mempelajari', line2: `${N} bab perjalanan hidup Rasulullah ﷺ`, score: `Bintang: ${stars.reduce((a, b) => a + b, 0)}/${N * 3}`, file: 'sertifikat-sirah-nabawiyah' });
  scrollTo(0, 0);
}

// ------------------------------------------------------------------ panggung 3D
let renderer = null, scene, camera, clock, raf = 0, stageEl = null;
const MOBILE = matchMedia('(pointer: coarse)').matches;
const matCache = new Map();
const mat = (color, o = {}) => {
  const k = color + JSON.stringify(o);
  let m = matCache.get(k);
  if (!m) { m = new THREE.MeshLambertMaterial({ color, ...o }); matCache.set(k, m); }
  return m;
};
const G = {
  box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 14), cone: new THREE.ConeGeometry(0.5, 1, 7),
  sph: new THREE.SphereGeometry(0.5, 14, 10), dome: new THREE.SphereGeometry(0.5, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2),
  ring: new THREE.RingGeometry(0.55, 0.8, 28), disc: new THREE.CircleGeometry(1, 28), pyr: new THREE.ConeGeometry(0.71, 1, 4),
};
function mk(geo, color, x, y, z, sx = 1, sy = 1, sz = 1, parent, o = {}) {
  const m = new THREE.Mesh(geo, o.material || mat(color, o.mo));
  m.position.set(x, y, z); m.scale.set(sx, sy, sz);
  if (o.ry) m.rotation.y = o.ry;
  if (o.rx) m.rotation.x = o.rx;
  if (o.rz) m.rotation.z = o.rz;
  m.castShadow = !!o.cast && !MOBILE; m.receiveShadow = !MOBILE;
  parent.add(m);
  return m;
}
// generator acak dengan benih tetap agar diorama selalu sama
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// ------------------------------------------------------------------ pembangun latar (set)
class SetCtx {
  constructor(name) { this.name = name; this.group = new THREE.Group(); this.terrain = []; this.tick = []; this.idols = []; this.tents = []; this.ground = 0xd8bf8a; this.labels = []; }
  t(m) { this.terrain.push(m); return m; }
}
function ground(S, color, size = 260, cx = 0, cz = 0) {
  S.ground = color;
  const g = mk(new THREE.PlaneGeometry(size, size), color, cx, 0, cz, 1, 1, 1, S.group, { rx: -Math.PI / 2 });
  S.t(g);
  return g;
}
function mountain(S, x, z, r, h, color = 0x9a7b55, seed = 1) {
  const R = rng(seed);
  const geo = new THREE.ConeGeometry(r, h, 9, 3);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    if (y < h / 2 - 0.01) { const k = 0.82 + R() * 0.32; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); p.setY(i, y + (R() - 0.5) * h * 0.06); }
  }
  geo.computeVertexNormals();
  const m = mk(geo, color, x, h / 2 - 0.05, z, 1, 1, 1, S.group, { mo: { flatShading: true }, cast: true });
  S.t(m);
  return m;
}
function house(S, x, z, w = 3, h = 2.6, d = 3, color = 0xc9a77a, ry = 0) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; S.group.add(g);
  mk(G.box, color, 0, h / 2, 0, w, h, d, g, { cast: true });
  mk(G.box, 0x8f7350, 0, h + 0.12, 0, w + 0.2, 0.24, d + 0.2, g);
  mk(G.box, 0x3b2a1a, 0, 0.75, d / 2 + 0.01, 0.7, 1.5, 0.05, g);
  if (w > 2.5) mk(G.box, 0x3b2a1a, w / 4, h * 0.65, d / 2 + 0.01, 0.4, 0.4, 0.05, g);
  return g;
}
function houses(S, cx, cz, n, r, seed, clear = [], color) {
  const R = rng(seed);
  let placed = 0, tries = 0;
  while (placed < n && tries++ < n * 12) {
    const a = R() * Math.PI * 2, d = r * Math.sqrt(R());
    const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
    if (clear.some(([qx, qz, qr]) => Math.hypot(x - qx, z - qz) < qr)) continue;
    house(S, x, z, 2.4 + R() * 2.2, 2.2 + R() * 1.6, 2.4 + R() * 2, color || [0xc9a77a, 0xbf9a6a, 0xd4b48a, 0xb88f62][Math.floor(R() * 4)], R() * 0.6 - 0.3);
    placed++;
  }
}
function palm(S, x, z, h = 6, seed = 3) {
  const R = rng(seed);
  const g = new THREE.Group(); g.position.set(x, 0, z); S.group.add(g);
  const lean = (R() - 0.5) * 0.25;
  mk(G.cyl, 0x7a5a36, 0, h / 2, 0, 0.32, h, 0.32, g, { rz: lean, cast: true });
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2;
    const leaf = mk(G.cone, 0x3f8a3a, Math.cos(a) * 1.1 - lean * h * 0.5, h + 0.1, Math.sin(a) * 1.1, 0.45, 2.6, 0.12, g, { cast: true });
    leaf.rotation.set(0, -a, Math.PI / 2 - 0.35); leaf.rotation.order = 'YZX';
  }
  return g;
}
function tree(S, x, z, s = 1, color = 0x4f8a3a) {
  const g = new THREE.Group(); g.position.set(x, 0, z); S.group.add(g);
  mk(G.cyl, 0x6b4a2a, 0, 1.2 * s, 0, 0.35 * s, 2.4 * s, 0.35 * s, g, { cast: true });
  mk(G.sph, color, 0, 3.0 * s, 0, 3.6 * s, 2.2 * s, 3.6 * s, g, { cast: true, mo: { flatShading: true } });
  return g;
}
function tent(S, x, z, s = 1, color = 0xe8e0cc) {
  const g = new THREE.Group(); g.position.set(x, 0, z); S.group.add(g);
  mk(G.pyr, color, 0, 0.9 * s, 0, 2.4 * s, 1.8 * s, 2.4 * s, g, { ry: Math.PI / 4, cast: true });
  S.tents.push(g);
  return g;
}
function flag(parent, x, z, color, h = 3.4) {
  const g = new THREE.Group(); g.position.set(x, 0, z); parent.add(g);
  mk(G.cyl, 0x5a4a3a, 0, h / 2, 0, 0.08, h, 0.08, g);
  const f = mk(G.box, color, 0.55, h - 0.45, 0, 1.1, 0.7, 0.04, g, { mo: { side: THREE.DoubleSide } });
  g.userData.cloth = f;
  return g;
}
function camel(S, x, z, ry = 0, color = 0xc29a62) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; S.group.add(g);
  mk(G.box, color, 0, 1.6, 0, 0.9, 0.8, 2.0, g, { cast: true });
  mk(G.sph, color, 0, 2.1, 0, 0.8, 0.6, 0.9, g);
  mk(G.box, color, 0, 2.2, 1.15, 0.3, 1.1, 0.3, g, { rx: -0.4 });
  mk(G.box, color, 0, 2.75, 1.5, 0.32, 0.32, 0.6, g);
  for (const [lx, lz] of [[-0.3, 0.7], [0.3, 0.7], [-0.3, -0.7], [0.3, -0.7]]) mk(G.box, color, lx, 0.6, lz, 0.18, 1.2, 0.18, g);
  return g;
}
function sheep(S, x, z, n, seed = 9) {
  const R = rng(seed);
  for (let i = 0; i < n; i++) {
    const g = new THREE.Group(); g.position.set(x + (R() - 0.5) * 12, 0, z + (R() - 0.5) * 10); g.rotation.y = R() * 6; S.group.add(g);
    mk(G.sph, 0xf2efe6, 0, 0.6, 0, 1.1, 0.75, 1.4, g, { cast: true });
    mk(G.sph, 0x3a3a3a, 0, 0.75, 0.7, 0.4, 0.4, 0.5, g);
    for (const [lx, lz] of [[-0.25, 0.4], [0.25, 0.4], [-0.25, -0.4], [0.25, -0.4]]) mk(G.box, 0x3a3a3a, lx, 0.2, lz, 0.12, 0.4, 0.12, g);
  }
}
function kaaba(S, x = 0, z = 0, floor = true) {
  if (floor) mk(G.disc, 0xe9e4d8, x, 0.02, z, 11, 11, 1, S.group, { rx: -Math.PI / 2 });
  const g = new THREE.Group(); g.position.set(x, 0, z); S.group.add(g);
  mk(G.box, 0x15151a, 0, 3.2, 0, 5.6, 6.4, 6.2, g, { cast: true });
  mk(G.box, 0xc9a227, 0, 4.9, 0, 5.66, 0.5, 6.26, g);
  mk(G.box, 0xc9a227, 1.2, 1.7, 3.12, 1.1, 2.0, 0.05, g); // pintu
  mk(G.sph, 0x222222, -2.7, 1.4, 3.02, 0.35, 0.35, 0.2, g); // Hajar Aswad (sudut)
  mk(G.box, 0xd9d4c4, -4.4, 0.6, 0, 0.4, 1.2, 5, g); // Hijr Ismail (ringkas)
  return g;
}
function elephantArmy(S, x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = 0.8; S.group.add(g);
  const C = 0x8d8a86;
  mk(G.box, C, 0, 2.6, 0, 2.6, 2.2, 4.2, g, { cast: true });
  mk(G.box, C, 0, 3.2, 2.5, 2.0, 1.8, 1.4, g);
  mk(G.cyl, C, 0, 1.8, 3.4, 0.5, 2.6, 0.5, g, { rx: 0.25 });
  for (const s of [-1, 1]) mk(G.box, C, s * 1.15, 3.3, 2.1, 0.15, 1.5, 1.2, g);
  for (const [lx, lz] of [[-0.8, 1.3], [0.8, 1.3], [-0.8, -1.3], [0.8, -1.3]]) mk(G.cyl, C, lx, 0.8, lz, 0.75, 1.6, 0.75, g);
  mk(G.box, 0x9a2a2a, 0, 3.8, -0.2, 2.2, 0.15, 2.4, g);
  for (let i = 0; i < 8; i++) tent(S, x - 6 + (i % 4) * 4.2, z + 5 + Math.floor(i / 4) * 4.5, 1, 0x7a3030);
  for (let i = 0; i < 4; i++) flag(S.group, x - 7 + i * 4.5, z - 4, 0x7a2020);
}
function idols(S, n) {
  const R = rng(77);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.3, r = 8.5 + R() * 1.5;
    const g = new THREE.Group(); g.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); S.group.add(g);
    mk(G.box, 0x8a8a82, 0, 1.1, 0, 0.8, 2.2, 0.6, g, { cast: true });
    mk(G.sph, 0x7a7a72, 0, 2.5, 0, 0.7, 0.7, 0.7, g);
    g.userData.ry = a;
    S.idols.push(g);
  }
}
function rock(S, x, z) { S.t(mk(G.sph, 0x8a7d6a, x, 0.5, z, 2.4, 1.4, 2.0, S.group, { mo: { flatShading: true }, cast: true })); }
function well(S, x, z) {
  mk(G.cyl, 0x9a8a72, x, 0.45, z, 1.6, 0.9, 1.6, S.group, { cast: true });
  mk(G.disc, 0x2a4a6a, x, 0.92, z, 0.6, 0.6, 1, S.group, { rx: -Math.PI / 2 });
}
function placeLabel(S, text, x, z, y = 4) {
  const sp = textSprite(text, { size: 0.042, color: '#fff', bg: 'rgba(40,25,5,.55)' });
  sp.position.set(x, y, z); S.group.add(sp); S.labels.push(sp);
}
function mosqueAqsa(S, x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z); S.group.add(g);
  mk(G.disc, 0xd8d0bc, 0, 0.03, 0, 14, 14, 1, g, { rx: -Math.PI / 2 });
  mk(G.box, 0xd9cdb0, 0, 2.5, 0, 12, 5, 8, g, { cast: true });
  mk(G.cyl, 0x6c7a86, 0, 5.4, 0, 4.4, 0.8, 4.4, g);
  mk(G.dome, 0x6f7f8c, 0, 5.8, 0, 4.4, 4.4, 4.4, g, { cast: true });
  for (let i = -2; i <= 2; i++) mk(G.box, 0x6a5a40, i * 2.2, 1.4, 4.01, 1.0, 2.2, 0.05, g);
  placeLabel(S, 'Masjidil Aqsha · Baitul Maqdis', x, z, 12);
}
function masjidNabawi(S, x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z); S.group.add(g);
  const W = 18, D = 15, H = 2.4, C = 0xbfa078;
  mk(G.box, 0xd8c7a3, 0, 0.03, 0, W, 0.06, D, g);
  mk(G.box, C, 0, H / 2, -D / 2, W, H, 0.5, g, { cast: true });
  mk(G.box, C, -W / 2, H / 2, 0, 0.5, H, D, g, { cast: true });
  mk(G.box, C, W / 2, H / 2, 0, 0.5, H, D, g, { cast: true });
  mk(G.box, C, -W / 4 - 1.5, H / 2, D / 2, W / 2 - 3, H, 0.5, g, { cast: true });
  mk(G.box, C, W / 4 + 1.5, H / 2, D / 2, W / 2 - 3, H, 0.5, g, { cast: true });
  for (let i = 0; i < 7; i++) for (let j = 0; j < 2; j++) mk(G.cyl, 0x7a5a36, -W / 2 + 2 + i * 2.35, 1.6, -D / 2 + 1.5 + j * 2.4, 0.3, 3.2, 0.3, g);
  mk(G.box, 0x7f9a4a, 0, 3.25, -D / 2 + 2.6, W - 1, 0.18, 5.4, g, { cast: true }); // atap pelepah kurma
  placeLabel(S, 'Masjid Nabawi', x, z - 4, 7);
}

const BUILD = {
  makkah(S) {
    ground(S, 0xd9bf8c);
    kaaba(S);
    placeLabel(S, "Ka'bah · Masjidil Haram", 0, 0, 9);
    house(S, -16, 2.5, 4.4, 3.0, 4, 0xd4b48a, 0.2); placeLabel(S, 'Rumah Nabi ﷺ & Khadijah', -16, 2.5, 6);
    house(S, 14, 17.5, 4.6, 3.2, 4.2, 0xc9a77a, -0.3); placeLabel(S, 'Darul Arqam', 14, 17.5, 6);
    house(S, -4, -14, 6, 3.4, 4.6, 0xb88f62); placeLabel(S, 'Darun Nadwah', -4, -14, 6.5);
    mountain(S, 8, 11, 3.2, 2.6, 0xb0916a, 4); placeLabel(S, 'Bukit Shafa', 8, 11, 6);
    mountain(S, 32, 4, 11, 15, 0x9a7b55, 5); mountain(S, -36, -2, 10, 12, 0x957650, 6);
    mountain(S, 15, -28, 9, 11, 0x9a7b55, 7); mountain(S, 34, -8, 8, 10, 0x9a7b55, 8); placeLabel(S, "Syi'b Abi Thalib", 24, -16, 7);
    const R = rng(11);
    for (let i = 0; i < 16; i++) { const a = R() * Math.PI * 2, d = 62 + R() * 30; mountain(S, Math.cos(a) * d, Math.sin(a) * d, 10 + R() * 10, 10 + R() * 16, 0x8f7350, 20 + i); }
    houses(S, 0, 0, 46, 46, 12, [[0, 0, 12], [-12, 6, 6], [8, 12, 7], [3, 18, 6], [24, -16, 9], [-19, -12, 6], [-8, -16, 5], [-30, -20, 10], [-34, 26, 15], [14, 20, 7], [20, 24, 9], [-14, -22, 7], [32, 4, 12], [-36, -2, 11], [15, -28, 10], [34, -8, 9], [-4, -14, 4], [-27, 20, 6], [-16, 16, 4], [-34, -34, 8], [-20, -22, 8]]);
  },
  hira(S) {
    ground(S, 0xc8aa78);
    mountain(S, 0, 0, 15, 19, 0x8a6a48, 31);
    mk(G.sph, 0x1a1410, 3.1, 14.6, 2.7, 1.1, 1.3, 0.5, S.group, { ry: 0.8 }); // mulut gua
    placeLabel(S, 'Jabal Nur · Gua Hira', 0, 0, 23);
    const R = rng(32);
    for (let i = 0; i < 12; i++) { const a = R() * Math.PI * 2, d = 30 + R() * 40; mountain(S, Math.cos(a) * d, Math.sin(a) * d, 7 + R() * 9, 7 + R() * 12, 0x957650, 40 + i); }
    houses(S, 34, 36, 14, 8, 33);
    placeLabel(S, 'Makkah', 34, 36, 7);
  },
  peta(S) {
    ground(S, 0xd9c08a, 420, -20, -40);
    const sea = new THREE.Shape();
    const SEA = [[-26, 90], [-30, 20], [-34, -20], [-38, -60], [-44, -110], [-54, -170], [-92, -170], [-82, -110], [-75, -60], [-70, -20], [-66, 20], [-62, 90]];
    SEA.forEach(([x, z], i) => (i ? sea.lineTo(x, z) : sea.moveTo(x, z)));
    const sg = new THREE.ShapeGeometry(sea); sg.rotateX(Math.PI / 2);
    mk(sg, 0x2f6f9e, 0, 0.06, 0, 1, 1, 1, S.group, { mo: { side: THREE.DoubleSide } });
    placeLabel(S, 'Laut Merah', -52, -20, 3);
    mk(G.box, 0xa9b56a, -112, 0.03, 56, 60, 0.06, 90, S.group);
    const R = rng(51);
    for (let i = 0; i < 40; i++) {
      const x = -24 + R() * 70, z = -150 + R() * 200;
      if (Object.values(PLACES).some(([px, pz]) => Math.hypot(px - x, pz - z) < 9)) continue;
      mountain(S, x, z, 3 + R() * 5, 2 + R() * 5, 0xb3925f, 60 + i);
    }
    const NAMES = { makkah: 'Makkah', thaif: 'Thaif', tsur: 'Gua Tsur', hira: 'Gua Hira', banisaad: "Bani Sa'ad", abwa: "Abwa'", badar: 'Badar', madinah: 'Madinah (Yatsrib)', quba: 'Quba', syam: 'Syam (Bushra)', habasyah: 'Habasyah', hudaibiyah: 'Hudaibiyah', arafah: 'Arafah' };
    for (const [k, [x, z]] of Object.entries(PLACES)) {
      const big = ['makkah', 'madinah', 'thaif', 'syam', 'habasyah'].includes(k);
      if (k === 'makkah') kaaba(S, x, z, false);
      if (big) houses(S, x, z, 9, 4.5, 70 + x, [[x, z, k === 'makkah' ? 3.5 : 0]]);
      else if (!['tsur', 'hira', 'arafah'].includes(k)) houses(S, x, z, 3, 2, 80 + z);
      else mountain(S, x, z, 2.2, 2.4, 0x8a6a48, 90 + x);
      placeLabel(S, NAMES[k], x, z, big ? 7 : 4.5);
    }
  },
  thaif(S) {
    ground(S, 0x8fae5a);
    const R = rng(61);
    for (let i = 0; i < 14; i++) { const a = R() * Math.PI * 2, d = 40 + R() * 40; mountain(S, Math.cos(a) * d, Math.sin(a) * d, 10 + R() * 10, 8 + R() * 12, 0x6f8a4a, 62 + i); }
    for (let r = 0; r < 5; r++) for (let c = 0; c < 8; c++) { const x = -18 + c * 4.5, z = 6 + r * 3.2; if (Math.hypot(x, z) > 5) mk(G.box, 0x3f7a2e, x, 0.6, z, 3.4, 1.2, 0.8, S.group, { cast: true }); }
    tree(S, -2.5, -2.2, 1.2);
    tree(S, 6, -6, 1); tree(S, -8, -4, 1.1);
    mk(G.box, 0xa88a62, 0, 2, -24, 40, 4, 1.2, S.group, { cast: true });
    houses(S, 0, -34, 18, 10, 63, [], 0xb89a72);
    placeLabel(S, 'Kota Thaif', 0, -28, 8); placeLabel(S, 'Kebun anggur', -10, 10, 4);
  },
  isra(S) {
    ground(S, 0xb9a273, 260, 0, -30);
    kaaba(S); placeLabel(S, 'Masjidil Haram', 0, 0, 9);
    mosqueAqsa(S, 0, -64);
    const R = rng(71);
    for (let i = 0; i < 18; i++) { const a = R() * Math.PI * 2, d = 50 + R() * 40; mountain(S, Math.cos(a) * d, -30 + Math.sin(a) * d, 8 + R() * 10, 8 + R() * 12, 0x7f6648, 72 + i); }
    houses(S, 0, 0, 20, 20, 73, [[0, 0, 12], [0, -10, 8]]);
  },
  madinah(S) {
    ground(S, 0xcfb889);
    masjidNabawi(S, 0, -4);
    house(S, 10.5, 1.5, 4, 2.8, 4, 0xcfb38a); placeLabel(S, 'Rumah Aisyah r.a.', 10.5, 1.5, 5.5);
    house(S, 13.5, 12.5, 4.4, 3.2, 4, 0xc9a77a); placeLabel(S, 'Rumah Abu Ayyub', 13.5, 12.5, 6);
    const R = rng(81);
    for (let i = 0; i < 36; i++) { const a = R() * Math.PI * 2, d = 22 + R() * 30; palm(S, Math.cos(a) * d, Math.sin(a) * d, 5 + R() * 3, 82 + i); }
    houses(S, 0, 0, 26, 34, 83, [[0, -4, 13], [0, 8, 9], [10.5, 1.5, 4], [13.5, 12.5, 4], [-8, -7, 3], [10, 9.5, 3]]);
    mountain(S, 0, -70, 26, 18, 0x8a5a3a, 84); placeLabel(S, 'Bukit Uhud', 0, -70, 22);
  },
  badar(S) {
    ground(S, 0xd8c08e);
    for (const [x, z] of [[-6, 16], [-2, 18], [3, 17], [-9, 13]]) well(S, x, z);
    placeLabel(S, 'Sumur-sumur Badar', -3, 17, 3.5);
    house(S, 0, 15.5, 2.4, 2.2, 2.4, 0x7f9a4a); placeLabel(S, "'Arisy (tenda komando)", 0, 15.5, 5);
    const R = rng(91);
    for (let i = 0; i < 12; i++) { const a = R() * Math.PI * 2, d = 40 + R() * 30; mountain(S, Math.cos(a) * d, Math.sin(a) * d, 10 + R() * 8, 6 + R() * 10, 0x9a7b55, 92 + i); }
    for (let i = 0; i < 6; i++) tent(S, -10 + i * 4, -26, 1, 0x7a3030);
    for (let i = 0; i < 4; i++) tent(S, -8 + i * 5, 22, 0.9, 0xe8e0cc);
  },
  uhud(S) {
    ground(S, 0xd2b886);
    mountain(S, 0, -44, 30, 24, 0x8a4a32, 101); placeLabel(S, 'Gunung Uhud', 0, -40, 26);
    mountain(S, -12, 4, 4.5, 3.4, 0xa07a52, 102); placeLabel(S, 'Jabal Rumat (bukit pemanah)', -12, 4, 7);
    for (let i = 0; i < 5; i++) tent(S, 8 + i * 3.6, -22, 1, 0x7a3030);
    placeLabel(S, 'Arah Madinah', 6, 30, 3);
  },
  khandaq(S) {
    ground(S, 0xcdb487);
    mk(G.box, 0x4a3522, 0, -0.05, -4, 64, 0.2, 3.2, S.group);
    for (let i = 0; i < 16; i++) mk(G.sph, 0x9a7a52, -30 + i * 4, 0.3, -1.8, 3.4, 1, 1.2, S.group, { mo: { flatShading: true } });
    placeLabel(S, 'Parit (Khandaq)', 0, -4, 3.5);
    mountain(S, -16, 18, 7, 7, 0x957650, 111); placeLabel(S, "Bukit Sal'", -16, 18, 10);
    houses(S, 8, 22, 16, 12, 112, [[0, 8, 6]]);
    const R = rng(113);
    for (let i = 0; i < 16; i++) tent(S, -24 + (i % 8) * 6.6 + R(), -16 - Math.floor(i / 8) * 6, 1, i % 3 ? 0x7a3030 : 0x5a4a3a);
    for (let i = 0; i < 12; i++) palm(S, 18 + R() * 16, 10 + R() * 20, 6, 114 + i);
  },
  hudaibiyah(S) {
    ground(S, 0xd4ba88);
    tree(S, -1.5, -1.5, 1.3, 0x6f8a3a); placeLabel(S, 'Pohon Baiatur Ridhwan', -1.5, -1.5, 7);
    const R = rng(121);
    for (let i = 0; i < 10; i++) tent(S, -18 + (i % 5) * 7, 12 + Math.floor(i / 5) * 6, 1, 0xe8e0cc);
    for (let i = 0; i < 6; i++) camel(S, 10 + (i % 3) * 3.4, 10 + Math.floor(i / 3) * 4, 0.4 + R());
    for (let i = 0; i < 12; i++) { const a = R() * Math.PI * 2, d = 40 + R() * 30; mountain(S, Math.cos(a) * d, Math.sin(a) * d, 8 + R() * 8, 6 + R() * 10, 0x9a7b55, 122 + i); }
    placeLabel(S, 'Arah Makkah', 0, -30, 3);
  },
  arafah(S) {
    ground(S, 0xd6bf8f);
    mountain(S, 0, -16, 9, 8, 0x8a6a48, 131);
    mk(G.box, 0xf2f2ea, 0, 9.6, -16, 0.7, 3.2, 0.7, S.group, { cast: true });
    placeLabel(S, 'Jabal Rahmah · Arafah', 0, -16, 14);
    camel(S, 6, 2.5, -0.5, 0xd2aa72); placeLabel(S, "Unta Nabi ﷺ (Al-Qashwa')", 6, 2.5, 3.4);
    const R = rng(132);
    for (let i = 0; i < 40; i++) { const a = R() * Math.PI * 2, d = 14 + R() * 30; const x = Math.cos(a) * d, z = 8 + Math.sin(a) * d; if (Math.hypot(x, z + 16) > 11 && Math.hypot(x, z - 6) > 7) tent(S, x, z, 0.9, 0xf4f1e8); }
    for (let i = 0; i < 10; i++) { const a = R() * Math.PI * 2, d = 60 + R() * 20; mountain(S, Math.cos(a) * d, Math.sin(a) * d, 12 + R() * 10, 10 + R() * 12, 0x8f7350, 133 + i); }
  },
  // tambahan per bab
  elephantArmy, idols, rock,
  sheep: (S, x, z, n) => sheep(S, x, z, n),
  camels: (S, x, z, n) => { for (let i = 0; i < n; i++) camel(S, x + i * 3.2, z + (i % 2) * 2, 0.3 * i); },
};

// ------------------------------------------------------------------ tulisan (kaligrafi & label) sebagai sprite
function canvasTex(cv) { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function textSprite(text, { size = 0.05, color = '#fff', bg = null, font = `700 44px system-ui, sans-serif, ${AR_FONT}` } = {}) {
  const cv = document.createElement('canvas'); const g = cv.getContext('2d');
  g.font = font; const w = Math.ceil(g.measureText(text).width) + 40;
  cv.width = w; cv.height = 70;
  g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
  if (bg) { g.fillStyle = bg; rr(g, 2, 4, w - 4, 62, 18); g.fill(); }
  g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,.55)'; g.strokeText(text, w / 2, 37);
  g.fillStyle = color; g.fillText(text, w / 2, 37);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(cv), sizeAttenuation: false, depthTest: false, transparent: true }));
  sp.scale.set(size * (w / 70), size, 1); sp.center.set(0.5, 0); sp.renderOrder = 5;
  return sp;
}
const KIND_STYLE = {
  kel: { bg: 'rgba(16,72,60,.88)', bd: '#ffcc47', ar: '#ffffff', la: '#bfe8d6', ring: 0x2fae8a },
  sahabat: { bg: 'rgba(16,72,60,.88)', bd: '#7fd8b8', ar: '#ffffff', la: '#bfe8d6', ring: 0x2fae8a },
  kelompok: { bg: 'rgba(20,90,50,.88)', bd: '#9be3a8', ar: '#ffffff', la: '#d8f5df', ring: 0x3fbf5a },
  lain: { bg: 'rgba(60,60,70,.85)', bd: '#c8c8d0', ar: '#ffffff', la: '#e0e0e8', ring: 0x9a9aa8 },
  lawan: { bg: 'rgba(90,30,30,.86)', bd: '#d08080', ar: '#ffffff', la: '#f2caca', ring: 0xa04040 },
  cahaya: { bg: 'rgba(255,255,255,.18)', bd: '#ffffff', ar: '#fffbe6', la: '#ffffff', ring: 0xffffff },
};
function plaque(key) {
  const cv = document.createElement('canvas'); const g = cv.getContext('2d');
  let sc;
  if (key === 'nabi') {
    cv.width = 640; cv.height = 300;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
    const grad = g.createLinearGradient(0, 30, 0, 200); grad.addColorStop(0, '#fff3b0'); grad.addColorStop(0.5, '#ffd04a'); grad.addColorStop(1, '#d99a12');
    g.shadowColor = 'rgba(255,210,80,.95)'; g.shadowBlur = 28;
    g.font = `140px ${AR_FONT}, "Geeza Pro", "Noto Naskh Arabic", serif`; g.fillStyle = grad; g.fillText('محمد', 320, 118);
    g.font = `58px ${AR_FONT}, "Geeza Pro", "Noto Naskh Arabic", serif`; g.fillText('صلى الله عليه وسلم', 320, 238);
    g.shadowBlur = 0; g.lineWidth = 1.5; g.strokeStyle = 'rgba(120,70,0,.55)';
    g.font = `140px ${AR_FONT}, "Geeza Pro", "Noto Naskh Arabic", serif`; g.strokeText('محمد', 320, 118);
    sc = [0.2 * 640 / 300, 0.2];
  } else {
    const [ar, la, kind] = ACTORS[key]; const st = KIND_STYLE[kind] || KIND_STYLE.lain;
    g.font = `600 30px system-ui, sans-serif`; const wl = g.measureText(la).width;
    g.font = `64px ${AR_FONT}, "Geeza Pro", "Noto Naskh Arabic", serif`; const wa = g.measureText(ar).width;
    const w = Math.ceil(Math.max(wl, wa) + 56); cv.width = w; cv.height = 150;
    g.fillStyle = st.bg; rr(g, 3, 3, w - 6, 144, 22); g.fill(); g.lineWidth = 3; g.strokeStyle = st.bd; g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
    g.font = `64px ${AR_FONT}, "Geeza Pro", "Noto Naskh Arabic", serif`; g.fillStyle = st.ar; g.fillText(ar, w / 2, 58);
    g.direction = 'ltr'; g.font = `600 30px system-ui, sans-serif`; g.fillStyle = st.la; g.fillText(la, w / 2, 120);
    sc = [0.085 * w / 150, 0.085];
  }
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(cv), sizeAttenuation: false, depthTest: false, transparent: true }));
  sp.scale.set(sc[0], sc[1], 1); sp.center.set(0.5, 0); sp.renderOrder = key === 'nabi' ? 9 : 7;
  return sp;
}
let glowTex = null;
function glow() {
  if (!glowTex) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d');
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,230,140,1)'); r.addColorStop(0.35, 'rgba(255,200,80,.45)'); r.addColorStop(1, 'rgba(255,200,80,0)');
    g.fillStyle = r; g.fillRect(0, 0, 128, 128); glowTex = canvasTex(cv);
  }
  return new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
}
function lightColumn(h = 34, r = 1.6) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.4, h, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff4c8, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  m.position.y = h / 2;
  return m;
}

// Tokoh: penanda di tanah + kaligrafi nama. Tidak ada wujud manusia.
class Actor {
  constructor(key) {
    this.key = key; this.kind = key === 'nabi' ? 'nabi' : ACTORS[key][2];
    this.root = new THREE.Group(); this.pos = new V3(); this.vis = 0; this.want = 0;
    this.path = null; this.lift = 0;
    const ringColor = key === 'nabi' ? 0xffd04a : KIND_STYLE[this.kind].ring;
    this.ring = mk(G.ring, ringColor, 0, 0.08, 0, 1, 1, 1, this.root, { rx: -Math.PI / 2, material: new THREE.MeshBasicMaterial({ color: ringColor, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }) });
    if (key === 'nabi') {
      this.ring.scale.set(1.6, 1.6, 1);
      this.halo = glow(); this.halo.scale.set(7, 7, 1); this.halo.position.y = 3.2; this.root.add(this.halo);
      this.beam = lightColumn(4.2, 0.55); this.beam.material.opacity = 0.22; this.root.add(this.beam);
    } else if (this.kind === 'cahaya') {
      this.beam = lightColumn(9, 0.9); this.root.add(this.beam);
    } else if (this.kind === 'kelompok' || key === 'quraisy' || key === 'ahzab') {
      const c = this.kind === 'kelompok' ? (key === 'anshar' ? 0x2f8a4a : key === 'muhajirin' ? 0xe8e8e0 : 0x1f7a45) : 0x7a2020;
      for (let i = 0; i < 5; i++) flag(this.root, Math.cos(i * 1.3) * 2.4, Math.sin(i * 1.3) * 1.8, c, 2.6 + (i % 2) * 0.8);
    }
    this.root.traverse((o) => { if (o.material) o.material = o.material.clone(); }); // material sendiri agar bisa memudar
    this.label = plaque(key); this.label.position.y = key === 'nabi' ? 3.6 : this.kind === 'kelompok' ? 3.6 : 2.4;
    this.root.add(this.label);
    this.root.visible = false;
  }
  setOpacity(k) {
    this.root.traverse((o) => { if (o.material) { if (o.userData.op == null) o.userData.op = o.material.opacity ?? 1; o.material.transparent = true; o.material.opacity = o.userData.op * k; } });
  }
}

const ST = { ch: null, beat: 0, sets: new Map(), set: null, actors: new Map(), fx: null, cam: { tx: 0, ty: 0, tz: 0, d: 30, h: 16, yaw: 0 }, want: null, user: { yaw: 0, zoom: 1, pitch: 0 }, sky: 'day', skyK: 0 };
const SKY = {
  day: { bg: 0x9fd3f0, fog: 0xcfe6ee, hemi: 1.0, sun: 1.25, sunc: 0xfff2d8 },
  dawn: { bg: 0xf3b38a, fog: 0xf0c9a8, hemi: 0.8, sun: 1.0, sunc: 0xffc89a },
  dusk: { bg: 0x9b6a8e, fog: 0xc28a8a, hemi: 0.6, sun: 0.75, sunc: 0xff9a6a },
  night: { bg: 0x0b1530, fog: 0x0f1c3c, hemi: 0.38, sun: 0.35, sunc: 0x9ab4ff },
};
let hemi, sun, stars3, fxGroup;
const cBg = new THREE.Color(), cFog = new THREE.Color(), cSun = new THREE.Color();

function initStage(el) {
  stageEl = el;
  if (!renderer) {
    renderer = new THREE.WebGLRenderer({ antialias: !MOBILE, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, MOBILE ? 1.5 : 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = !MOBILE; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0xcfe6ee, 90, 420);
    camera = new THREE.PerspectiveCamera(50, 1, 0.5, 900);
    hemi = new THREE.HemisphereLight(0xfff6e0, 0x8a7350, 1.0); scene.add(hemi);
    sun = new THREE.DirectionalLight(0xfff2d8, 1.25); sun.position.set(40, 70, 30);
    sun.castShadow = !MOBILE; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 220 });
    scene.add(sun); scene.add(sun.target);
    const sg = new THREE.BufferGeometry(); const sp = [];
    const R = rng(5);
    for (let i = 0; i < 900; i++) { const a = R() * Math.PI * 2, e = 0.08 + R() * 1.4, d = 600; sp.push(Math.cos(a) * Math.cos(e) * d, Math.sin(e) * d, Math.sin(a) * Math.cos(e) * d); }
    sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    stars3 = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false }));
    scene.add(stars3);
    clock = new THREE.Clock();
    bindControls(renderer.domElement);
  }
  el.prepend(renderer.domElement);
  resize();
  if (!raf) raf = requestAnimationFrame(loop);
}
function stopStage() { if (raf) cancelAnimationFrame(raf); raf = 0; stopSpeak(); }
function resize() {
  if (!stageEl || !renderer) return;
  const w = stageEl.clientWidth, h = stageEl.clientHeight;
  renderer.setSize(w, h, false); renderer.domElement.style.width = w + 'px'; renderer.domElement.style.height = h + 'px';
  camera.aspect = w / Math.max(1, h); camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

function bindControls(cv) {
  let drag = null; const pts = new Map(); let pinch = 0;
  cv.addEventListener('pointerdown', (e) => { pts.set(e.pointerId, [e.clientX, e.clientY]); drag = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', (e) => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) {
      const [a, b] = [...pts.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch) ST.user.zoom = clamp(ST.user.zoom * pinch / d, 0.45, 2.2);
      pinch = d; return;
    }
    if (!drag) return;
    ST.user.yaw -= (e.clientX - drag[0]) * 0.008; ST.user.pitch = clamp(ST.user.pitch + (e.clientY - drag[1]) * 0.004, -0.5, 0.6);
    drag = [e.clientX, e.clientY];
  });
  const up = (e) => { pts.delete(e.pointerId); pinch = 0; if (!pts.size) drag = null; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', (e) => { e.preventDefault(); ST.user.zoom = clamp(ST.user.zoom * (e.deltaY > 0 ? 1.1 : 0.9), 0.45, 2.2); }, { passive: false });
}

const ray = new THREE.Raycaster(), DOWN = new V3(0, -1, 0);
function groundY(x, z) {
  if (!ST.set) return 0;
  ray.set(new V3(x, 200, z), DOWN);
  const h = ray.intersectObjects(ST.set.terrain, false)[0];
  return h ? h.point.y : 0;
}

function sceneKey(ch, b) {
  const base = b.scene || ch.scene[0][0];
  const extra = b.scene ? (b.extra || []) : (b.extra || ch.scene.slice(1));
  return JSON.stringify([base, extra]);
}
function useSet(key) {
  if (ST.set && ST.set.key === key) return false;
  let S = ST.sets.get(key);
  if (!S) {
    const [base, extra] = JSON.parse(key);
    S = new SetCtx(base); S.key = key;
    BUILD[base](S);
    for (const [fn, ...args] of extra) BUILD[fn](S, ...args);
    S.group.updateMatrixWorld(true);
    ST.sets.set(key, S); scene.add(S.group);
  }
  for (const s of ST.sets.values()) s.group.visible = s === S;
  ST.set = S;
  return true;
}
function clearChapter() {
  for (const s of ST.sets.values()) { scene.remove(s.group); s.group.traverse((o) => { if (o.geometry && !Object.values(G).includes(o.geometry)) o.geometry.dispose(); if (o.material && o.material.map) o.material.map.dispose(); }); }
  ST.sets.clear(); ST.set = null;
  for (const a of ST.actors.values()) scene.remove(a.root);
  ST.actors.clear();
  if (fxGroup) { scene.remove(fxGroup); fxGroup = null; }
}
function actor(key) {
  let a = ST.actors.get(key);
  if (!a) { a = new Actor(key); ST.actors.set(key, a); scene.add(a.root); if (ST.set && ST.set.name === 'peta' && key !== 'nabi') a.label.center.y = 1.12; }
  return a;
}
const P = (p) => [p[0], p[1], p.length > 2 ? p[2] : null];

// ---- efek per adegan
function buildFx(b) {
  if (fxGroup) { scene.remove(fxGroup); }
  fxGroup = new THREE.Group(); scene.add(fxGroup);
  const fx = b.fx || []; const F = { list: [], t: 0 };
  ST.sky = fx.find((f) => SKY[f]) || 'day';
  for (const f of fx) {
    if (f.startsWith('light:')) {
      const [x, z] = f.slice(6).split(',').map(Number);
      const c = lightColumn(60, 1.3); c.position.set(x, groundY(x, z), z); fxGroup.add(c);
      F.list.push((t) => { c.material.opacity = 0.1 + 0.05 * Math.sin(t * 2.4); c.rotation.y = t * 0.3; });
    } else if (f === 'birds') {
      const birds = [];
      for (let i = 0; i < 70; i++) {
        const g = new THREE.Group();
        for (const s of [-1, 1]) mk(G.box, 0x2a2020, s * 0.4, 0, 0, 0.8, 0.06, 0.3, g, { rz: s * 0.4 });
        g.userData = { a: Math.random() * 6.28, r: 4 + Math.random() * 12, y: 9 + Math.random() * 9, s: 0.6 + Math.random() * 0.8 };
        fxGroup.add(g); birds.push(g);
      }
      const stones = [];
      for (let i = 0; i < 30; i++) { const s = mk(G.sph, 0x5a3a2a, 0, -50, 0, 0.3, 0.3, 0.3, fxGroup); s.userData.t = Math.random() * 2; stones.push(s); }
      F.list.push((t, dt) => {
        for (const g of birds) { const u = g.userData; u.a += dt * u.s; g.position.set(-32 + Math.cos(u.a) * u.r, u.y + Math.sin(t * 3 + u.r) * 0.5, 22 + Math.sin(u.a) * u.r); g.rotation.y = -u.a; }
        for (const s of stones) { s.userData.t -= dt; if (s.userData.t <= 0) { const g = birds[Math.floor(Math.random() * birds.length)]; s.position.copy(g.position); s.userData.t = 1.4 + Math.random(); } else s.position.y -= dt * 14; }
      });
    } else if (f === 'rain' || f === 'wind') {
      const n = f === 'rain' ? 2500 : 900, pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { pos[i * 3] = (Math.random() - 0.5) * 120; pos[i * 3 + 1] = Math.random() * 40; pos[i * 3 + 2] = (Math.random() - 0.5) * 120; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: f === 'rain' ? 0xbfd8ff : 0xd8c49a, size: f === 'rain' ? 0.25 : 0.5, transparent: true, opacity: 0.7 }));
      fxGroup.add(pts);
      F.list.push((t, dt) => {
        for (let i = 0; i < n; i++) {
          if (f === 'rain') { pos[i * 3 + 1] -= dt * 38; if (pos[i * 3 + 1] < 0) pos[i * 3 + 1] = 40; }
          else { pos[i * 3] += dt * 26; pos[i * 3 + 1] += Math.sin(t * 3 + i) * dt * 2; if (pos[i * 3] > 60) { pos[i * 3] = -60; pos[i * 3 + 1] = Math.random() * 14; } }
        }
        g.attributes.position.needsUpdate = true;
        if (f === 'wind' && ST.set) for (const tn of ST.set.tents) { tn.rotation.z = Math.sin(t * 9 + tn.position.x) * 0.12; tn.rotation.x = Math.cos(t * 7 + tn.position.z) * 0.08; }
      });
    } else if (f === 'ascend') {
      for (let k = 1; k <= 7; k++) {
        const ring = new THREE.Mesh(new THREE.RingGeometry(9 + k, 9.6 + k, 48), new THREE.MeshBasicMaterial({ color: 0xbfd8ff, transparent: true, opacity: 0.22, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
        ring.rotation.x = -Math.PI / 2; ring.position.set(0, 6 + k * 6, -58); fxGroup.add(ring);
        F.list.push((t) => { ring.rotation.z = t * 0.1 * (k % 2 ? 1 : -1); ring.material.opacity = 0.14 + 0.08 * Math.sin(t * 1.5 + k); });
      }
    } else if (f === 'crumble' && ST.set) {
      for (const g of ST.set.idols) g.userData.fall = 0;
      F.list.push((t, dt) => {
        ST.set.idols.forEach((g, i) => {
          const u = g.userData; if (u.fall == null) return;
          if (F.t > 0.4 + i * 0.35) { u.fall = Math.min(1, u.fall + dt * 1.4); g.rotation.set(0, u.ry, u.fall * 1.45); g.position.y = -u.fall * 0.4; }
        });
      });
    }
  }
  if (!fx.includes('crumble') && ST.set) for (const g of ST.set.idols) { g.userData.fall = null; g.rotation.set(0, 0, 0); g.position.y = 0; }
  if (!fx.includes('wind') && ST.set) for (const tn of ST.set.tents) tn.rotation.set(0, 0, 0);
  ST.fx = F;
}

function showBeat() {
  const ch = ST.ch, b = ch.beats[ST.beat];
  const changed = useSet(sceneKey(ch, b));
  buildFx(b);
  const onMap = ST.set.name === 'peta';
  for (const a of ST.actors.values()) a.label.center.y = a.key === 'nabi' ? -0.08 : onMap ? 1.12 : 0;
  const present = new Set([...Object.keys(b.on || {}), ...Object.keys(b.move || {})]);
  for (const [k, a] of ST.actors) if (!present.has(k)) { a.want = 0; if (changed) { a.root.visible = false; a.vis = 0; } }
  const place = (k, p, snap) => {
    const a = actor(k); const [x, z, y] = P(p);
    const gy = y != null ? y : groundY(x, z);
    if (snap || !a.root.visible || changed) { a.root.position.set(x, gy, z); a.vis = a.root.visible && !changed ? a.vis : 0; }
    a.want = 1; a.root.visible = true; a.path = null;
    return a;
  };
  for (const [k, p] of Object.entries(b.on || {})) {
    const a = actor(k);
    const [x, z, y] = P(p);
    if (a.root.visible && !changed && a.root.position.distanceTo(new V3(x, y != null ? y : groundY(x, z), z)) > 0.3) {
      a.path = { pts: [[a.root.position.x, a.root.position.z, a.root.position.y], [x, z, y]], t: 0, dur: 1.2 }; a.want = 1;
    } else place(k, p, false);
  }
  for (const [k, pts] of Object.entries(b.move || {})) {
    const a = place(k, pts[0], true);
    a.path = { pts, t: 0, dur: b.dur || 3 };
  }
  // garis rute
  if (b.route) {
    const pts = []; const R = b.route;
    for (let i = 0; i < R.length - 1; i++) for (let s = 0; s <= 12; s++) { const k = s / 12; const x = lerp(R[i][0], R[i + 1][0], k), z = lerp(R[i][1], R[i + 1][1], k); pts.push(new V3(x, groundY(x, z) + 0.5, z)); }
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineDashedMaterial({ color: 0x8a2a1a, dashSize: 2.2, gapSize: 1.4, depthTest: false }));
    line.computeLineDistances(); line.renderOrder = 3; fxGroup.add(line);
  }
  const [tx, tz, d, h, yaw, ty] = b.cam;
  ST.want = { tx, tz, ty: ty || 0, d, h, yaw: (yaw || 0) * Math.PI / 180 };
  if (changed) { Object.assign(ST.cam, { tx, tz, ty: ty || 0, d: d * 1.25, h: h * 1.2, yaw: ST.want.yaw - 0.4 }); ST.user.yaw = 0; ST.user.zoom = 1; ST.user.pitch = 0; }
}

function loop() {
  raf = requestAnimationFrame(loop);
  const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
  // langit
  const sk = SKY[ST.sky];
  const k = 1 - Math.exp(-2.5 * dt);
  cBg.set(sk.bg); cFog.set(sk.fog); cSun.set(sk.sunc);
  if (!scene.background) scene.background = new THREE.Color(sk.bg);
  scene.background.lerp(cBg, k); scene.fog.color.lerp(cFog, k); sun.color.lerp(cSun, k);
  hemi.intensity = lerp(hemi.intensity, sk.hemi, k); sun.intensity = lerp(sun.intensity, sk.sun, k);
  stars3.material.opacity = lerp(stars3.material.opacity, ST.sky === 'night' ? 0.9 : 0, k);
  // kamera
  if (ST.want) {
    const W = ST.want, C = ST.cam, kc = 1 - Math.exp(-1.8 * dt);
    C.tx = lerp(C.tx, W.tx, kc); C.tz = lerp(C.tz, W.tz, kc); C.ty = lerp(C.ty, W.ty, kc); C.d = lerp(C.d, W.d, kc); C.h = lerp(C.h, W.h, kc);
    C.yaw += deltaRad(C.yaw, W.yaw) * kc;
    const yaw = C.yaw + ST.user.yaw + Math.sin(t * 0.12) * 0.12;
    const d = C.d * ST.user.zoom, h = C.h * ST.user.zoom * (1 + ST.user.pitch);
    const gy = groundY(C.tx, C.tz);
    camera.position.set(C.tx + Math.sin(yaw) * d, gy + C.ty + h, C.tz + Math.cos(yaw) * d);
    camera.lookAt(C.tx, gy + C.ty + 1.5, C.tz);
    sun.position.set(C.tx + 40, 70, C.tz + 30); sun.target.position.set(C.tx, 0, C.tz);
  }
  // tokoh
  for (const a of ST.actors.values()) {
    if (a.path) {
      const p = a.path; p.t = Math.min(1, p.t + dt / p.dur);
      const segs = p.pts.length - 1, e = p.t < 0.5 ? 2 * p.t * p.t : 1 - Math.pow(-2 * p.t + 2, 2) / 2;
      const f = e * segs, i = Math.min(segs - 1, Math.floor(f)), kk = f - i;
      const [x0, z0, y0] = P(p.pts[i]), [x1, z1, y1] = P(p.pts[i + 1]);
      const x = lerp(x0, x1, kk), z = lerp(z0, z1, kk);
      const ya = y0 != null ? y0 : groundY(x0, z0), yb = y1 != null ? y1 : groundY(x1, z1);
      const y = (y0 != null || y1 != null) ? lerp(ya, yb, kk) : groundY(x, z);
      a.root.position.set(x, y, z);
      if (p.t >= 1) a.path = null;
    }
    a.vis = lerp(a.vis, a.want, 1 - Math.exp(-5 * dt));
    if (a.want === 0 && a.vis < 0.02) a.root.visible = false;
    a.setOpacity(a.vis);
    if (a.key === 'nabi') { a.label.position.y = 3.6 + Math.sin(t * 1.6) * 0.12; a.halo.material.opacity = (0.55 + 0.2 * Math.sin(t * 2)) * a.vis; a.ring.rotation.z = t * 0.6; }
    if (a.beam && a.kind === 'cahaya') a.beam.rotation.y = t * 0.5;
  }
  if (ST.fx) { ST.fx.t += dt; for (const f of ST.fx.list) f(t, dt); }
  declutter();
  renderer.render(scene, camera);
}

// Kaligrafi Nabi ﷺ tidak boleh tertutup label lain: label yang bertumpuk dipindah ke bawah penandanya.
const _a = new V3(), _b = new V3();
function declutter() {
  const nb = ST.actors.get('nabi');
  const onMap = ST.set && ST.set.name === 'peta';
  const K = 1 / Math.tan((camera.fov * Math.PI) / 360);
  let box = null;
  if (nb && nb.root.visible && nb.vis > 0.1) {
    _a.copy(nb.label.position).applyMatrix4(nb.root.matrixWorld).project(camera);
    const h = nb.label.scale.y * K, w = (nb.label.scale.x * K) / camera.aspect;
    box = { x0: _a.x - w / 2, x1: _a.x + w / 2, y0: _a.y - 0.08 * h, y1: _a.y + 1.05 * h };
  }
  for (const a of ST.actors.values()) {
    if (a.key === 'nabi' || !a.root.visible) continue;
    let below = onMap;
    if (box && !onMap) {
      _b.copy(a.label.position).applyMatrix4(a.root.matrixWorld).project(camera);
      const h = a.label.scale.y * K, w = (a.label.scale.x * K) / camera.aspect;
      const ox = _b.x + w / 2 > box.x0 && _b.x - w / 2 < box.x1;
      below = ox && _b.y + h > box.y0 && _b.y < box.y1;
    }
    a.label.center.y = below ? 1.12 : 0;
  }
  // label tempat yang menimpa kaligrafi Nabi ﷺ dibuat samar
  if (ST.set) for (const L of ST.set.labels) {
    let hit = false;
    if (box) {
      _b.copy(L.position).applyMatrix4(ST.set.group.matrixWorld).project(camera);
      const h = L.scale.y * K, w = (L.scale.x * K) / camera.aspect;
      hit = _b.x + w / 2 > box.x0 && _b.x - w / 2 < box.x1 && _b.y + h > box.y0 && _b.y < box.y1;
    }
    L.material.opacity = lerp(L.material.opacity, hit ? 0.12 : 1, 0.2);
  }
}

// ------------------------------------------------------------------ alur bab
function openChapter(i) {
  const ch = CHAPTERS[i];
  stopSpeak();
  clearChapter();
  ST.ch = ch; ST.ci = i; ST.beat = 0; ST.sky = 'day';
  app.innerHTML = `
    <div class="chhead"><button class="btn alt sm" id="back">← Daftar Bab</button><div><b>${i + 1}. ${esc(ch.title)}</b><span class="small"> · ${esc(ch.time)}</span></div></div>
    <div id="stage"><div class="hint">Geser untuk memutar · cubit/scroll untuk zoom</div><div class="legend"><span class="lg n">محمد ﷺ</span> Nabi Muhammad ﷺ <span class="lg s"></span> keluarga & sahabat <span class="lg l"></span> penentang</div></div>
    <div id="dots"></div>
    <div id="card" class="panel"></div>`;
  $('#back').onclick = menu;
  initStage($('#stage'));
  fontReady.then(() => { renderBeat(); });
  scrollTo(0, 0);
}
function dots(active) {
  const ch = ST.ch;
  $('#dots').innerHTML = ch.beats.map((_, j) => `<i class="${j < active ? 'on' : j === active ? 'cur' : ''}"></i>`).join('') + `<i class="${active > ch.beats.length - 1 ? 'cur' : ''} q">?</i>`;
}
function renderBeat() {
  const ch = ST.ch, b = ch.beats[ST.beat];
  showBeat();
  dots(ST.beat);
  const r = $('#stage').getBoundingClientRect();
  if (r.top < 0) scrollTo({ top: scrollY + r.top - 64, behavior: 'smooth' });
  const ar = b.ar ? `<div class="ayah ar">${esc(b.ar)}</div><div class="src">${esc(b.src || '')}</div>` : '';
  const html = `<p>${b.t}</p>`;
  $('#card').innerHTML = `<div class="fade-in">${ar}${html}${ttsButton(() => html)}
    <div class="row"><button class="btn alt" id="prev" ${ST.beat ? '' : 'disabled'}>◀ Sebelumnya</button>
    <button class="btn" id="next">${ST.beat < ch.beats.length - 1 ? 'Lanjut ▶' : 'Hikmah & Kuis ▶'}</button></div></div>`;
  $('#prev').onclick = () => { stopSpeak(); ST.beat--; renderBeat(); };
  $('#next').onclick = () => { stopSpeak(); sfx.click && sfx.click(); if (ST.beat < ch.beats.length - 1) { ST.beat++; renderBeat(); } else hikmah(); };
}
function hikmah() {
  const ch = ST.ch;
  dots(ch.beats.length);
  const html = `<h3>💡 Hikmah</h3><p>${esc(ch.hikmah)}</p>`;
  $('#card').innerHTML = `<div class="fade-in">${html}${ttsButton(() => html)}<div class="row"><button class="btn alt" id="prev">◀ Kembali ke kisah</button><button class="btn gold" id="go">🧠 Mulai Kuis</button></div></div>`;
  $('#prev').onclick = () => { ST.beat = ch.beats.length - 1; renderBeat(); };
  $('#go').onclick = () => quiz(0, 0);
}
function quiz(qi, score) {
  const ch = ST.ch, q = ch.quiz[qi], right = q[1], opts = shuffle(q.slice(1));
  $('#card').innerHTML = `<div class="fade-in"><p class="small">Soal ${qi + 1} dari ${ch.quiz.length}</p><h3>${esc(q[0])}</h3>
    ${opts.map((o) => `<button class="btn opt" data-o="${esc(o)}">${esc(o)}</button>`).join('')}<p id="fb"></p><div class="row" id="nav"></div></div>`;
  let answered = false;
  $('#card').querySelectorAll('.opt').forEach((b) => {
    b.onclick = () => {
      if (answered) return; answered = true;
      const ok = b.dataset.o === right;
      b.classList.add(ok ? 'right' : 'wrong');
      if (!ok) $('#card').querySelectorAll('.opt').forEach((x) => { if (x.dataset.o === right) x.classList.add('right'); });
      if (ok) { sfx.good(); vibrate(25); } else { sfx.bad(); vibrate([40, 40, 40]); }
      $('#fb').innerHTML = ok ? '✅ <b>Benar!</b> Barakallahu fiik.' : `❌ Jawaban yang benar: <b>${esc(right)}</b>`;
      const last = qi === ch.quiz.length - 1;
      $('#nav').innerHTML = `<button class="btn" id="qn">${last ? 'Lihat Hasil' : 'Soal Berikutnya ▶'}</button>`;
      $('#qn').onclick = () => last ? result(score + (ok ? 1 : 0)) : quiz(qi + 1, score + (ok ? 1 : 0));
    };
  });
}
function result(score) {
  const i = ST.ci, ch = ST.ch;
  const st = score; // 0..3 bintang
  const first = !done[i];
  done[i] = true; stars[i] = Math.max(stars[i], st); save();
  if (st === 3) confetti(); else sfx.good();
  const all = done.every(Boolean);
  const next = i + 1 < N ? i + 1 : -1;
  $('#card').innerHTML = `<div class="fade-in center"><h2>${st === 3 ? 'Masya Allah! 🌟' : 'Alhamdulillah!'}</h2>
    <p>Bab <b>${esc(ch.title)}</b> selesai. Nilai kuis: <b>${score}/${ch.quiz.length}</b></p><p class="big">${'⭐'.repeat(st)}${'☆'.repeat(3 - st)}</p>
    <p class="small">Allahumma shalli 'ala Muhammad wa 'ala ali Muhammad.</p>
    <div class="row">${score < 3 ? '<button class="btn alt" id="again">↻ Ulangi Kuis</button>' : ''}
    ${next >= 0 ? `<button class="btn" id="nx">Bab ${next + 1}: ${esc(CHAPTERS[next].title)} ▶</button>` : ''}
    <button class="btn ${all ? 'gold' : 'alt'}" id="list">${all ? '🏅 Selesai Semua: Sertifikat' : '📜 Daftar Bab'}</button></div></div>`;
  if (first && all) toast('🏅 Semua bab Sirah Nabawiyah selesai. Unduh sertifikatmu di daftar bab!');
  const a = $('#again'); if (a) a.onclick = () => quiz(0, 0);
  const n = $('#nx'); if (n) n.onclick = () => openChapter(next);
  $('#list').onclick = menu;
}

// Debug untuk pengujian otomatis
window.__SRH = { ST, CHAPTERS, open: openChapter, menu, next: () => $('#next') && $('#next').click() };

const m = /^#bab-(\d+)$/.exec(location.hash);
if (m && CHAPTERS[+m[1] - 1]) openChapter(+m[1] - 1); else menu();
