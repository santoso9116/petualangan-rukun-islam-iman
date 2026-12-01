// Petualangan Rukun Islam & Rukun Iman — versi web 3D (Three.js)
// Port dari proyek Unity (Assets/RukunIslam). Semua dunia dibangun dari kode.
import * as THREE from 'three';

const VERSION = '1.5.0-web';
const V3 = THREE.Vector3;
const $ = (s) => document.querySelector(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const DEG = Math.PI / 180;
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const flatDist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const deltaAngle = (a, b) => { let d = (b - a) % 360; if (d > 180) d -= 360; if (d < -180) d += 360; return d; };
const deltaRad = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* abaikan */ } },
};
const SET = Object.assign({ sound: true, tts: false, fs: 1, kids: false, quality: 'auto', mp: true }, store.get('rk_settings', {}));
const saveSet = () => { store.set('rk_settings', SET); applyFs(); };
function applyFs() { document.documentElement.style.setProperty('--fs', String(SET.fs || 1)); }
const vibrate = (p) => { try { if (SET.sound && navigator.vibrate) navigator.vibrate(p); } catch (e) { /* */ } };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ------------------------------------------------------------------ warna
const GOLD = 0xffcc47, MARBLE = 0xf0ede6, SAND = 0xdbc79e, GRASS = 0x6ba857, LOCKED = 0x77777d;
let MODE = null, TITLES = [], ZCOL = [], N = 0; // diisi oleh boot(mode)
const C_GOOD = 'good', C_WARN = 'warn', C_BAD = 'bad';

// ------------------------------------------------------------------ renderer & scene
const canvas = $('#c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const SKY_DAY = new THREE.Color(0x9fd3ff), SKY_DUSK = new THREE.Color(0xf0a868), SKY_NIGHT = new THREE.Color(0x0c1736);
scene.background = SKY_DAY.clone();
scene.fog = new THREE.Fog(SKY_DAY.clone(), 80, 240);
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 600);
camera.position.set(0, 14, -40);

const HEMI_BASE = 1.4, SUN_BASE = 2.4;
const hemi = new THREE.HemisphereLight(0xe4f3ff, 0x5d7a3e, HEMI_BASE);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff3dd, SUN_BASE);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 200 });
sun.shadow.bias = -0.0006;
scene.add(sun, sun.target);

addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
});

// ------------------------------------------------------------------ material, geometri, helper
const matCache = new Map();
function mat(color, glow = false) {
  const k = color + '|' + glow;
  let m = matCache.get(k);
  if (!m) {
    m = new THREE.MeshLambertMaterial({ color });
    if (glow) { m.emissive = new THREE.Color(color); m.emissiveIntensity = 0.9; }
    matCache.set(k, m);
  }
  return m;
}
const G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  sph: new THREE.SphereGeometry(0.5, 28, 18),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 36),
  cap: new THREE.CapsuleGeometry(0.4, 0.8, 6, 16),
  cone: new THREE.ConeGeometry(0.5, 1, 28),
  hemi: new THREE.SphereGeometry(0.5, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2),
};
function mk(geo, color, x, y, z, sx, sy, sz, o = {}) {
  const m = new THREE.Mesh(geo, mat(color, o.glow));
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  if (o.ry) m.rotation.y = o.ry;
  if (o.rz) m.rotation.z = o.rz;
  m.castShadow = !o.flat && o.cast !== false;
  m.receiveShadow = true;
  (o.parent || scene).add(m);
  return m;
}
const disc = (x, y, z, r, color, o = {}) => mk(G.cyl, color, x, y, z, r * 2, o.h || 0.04, r * 2, { ...o, flat: true });

function attached(o) { while (o) { if (o === scene) return true; o = o.parent; } return false; }

// ------------------------------------------------------------------ tabrakan sederhana (2D)
const colliders = [];
const colCircle = (x, z, r) => colliders.push({ t: 0, x, z, r });
const colBox = (x, z, w, d, ang = 0) => colliders.push({ t: 1, x, z, hx: w / 2, hz: d / 2, c: Math.cos(ang), s: Math.sin(ang) });
function resolve(p, r) {
  for (const c of colliders) {
    if (c.t === 0) {
      const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), m = c.r + r;
      if (d < m && d > 1e-4) { p.x = c.x + dx / d * m; p.z = c.z + dz / d * m; }
    } else {
      const dx = p.x - c.x, dz = p.z - c.z;
      const lx = dx * c.c - dz * c.s, lz = dx * c.s + dz * c.c;
      const qx = clamp(lx, -c.hx, c.hx), qz = clamp(lz, -c.hz, c.hz);
      const ex = lx - qx, ez = lz - qz, d = Math.hypot(ex, ez);
      if (d >= r) continue;
      let nx, nz;
      if (d < 1e-4) {
        const px = c.hx - Math.abs(lx), pz = c.hz - Math.abs(lz);
        if (px < pz) { nx = Math.sign(lx || 1) * (c.hx + r); nz = lz; } else { nx = lx; nz = Math.sign(lz || 1) * (c.hz + r); }
      } else { nx = qx + ex / d * r; nz = qz + ez / d * r; }
      p.x = c.x + nx * c.c + nz * c.s;
      p.z = c.z - nx * c.s + nz * c.c;
    }
  }
}

// ------------------------------------------------------------------ label melayang & animasi
const labelRoot = $('#labels');
let LABEL_SCALE = innerWidth < 700 ? 0.7 : 1;
addEventListener('resize', () => { LABEL_SCALE = innerWidth < 700 ? 0.7 : 1; });
const labels = [];
function label(obj, html, o = {}) {
  const el = document.createElement('div');
  el.className = 'lbl ' + (o.cls || '');
  el.innerHTML = html;
  labelRoot.appendChild(el);
  const L = { obj, el, y: o.y ?? 2, max: o.max ?? 45, pos: o.pos || null };
  labels.push(L);
  return L;
}
const _v = new V3();
function updateLabels() {
  const w = innerWidth, h = innerHeight;
  for (let i = labels.length - 1; i >= 0; i--) {
    const L = labels[i];
    if (L.obj && !attached(L.obj)) { L.el.remove(); labels.splice(i, 1); continue; }
    if (L.obj && !L.obj.visible) { L.el.style.display = 'none'; continue; }
    if (L.obj) L.obj.getWorldPosition(_v); else _v.copy(L.pos);
    _v.y += L.y;
    const dist = _v.distanceTo(camera.position);
    _v.project(camera);
    if (state === S.TITLE || _v.z > 1 || dist > L.max * LABEL_SCALE) { L.el.style.display = 'none'; continue; }
    L.el.style.display = 'block';
    L.el.style.transform = `translate(${(_v.x * 0.5 + 0.5) * w}px, ${(-_v.y * 0.5 + 0.5) * h}px) translate(-50%, -50%)`;
    L.el.style.opacity = clamp((L.max * LABEL_SCALE - dist) / 8, 0, 1);
  }
}
const bobbers = [];
const bob = (m, amp = 0.25) => bobbers.push({ m, y: m.position.y, ph: Math.random() * 6.28, amp });
function updateBobbers(t, dt) {
  for (let i = bobbers.length - 1; i >= 0; i--) {
    const b = bobbers[i];
    if (!attached(b.m) || b.m.userData.carried) { bobbers.splice(i, 1); continue; }
    b.m.position.y = b.y + Math.sin(t * 2 + b.ph) * b.amp;
    b.m.rotation.y += dt;
  }
}

// ------------------------------------------------------------------ suara kecil (WebAudio)
let actx = null;
function beep(f = 660, d = 0.12, type = 'sine', v = 0.06) {
  if (!SET.sound) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(v, actx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + d);
    o.connect(g); g.connect(actx.destination);
    o.start(); o.stop(actx.currentTime + d);
  } catch (e) { /* tanpa suara */ }
}
const sfx = {
  good: () => { beep(660); setTimeout(() => beep(880), 90); },
  bad: () => beep(190, 0.22, 'square', 0.035),
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, 0.2), i * 120)),
};

// ------------------------------------------------------------------ matahari & langit
let sunDeg = 55, sunMul = 1;
function setSun(d, mul) {
  sunDeg = d; sunMul = mul;
  const e = Math.sin(d * DEG);
  const c = new THREE.Color();
  if (e < 0) c.copy(SKY_DUSK).lerp(SKY_NIGHT, clamp(-e / 0.3, 0, 1));
  else c.copy(SKY_DUSK).lerp(SKY_DAY, clamp(e / 0.45, 0, 1));
  scene.background.copy(c);
  scene.fog.color.copy(c);
  sun.intensity = SUN_BASE * mul;
  hemi.intensity = lerp(0.35, HEMI_BASE, clamp(mul, 0, 1));
  sun.color.set(e < 0.3 ? 0xffc48a : 0xfff3dd);
}
const resetSun = () => setSun(55, 1);
function updateSunPos() {
  const r = sunDeg * DEG;
  const sp = new V3(Math.cos(r), Math.max(0.08, Math.sin(r)), 0.35).normalize();
  sun.target.position.copy(player.position);
  sun.position.copy(player.position).addScaledVector(sp, 70);
}

// ------------------------------------------------------------------ dunia
const pillars = [];
const zones = [];

function buildWorld() {
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(270, 270), mat(GRASS));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  disc(0, 0.02, 0, 18, SAND);
  disc(0, 0.04, 0, 10, MARBLE);

  // Paviliun
  for (let i = 0; i < N; i++) {
    const a = i * (360 / N) * DEG, x = Math.sin(a) * 7, z = Math.cos(a) * 7;
    mk(G.box, SAND, x, 0.25, z, 1.8, 0.5, 1.8);
    const p = mk(G.cyl, MARBLE, x, 3.3, z, 1.1, 5.6, 1.1);
    pillars.push(p);
    colCircle(x, z, 0.65);
    label(p, `${i + 1}. ${TITLES[i]}`, { y: 3.4, max: 35 });
  }
  mk(G.cyl, MARBLE, 0, 6.3, 0, 18, 0.3, 18);
  mk(G.hemi, MODE.dome, 0, 6.45, 0, 10, 6, 10);
  mk(G.sph, GOLD, 0, 9.7, 0, 0.8, 0.8, 0.8, { glow: true });
  const plinth = mk(G.box, GOLD, 0, 0.6, 0, 2.4, 1.2, 2.4);
  colBox(0, 0, 2.4, 2.4);
  label(plinth, `${MODE.pav}<br><small>Nyalakan ${MODE.allPillars}!</small>`, { y: 1.8, max: 40, cls: 'gold big' });

  // Zona
  const makers = MODE.makers();
  for (let i = 0; i < N; i++) {
    const z = new makers[i](i);
    z.build();
    zones.push(z);
  }

  // Pepohonan (posisi acak tetap)
  let seed = 1447;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  let placed = 0, tries = 0;
  while (placed < 85 && tries < 3000) {
    tries++;
    const ang = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * 112;
    const p = new V3(Math.cos(ang) * rr, 0, Math.sin(ang) * rr);
    if (p.length() < 24) continue;
    let bad = false;
    for (const z of zones) {
      if (flatDist(p, z.center) < z.radius + 5) { bad = true; break; }
      if (distToSegment(p, z.outward.clone().multiplyScalar(17), z.gatePos) < 5) { bad = true; break; }
    }
    if (bad) continue;
    const h = 0.9 + rnd() * 0.5, s = 2.4 + rnd() * 1.2;
    mk(G.cyl, 0x73502e, p.x, 1.2 * h, p.z, 0.45, 2.4 * h, 0.45);
    colCircle(p.x, p.z, 0.3);
    const leaf = new THREE.Color(0x338038).lerp(new THREE.Color(0x5a9e47), rnd());
    mk(G.sph, leaf.getHex(), p.x, 2.4 * h + s * 0.35, p.z, s, s, s);
    placed++;
  }
}
function distToSegment(p, a, b) {
  const abx = b.x - a.x, abz = b.z - a.z;
  const t = clamp(((p.x - a.x) * abx + (p.z - a.z) * abz) / Math.max(1e-4, abx * abx + abz * abz), 0, 1);
  return Math.hypot(p.x - (a.x + abx * t), p.z - (a.z + abz * t));
}

// ------------------------------------------------------------------ pemain
// Karakter bersendi yang dibangun dari kode: wajah, tangan (siku), kaki (lutut & pergelangan).
const SKIN = 0xe8c19a, IHRAM = 0xf8f8f2;
const AV_STYLE = {
  boy: { shirt: 0x1a8c80, pants: 0x3a3f4a, head: 0x15151a, sleeve: 0x1a8c80 },
  girl: { shirt: 0xa8577f, pants: 0x4a4a55, head: 0x3d6ea8, sleeve: 0xa8577f },
};
let avatarKind = store.get('rk_avatar', 'boy') === 'girl' ? 'girl' : 'boy';
let avatarStyle = store.get('rk_avatar_style', 'block') === 'smooth' ? 'smooth' : 'block';
const player = new THREE.Group();
const body = new THREE.Group();
const AV = {};
let ihramOn = false;
const capG = (r, len) => new THREE.CapsuleGeometry(r, len, 4, 12);
const AGEO = {
  torso: capG(0.2, 0.32), upper: capG(0.06, 0.2), fore: capG(0.055, 0.17), thigh: capG(0.08, 0.26), shin: capG(0.07, 0.26),
  hand: new THREE.SphereGeometry(0.06, 12, 8), foot: new THREE.BoxGeometry(0.11, 0.07, 0.24), head: new THREE.SphereGeometry(0.2, 26, 18),
  eye: new THREE.SphereGeometry(0.042, 14, 10), pupil: new THREE.SphereGeometry(0.024, 10, 8), nose: new THREE.SphereGeometry(0.026, 10, 8),
  mouth: new THREE.TorusGeometry(0.05, 0.011, 6, 14, Math.PI), brow: new THREE.BoxGeometry(0.075, 0.014, 0.02), button: new THREE.SphereGeometry(0.018, 8, 6),
  ear: new THREE.SphereGeometry(0.045, 10, 8), cheek: new THREE.SphereGeometry(0.034, 10, 8), neck: new THREE.CylinderGeometry(0.07, 0.08, 0.14, 12),
  hairCap: new THREE.SphereGeometry(0.212, 26, 12, 0, Math.PI * 2, 0, Math.PI * 0.42),
  hijabTop: new THREE.SphereGeometry(0.235, 26, 10, 0, Math.PI * 2, 0, Math.PI * 0.3),
  hijabSide: new THREE.SphereGeometry(0.235, 26, 12, Math.PI / 2 + 0.78, Math.PI * 2 - 1.56, Math.PI * 0.3, Math.PI * 0.56),
  drape: new THREE.CylinderGeometry(0.2, 0.31, 0.3, 22, 1, true),
  skirt: new THREE.CylinderGeometry(0.17, 0.42, 0.86, 24, 1, true),
  izar: new THREE.CylinderGeometry(0.2, 0.27, 0.62, 22, 1, true),
  peci: new THREE.CylinderGeometry(0.17, 0.18, 0.1, 22),
};
function matD(color) {
  const k = color + '|D';
  let m = matCache.get(k);
  if (!m) { m = new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide }); matCache.set(k, m); }
  return m;
}
function part(geo, color, x, y, z, parent, o = {}) {
  const m = new THREE.Mesh(geo, o.double ? matD(color) : mat(color));
  m.position.set(x, y, z);
  if (o.rx) m.rotation.x = o.rx;
  if (o.rz) m.rotation.z = o.rz;
  if (o.s) m.scale.set(o.s[0], o.s[1], o.s[2]);
  m.castShadow = o.cast !== false; m.receiveShadow = true;
  parent.add(m);
  return m;
}
// ---- Gaya "kotak" (blocky): kepala, badan, tangan & kaki berbentuk balok membulat, tetap bersendi ----
const BGEO = new Map();
function bx(w, h, d) {
  const k = 'b' + w + ',' + h + ',' + d;
  let g = BGEO.get(k);
  if (!g) { g = new THREE.BoxGeometry(w, h, d); BGEO.set(k, g); }
  return g;
}
function rbx(w, h, d, r) {
  const k = 'r' + w + ',' + h + ',' + d + ',' + r;
  let g = BGEO.get(k);
  if (g) return g;
  const iw = w - 2 * r, ih = h - 2 * r, c = Math.min(iw, ih) * 0.18;
  const sh = new THREE.Shape();
  sh.moveTo(-iw / 2 + c, -ih / 2); sh.lineTo(iw / 2 - c, -ih / 2); sh.quadraticCurveTo(iw / 2, -ih / 2, iw / 2, -ih / 2 + c);
  sh.lineTo(iw / 2, ih / 2 - c); sh.quadraticCurveTo(iw / 2, ih / 2, iw / 2 - c, ih / 2);
  sh.lineTo(-iw / 2 + c, ih / 2); sh.quadraticCurveTo(-iw / 2, ih / 2, -iw / 2, ih / 2 - c);
  sh.lineTo(-iw / 2, -ih / 2 + c); sh.quadraticCurveTo(-iw / 2, -ih / 2, -iw / 2 + c, -ih / 2);
  g = new THREE.ExtrudeGeometry(sh, { depth: d - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 3, curveSegments: 4 });
  g.translate(0, 0, -(d - 2 * r) / 2);
  g.computeVertexNormals();
  BGEO.set(k, g);
  return g;
}
function pyr(rt, rb, h) { // limas terpancung 4 sisi: gamis / izar kotak
  const k = 'p' + rt + ',' + rb + ',' + h;
  let g = BGEO.get(k);
  if (!g) { g = new THREE.CylinderGeometry(rt, rb, h, 4, 1, true); g.rotateY(Math.PI / 4); BGEO.set(k, g); }
  return g;
}
function buildBlocky(B, A, girl, st, ih) {
  const izar = ih && !girl;
  const shirt = ih ? IHRAM : st.shirt, pants = izar ? IHRAM : st.pants;
  const shoe = ih ? 0x8a6a4a : 0x2b2b30;
  const hips = new THREE.Group(); hips.position.y = 0.88; B.add(hips); A.hips = hips;
  A.legs = [-1, 1].map((sd) => {
    const hip = new THREE.Group(); hip.position.set(0.15 * sd, -0.02, 0); hips.add(hip);
    part(rbx(0.27, 0.4, 0.27, 0.035), pants, 0, -0.19, 0, hip);
    const knee = new THREE.Group(); knee.position.y = -0.38; hip.add(knee);
    part(rbx(0.25, 0.32, 0.25, 0.035), izar ? SKIN : pants, 0, -0.15, 0, knee);
    const ankle = new THREE.Group(); ankle.position.y = -0.3; knee.add(ankle);
    part(rbx(0.28, 0.16, 0.36, 0.04), shoe, 0, -0.1, 0.045, ankle);
    return { hip, knee, ankle };
  });
  part(rbx(0.6, 0.2, 0.31, 0.04), shirt, 0, 0.06, 0, hips); // pinggang
  const chest = new THREE.Group(); chest.position.y = 0.14; hips.add(chest); A.chest = chest;
  part(rbx(0.64, 0.52, 0.33, 0.06), shirt, 0, 0.25, 0, chest);
  if (izar) part(rbx(0.2, 0.2, 0.335, 0.04), SKIN, -0.22, 0.4, 0, chest); // bahu kanan terbuka (idhtiba')
  if (!girl && !ih) {
    part(bx(0.34, 0.06, 0.345), 0x146e65, 0, 0.5, 0, chest); // kerah koko
    for (let k = 0; k < 3; k++) part(bx(0.045, 0.045, 0.02), GOLD, 0, 0.4 - k * 0.11, 0.17, chest, { cast: false });
  }
  if (girl && !ih) part(bx(0.5, 0.03, 0.335), GOLD, 0, 0.02, 0, chest, { cast: false });
  A.skirt = null;
  if (girl) {
    A.skirt = part(pyr(0.41, 0.6, 0.8), shirt, 0, -0.36, 0, hips, { double: true, s: [1, 1, 0.55] });
    if (!ih) part(pyr(0.6, 0.62, 0.05), GOLD, 0, -0.73, 0, hips, { double: true, s: [1, 1, 0.56] }).castShadow = false;
  } else if (izar) {
    A.skirt = part(pyr(0.41, 0.52, 0.58), IHRAM, 0, -0.23, 0, hips, { double: true, s: [1, 1, 0.56] });
  }
  part(bx(0.2, 0.08, 0.2), SKIN, 0, 0.54, 0, chest); // leher
  A.arms = [-1, 1].map((sd) => {
    const sh = new THREE.Group(); sh.position.set(0.445 * sd, 0.44, 0); chest.add(sh);
    part(rbx(0.24, 0.3, 0.24, 0.035), izar && sd < 0 ? SKIN : shirt, 0, -0.11, 0, sh);
    const el = new THREE.Group(); el.position.y = -0.26; sh.add(el);
    part(rbx(0.225, 0.24, 0.225, 0.035), izar ? SKIN : shirt, 0, -0.1, 0, el);
    part(rbx(0.22, 0.13, 0.22, 0.04), SKIN, 0, -0.27, 0, el);
    return { sh, el, sd };
  });
  // kepala balok & wajah
  const head = new THREE.Group(); head.position.y = 0.82; chest.add(head); A.head = head;
  part(rbx(0.5, 0.48, 0.46, 0.07), SKIN, 0, 0, 0, head);
  const eyes = new THREE.Group(); head.add(eyes); A.eyes = eyes;
  const F = 0.232;
  for (const sd of [-1, 1]) {
    part(AGEO.eye, 0x1b1410, 0.1 * sd, 0.03, F, eyes, { s: [0.95, 1.35, 0.3], cast: false });
    part(AGEO.pupil, 0xffffff, 0.1 * sd + 0.016, 0.06, F + 0.012, eyes, { s: [0.6, 0.6, 0.4], cast: false });
    part(bx(0.1, 0.022, 0.02), 0x2a1d14, 0.1 * sd, 0.125, F, head, { rz: -0.1 * sd, cast: false });
    part(AGEO.cheek, 0xf2a09a, 0.165 * sd, -0.05, F - 0.006, head, { s: [1.1, 0.7, 0.25], cast: false });
  }
  A.mouth = part(AGEO.mouth, 0x7a2e22, 0, -0.085, F, head, { rz: Math.PI, s: [1.25, 1.1, 1], cast: false });
  if (girl) {
    const hc = ih ? IHRAM : st.head, t = 0.05;
    part(rbx(0.6, t + 0.02, 0.56, 0.02), hc, 0, 0.27, -0.01, head);
    part(bx(0.6, 0.58, t), hc, 0, -0.02, -0.255, head);
    for (const sd of [-1, 1]) part(bx(t, 0.58, 0.52), hc, 0.275 * sd, -0.02, 0.0, head);
    part(bx(0.6, 0.075, 0.04), hc, 0, 0.215, 0.24, head);
    part(pyr(0.39, 0.52, 0.36), hc, 0, -0.39, 0, head, { double: true, s: [1, 1, 0.78] });
  } else {
    part(bx(0.52, 0.06, 0.48), 0x2a1d14, 0, 0.25, 0, head); // rambut
    part(bx(0.52, 0.3, 0.05), 0x2a1d14, 0, 0.1, -0.235, head);
    for (const sd of [-1, 1]) part(bx(0.04, 0.16, 0.2), 0x2a1d14, 0.252 * sd, 0.15, -0.12, head, { cast: false });
    if (!ih) part(rbx(0.53, 0.14, 0.49, 0.02), st.head, 0, 0.31, 0, head); // peci
  }
}
function buildRig(B, A, kind, style, ih) {
  for (const k of Object.keys(A)) delete A[k];
  while (B.children.length) B.remove(B.children[0]);
  if (style === 'block') { A.girl = kind === 'girl'; A.block = true; buildBlocky(B, A, A.girl, AV_STYLE[kind], ih); return; }
  A.block = false;
  const st = AV_STYLE[kind], girl = kind === 'girl';
  const izar = ih && !girl; // ihram laki-laki: dua kain putih (izar & rida'), bahu kanan terbuka
  const shirt = ih ? IHRAM : st.shirt, pants = izar ? SKIN : st.pants, sleeve = ih ? IHRAM : st.sleeve;
  const hips = new THREE.Group(); hips.position.y = 0.92; B.add(hips); A.hips = hips;
  // kaki: pinggul -> lutut -> pergelangan
  A.legs = [-1, 1].map((sd) => {
    const hip = new THREE.Group(); hip.position.set(0.1 * sd, 0, 0); hips.add(hip);
    part(AGEO.thigh, pants, 0, -0.2, 0, hip);
    const knee = new THREE.Group(); knee.position.y = -0.42; hip.add(knee);
    part(AGEO.shin, pants, 0, -0.2, 0, knee);
    const ankle = new THREE.Group(); ankle.position.y = -0.44; knee.add(ankle);
    part(AGEO.foot, ih ? 0x8a6a4a : 0x2b2b2b, 0, -0.015, 0.05, ankle);
    return { hip, knee, ankle };
  });
  // badan
  const chest = new THREE.Group(); hips.add(chest); A.chest = chest;
  part(AGEO.torso, shirt, 0, 0.3, 0, chest, { s: [1.05, 1, 0.75] });
  if (!girl && !ih) for (let k = 0; k < 3; k++) part(AGEO.button, GOLD, 0, 0.52 - k * 0.1, 0.152, chest, { cast: false });
  A.skirt = girl ? part(AGEO.skirt, shirt, 0, -0.4, 0, hips, { double: true, s: [1, 1, 0.88] }) : izar ? part(AGEO.izar, IHRAM, 0, -0.26, 0, hips, { double: true, s: [1, 1, 0.85] }) : null;
  A.girl = girl;
  part(AGEO.neck, SKIN, 0, 0.68, 0, chest);
  // tangan: bahu -> siku
  A.arms = [-1, 1].map((sd) => {
    const sh = new THREE.Group(); sh.position.set(0.27 * sd, 0.6, 0); chest.add(sh);
    part(AGEO.upper, izar && sd < 0 ? SKIN : sleeve, 0, -0.16, 0, sh);
    const el = new THREE.Group(); el.position.y = -0.33; sh.add(el);
    part(AGEO.fore, izar ? SKIN : sleeve, 0, -0.13, 0, el);
    part(AGEO.hand, SKIN, 0, -0.29, 0, el);
    return { sh, el, sd };
  });
  // kepala & wajah
  const head = new THREE.Group(); head.position.y = 0.86; chest.add(head); A.head = head;
  part(AGEO.head, SKIN, 0, 0, 0, head);
  const eyes = new THREE.Group(); head.add(eyes); A.eyes = eyes;
  for (const sd of [-1, 1]) {
    part(AGEO.eye, 0xffffff, 0.07 * sd, 0.025, 0.165, eyes, { s: [1, 1.1, 0.55], cast: false });
    part(AGEO.pupil, 0x2a1a10, 0.07 * sd, 0.022, 0.19, eyes, { cast: false });
    part(AGEO.brow, 0x2a1d14, 0.07 * sd, 0.097, 0.178, head, { rz: -0.12 * sd, cast: false });
    part(AGEO.cheek, 0xf2a5a0, 0.112 * sd, -0.045, 0.15, head, { s: [1, 0.6, 0.5], cast: false });
    if (!girl) part(AGEO.ear, SKIN, 0.195 * sd, 0, 0, head, { s: [0.5, 1, 0.8], cast: false });
  }
  part(AGEO.nose, 0xdcae86, 0, -0.015, 0.2, head, { cast: false });
  A.mouth = part(AGEO.mouth, 0x8a3a2a, 0, -0.078, 0.183, head, { rz: Math.PI, cast: false });
  if (girl) {
    const hc = ih ? IHRAM : st.head;
    part(AGEO.hijabTop, hc, 0, 0, -0.005, head, { double: true });
    part(AGEO.hijabSide, hc, 0, 0, -0.005, head, { double: true });
    part(AGEO.drape, hc, 0, -0.27, -0.01, head, { double: true });
  } else {
    part(AGEO.hairCap, 0x2a1d14, 0, 0.004, -0.01, head, { rx: -0.55 });
    if (!ih) part(AGEO.peci, st.head, 0, 0.17, -0.01, head); // laki-laki tidak menutup kepala saat ihram
  }
}
function buildAvatar() { buildRig(body, AV, avatarKind, avatarStyle, ihramOn); }
function avatarPicker() {
  const b = (on, act, arg, label) => `<button class="btn ${on ? '' : 'alt'} sm" data-act="${act}" data-arg="${arg}">${label}</button>`;
  return `Karakter: ${b(avatarKind === 'boy', 'avatar', 'boy', '👦 Putra')} ${b(avatarKind === 'girl', 'avatar', 'girl', '👧 Putri')}
    &nbsp; Gaya: ${b(avatarStyle === 'block', 'avatarStyle', 'block', '🧱 Kotak')} ${b(avatarStyle === 'smooth', 'avatarStyle', 'smooth', '🙂 Halus')}`;
}
function buildPlayer() {
  player.add(body);
  buildAvatar();
  player.position.set(0, 0, -14);
  scene.add(player);
}
const setIhram = (on) => { if (ihramOn === on) return; ihramOn = on; buildAvatar(); MP.force = true; };

// Animasi: langkah kaki mengikuti jarak tempuh, ayunan tangan berlawanan, napas, kedip, menoleh, gembira.
const newAnim = () => ({ phase: 0, blinkT: rand(1, 4), blink: 0, cheer: 0, oops: 0, look: 0, prevYaw: 0, lean: 0, seed: rand(0, 6) });
const anim = newAnim();
const avatarCheer = () => { anim.cheer = 0.9; MP.emote++; MP.force = true; };
const avatarOops = () => { anim.oops = 0.6; };
function animateRig(A, B, root, an, dt, speed, t, look) {
  if (!A.legs) return;
  const run = clamp((speed - 6.5) / 3.5, 0, 1), amp = clamp(speed / 4, 0, 1), idle = 1 - amp;
  const stride = 1.6 + 0.6 * run;
  an.phase += (speed * dt / stride) * Math.PI;
  const p = an.phase;
  const gk = A.girl ? (A.block ? 0.55 : 0.7) : 1; // langkah lebih kecil saat memakai gamis
  const LA = (0.5 + 0.3 * run) * amp * gk, LB = (0.62 + 0.6 * run) * amp * gk;
  A.legs.forEach((L, i) => {
    const ph = i ? p + Math.PI : p, si = Math.sin(ph), co = Math.cos(ph);
    L.hip.rotation.x = -LA * si;
    L.knee.rotation.x = LB * Math.max(0, co) + 0.05 * amp;
    L.ankle.rotation.x = -(L.hip.rotation.x + L.knee.rotation.x) * 0.85 + 0.25 * amp * Math.max(0, -co) * (si < 0 ? 1 : 0);
  });
  const ck = an.cheer > 0 ? Math.sin(Math.PI * (1 - an.cheer / 0.9)) : 0;
  A.arms.forEach((a, i) => {
    const ph = i ? p + Math.PI : p;
    const swing = (0.45 + 0.4 * run) * amp * Math.sin(ph) + 0.05 * Math.sin(t * 1.1 + i) * idle;
    a.sh.rotation.x = lerp(swing, -2.7, ck);
    a.sh.rotation.z = a.sd * (0.07 + 0.35 * ck);
    a.el.rotation.x = lerp(-(0.2 + 0.7 * run) * amp - 0.12, -0.3, ck);
  });
  const c = Math.abs(Math.cos(p));
  B.position.y = (0.035 + 0.05 * run) * amp * c + 0.22 * ck;
  A.hips.rotation.y = 0.1 * amp * Math.sin(p);
  A.chest.rotation.y = -0.17 * amp * Math.sin(p);
  A.chest.scale.y = 1 + 0.014 * Math.sin(t * 2.2) * idle;
  if (A.skirt) { A.skirt.rotation.x = 0.05 * amp * Math.sin(p * 2); A.skirt.scale.set(1 + 0.04 * amp * Math.abs(Math.sin(p)), 1, 1 + 0.08 * amp * Math.abs(Math.sin(p))); }
  // condong saat berlari & berbelok
  const yawRate = deltaRad(an.prevYaw, root.rotation.y) / Math.max(dt, 1e-3);
  an.prevYaw = root.rotation.y;
  an.lean += (clamp(-yawRate * 0.05 * amp, -0.16, 0.16) - an.lean) * (1 - Math.exp(-6 * dt));
  B.rotation.x = 0.05 * amp + 0.13 * run;
  B.rotation.z = an.lean;
  // kepala menoleh ke arah tujuan (atau melihat sekeliling saat diam)
  let want = 0;
  if (look != null) want = clamp(look, -0.5, 0.5) * (0.4 + 0.6 * idle);
  want += 0.3 * Math.sin(t * 0.6 + an.seed) * idle * (look != null ? 0.3 : 1);
  an.look += (want - an.look) * (1 - Math.exp(-4 * dt));
  A.head.rotation.y = an.look - A.chest.rotation.y - A.hips.rotation.y;
  A.head.rotation.x = -0.04 * amp - 0.25 * ck;
  if (an.oops > 0) { A.head.rotation.y += Math.sin(t * 24) * 0.22 * (an.oops / 0.6); an.oops -= dt; }
  // kedip & senyum
  an.blinkT -= dt;
  if (an.blinkT <= 0) { an.blink = 0.13; an.blinkT = rand(2, 5); }
  if (an.blink > 0) an.blink -= dt;
  A.eyes.scale.y = an.blink > 0 ? 0.12 : 1;
  const smile = 1 + 0.6 * ck;
  A.mouth.scale.set(smile, smile * (an.oops > 0 ? 0.4 : 1), 1);
  if (an.cheer > 0) an.cheer -= dt;
}
function animateAvatar(dt, speed, t) {
  const tg = typeof currentTarget === 'function' ? currentTarget() : null;
  const look = tg ? deltaRad(player.rotation.y, Math.atan2(tg.x - player.position.x, tg.z - player.position.z)) : null;
  animateRig(AV, body, player, anim, dt, speed, t, look);
}

// ------------------------------------------------------------------ dunia bersama (multiplayer ringan)
// Pemain lain tampil sebagai karakter yang berjalan, lengkap dengan nama. Hanya posisi & tampilan yang dibagikan:
// tidak ada chat, tidak ada interaksi, tidak saling menghalangi.
const MP_API = '/api/live/world';
const MP = { id: null, token: null, es: null, others: new Map(), online: 0, last: 0, beat: 0, sent: null, emote: 0, force: false, busy: false, retry: 0, joining: false };
const mpLook = () => (avatarKind === 'girl' ? 'g' : 'b') + (avatarStyle === 'smooth' ? 's' : 'k') + (ihramOn ? 'i' : '');
const mpBadge = (() => {
  const el = document.createElement('button');
  el.className = 'btn alt sm'; el.id = 'mpBadge'; el.title = 'Pemain lain di dunia ini'; el.style.display = 'none';
  el.onclick = () => toast(MP.online > 1 ? `👥 ${MP.online - 1} pemain lain sedang bermain di sini bersamamu.` : '👥 Belum ada pemain lain di sini. Ajak teman membuka game ini!');
  const tools = $('#tools'); if (tools) tools.prepend(el);
  return el;
})();
function mpSetOnline(n) {
  MP.online = n;
  mpBadge.style.display = MP.id ? '' : 'none';
  mpBadge.textContent = '👥 ' + Math.max(0, n - 1);
}
async function mpJoin() {
  if (!SET.mp || MP.id || MP.joining || !MODE) return;
  MP.joining = true;
  try {
    const r = await fetch(MP_API + '/join', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: { ri: 'islam', rm: 'iman', mh: 'manasik' }[MODE.key], name: playerName, kind: avatarKind, style: avatarStyle, x: player.position.x, z: player.position.z, r: player.rotation.y }) });
    if (!r.ok) throw new Error('join ' + r.status);
    const j = await r.json();
    if (!SET.mp) { MP.joining = false; return; }
    MP.id = j.id; MP.token = j.token; MP.retry = 0; MP.force = true;
    const es = new EventSource(`${MP_API}/stream?id=${encodeURIComponent(j.id)}&token=${encodeURIComponent(j.token)}`);
    MP.es = es;
    es.onmessage = (ev) => { try { mpOnSnap(JSON.parse(ev.data)); } catch (e) { /* abaikan */ } };
    es.onerror = () => { if (es.readyState === 2 && MP.es === es) mpReset(true); };
    mpSetOnline(1);
  } catch (e) {
    mpReset(true);
  }
  MP.joining = false;
}
function mpReset(again) {
  if (MP.es) try { MP.es.close(); } catch (e) { /* */ }
  MP.es = null; MP.id = null; MP.token = null;
  for (const o of MP.others.values()) scene.remove(o.root);
  MP.others.clear();
  mpSetOnline(0);
  if (again && SET.mp) { MP.retry = Math.min(MP.retry + 1, 6); setTimeout(mpJoin, 2000 * MP.retry); }
}
function mpLeave() {
  if (MP.id) {
    try { navigator.sendBeacon(MP_API + '/leave', JSON.stringify({ id: MP.id, token: MP.token })); } catch (e) { /* */ }
  }
  mpReset(false);
}
addEventListener('pagehide', mpLeave);
function mpOnSnap(m) {
  const now = performance.now();
  const seen = new Set();
  for (const e of m.p) {
    const [id, name, look, x, z, r, v, zn, em] = e;
    seen.add(id);
    if (id === MP.id) continue;
    let o = MP.others.get(id);
    if (!o) {
      o = { root: new THREE.Group(), body: new THREE.Group(), A: {}, an: newAnim(), buf: [], look: '', em, x, z, r, spd: 0 };
      o.root.add(o.body); o.root.position.set(x, 0, z); o.root.rotation.y = r;
      scene.add(o.root);
      o.lbl = label(o.root, '', { cls: 'mp', y: 2.55, max: 34 });
      MP.others.set(id, o);
    }
    if (o.look !== look) {
      o.look = look;
      buildRig(o.body, o.A, look[0] === 'g' ? 'girl' : 'boy', look[1] === 's' ? 'smooth' : 'block', look[2] === 'i');
      o.body.traverse((c) => { if (c.isMesh) c.castShadow = false; });
    }
    const nm = name || 'Sahabat';
    if (o.name !== nm || o.zn !== zn) {
      o.name = nm; o.zn = zn;
      const z0 = zn >= 0 && zones[zn] ? `<br><small>🎯 ${esc(zones[zn].title || 'sedang misi')}</small>` : '';
      o.lbl.el.innerHTML = esc(nm) + z0;
    }
    if (em > o.em) o.an.cheer = 0.9;
    o.em = em;
    o.buf.push({ t: now, x, z, r });
    if (o.buf.length > 12) o.buf.shift();
  }
  for (const id of m.g || []) { const o = MP.others.get(id); if (o) { scene.remove(o.root); MP.others.delete(id); } }
  if (m.full) for (const [id, o] of MP.others) if (!seen.has(id)) { scene.remove(o.root); MP.others.delete(id); }
  mpSetOnline(m.n);
}
const _mpv = new V3();
function mpUpdate(dt, t) {
  if (!MP.id) return;
  const now = performance.now();
  // kirim posisi sendiri: ±4x per detik saat bergerak, detak tiap 4 detik saat diam
  if (!MP.busy && state !== S.TITLE) {
    const p = player.position, s = MP.sent;
    const moved = !s || Math.hypot(p.x - s.x, p.z - s.z) > 0.08 || Math.abs(deltaRad(s.r, player.rotation.y)) > 0.06;
    const zn = activeZone ? zones.indexOf(activeZone) : -1;
    if ((moved && now - MP.last > 250) || MP.force || now - MP.last > 4000 || (s && s.zn !== zn)) {
      MP.busy = true; MP.force = false; MP.last = now;
      const v = Math.hypot(vel.x, vel.z);
      MP.sent = { x: p.x, z: p.z, r: player.rotation.y, zn };
      fetch(MP_API + '/pos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, keepalive: true,
        body: JSON.stringify({ id: MP.id, token: MP.token, x: p.x, z: p.z, r: player.rotation.y, v, zn, e: MP.emote, look: mpLook() }) })
        .then((r) => { if (r.status === 403) mpReset(true); })
        .catch(() => {})
        .finally(() => { MP.busy = false; });
    }
  }
  // tampilkan maksimal N pemain terdekat (lebih sedikit di HP / kualitas ringan)
  const maxShow = QL.level >= 2 ? 16 : QL.level === 1 ? 10 : 6;
  const near = [];
  const rt = now - 280; // render sedikit di belakang agar gerak tetap mulus
  for (const o of MP.others.values()) {
    const b = o.buf;
    let x = o.x, z = o.z, r = o.r;
    if (b.length) {
      let i = b.length - 1;
      while (i > 0 && b[i - 1].t > rt) i--;
      const B1 = b[i], B0 = b[i - 1];
      if (B0 && rt >= B0.t && rt <= B1.t) {
        const k = (rt - B0.t) / Math.max(1, B1.t - B0.t);
        x = lerp(B0.x, B1.x, k); z = lerp(B0.z, B1.z, k); r = B0.r + deltaRad(B0.r, B1.r) * k;
      } else if (rt > B1.t) { x = B1.x; z = B1.z; r = B1.r; } else { x = b[0].x; z = b[0].z; r = b[0].r; }
      while (b.length > 2 && b[1].t < rt) b.shift();
    }
    const dx = x - o.root.position.x, dz = z - o.root.position.z;
    const sp = Math.hypot(dx, dz) / Math.max(dt, 1e-3);
    o.spd += (Math.min(sp, 12) - o.spd) * (1 - Math.exp(-10 * dt));
    if (o.spd < 0.15) o.spd = 0;
    o.root.position.set(x, 0, z);
    o.root.rotation.y += deltaRad(o.root.rotation.y, r) * (1 - Math.exp(-14 * dt));
    o.x = x; o.z = z; o.r = r;
    near.push([_mpv.set(x, 0, z).distanceToSquared(player.position), o]);
  }
  near.sort((a, b) => a[0] - b[0]);
  near.forEach(([d2, o], i) => {
    const vis = i < maxShow && d2 < 75 * 75;
    o.root.visible = vis;
    if (vis) animateRig(o.A, o.body, o.root, o.an, dt, o.spd, t, null);
  });
}
const SPAWN = new V3(0, 0, -14);

// ------------------------------------------------------------------ input
const keys = new Set();
const K = (...codes) => codes.some((c) => keys.has(c));
let joyV = { x: 0, y: 0 }, joyId = null;
const cam = { yaw: 0, pitch: 22 * DEG, dist: innerWidth < innerHeight ? 12.5 : 10 };
let drag = null;

addEventListener('keydown', (e) => {
  const typing = e.target && e.target.tagName === 'INPUT';
  if (typing) { if (e.key === 'Enter' && state === S.TITLE) beginPlay(); return; }
  keys.add(e.code);
  if (e.code === 'KeyE' || e.code === 'Enter') onInteract();
  if (e.code === 'Escape') onCancel();
  if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); joyV = { x: 0, y: 0 }; });

canvas.addEventListener('pointerdown', (e) => { drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id || !playing()) return;
  cam.yaw -= (e.clientX - drag.x) * 0.006;
  cam.pitch = clamp(cam.pitch + (e.clientY - drag.y) * 0.004, 5 * DEG, 70 * DEG);
  drag.x = e.clientX; drag.y = e.clientY;
});
const endDrag = (e) => { if (drag && e.pointerId === drag.id) drag = null; };
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);
canvas.addEventListener('wheel', (e) => { cam.dist = clamp(cam.dist + e.deltaY * 0.01, 5, 22); e.preventDefault(); }, { passive: false });

const joy = $('#joy'), knob = $('#knob');
function joyMove(e) {
  const r = joy.getBoundingClientRect();
  let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
  const m = Math.hypot(dx, dy), R = r.width / 2 - 18;
  if (m > R) { dx *= R / m; dy *= R / m; }
  knob.style.transform = `translate(${dx}px, ${dy}px)`;
  joyV = { x: dx / R, y: -dy / R };
}
joy.addEventListener('pointerdown', (e) => { joyId = e.pointerId; joy.setPointerCapture(e.pointerId); joyMove(e); e.preventDefault(); });
joy.addEventListener('pointermove', (e) => { if (e.pointerId === joyId) joyMove(e); });
const joyEnd = (e) => { if (e.pointerId === joyId) { joyId = null; joyV = { x: 0, y: 0 }; knob.style.transform = ''; } };
joy.addEventListener('pointerup', joyEnd);
joy.addEventListener('pointercancel', joyEnd);
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
let showJoy = store.get('ri_touch', isTouch);

// ------------------------------------------------------------------ status game
const S = { TITLE: 0, EXPLORE: 1, INTRO: 2, ZONE: 3, QUIZ: 4, MSG: 5, FINISH: 6 };
let state = S.TITLE;
const playing = () => state === S.EXPLORE || state === S.ZONE;
let done = [];
let playerName = store.get('ri_name', '');
let activeZone = null, pendingZone = null, nearZone = null;
let quiz = null, qIndex = 0, picked = -1, firstTry = true, score = 0, scoreMax = 0;
let msgNext = null;
const unlocked = (i) => i === 0 || done[i - 1] || done[i];

// ------------------------------------------------------------------ UI dasar
const modal = $('#modal'), card = $('#card');
function openPanel(html, speakIt = true) {
  card.innerHTML = (TTS_OK ? '<button class="iconbtn ttsb no-tts" data-act="speak" title="Bacakan">🔊</button>' : '') + html;
  card.style.zoom = SET.fs > 1 ? SET.fs : '';
  modal.classList.remove('hidden');
  card.classList.remove('anim'); void card.offsetWidth; card.classList.add('anim');
  card.scrollTop = 0;
  if (speakIt && SET.tts) speakCard(); else stopSpeak();
}
function closePanel() { modal.classList.add('hidden'); card.innerHTML = ''; stopSpeak(); }
const actions = {};
card.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (b && actions[b.dataset.act]) actions[b.dataset.act](b.dataset.arg);
});
let toastTimer = 0;
function toast(text, cls = C_GOOD) {
  const t = $('#toast');
  t.innerHTML = text;
  t.className = 'show ' + cls;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.className = ''; }, 2600 + text.length * 35);
  if (cls === C_GOOD) { sfx.good(); vibrate(25); if (state === S.ZONE) { burst(player.position, 0xffe27a); avatarCheer(); } }
  else if (cls === C_BAD) { sfx.bad(); vibrate([40, 40, 40]); avatarOops(); }
  else if (cls === C_WARN && state === S.ZONE) avatarOops();
}
function refreshVisuals() {
  pillars.forEach((p, i) => { p.material = done[i] ? mat(GOLD, true) : mat(MARBLE); });
  zones.forEach((z) => { z.beacon.material = done[z.index] ? mat(GOLD, true) : unlocked(z.index) ? mat(z.color, true) : mat(LOCKED); });
  $('#chips').innerHTML = done.map((d, i) => `<div class="chip ${d ? 'done' : ''}">${i + 1}</div>`).join('');
}
function save() { store.set(MODE.key + '_done', done); }

// ------------------------------------------------------------------ alur
function showTitle() {
  state = S.TITLE;
  const any = done.some(Boolean);
  openPanel(`
    <div class="sub">${MODE.sub}</div>
    <h1>${MODE.title}</h1>
    <p class="center dalil">${MODE.hadith}</p>
    <p class="center">Jelajahi ${MODE.countWord} gerbang secara berurutan. Di setiap gerbang ada misi seru dan kuis singkat. Setiap rukun yang selesai akan menyalakan satu tiang di ${MODE.pavName}.</p>
    <p class="center"><label>Nama kamu:&nbsp; <input type="text" id="nameInput" maxlength="24" placeholder="mis. Aisyah" value="${esc(playerName)}"></label></p>
    <p class="center">${avatarPicker()}</p>
    <p class="center"><label class="tg"><input type="checkbox" id="joyToggle" ${showJoy ? 'checked' : ''}> Tampilkan joystick sentuh (HP / tablet)</label></p>
    <div class="row">
      <button class="btn" data-act="start">${any ? 'Lanjutkan Petualangan' : 'Mulai Petualangan'}</button>
      ${any ? '<button class="btn alt" data-act="reset">Mulai dari Awal</button>' : ''}
    </div>
    <div class="row"><button class="btn alt" data-act="settings">⚙️ Pengaturan</button><button class="btn alt" data-act="switchMode">← Menu utama (semua game)</button></div>
    <p class="center" style="font-size:13px;color:var(--muted)">Kontrol: WASD/panah untuk berjalan, Shift untuk lari, seret layar untuk memutar kamera. Di HP: joystick kiri bawah, seret layar untuk kamera.</p>`);
}
function beginPlay() {
  const ni = $('#nameInput'), jt = $('#joyToggle');
  if (ni) playerName = ni.value.trim().slice(0, 24);
  if (jt) showJoy = jt.checked;
  store.set('ri_name', playerName);
  store.set('ri_touch', showJoy);
  closePanel();
  state = S.EXPLORE;
  startAmbient();
  toast(`Assalamu'alaikum${playerName ? ', ' + esc(playerName) : ''}! Ikuti petunjuk tujuan di atas layar.`);
  mpJoin();
}
actions.start = beginPlay;
actions.avatar = (k) => {
  const ni = $('#nameInput'); if (ni) playerName = ni.value;
  avatarKind = k === 'girl' ? 'girl' : 'boy'; store.set('rk_avatar', avatarKind); buildAvatar();
  if (state === S.TITLE) showTitle(); else showSettings();
};
actions.avatarStyle = (k) => {
  const ni = $('#nameInput'); if (ni) playerName = ni.value;
  avatarStyle = k === 'smooth' ? 'smooth' : 'block'; store.set('rk_avatar_style', avatarStyle); buildAvatar();
  if (state === S.TITLE) showTitle(); else showSettings();
};
actions.reset = () => { resetProgress(); beginPlay(); };

function resetProgress() {
  done.fill(false); save();
  score = scoreMax = 0;
  player.position.copy(SPAWN);
  refreshVisuals();
}

function tryEnter(z) {
  if (!unlocked(z.index)) { toast(`Gerbang ini masih terkunci. Selesaikan ${MODE.unit} ke-${z.index} (${TITLES[z.index - 1]}) terlebih dahulu.`, C_WARN); return; }
  pendingZone = z;
  state = S.INTRO;
  openPanel(`
    <div class="sub">${MODE.short} ke-${z.index + 1}</div>
    <h1>${MODE.prefix}${z.title}</h1>
    ${z.intro}
    <p class="dalil">${z.dalil}</p>
    <p class="mission"><b style="color:var(--gold)">Misi:</b> ${z.mission}</p>
    <div class="row"><button class="btn" data-act="startZone">Mulai Misi</button><button class="btn alt" data-act="later">Nanti saja</button></div>`);
}
actions.startZone = () => {
  closePanel();
  activeZone = pendingZone; pendingZone = null;
  state = S.ZONE;
  activeZone.begin();
  toast('Bismillah, misi dimulai! (Esc / tombol "Keluar Misi" untuk membatalkan)');
};
actions.later = () => { closePanel(); pendingZone = null; state = S.EXPLORE; };

function onZoneObjectiveDone(z) {
  sfx.win();
  showMessage('MasyaAllah, misi selesai!', z.completion, 'Lanjut ke Kuis', () => { resetSun(); startQuiz(z); });
}
function showMessage(title, body, btn, next) {
  msgNext = next;
  state = S.MSG;
  openPanel(`<h1>${title}</h1>${body}<div class="row"><button class="btn" data-act="msgOk">${btn}</button></div>`);
}
actions.msgOk = () => {
  const n = msgNext; msgNext = null;
  closePanel();
  state = S.EXPLORE;
  if (n) n();
};

function startQuiz(z) {
  activeZone = z;
  quiz = shuffle(MODE.quiz[z.index].slice()).slice(0, 3);
  if (SET.kids) quiz = quiz.map((q) => {
    const wrong = shuffle(q.o.map((_, i) => i).filter((i) => i !== q.a)).slice(0, 2);
    const keep = shuffle([q.a, ...wrong]);
    return { ...q, o: keep.map((i) => q.o[i]), a: keep.indexOf(q.a) };
  });
  qIndex = 0; picked = -1; firstTry = true;
  state = S.QUIZ;
  renderQuiz();
}
function renderQuiz() {
  const q = quiz[qIndex];
  let fb = '';
  if (picked >= 0) {
    fb = picked === q.a
      ? `<p class="fb"><b style="color:#9cffa8">Benar!</b> ${q.e}</p><div class="row"><button class="btn" data-act="nextQ">${qIndex + 1 < quiz.length ? 'Soal Berikutnya' : 'Selesai'}</button></div>`
      : `<p class="fb"><b style="color:#ff9c9c">Belum tepat.</b> Tidak apa-apa, coba pilih jawaban lain!</p>`;
  }
  openPanel(`
    <div class="sub">Kuis ${activeZone.title} · Soal ${qIndex + 1} dari ${quiz.length}</div>
    <h2 style="margin:10px 0 6px">${q.q}</h2>
    ${q.o.map((o, i) => `<button class="btn opt ${picked === i ? (i === q.a ? 'right' : 'wrong') : ''}" data-act="ans" data-arg="${i}">${String.fromCharCode(65 + i)}.&nbsp; ${o}</button>`).join('')}
    ${fb}`);
}
actions.ans = (arg) => {
  const q = quiz[qIndex], i = +arg;
  if (picked === q.a) return;
  picked = i;
  if (i === q.a) { scoreMax++; if (firstTry) score++; sfx.good(); } else { firstTry = false; sfx.bad(); }
  renderQuiz();
};
actions.nextQ = () => {
  qIndex++; picked = -1; firstTry = true;
  if (qIndex >= quiz.length) completeZone(activeZone); else renderQuiz();
};

function completeZone(z) {
  done[z.index] = true; save();
  refreshVisuals();
  activeZone = null;
  if (done.every(Boolean)) { showFinish(); return; }
  const next = done.findIndex((d) => !d);
  confetti(60);
  showMessage(`${MODE.unit} ke-${z.index + 1} (${z.title}) selesai!`,
    `<p>Alhamdulillah! Tiang ke-${z.index + 1} di ${MODE.pavName} kini bercahaya keemasan.</p>` +
    (next >= 0 ? `<p>Lanjutkan perjalananmu ke <b>Gerbang ${MODE.unit} ke-${next + 1}: ${TITLES[next]}</b>.</p>
      <div class="row"><button class="btn gold" data-act="tpNext" data-arg="${next}">⚡ Langsung ke Gerbang ${next + 1}</button></div>` : ''),
    'Jalan Sendiri', null);
}
function abortZone(msg) {
  if (activeZone) activeZone.abort();
  activeZone = null;
  resetSun();
  setIhram(false);
  state = S.EXPLORE;
  toast(msg, C_WARN);
}
function onInteract() {
  if (state === S.EXPLORE && nearZone) tryEnter(nearZone);
  else if (state === S.ZONE && activeZone && activeZone.act) activeZone.act();
}
document.addEventListener('click', (e) => { const b = e.target.closest('[data-zact]'); if (b) { e.preventDefault(); onInteract(); } });
function onCancel() { if (state === S.ZONE) abortZone('Misi dibatalkan. Kamu bisa mencobanya lagi kapan saja.'); }
$('#exitBtn').addEventListener('click', onCancel);
$('#promptBtn').addEventListener('click', onInteract);

function showFinish() {
  state = S.FINISH;
  sfx.win();
  const nm = playerName || 'Sahabat Muslim';
  openPanel(`
    <div class="cert">
      <div class="sub">SERTIFIKAT</div>
      <h1>${MODE.title}</h1>
      <p class="center">Diberikan kepada</p>
      <p class="center" style="font-size:32px;font-weight:800;color:var(--gold);margin:4px 0">${esc(nm)}</p>
      <p class="center">yang telah menyelesaikan ${MODE.finishLine}:<br><b>${MODE.list}</b></p>
      ${scoreMax ? `<p class="center">Kuis dijawab benar pada percobaan pertama: <b>${score} dari ${scoreMax}</b> soal</p>` : ''}
      <p class="center dalil">Ilmu menjadi berkah bila diamalkan. ${MODE.doa} Aamiin.</p>
    </div>
    <div class="row">
      <button class="btn" data-act="cert">Unduh Sertifikat (PNG)</button>
      <button class="btn alt" data-act="again">Jelajah Lagi</button>
      <button class="btn alt" data-act="restart">Main dari Awal</button>
    </div>
    <div class="row"><button class="btn alt" data-act="switchMode">← Menu utama (game lainnya)</button></div>`);
  confetti(120);
}
actions.again = () => { closePanel(); state = S.EXPLORE; };
actions.restart = () => { closePanel(); resetProgress(); showTitle(); };
actions.cert = () => {
  const cv = document.createElement('canvas'); cv.width = 1600; cv.height = 1000;
  const g = cv.getContext('2d');
  g.fillStyle = '#0f3d2e'; g.fillRect(0, 0, 1600, 1000);
  g.strokeStyle = '#ffcc47'; g.lineWidth = 10; g.strokeRect(40, 40, 1520, 920); g.lineWidth = 3; g.strokeRect(62, 62, 1476, 876);
  g.textAlign = 'center';
  const t = (s, y, size, color = '#fff', w = '600') => { g.font = `${w} ${size}px system-ui, sans-serif`; g.fillStyle = color; g.fillText(s, 800, y); };
  t('SERTIFIKAT', 190, 40, '#bfe8d6', '700');
  t(MODE.title, 290, 84, '#ffcc47', '800');
  t('Diberikan kepada', 400, 36);
  t(playerName || 'Sahabat Muslim', 500, 78, '#ffcc47', '800');
  t(`yang telah menyelesaikan ${MODE.finishLine}:`, 600, 34);
  t(MODE.list, 660, MODE.list.length > 45 ? 32 : 40, '#fff', '700');
  if (scoreMax) t(`Kuis benar pada percobaan pertama: ${score} dari ${scoreMax} soal`, 740, 30, '#bfe8d6');
  t(new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) + ' · game.santosoid.com', 870, 26, '#bfe8d6', '500');
  const a = document.createElement('a');
  a.download = `sertifikat-${MODE.slug}.png`;
  a.href = cv.toDataURL('image/png');
  a.click();
};

// ------------------------------------------------------------------ HUD
let lastObj = '', lastTarget = '', lastPrompt = '';
function updateHUD() {
  const inGame = state !== S.TITLE;
  $('#progress').classList.toggle('hidden', !inGame);
  $('#tools').classList.toggle('hidden', !inGame || !(playing() || state === S.FINISH));
  $('#help').classList.toggle('hidden', !playing() || showJoy);
  $('#joy').classList.toggle('hidden', !(playing() && showJoy));
  document.body.classList.toggle('inzone', state === S.ZONE);

  const objEl = $('#objective');
  if (state === S.ZONE && activeZone) {
    objEl.classList.remove('hidden');
    $('#objTitle').textContent = `Misi ${MODE.unit} ke-${activeZone.index + 1}: ${activeZone.title}`;
    const o = activeZone.objective();
    if (o !== lastObj) { $('#objBody').innerHTML = o; lastObj = o; }
  } else objEl.classList.add('hidden');

  const tEl = $('#target');
  const next = done.findIndex((d) => !d);
  if (state === S.EXPLORE && next >= 0) {
    const z = zones[next];
    const tx = z.gatePos.x - player.position.x, tz = z.gatePos.z - player.position.z;
    const dist = Math.hypot(tx, tz);
    const fx = Math.sin(cam.yaw), fz = Math.cos(cam.yaw);
    const fwd = (fx * tx + fz * tz) / Math.max(dist, 1e-3);
    const side = -fz * tx + fx * tz; // > 0 = kanan
    const arah = fwd > 0.86 ? 'di depanmu' : fwd < -0.86 ? 'di belakangmu' : side > 0 ? 'di sebelah kanan' : 'di sebelah kiri';
    const s = `Tujuan: <b>Gerbang ${MODE.unit} ke-${next + 1} — ${z.title}</b> (${Math.round(dist)} m, ${arah})`;
    if (s !== lastTarget) { tEl.innerHTML = s; lastTarget = s; }
    tEl.classList.remove('hidden');
  } else tEl.classList.add('hidden');

  const pEl = $('#prompt');
  if (state === S.EXPLORE && nearZone) {
    const i = nearZone.index, can = unlocked(i);
    const s = !can ? `Gerbang ${MODE.unit} ke-${i + 1}: <b>${nearZone.title}</b> masih terkunci.<br>Selesaikan ${MODE.unit} ke-${i} (${TITLES[i - 1]}) dulu.`
      : done[i] ? `${MODE.unit} ke-${i + 1}: <b>${nearZone.title}</b> sudah selesai. Mau mengulang?`
      : `Gerbang ${MODE.unit} ke-${i + 1}: <b>${nearZone.title}</b>`;
    const key = s + can + done[i];
    if (key !== lastPrompt) {
      $('#promptText').innerHTML = s;
      const b = $('#promptBtn');
      b.classList.toggle('hidden', !can);
      b.textContent = done[i] ? 'Ulangi Misi [E]' : 'Masuk Gerbang [E]';
      lastPrompt = key;
    }
    pEl.classList.remove('hidden');
  } else { pEl.classList.add('hidden'); lastPrompt = ''; }
}

// ================================================================== ZONA
class Zone {
  constructor(i) {
    this.index = i;
    this.title = TITLES[i];
    this.color = ZCOL[i];
    this.radius = this.constructor.RADIUS || 18;
    this.ang = i * (360 / N) * DEG;
    this.outward = new V3(Math.sin(this.ang), 0, Math.cos(this.ang));
    this.right = new V3(Math.cos(this.ang), 0, -Math.sin(this.ang));
    this.center = this.outward.clone().multiplyScalar(60 + (this.radius - 18));
    this.gatePos = this.center.clone().addScaledVector(this.outward, -this.radius);
    this.active = false;
    this.dyn = null;
  }
  L(x, z) { return new V3(this.center.x + this.right.x * x + this.outward.x * z, 0, this.center.z + this.right.z * x + this.outward.z * z); }
  polar(d, r) { const a = this.ang + d * DEG; return new V3(this.center.x + Math.sin(a) * r, 0, this.center.z + Math.cos(a) * r); }
  build() {
    const c = this.center;
    disc(c.x, 0.03, c.z, this.radius, new THREE.Color(this.color).lerp(new THREE.Color(SAND), 0.65).getHex());
    const a = this.outward.clone().multiplyScalar(17.5), b = this.gatePos;
    const len = flatDist(a, b);
    mk(G.box, SAND, (a.x + b.x) / 2, 0.025, (a.z + b.z) / 2, 4, 0.03, len, { ry: this.ang, flat: true });
    // gerbang
    const stone = new THREE.Color(this.color).lerp(new THREE.Color(MARBLE), 0.5).getHex();
    for (const s of [1, -1]) {
      const p = b.clone().addScaledVector(this.right, 2.8 * s);
      mk(G.box, stone, p.x, 2.5, p.z, 0.9, 5, 0.9, { ry: this.ang });
      colBox(p.x, p.z, 0.9, 0.9, this.ang);
    }
    mk(G.box, stone, b.x, 5.3, b.z, 6.8, 0.7, 1.1, { ry: this.ang });
    this.beacon = mk(G.sph, this.color, b.x, 6.4, b.z, 1.3, 1.3, 1.3, { glow: true });
    label(this.beacon, `${MODE.unit} ke-${this.index + 1}<br><span style="font-size:19px">${this.title}</span>`, { y: 1.5, max: 95 });
    this.buildStatic();
  }
  buildStatic() {}
  begin() { this.active = true; this.dyn = new THREE.Group(); scene.add(this.dyn); this.onBegin(); }
  cleanup() { if (this.onCleanup) this.onCleanup(); this.active = false; if (this.dyn) scene.remove(this.dyn); this.dyn = null; }
  abort() { this.cleanup(); }
  finish() { this.cleanup(); onZoneObjectiveDone(this); }
  restart() { if (this.onCleanup) this.onCleanup(); if (this.dyn) scene.remove(this.dyn); this.dyn = new THREE.Group(); scene.add(this.dyn); this.onBegin(); }
  orb(p, color, text, size = 1.1, y = 0) {
    p = p.clone(); resolve(p, 1.0); // jangan sampai muncul di dalam bangunan
    const m = mk(G.sph, color, p.x, 1.3 + y, p.z, size, size, size, { glow: true, parent: this.dyn, cast: false });
    bob(m);
    if (text) label(m, text, { y: 1.0, max: 40 });
    return m;
  }
  marker(p, r, color = GOLD, parent = this.dyn) { return mk(G.cyl, color, p.x, 0.1, p.z, r * 2, 0.03, r * 2, { glow: true, parent, flat: true }); }
  get pp() { return player.position; }
  toLocal(p) {
    const dx = p.x - this.center.x, dz = p.z - this.center.z;
    return { x: dx * this.right.x + dz * this.right.z, z: dx * this.outward.x + dz * this.outward.z };
  }
}

// ---------------------------------------------------- 1. Syahadat
class SyahadatZone extends Zone {
  static PARTS = ['Asyhadu', 'an laa ilaaha', 'illallah', 'wa asyhadu', 'anna Muhammadan', 'rasuulullah'];
  get intro() {
    return `<p>Rukun Islam yang pertama adalah mengucapkan <b>dua kalimat syahadat</b>:</p>
      <div class="ar">أَشْهَدُ أَنْ لَا إِلٰهَ إِلَّا اللهُ، وَأَشْهَدُ أَنَّ مُحَمَّدًا رَسُوْلُ اللهِ</div>
      <p class="center"><b>Asyhadu an laa ilaaha illallah, wa asyhadu anna Muhammadan rasuulullah.</b></p>
      <p>Artinya: "Aku bersaksi bahwa tiada Tuhan yang berhak disembah selain Allah, dan aku bersaksi bahwa Muhammad adalah utusan Allah."</p>
      <p>Syahadat adalah pintu masuk Islam. Ia diucapkan dengan lisan, diyakini dalam hati, dan dibuktikan dengan amal perbuatan.</p>`;
  }
  get dalil() { return '"Maka ketahuilah bahwa tidak ada Tuhan (yang patut disembah) selain Allah." (QS. Muhammad: 19)'; }
  get mission() { return 'Enam cahaya emas berisi potongan kalimat syahadat tersebar di taman ini. Sentuh cahaya-cahaya itu <b>sesuai urutan kalimat</b> untuk merangkainya kembali.'; }
  get completion() {
    return `<p>Kamu berhasil merangkai:</p><div class="ar">أَشْهَدُ أَنْ لَا إِلٰهَ إِلَّا اللهُ، وَأَشْهَدُ أَنَّ مُحَمَّدًا رَسُوْلُ اللهِ</div>
      <p>Kalimat pertama adalah kesaksian <b>tauhid</b>: hanya Allah yang berhak disembah.<br>Kalimat kedua adalah kesaksian <b>kerasulan</b>: Nabi Muhammad saw. adalah utusan Allah yang wajib kita ikuti.</p>
      <p>Sekarang, uji pemahamanmu lewat kuis singkat!</p>`;
  }
  objective() {
    const P = SyahadatZone.PARTS;
    return 'Rangkai kalimat syahadat sesuai urutan:<br>' + P.map((p, i) =>
      i < this.next ? `<span style="color:var(--gold)">${p}</span>` : i === this.next ? `<b>[${p}]</b>` : `<span style="color:var(--muted)">${p}</span>`).join(' ') +
      `<br><small>(${this.next}/${P.length} terkumpul)</small>`;
  }
  buildStatic() {
    const a = this.ang, p = this.L(0, 7);
    mk(G.box, MARBLE, p.x, 0.4, p.z, 8, 0.8, 2.6, { ry: a });
    colBox(p.x, p.z, 8, 2.6, a);
    const tab = mk(G.box, 0xffffff, p.x, 2.6, p.z, 6.4, 3.6, 0.6, { ry: a });
    mk(G.box, this.color, p.x, 4.55, p.z, 6.8, 0.3, 0.8, { ry: a });
    label(tab, '<span class="ar">لَا إِلٰهَ إِلَّا اللهُ مُحَمَّدٌ رَسُوْلُ اللهِ</span><br>Dua Kalimat Syahadat', { y: 2.7, max: 50, cls: 'gold' });
    for (let i = 0; i < 6; i++) {
      const q = this.polar(i * 60 + 30, this.radius - 2.5);
      mk(G.cyl, 0x8c6640, q.x, 2, q.z, 0.35, 4, 0.35);
      colCircle(q.x, q.z, 0.3);
      mk(G.sph, 0x408c40, q.x, 4.3, q.z, 2.6, 1, 2.6);
    }
  }
  onBegin() {
    this.next = 0; this.wrongCd = 0; this.orbs = [];
    const order = shuffle([0, 1, 2, 3, 4, 5]);
    for (let k = 0; k < 6; k++) {
      const p = this.polar(30 + k * 60 + rand(-10, 10), rand(8.5, 13));
      this.orbs.push({ m: this.orb(p, GOLD, SyahadatZone.PARTS[order[k]]), part: order[k] });
    }
  }
  tick(dt) {
    this.wrongCd -= dt;
    const P = SyahadatZone.PARTS;
    for (const o of this.orbs) {
      if (!o.m || flatDist(o.m.position, this.pp) > 1.7) continue;
      if (o.part === this.next) {
        toast(`Benar: "${P[this.next]}"`);
        this.dyn.remove(o.m); o.m = null;
        this.next++;
        if (this.next >= P.length) { this.finish(); return; }
      } else if (this.wrongCd <= 0) {
        this.wrongCd = 2;
        toast(`Belum urutannya. Carilah potongan "${P[this.next]}" terlebih dahulu.`, C_WARN);
      }
    }
  }
}

// ---------------------------------------------------- 2. Shalat
class ShalatZone extends Zone {
  static N = ['Subuh', 'Dzuhur', 'Ashar', 'Maghrib', 'Isya'];
  static R = [2, 4, 4, 3, 4];
  static W = ['sejak terbit fajar hingga terbit matahari', 'sejak matahari tergelincir dari tengah langit', 'saat bayangan benda sama panjang dengan bendanya', 'sejak matahari terbenam', 'sejak hilangnya mega merah di langit'];
  static SUN = [6, 97, 140, 178, 205];
  static MUL = [0.5, 1.1, 0.9, 0.45, 0.06];
  get intro() {
    return `<p>Rukun Islam kedua adalah <b>mendirikan shalat</b>. Shalat adalah tiang agama dan amal yang pertama kali dihisab pada hari kiamat.</p>
      <p>Allah mewajibkan <b>shalat lima waktu</b> sehari semalam: Subuh, Dzuhur, Ashar, Maghrib, dan Isya — totalnya <b>17 rakaat</b>.</p>
      <p>Sebelum shalat, kita bersuci dengan berwudhu.</p>`;
  }
  get dalil() { return '"Dan dirikanlah shalat, tunaikanlah zakat, dan rukuklah beserta orang-orang yang rukuk." (QS. Al-Baqarah: 43)'; }
  get mission() { return 'Lima cahaya biru di depan masjid mewakili lima waktu shalat. Kunjungi semuanya <b>sesuai urutan waktunya</b> dalam sehari. Perhatikan langit dan matahari ikut berubah!'; }
  get completion() {
    return `<p>Lima waktu telah kamu lalui:</p>
      <p>• Subuh — 2 rakaat<br>• Dzuhur — 4 rakaat<br>• Ashar — 4 rakaat<br>• Maghrib — 3 rakaat<br>• Isya — 4 rakaat</p>
      <p>Jumlahnya <b>17 rakaat</b> sehari semalam. Jagalah shalat tepat waktu, karena shalat mencegah dari perbuatan keji dan mungkar (QS. Al-'Ankabut: 45).</p>`;
  }
  objective() {
    const N = ShalatZone.N;
    return 'Kunjungi waktu shalat sesuai urutan:<br>' + N.map((n, i) =>
      i < this.next ? `<span style="color:var(--gold)">${n}</span>` : i === this.next ? `<b>[${n}]</b>` : `<span style="color:var(--muted)">${n}</span>`).join(' · ') +
      `<br>Total rakaat: <b>${this.total}</b> / 17`;
  }
  buildStatic() {
    const a = this.ang, m = this.L(0, 9);
    mk(G.box, MARBLE, m.x, 2.25, m.z, 9, 4.5, 9, { ry: a });
    colBox(m.x, m.z, 9, 9, a);
    mk(G.hemi, 0x338ccc, m.x, 4.5, m.z, 6.5, 6.5, 6.5);
    mk(G.sph, GOLD, m.x, 8.1, m.z, 0.6, 0.6, 0.6, { glow: true });
    const d = this.L(0, 4.42);
    mk(G.box, 0x59402a, d.x, 1.4, d.z, 2.2, 2.8, 0.1, { ry: a });
    const mn = this.L(6.2, 13);
    const minaret = mk(G.cyl, MARBLE, mn.x, 5, mn.z, 1.3, 10, 1.3);
    colCircle(mn.x, mn.z, 0.7);
    mk(G.sph, 0x338ccc, mn.x, 10.4, mn.z, 1.4, 1.4, 1.4);
    label(minaret, 'Masjid', { y: 6.5, max: 60 });
    this.ped = [];
    for (let i = 0; i < 5; i++) {
      const x = -10 + i * 5, p = this.L(x, -3 - Math.abs(x) * 0.25);
      mk(G.cyl, MARBLE, p.x, 0.3, p.z, 1.4, 0.6, 1.4);
      this.ped.push(p);
    }
  }
  onBegin() {
    this.next = 0; this.total = 0; this.wrongCd = 0; this.orbs = [];
    const order = shuffle([0, 1, 2, 3, 4]);
    for (let k = 0; k < 5; k++) this.orbs.push({ m: this.orb(this.ped[k], this.color, ShalatZone.N[order[k]], 1.1, 0.4), w: order[k] });
  }
  tick(dt) {
    this.wrongCd -= dt;
    const N = ShalatZone.N;
    for (const o of this.orbs) {
      if (!o.m || flatDist(o.m.position, this.pp) > 1.7) continue;
      if (o.w === this.next) {
        const w = o.w;
        this.total += ShalatZone.R[w];
        setSun(ShalatZone.SUN[w], ShalatZone.MUL[w]);
        toast(`${N[w]} — ${ShalatZone.R[w]} rakaat. Waktunya ${ShalatZone.W[w]}.`);
        this.dyn.remove(o.m); o.m = null;
        this.next++;
        if (this.next >= 5) { this.finish(); return; }
      } else if (this.wrongCd <= 0) {
        this.wrongCd = 2;
        toast(`Belum waktunya shalat ${N[o.w]}. Sekarang giliran shalat ${N[this.next]}.`, C_WARN);
      }
    }
  }
}

// ---------------------------------------------------- 3. Zakat
class ZakatZone extends Zone {
  static HN = ['Keluarga Fakir', 'Keluarga Miskin', 'Gharim<br><small>(terlilit utang)</small>'];
  static HS = ['keluarga fakir', 'keluarga miskin', 'seorang gharim'];
  get intro() {
    return `<p>Rukun Islam ketiga adalah <b>menunaikan zakat</b>, yaitu mengeluarkan sebagian harta untuk diberikan kepada yang berhak.</p>
      <p><b>Zakat fitrah</b> wajib bagi setiap muslim di bulan Ramadhan, ditunaikan paling lambat sebelum shalat Idul Fitri. Besarnya 1 sha' makanan pokok, di Indonesia sekitar <b>2,5 kg beras (± 3,5 liter)</b> per orang.</p>
      <p>Ada <b>8 golongan</b> yang berhak menerima zakat (asnaf): fakir, miskin, amil, mualaf, riqab, gharim, fisabilillah, dan ibnu sabil (QS. At-Taubah: 60).</p>`;
  }
  get dalil() { return '"Ambillah zakat dari sebagian harta mereka, dengan zakat itu kamu membersihkan dan menyucikan mereka." (QS. At-Taubah: 103)'; }
  get mission() { return 'Ambil karung beras zakat di <b>Lumbung Zakat</b>, lalu antarkan satu per satu ke tiga rumah yang ditandai cahaya emas.'; }
  get completion() {
    return `<p>Alhamdulillah, zakat telah sampai kepada yang berhak!</p>
      <p>Zakat <b>membersihkan harta</b> dan <b>menyucikan jiwa</b> dari sifat kikir, sekaligus menumbuhkan kasih sayang antara yang mampu dan yang membutuhkan.</p>
      <p>Selain zakat fitrah, ada <b>zakat mal</b> (harta) sebesar <b>2,5%</b> untuk harta yang telah mencapai nisab dan tersimpan selama satu tahun (haul).</p>`;
  }
  objective() {
    return (this.carried ? 'Antarkan karung ke rumah yang <b>bercahaya emas</b>.' : 'Ambil karung beras di <b>Lumbung Zakat</b>.') +
      `<br>Zakat tersalurkan: <b>${this.delivered}</b> / 3`;
  }
  buildStatic() {
    const a = this.ang, g = this.L(0, 9);
    mk(G.box, 0xb3804d, g.x, 1.8, g.z, 5.5, 3.6, 5.5, { ry: a });
    colBox(g.x, g.z, 5.5, 5.5, a);
    const roof = mk(G.box, 0x8c4026, g.x, 3.6, g.z, 4.1, 4.1, 5.9, { ry: a, rz: 45 * DEG });
    label(roof, 'Lumbung Zakat', { y: 3.2, max: 60, cls: 'gold' });
    this.house = [this.L(-12, 2), this.L(12, 2), this.L(9, -9)];
    this.door = [];
    const walls = [0xd9bf99, 0xbfd1b3, 0xccb3bf];
    this.house.forEach((h, i) => {
      const to = this.center.clone().sub(h).setY(0).normalize();
      const ry = Math.atan2(to.x, to.z);
      this.door.push(h.clone().addScaledVector(to, 3.4));
      const body = mk(G.box, walls[i], h.x, 1.5, h.z, 4, 3, 4, { ry });
      colBox(h.x, h.z, 4, 4, ry);
      mk(G.box, 0x99472e, h.x, 3, h.z, 2.95, 2.95, 4.3, { ry, rz: 45 * DEG });
      const dp = h.clone().addScaledVector(to, 2.02);
      mk(G.box, 0x593a1f, dp.x, 1.1, dp.z, 1.1, 2.2, 0.06, { ry });
      label(body, ZakatZone.HN[i], { y: 3.6, max: 45 });
    });
  }
  sack(p, parent) {
    const g = new THREE.Group();
    g.position.set(p.x, 0, p.z);
    mk(G.sph, 0xeee0b8, 0, 0.45, 0, 0.8, 0.9, 0.8, { parent: g });
    mk(G.sph, 0xccb380, 0, 0.95, 0, 0.25, 0.25, 0.25, { parent: g });
    parent.add(g);
    return g;
  }
  onBegin() {
    this.served = [false, false, false]; this.delivered = 0; this.carried = null;
    this.sacks = [0, 1, 2].map((k) => this.sack(this.L(-1.6 + k * 1.6, 5.4), this.dyn));
    this.beacons = this.door.map((d) => {
      const g = new THREE.Group(); this.dyn.add(g);
      this.marker(d, 1.4, GOLD, g);
      bob(mk(G.sph, GOLD, d.x, 2.6, d.z, 0.6, 0.6, 0.6, { glow: true, parent: g, cast: false }));
      return g;
    });
  }
  tick() {
    if (!this.carried) {
      const i = this.sacks.findIndex((s) => flatDist(s.position, this.pp) < 2);
      if (i >= 0) {
        const s = this.sacks.splice(i, 1)[0];
        this.carried = s;
        player.add(s);
        s.position.set(0, 1.9, 0);
        toast("Kamu membawa 1 sha' (± 2,5 kg) beras zakat fitrah. Antarkan ke rumah yang bercahaya!");
      }
    } else {
      for (let k = 0; k < 3; k++) {
        if (this.served[k] || flatDist(this.door[k], this.pp) > 2.6) continue;
        this.served[k] = true; this.delivered++;
        const s = this.carried; this.carried = null;
        this.dyn.add(s);
        const p = this.door[k].clone().lerp(this.house[k], 0.8 / 3.4);
        s.position.set(p.x, 0, p.z);
        this.dyn.remove(this.beacons[k]);
        toast(`Zakat tersampaikan kepada ${ZakatZone.HS[k]}. Semoga berkah!`);
        if (this.delivered >= 3) this.finish();
        break;
      }
    }
  }
  onCleanup() { if (this.carried) player.remove(this.carried); this.carried = null; }
}

// ---------------------------------------------------- 4. Puasa
class PuasaZone extends Zone {
  static DUR = 60; static NEED = 6; static ARENA = 13;
  static GOOD = ['Tadarus', 'Sedekah', 'Dzikir', 'Menolong', 'Senyum', 'Berdoa', 'Berbakti'];
  static BAD = ['Marah', 'Ghibah', 'Bohong', 'Makan siang'];
  get intro() {
    return `<p>Rukun Islam keempat adalah <b>berpuasa di bulan Ramadhan</b>.</p>
      <p>Puasa berarti menahan diri dari makan, minum, dan segala yang membatalkannya, <b>sejak terbit fajar hingga terbenam matahari</b>, disertai niat karena Allah.</p>
      <p>Orang yang berpuasa juga menjaga lisan dan perbuatannya: tidak marah, tidak berbohong, dan tidak menggunjing (ghibah), agar pahala puasanya sempurna.</p>`;
  }
  get dalil() { return '"Wahai orang-orang yang beriman, diwajibkan atas kamu berpuasa sebagaimana diwajibkan atas orang-orang sebelum kamu, agar kamu bertakwa." (QS. Al-Baqarah: 183)'; }
  get mission() { return `Bertahanlah dari waktu Imsak hingga adzan Maghrib (${PuasaZone.DUR} detik). Kumpulkan minimal <b>${PuasaZone.NEED} cahaya amal baik</b> (hijau) dan <b>hindari godaan</b> (merah) yang mengejarmu. Kamu punya 3 nyawa.`; }
  get completion() {
    return `<p>Allahu Akbar... adzan Maghrib berkumandang! Saatnya berbuka puasa dengan yang manis, sambil berdoa.</p>
      <p>Kamu berhasil mengumpulkan <b>${this.amal} amal baik</b> sambil menjaga diri dari godaan.</p>
      <p>Puasa melatih kesabaran, kejujuran, dan rasa empati kepada mereka yang kelaparan. Jangan lupa <b>sahur</b>, karena di dalamnya ada keberkahan.</p>`;
  }
  objective() {
    const f = clamp(this.t / PuasaZone.DUR, 0, 1), n = Math.round(f * 20);
    const bar = `<span style="color:var(--gold)">${'|'.repeat(n)}</span><span style="color:#556b66">${'|'.repeat(20 - n)}</span>`;
    const hs = `<span style="color:#ff7070">${'♥'.repeat(Math.max(0, this.hearts))}</span><span style="color:#556b66">${'♥'.repeat(Math.max(0, (SET.kids ? 5 : 3) - this.hearts))}</span>`;
    return `Imsak <span style="font-family:monospace;letter-spacing:-1px">${bar}</span> Maghrib (${Math.ceil(PuasaZone.DUR - this.t)} dtk)<br>Amal baik: <b>${this.amal}</b> / ${PuasaZone.NEED} &nbsp;&nbsp; Nyawa: ${hs}`;
  }
  buildStatic() {
    const c = this.center, A = PuasaZone.ARENA;
    disc(c.x, 0.06, c.z, A + 0.6, 0xc7b8e0);
    for (let i = 0; i < 10; i++) {
      const p = this.polar(i * 36, A + 2.5);
      mk(G.cyl, 0x4d4033, p.x, 1.4, p.z, 0.18, 2.8, 0.18);
      colCircle(p.x, p.z, 0.15);
      mk(G.box, 0xffbf59, p.x, 3, p.z, 0.6, 0.8, 0.6, { glow: true, ry: 45 * DEG });
    }
    const b = this.L(0, A + 3.5);
    mk(G.box, 0x664026, b.x, 0.5, b.z, 3, 1, 1.6, { ry: this.ang });
    colBox(b.x, b.z, 3, 1.6, this.ang);
    const bedug = mk(G.cyl, 0x99592e, b.x, 1.9, b.z, 1.8, 2.4, 1.8, { ry: this.ang, rz: 90 * DEG });
    label(bedug, 'Bedug', { y: 1.6, max: 45 });
  }
  onBegin() {
    this.goods = []; this.bads = [];
    this.t = 0; this.spawnT = 0.5; this.hitCd = 1; this.hearts = SET.kids ? 5 : 3; this.amal = 0;
    PuasaZone.BAD.forEach((n, k) => {
      const p = this.polar(45 + k * 90, PuasaZone.ARENA);
      const m = mk(G.box, 0xf24040, p.x, 1, p.z, 1.05, 1.05, 1.05, { glow: true, parent: this.dyn, cast: false });
      label(m, n, { y: 1.1, max: 35, cls: 'bad' });
      this.bads.push({ m, n });
    });
    setSun(4, 0.5);
  }
  tick(dt) {
    const D = PuasaZone.DUR, A = PuasaZone.ARENA;
    this.t += dt;
    const f = clamp(this.t / D, 0, 1);
    setSun(lerp(4, 176, f), lerp(0.5, 1, Math.sin(f * Math.PI)));
    const pp = this.pp, inArena = flatDist(pp, this.center) < A + 3;

    this.spawnT -= dt;
    if (this.spawnT <= 0 && this.goods.length < 6) {
      this.spawnT = 1.4;
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * (A - 1.5);
      const p = new V3(this.center.x + Math.cos(a) * r, 0, this.center.z + Math.sin(a) * r);
      if (flatDist(p, pp) > 3) {
        const n = PuasaZone.GOOD[Math.floor(Math.random() * PuasaZone.GOOD.length)];
        this.goods.push({ m: this.orb(p, 0x4df273, n, 0.9), n, life: 9 });
      }
    }
    for (let i = this.goods.length - 1; i >= 0; i--) {
      const g = this.goods[i];
      g.life -= dt;
      if (flatDist(g.m.position, pp) < 1.6) {
        this.amal++; toast('+1 amal baik: ' + g.n);
        this.dyn.remove(g.m); this.goods.splice(i, 1);
      } else if (g.life <= 0) { this.dyn.remove(g.m); this.goods.splice(i, 1); }
    }

    this.hitCd -= dt;
    const speed = (SET.kids ? 0.6 : 1) * (2.4 + 1.4 * f);
    for (let i = 0; i < this.bads.length; i++) {
      const b = this.bads[i], pos = b.m.position;
      const tgt = inArena ? pp : this.center;
      let mx = tgt.x - pos.x, mz = tgt.z - pos.z;
      const d = Math.hypot(mx, mz);
      if (d > 0.1) { mx = mx / d * speed; mz = mz / d * speed; } else { mx = mz = 0; }
      for (let j = 0; j < this.bads.length; j++) {
        if (j === i) continue;
        const o = this.bads[j].m.position, ox = pos.x - o.x, oz = pos.z - o.z, od = Math.hypot(ox, oz);
        if (od < 2 && od > 1e-3) { mx += ox / od * 1.5; mz += oz / od * 1.5; }
      }
      pos.x += mx * dt; pos.z += mz * dt;
      pos.y = 1 + Math.sin(performance.now() / 333 + i) * 0.2;
      b.m.rotation.y += dt * 2; b.m.rotation.x += dt * 1.3;
      if (inArena && this.hitCd <= 0 && flatDist(pos, pp) < 1.3) {
        this.hearts--; this.hitCd = 1.2;
        const np = this.polar(Math.random() * 360, A);
        pos.x = np.x; pos.z = np.z;
        toast(`Hindari "${b.n}"! Hal itu membatalkan atau mengurangi pahala puasa.`, C_BAD);
        if (this.hearts <= 0) { this.fail('Nyawamu habis. Saat berpuasa, kita menahan diri dari makan dan minum, juga dari marah, ghibah, dan berbohong. Ayo coba lagi!'); return; }
      }
    }
    if (this.t >= D) {
      if (this.amal >= PuasaZone.NEED) this.finish();
      else this.fail(`Adzan Maghrib berkumandang, tetapi amal baik yang terkumpul baru ${this.amal} dari ${PuasaZone.NEED}. Ayo coba lagi!`);
    }
  }
  fail(msg) {
    sfx.bad();
    showMessage('Coba Lagi', `<p>${msg}</p>`, 'Ulangi Misi Puasa', () => { state = S.ZONE; this.restart(); });
  }
}

// ---------------------------------------------------- 5. Haji
class HajiZone extends Zone {
  static RADIUS = 24;
  get shafa() { return this.L(-13, 17); }
  get marwah() { return this.L(13, 17); }
  get startPoint() { return this.center.clone().addScaledVector(this.cornerDir, 7.5); }
  get intro() {
    return `<p>Rukun Islam kelima adalah <b>menunaikan ibadah haji</b> ke Baitullah (Ka'bah) di Makkah, wajib <b>sekali seumur hidup</b> bagi muslim yang <b>mampu</b> (istitha'ah): sehat, berbekal cukup, dan perjalanannya aman.</p>
      <p>Rangkaian haji antara lain: berihram, wukuf di Arafah (9 Dzulhijjah), mabit, melontar jumrah, <b>tawaf</b> mengelilingi Ka'bah 7 kali, dan <b>sa'i</b> antara Bukit Shafa dan Marwah 7 kali.</p>`;
  }
  get dalil() { return '"...Dan (di antara) kewajiban manusia terhadap Allah adalah melaksanakan ibadah haji ke Baitullah, yaitu bagi orang yang mampu mengadakan perjalanan ke sana." (QS. Ali \'Imran: 97)'; }
  get mission() {
    return `Ini adalah latihan manasik haji. Kenakan kain ihram, lalu:<br>1) <b>Tawaf</b>: mulai dari garis sejajar sudut Hajar Aswad, kelilingi Ka'bah <b>7 putaran berlawanan arah jarum jam</b> (Ka'bah selalu di sebelah kirimu).<br>2) <b>Sa'i</b>: berjalan dari Bukit Shafa ke Marwah dan sebaliknya, total <b>7 kali</b>, berakhir di Marwah.`;
  }
  get completion() {
    return `<p>Labbaik Allahumma labbaik! Kamu telah menyelesaikan latihan <b>tawaf 7 putaran</b> dan <b>sa'i 7 kali</b>.</p>
      <p>Sa'i mengenang perjuangan Siti Hajar yang berlari antara Shafa dan Marwah mencari air untuk putranya, Ismail, hingga Allah memancarkan air Zamzam.</p>
      <p>Ibadah haji mengajarkan persamaan derajat manusia: semua memakai pakaian ihram yang sama di hadapan Allah.</p>`;
  }
  objective() {
    switch (this.phase) {
      case 0: return 'Kamu sudah berihram. Pergilah ke <b>garis awal tawaf</b> (lingkaran emas, sejajar sudut Hajar Aswad).';
      case 1: {
        const laps = clamp(Math.floor(this.accum / 360), 0, 7);
        const pct = clamp(Math.round((((Math.max(0, this.accum) % 360) + 360) % 360) / 3.6), 0, 100);
        return `<b>Tawaf</b>: putaran <b>${laps}</b> / 7 &nbsp;(putaran berjalan ${pct}%)<br><small>Berjalan berlawanan arah jarum jam — Ka'bah di sebelah kirimu.</small>`;
      }
      case 2: return "<b>Sa'i</b>: pergilah ke <b>Bukit Shafa</b> untuk memulai.";
      default: return `<b>Sa'i</b>: perjalanan ke-<b>${this.trips + 1}</b> / 7 menuju <b>${this.trips % 2 === 0 ? 'Bukit Marwah' : 'Bukit Shafa'}</b>`;
    }
  }
  buildStatic() {
    const a = this.ang, c = this.center;
    this.cornerDir = this.right.clone().sub(this.outward).normalize();
    disc(c.x, 0.06, c.z, 13.5, 0xffffff);
    const kb = mk(G.box, 0x0f0f12, c.x, 3.5, c.z, 6, 7, 6, { ry: a });
    colBox(c.x, c.z, 6, 6, a);
    mk(G.box, GOLD, c.x, 5.3, c.z, 6.06, 0.7, 6.06, { ry: a });
    const d = this.L(1.1, -3.02);
    mk(G.box, GOLD, d.x, 2.6, d.z, 1.3, 2.4, 0.08, { ry: a });
    label(kb, "Ka'bah (Baitullah)", { y: 5, max: 70, cls: 'gold big' });
    const ha = c.clone().addScaledVector(this.cornerDir, 4.25);
    const hm = mk(G.sph, 0xbfbfc7, ha.x, 1.5, ha.z, 0.55, 0.55, 0.55);
    label(hm, '<small>Sudut Hajar Aswad</small>', { y: 0.7, max: 25 });
    const ln = c.clone().addScaledVector(this.cornerDir, 8.9);
    mk(G.box, 0x80522e, ln.x, 0.09, ln.z, 0.35, 0.03, 9.2, { ry: Math.atan2(this.cornerDir.x, this.cornerDir.z), flat: true });
    const ms = this.L(0, 17);
    mk(G.box, MARBLE, ms.x, 0.05, ms.z, 30, 0.03, 6, { ry: a, flat: true });
    for (const [x, name] of [[-16.5, 'Bukit Shafa'], [16.5, 'Bukit Marwah']]) {
      const h = this.L(x, 17);
      const hill = mk(G.sph, 0x8c8070, h.x, -1, h.z, 5, 5, 5);
      colCircle(h.x, h.z, 2.3);
      label(hill, name, { y: 4.4, max: 60 });
    }
  }
  setMarker(p, r) {
    if (this.mk) this.dyn.remove(this.mk);
    const g = new THREE.Group(); this.dyn.add(g);
    this.marker(p, r, GOLD, g);
    bob(mk(G.sph, GOLD, p.x, 2.8, p.z, 0.7, 0.7, 0.7, { glow: true, parent: g, cast: false }));
    this.mk = g;
  }
  angle() { return Math.atan2(this.pp.z - this.center.z, this.pp.x - this.center.x) / DEG; }
  onBegin() {
    this.phase = 0; this.lastLaps = 0; this.trips = 0; this.accum = 0; this.hintCd = 0; this.mk = null;
    setIhram(true);
    this.setMarker(this.startPoint, 1.8);
    toast('Kamu kini mengenakan kain ihram putih. Labbaik Allahumma labbaik!');
  }
  tick(dt) {
    this.hintCd -= dt;
    const pp = this.pp, dist = flatDist(pp, this.center), ang = this.angle();
    switch (this.phase) {
      case 0:
        if (flatDist(pp, this.startPoint) < 2.2) {
          this.phase = 1; this.accum = 0; this.prevAng = ang; this.lastLaps = 0;
          this.dyn.remove(this.mk); this.mk = null;
          toast("Bismillahi Allahu Akbar! Mulailah tawaf — Ka'bah di sebelah kirimu.");
        }
        break;
      case 1: {
        if (dist > 3.8 && dist < 14.5) {
          // berjalan dengan Ka'bah di sebelah kiri = sudut atan2(z,x) berkurang
          this.accum -= deltaAngle(this.prevAng, ang);
          if (this.accum < -40 && this.hintCd <= 0) { this.hintCd = 4; toast("Arah tawaf berlawanan jarum jam: putar balik, Ka'bah harus di sebelah kirimu.", C_WARN); }
          this.accum = Math.max(this.accum, -90);
        } else if (dist >= 14.5 && this.hintCd <= 0) {
          this.hintCd = 4; toast('Tetaplah di pelataran putih (mataf) saat bertawaf.', C_WARN);
        }
        this.prevAng = ang;
        const laps = Math.floor(this.accum / 360);
        if (laps > this.lastLaps) { this.lastLaps = laps; if (laps < 7) toast(`Putaran ke-${laps} selesai. Allahu Akbar!`); }
        if (laps >= 7) { this.phase = 2; this.setMarker(this.shafa, 2.2); toast("Tawaf 7 putaran selesai! Sekarang lakukan sa'i, dimulai dari Bukit Shafa."); }
        break;
      }
      case 2:
        if (flatDist(pp, this.shafa) < 3.2) { this.phase = 3; this.trips = 0; this.setMarker(this.marwah, 2.2); toast('Kamu di Bukit Shafa. Berjalanlah menuju Marwah (perjalanan 1 dari 7).'); }
        break;
      default: {
        const tgt = this.trips % 2 === 0 ? this.marwah : this.shafa;
        if (flatDist(pp, tgt) < 3.2) {
          this.trips++;
          if (this.trips >= 7) { this.finish(); return; }
          const toM = this.trips % 2 === 0;
          this.setMarker(toM ? this.marwah : this.shafa, 2.2);
          toast(`Perjalanan ke-${this.trips} selesai. Lanjut ke ${toM ? 'Marwah' : 'Shafa'} (${this.trips + 1} dari 7).`);
        }
      }
    }
  }
  onCleanup() { this.mk = null; setIhram(false); }
}

// ================================================================== KUIS
const Q = (q, a, e, ...o) => ({ q, a, e, o });
const QUIZ = [
  [
    Q('Apakah rukun Islam yang pertama?', 1, 'Syahadat adalah rukun Islam pertama dan pintu masuk ke dalam Islam.', 'Mendirikan shalat', 'Mengucapkan dua kalimat syahadat', 'Berpuasa Ramadhan', 'Menunaikan zakat'),
    Q('Apa arti "Laa ilaaha illallah"?', 1, 'Kalimat tauhid ini menegaskan bahwa hanya Allah yang berhak disembah.', 'Allah Maha Besar', 'Tiada Tuhan yang berhak disembah selain Allah', 'Segala puji bagi Allah', 'Maha Suci Allah'),
    Q('"Wa asyhadu anna Muhammadan rasuulullah" artinya...', 0, 'Kalimat kedua syahadat adalah kesaksian bahwa Nabi Muhammad saw. adalah utusan Allah.', 'Dan aku bersaksi bahwa Muhammad adalah utusan Allah', 'Muhammad adalah nabi pertama', 'Aku mencintai Nabi Muhammad', 'Muhammad lahir di Makkah'),
    Q('Selain diucapkan dengan lisan, syahadat juga harus...', 1, 'Iman mencakup ucapan lisan, keyakinan hati, dan amal perbuatan.', 'Ditulis di dinding rumah', 'Diyakini dalam hati dan dibuktikan dengan amal', 'Diucapkan setahun sekali', 'Dirahasiakan dari orang lain'),
  ],
  [
    Q('Berapa kali shalat wajib dalam sehari semalam?', 1, 'Shalat wajib ada lima waktu: Subuh, Dzuhur, Ashar, Maghrib, dan Isya.', '3 kali', '5 kali', '7 kali', '2 kali'),
    Q('Berapa rakaat shalat Maghrib?', 1, 'Maghrib adalah satu-satunya shalat wajib yang berjumlah 3 rakaat.', '2 rakaat', '3 rakaat', '4 rakaat', '5 rakaat'),
    Q('Berapa total rakaat shalat wajib dalam sehari semalam?', 1, '2 (Subuh) + 4 (Dzuhur) + 4 (Ashar) + 3 (Maghrib) + 4 (Isya) = 17 rakaat.', '15 rakaat', '17 rakaat', '20 rakaat', '11 rakaat'),
    Q('Sebelum shalat, kita bersuci terlebih dahulu dengan...', 0, 'Wudhu adalah cara bersuci dari hadas kecil sebelum shalat.', 'Berwudhu', 'Makan sahur', 'Bertawaf', 'Membayar zakat'),
  ],
  [
    Q('Ada berapa golongan yang berhak menerima zakat (asnaf)?', 1, 'QS. At-Taubah: 60 — fakir, miskin, amil, mualaf, riqab, gharim, fisabilillah, dan ibnu sabil.', '5 golongan', '8 golongan', '10 golongan', '3 golongan'),
    Q('Zakat fitrah ditunaikan paling lambat...', 0, 'Zakat fitrah dibayarkan di bulan Ramadhan, paling lambat sebelum shalat Idul Fitri.', 'Sebelum shalat Idul Fitri', 'Setelah Idul Adha', 'Pada bulan Rajab', 'Kapan saja dalam setahun'),
    Q('Besar zakat fitrah per orang (beras) di Indonesia sekitar...', 1, "Zakat fitrah adalah 1 sha' makanan pokok, setara sekitar 2,5 kg atau 3,5 liter beras.", '1 kg', '2,5 kg (± 3,5 liter)', '10 kg', 'Seikhlasnya saja'),
    Q('Kadar zakat mal untuk tabungan/emas yang sudah mencapai nisab dan haul adalah...', 0, 'Zakat mal (emas, perak, uang, perdagangan) sebesar 2,5%.', '2,5%', '10%', '25%', '50%'),
  ],
  [
    Q('Puasa wajib dilaksanakan pada bulan...', 1, 'Puasa wajib adalah puasa di bulan Ramadhan (QS. Al-Baqarah: 185).', 'Syawal', 'Ramadhan', 'Muharram', 'Dzulhijjah'),
    Q('Puasa dimulai sejak ... hingga ...', 1, 'Puasa dimulai saat terbit fajar (waktu Subuh) hingga terbenam matahari (waktu Maghrib).', 'Terbit matahari hingga tengah hari', 'Terbit fajar hingga terbenam matahari', 'Tengah malam hingga Subuh', 'Ashar hingga Isya'),
    Q('Makan sebelum terbit fajar untuk persiapan puasa disebut...', 1, 'Sahur sangat dianjurkan, karena di dalamnya terdapat keberkahan (HR. Bukhari dan Muslim).', 'Berbuka', 'Sahur', 'Takjil', 'Tarawih'),
    Q('Menurut QS. Al-Baqarah: 183, tujuan puasa adalah agar kita...', 1, 'Puasa diwajibkan agar kita menjadi orang yang bertakwa.', 'Menjadi kurus', 'Bertakwa', 'Menjadi kaya', 'Terkenal'),
  ],
  [
    Q('Ibadah haji wajib bagi muslim yang...', 1, "Haji wajib sekali seumur hidup bagi yang mampu (QS. Ali 'Imran: 97).", 'Tinggal di negeri Arab', "Mampu (istitha'ah)", 'Berumur 60 tahun', "Hafal Al-Qur'an"),
    Q("Tawaf adalah mengelilingi Ka'bah sebanyak...", 2, 'Tawaf dilakukan 7 putaran berlawanan arah jarum jam, dimulai dari sudut Hajar Aswad.', '3 kali', '5 kali', '7 kali', '9 kali'),
    Q("Sa'i dilakukan dengan berjalan di antara bukit...", 0, "Sa'i dilakukan 7 kali antara Bukit Shafa dan Marwah, mengenang perjuangan Siti Hajar.", 'Shafa dan Marwah', 'Uhud dan Tsur', 'Arafah dan Mina', 'Nur dan Rahmah'),
    Q('Wukuf di Padang Arafah, puncak ibadah haji, dilaksanakan pada tanggal...', 1, 'Wukuf dilaksanakan pada 9 Dzulhijjah. Nabi saw. bersabda, "Haji itu adalah Arafah."', '1 Syawal', '9 Dzulhijjah', '10 Muharram', '27 Rajab'),
  ],
];

// ================================================================== LOOP
const vel = new V3();
function updatePlayer(dt) {
  let mx = 0, my = 0;
  if (playing()) {
    if (K('KeyW', 'ArrowUp')) my += 1;
    if (K('KeyS', 'ArrowDown')) my -= 1;
    if (K('KeyD', 'ArrowRight')) mx += 1;
    if (K('KeyA', 'ArrowLeft')) mx -= 1;
    mx += joyV.x; my += joyV.y;
  }
  let len = Math.hypot(mx, my);
  if (len > 1) { mx /= len; my /= len; len = 1; }
  const fx = Math.sin(cam.yaw), fz = Math.cos(cam.yaw);
  const dx = fx * my - fz * mx, dz = fz * my + fx * mx;
  const run = K('ShiftLeft', 'ShiftRight') || Math.hypot(joyV.x, joyV.y) > 0.93;
  const base = run ? 10 : 6;
  // percepatan & perlambatan halus
  const k = 1 - Math.exp(-(len > 0.05 ? 9 : 12) * dt);
  vel.x += (dx * base - vel.x) * k;
  vel.z += (dz * base - vel.z) * k;
  player.position.x += vel.x * dt;
  player.position.z += vel.z * dt;
  const speed = Math.hypot(vel.x, vel.z);
  if (speed > 0.25) player.rotation.y += deltaRad(player.rotation.y, Math.atan2(vel.x, vel.z)) * (1 - Math.exp(-12 * dt));
  animateAvatar(dt, speed, clock.elapsedTime);
  // kamera pelan-pelan kembali ke belakang pemain saat memakai joystick
  if (joyId !== null && !drag && speed > 1.5) cam.yaw += deltaRad(cam.yaw, player.rotation.y) * (1 - Math.exp(-0.9 * dt));
  resolve(player.position, 0.4);
  const r = Math.hypot(player.position.x, player.position.z);
  if (r > 118) { player.position.x *= 118 / r; player.position.z *= 118 / r; }

  if (state === S.EXPLORE) {
    nearZone = zones.find((z) => flatDist(player.position, z.gatePos) < 4.5) || null;
  } else nearZone = null;
  if (state === S.ZONE && activeZone && flatDist(player.position, activeZone.center) > activeZone.radius + 14) {
    abortZone('Kamu keluar dari area misi. Masuk lagi lewat gerbangnya ya.');
  }
}
const _f = new V3(), _focus = new V3(), _want = new V3(), _dir = new V3();
const ray = new THREE.Raycaster();
let occluders = [];
function updateCamera(dt) {
  let dist, pitch;
  if (state === S.TITLE) { cam.yaw += dt * 0.14; _focus.set(0, 4, 0); dist = 32; pitch = 16 * DEG; }
  else { _focus.copy(player.position).y += 1.6; dist = cam.dist; pitch = cam.pitch; }
  _f.set(Math.sin(cam.yaw) * Math.cos(pitch), -Math.sin(pitch), Math.cos(cam.yaw) * Math.cos(pitch));
  _want.copy(_focus).addScaledVector(_f, -dist);
  let close = false;
  if (state !== S.TITLE && occluders.length) {
    _dir.copy(_want).sub(_focus);
    const d = _dir.length(); _dir.divideScalar(d);
    ray.set(_focus, _dir); ray.far = d;
    const hit = ray.intersectObjects(occluders, false)[0];
    if (hit) { _want.copy(_focus).addScaledVector(_dir, Math.max(3.2, hit.distance - 0.4)); close = true; }
  }
  camera.position.lerp(_want, 1 - Math.exp(-(close ? 18 : 10) * dt));
  camera.lookAt(_focus);
}

const clock = new THREE.Clock();
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
  updatePlayer(dt);
  if (state === S.ZONE && activeZone && activeZone.active) activeZone.tick(dt);
  updateBobbers(t, dt);
  updateParticles(dt);
  updateGuide(t);
  mpUpdate(dt, t);
  updateCamera(dt);
  updateSunPos();
  monitorQuality(dt);
  renderer.render(scene, camera);
  updateLabels();
  updateHUD();
  requestAnimationFrame(frame);
}

// ------------------------------------------------------------------ mulai
// ================================================================== ZONA RUKUN IMAN
// Catatan adab: malaikat dan para nabi TIDAK digambarkan. Mereka hanya diwakili nama, cahaya, dan simbol.

// ---------------------------------------------------- 1. Iman kepada Allah
class AllahZone extends Zone {
  static SIGNS = [
    { n: 'Gunung yang kokoh', a: 'Al-Khaliq', m: 'Maha Pencipta', x: -9, z: 8, r: 4.6 },
    { n: 'Air yang menghidupkan', a: 'Ar-Rahman', m: 'Maha Pengasih', x: 9, z: 7, r: 3.4 },
    { n: 'Pohon yang berbuah', a: 'Ar-Razzaq', m: 'Maha Pemberi Rezeki', x: -11, z: -4, r: 2.8 },
    { n: 'Bunga yang indah', a: 'Al-Lathif', m: 'Maha Lembut', x: 11, z: -5, r: 2.8 },
    { n: 'Bintang di langit', a: "Al-'Azhim", m: 'Maha Agung', x: 0, z: 13, r: 2.6 },
    { n: 'Benih yang tumbuh', a: 'Al-Muhyi', m: 'Yang Maha Menghidupkan', x: 0, z: -3, r: 2.2 },
  ];
  get intro() {
    return `<p>Rukun iman yang pertama adalah <b>beriman kepada Allah</b>: meyakini bahwa Allah itu ada, <b>Maha Esa</b>, tidak ada sekutu bagi-Nya, dan hanya Dia yang berhak disembah.</p>
      <p>Allah memiliki nama-nama yang indah, yaitu <b>Asmaul Husna</b> (99 nama). Kita mengenal Allah melalui ayat-ayat-Nya: Al-Qur'an dan alam semesta yang Dia ciptakan.</p>`;
  }
  get dalil() { return '"Katakanlah: Dialah Allah, Yang Maha Esa. Allah tempat meminta segala sesuatu. Dia tidak beranak dan tidak pula diperanakkan. Dan tidak ada sesuatu pun yang setara dengan Dia." (QS. Al-Ikhlas: 1–4)'; }
  get mission() { return '<b>Bertafakurlah!</b> Temukan 6 tanda kebesaran Allah di taman ini (bertanda lingkaran emas) dan kenali Asmaul Husna yang mengingatkan kita kepada-Nya. Urutannya bebas.'; }
  get completion() {
    return `<p>Kamu telah merenungkan 6 tanda kebesaran Allah:</p>
      <p>${AllahZone.SIGNS.map((s) => `• ${s.n} — <b>${s.a}</b> (${s.m})`).join('<br>')}</p>
      <p>"Sesungguhnya dalam penciptaan langit dan bumi, dan pergantian malam dan siang terdapat tanda-tanda (kebesaran Allah) bagi orang yang berakal." (QS. Ali 'Imran: 190)</p>`;
  }
  objective() {
    const got = AllahZone.SIGNS.filter((_, i) => this.found[i]);
    return `Tanda kebesaran Allah ditemukan: <b>${got.length}</b> / 6<br><small>${got.map((s) => s.a).join(' · ') || 'Cari lingkaran emas di taman.'}</small>`;
  }
  buildStatic() {
    const t = this.L.bind(this), S = AllahZone.SIGNS;
    const P = S.map((s) => t(s.x, s.z));
    this.signPos = P;
    // gunung
    mk(G.cone, 0x7d8a6e, P[0].x, 3, P[0].z, 7, 6, 7);
    mk(G.cone, 0xf4f4f4, P[0].x, 5.4, P[0].z, 2.4, 1.3, 2.4);
    colCircle(P[0].x, P[0].z, 2.9);
    // kolam
    disc(P[1].x, 0.06, P[1].z, 2.9, 0xcfc3a6);
    disc(P[1].x, 0.09, P[1].z, 2.5, 0x3a8fd9);
    // pohon berbuah
    mk(G.cyl, 0x73502e, P[2].x, 1.4, P[2].z, 0.5, 2.8, 0.5);
    colCircle(P[2].x, P[2].z, 0.35);
    mk(G.sph, 0x3f8f3f, P[2].x, 3.6, P[2].z, 3.4, 3, 3.4);
    for (let k = 0; k < 7; k++) {
      const a = k * 0.9;
      mk(G.sph, 0xe53935, P[2].x + Math.cos(a) * 1.5, 3.2 + (k % 3) * 0.45, P[2].z + Math.sin(a) * 1.5, 0.4, 0.4, 0.4);
    }
    // bunga
    const fc = [0xff6fa8, 0xffd23f, 0xff8a3d, 0xb980ff, 0xffffff];
    for (let k = 0; k < 9; k++) {
      const a = k * 0.7, r = 0.4 + (k % 3) * 0.55, x = P[3].x + Math.cos(a) * r, z = P[3].z + Math.sin(a) * r;
      mk(G.cyl, 0x3e8e41, x, 0.3, z, 0.06, 0.6, 0.06, { cast: false });
      mk(G.sph, fc[k % fc.length], x, 0.66, z, 0.34, 0.24, 0.34, { cast: false });
    }
    // bintang (di atas tiang pengamatan)
    disc(P[4].x, 0.07, P[4].z, 1.6, MARBLE);
    mk(G.cyl, 0x9aa4b2, P[4].x, 1.2, P[4].z, 0.25, 2.4, 0.25);
    const star = mk(G.sph, 0xfff4b0, P[4].x, 8, P[4].z, 1.1, 1.1, 1.1, { glow: true, cast: false });
    mk(G.sph, 0xfff4b0, P[4].x + 2.5, 9.5, P[4].z + 1, 0.5, 0.5, 0.5, { glow: true, cast: false });
    mk(G.sph, 0xfff4b0, P[4].x - 2, 10.2, P[4].z - 1.5, 0.4, 0.4, 0.4, { glow: true, cast: false });
    bob(star, 0.4);
    // benih
    disc(P[5].x, 0.07, P[5].z, 1, 0x6b4a2e);
    mk(G.cyl, 0x4caf50, P[5].x, 0.35, P[5].z, 0.08, 0.6, 0.08, { cast: false });
    mk(G.sph, 0x66bb6a, P[5].x + 0.15, 0.62, P[5].z, 0.3, 0.12, 0.18, { cast: false });
    mk(G.sph, 0x66bb6a, P[5].x - 0.15, 0.55, P[5].z, 0.3, 0.12, 0.18, { cast: false });
    S.forEach((s, i) => label(null, s.n, { pos: P[i], y: i === 0 ? 7 : i === 4 ? 2.8 : 2.6, max: 32 }));
  }
  onBegin() {
    this.found = AllahZone.SIGNS.map(() => false);
    this.rings = this.signPos.map((p, i) => this.marker(p, AllahZone.SIGNS[i].r * 0.6));
  }
  tick() {
    AllahZone.SIGNS.forEach((s, i) => {
      if (this.found[i] || flatDist(this.pp, this.signPos[i]) > s.r) return;
      this.found[i] = true;
      this.dyn.remove(this.rings[i]);
      toast(`${s.n} mengingatkan kita: Allah <b>${s.a}</b>, ${s.m}.`);
    });
    if (this.found.every(Boolean)) this.finish();
  }
}

// ---------------------------------------------------- 2. Iman kepada Malaikat
class MalaikatZone extends Zone {
  static DATA = [
    ['Jibril', 'Menyampaikan wahyu'],
    ['Mikail', 'Membagi rezeki & menurunkan hujan'],
    ['Israfil', 'Meniup sangkakala'],
    ['Malaikat Maut', 'Mencabut nyawa'],
    ['Munkar & Nakir', 'Menanyai manusia di alam kubur'],
    ['Raqib & Atid', 'Mencatat amal manusia'],
    ['Malik', 'Menjaga neraka'],
    ['Ridwan', 'Menjaga surga'],
  ];
  get intro() {
    return `<p>Rukun iman kedua adalah <b>beriman kepada malaikat</b>: meyakini bahwa Allah menciptakan malaikat dari <b>cahaya (nur)</b>. Malaikat selalu taat, tidak pernah durhaka, dan tidak makan, minum, atau tidur.</p>
      <p>Jumlah malaikat sangat banyak dan hanya Allah yang mengetahuinya. Ada <b>10 malaikat</b> yang wajib kita ketahui beserta tugasnya.</p>
      <p><small>Di game ini malaikat tidak digambarkan; mereka hanya ditandai dengan nama pada tiang cahaya.</small></p>`;
  }
  get dalil() { return '"Mereka (malaikat) bertasbih tidak henti-hentinya malam dan siang." (QS. Al-Anbiya: 20)'; }
  get mission() { return 'Di tengah taman ada cahaya bertuliskan <b>tugas</b>. Ambil satu, lalu bawa ke tiang yang bertuliskan <b>nama malaikat</b> yang tepat. Selesaikan 6 tugas.'; }
  get completion() {
    return `<p>Kamu sudah mengenal tugas para malaikat:</p>
      <p>${MalaikatZone.DATA.map(([n, t]) => `• <b>${n}</b>: ${t.toLowerCase()}`).join('<br>')}</p>
      <p>Beriman kepada malaikat membuat kita berhati-hati dalam berbuat, karena setiap amal dicatat (QS. Qaf: 18).</p>`;
  }
  objective() {
    const c = this.carried;
    return (c ? `Bawa tugas "<b>${MalaikatZone.DATA[c.idx][1]}</b>" ke tiang nama malaikat yang tepat.` : 'Ambil salah satu <b>cahaya tugas</b> di tengah taman.') +
      `<br>Tugas tercocokkan: <b>${this.delivered}</b> / 6`;
  }
  buildStatic() {
    this.pillarPos = MalaikatZone.DATA.map((d, i) => {
      const p = this.polar(i * 45 + 22.5, 12);
      disc(p.x, 0.07, p.z, 1.2, MARBLE);
      const c = mk(G.cyl, 0xd8ecff, p.x, 2.2, p.z, 0.5, 4.4, 0.5, { glow: true, cast: false });
      colCircle(p.x, p.z, 0.45);
      label(c, d[0], { y: 2.7, max: 42, cls: 'big' });
      return p;
    });
    const c = this.center;
    disc(c.x, 0.07, c.z, 5.6, 0xeef4ff);
    const lb = new THREE.Object3D(); lb.position.copy(c); scene.add(lb);
    label(lb, '10 Malaikat yang Wajib Diketahui', { y: 4.5, max: 45, cls: 'gold' });
  }
  onBegin() {
    this.delivered = 0; this.carried = null; this.wrongCd = 0;
    const pick = shuffle([0, 1, 2, 3, 4, 5, 6, 7]).slice(0, 6);
    this.orbs = pick.map((idx, k) => ({ idx, m: this.orb(this.polar(k * 60, 3.6), 0xf4f8ff, MalaikatZone.DATA[idx][1], 0.9) }));
  }
  tick(dt) {
    this.wrongCd -= dt;
    if (!this.carried) {
      const o = this.orbs.find((o) => o.m && flatDist(o.m.position, this.pp) < 1.6);
      if (o) {
        this.carried = o;
        o.m.userData.carried = true;
        player.add(o.m);
        o.m.position.set(0, 2.6, 0);
        toast(`Kamu membawa tugas "${MalaikatZone.DATA[o.idx][1]}". Malaikat siapa yang bertugas ini?`);
      }
      return;
    }
    for (let i = 0; i < this.pillarPos.length; i++) {
      if (flatDist(this.pp, this.pillarPos[i]) > 2.2) continue;
      const c = this.carried, [name, task] = MalaikatZone.DATA[i];
      if (i === c.idx) {
        player.remove(c.m); c.m = null; this.carried = null; this.delivered++;
        toast(`Benar! <b>${name}</b>: ${task.toLowerCase()}.`);
        if (this.delivered >= 6) this.finish();
      } else if (this.wrongCd <= 0) {
        this.wrongCd = 2;
        toast(`"${MalaikatZone.DATA[c.idx][1]}" bukan tugas ${name}. Coba tiang lain!`, C_WARN);
      }
      return;
    }
  }
  onCleanup() { if (this.carried && this.carried.m) player.remove(this.carried.m); this.carried = null; }
}

// ---------------------------------------------------- 3. Iman kepada Kitab-kitab Allah
class KitabZone extends Zone {
  static BOOKS = [
    ['Taurat', 'Nabi Musa a.s.', 0xb5651d, 'diturunkan kepada Nabi Musa a.s. sebagai petunjuk bagi Bani Israil'],
    ['Zabur', 'Nabi Daud a.s.', 0x2e8b57, 'diturunkan kepada Nabi Daud a.s., berisi zikir, doa, dan pujian kepada Allah'],
    ['Injil', 'Nabi Isa a.s.', 0x4169e1, 'diturunkan kepada Nabi Isa a.s.'],
    ["Al-Qur'an", 'Nabi Muhammad saw.', 0x0f7a45, 'diturunkan kepada Nabi Muhammad saw., kitab terakhir yang menjadi petunjuk bagi seluruh manusia dan dijaga keasliannya oleh Allah (QS. Al-Hijr: 9)'],
  ];
  static SPOTS = [[-10, -6], [10, -6], [-10, 0], [10, 0], [-6, 6], [7, 6], [0, 12.5]];
  get intro() {
    return `<p>Rukun iman ketiga adalah <b>beriman kepada kitab-kitab Allah</b>: meyakini bahwa Allah menurunkan kitab kepada para rasul sebagai petunjuk bagi manusia.</p>
      <p>Ada <b>4 kitab</b> yang wajib diketahui: <b>Taurat</b> (Nabi Musa), <b>Zabur</b> (Nabi Daud), <b>Injil</b> (Nabi Isa), dan <b>Al-Qur'an</b> (Nabi Muhammad saw.). Selain itu ada <b>suhuf</b> (lembaran wahyu) kepada Nabi Ibrahim dan Nabi Musa.</p>`;
  }
  get dalil() { return '"Wahai orang-orang yang beriman, tetaplah beriman kepada Allah dan Rasul-Nya dan kepada Kitab yang Allah turunkan kepada Rasul-Nya serta kitab yang Allah turunkan sebelumnya." (QS. An-Nisa: 136)'; }
  get mission() { return 'Masuki <b>Perpustakaan Kitab Allah</b>. Temukan keempat kitab di antara rak-rak dan sentuh <b>sesuai urutan turunnya</b>: Taurat → Zabur → Injil → Al-Qur\'an.'; }
  get completion() {
    return `<p>Kamu telah mengurutkan kitab-kitab Allah:</p>
      <p>${KitabZone.BOOKS.map(([n, , , d]) => `• <b>${n}</b>: ${d}.`).join('<br>')}</p>
      <p>Al-Qur'an adalah kitab terakhir yang membenarkan dan menyempurnakan kitab-kitab sebelumnya. Mari rajin membacanya setiap hari!</p>`;
  }
  objective() {
    return 'Sentuh kitab sesuai urutan turunnya:<br>' + KitabZone.BOOKS.map(([n, r], i) =>
      i < this.next ? `<span style="color:var(--gold)">${n}</span>` : i === this.next ? `<b>[${n}]</b>` : `<span style="color:var(--muted)">${n}</span>`).join(' → ') +
      `<br><small>(${this.next}/4)</small>`;
  }
  buildStatic() {
    const a = this.ang;
    const rows = [[-9, 1], [-3, -1], [3, 1], [9, -1]];
    for (const [z, side] of rows) {
      const half = Math.sqrt(18 * 18 - z * z) - 0.5;
      const x0 = side > 0 ? -half : -half + 5, x1 = side > 0 ? half - 5 : half;
      const cx = (x0 + x1) / 2, len = x1 - x0, p = this.L(cx, z);
      mk(G.box, 0x7a4a24, p.x, 1.3, p.z, len, 2.6, 1.2, { ry: a });
      mk(G.box, 0xa86b3c, p.x, 2.65, p.z, len + 0.2, 0.12, 1.35, { ry: a });
      for (const off of [-0.62, 0.62]) {
        const q = p.clone().addScaledVector(this.outward, off);
        mk(G.box, [0x8e2d2d, 0x2d5e8e, 0x2d8e55][Math.abs(z) % 3], q.x, 1.0, q.z, len - 0.6, 0.5, 0.05, { ry: a, cast: false });
        mk(G.box, [0xc9a227, 0x6d3f8e, 0x8e5a2d][Math.abs(z) % 3], q.x, 1.8, q.z, len - 0.6, 0.45, 0.05, { ry: a, cast: false });
      }
      colBox(p.x, p.z, len, 1.2, a);
    }
    const g = this.L(0, -14);
    const lb = new THREE.Object3D(); lb.position.copy(g); scene.add(lb);
    label(lb, 'Perpustakaan Kitab Allah', { y: 3.2, max: 45, cls: 'gold' });
  }
  onBegin() {
    this.next = 0; this.wrongCd = 0;
    const spots = shuffle(KitabZone.SPOTS.slice()).slice(0, 4);
    this.books = KitabZone.BOOKS.map(([n, r, c], i) => {
      const p = this.L(spots[i][0], spots[i][1]);
      const grp = new THREE.Group(); this.dyn.add(grp);
      mk(G.box, 0x5d3a1a, p.x, 0.45, p.z, 0.9, 0.9, 0.7, { parent: grp });
      const b = mk(G.box, c, p.x, 1.35, p.z, 0.8, 0.22, 1.05, { glow: true, parent: grp, cast: false });
      bob(b, 0.15);
      label(b, `${n}<br><small>${r}</small>`, { y: 0.7, max: 30 });
      return { grp, p };
    });
  }
  tick(dt) {
    this.wrongCd -= dt;
    this.books.forEach((b, i) => {
      if (!b.grp || flatDist(b.p, this.pp) > 1.6) return;
      if (i === this.next) {
        const [n, , , d] = KitabZone.BOOKS[i];
        toast(`<b>${n}</b> ${d}.`);
        this.dyn.remove(b.grp); b.grp = null;
        this.next++;
      } else if (this.wrongCd <= 0) {
        this.wrongCd = 2;
        toast(`Belum urutannya. Cari kitab <b>${KitabZone.BOOKS[this.next][0]}</b> terlebih dahulu.`, C_WARN);
      }
    });
    if (this.next >= 4) this.finish();
  }
}

// ---------------------------------------------------- 4. Iman kepada Rasul-rasul Allah
class RasulZone extends Zone {
  static NABI = ['Adam', 'Idris', 'Nuh', 'Hud', 'Saleh', 'Ibrahim', 'Luth', 'Ismail', 'Ishaq', 'Yaqub', 'Yusuf', 'Ayyub', "Syu'aib",
    'Musa', 'Harun', 'Dzulkifli', 'Daud', 'Sulaiman', 'Ilyas', 'Ilyasa', 'Yunus', 'Zakariya', 'Yahya', 'Isa', 'Muhammad'];
  static ULUL = ['Nuh', 'Ibrahim', 'Musa', 'Isa', 'Muhammad'];
  static SIFAT = [['Shiddiq', 'selalu benar dan jujur'], ['Amanah', 'dapat dipercaya'], ['Tabligh', 'menyampaikan wahyu kepada umatnya'], ['Fathanah', 'cerdas dan bijaksana']];
  get intro() {
    return `<p>Rukun iman keempat adalah <b>beriman kepada rasul-rasul Allah</b>: meyakini bahwa Allah mengutus para nabi dan rasul untuk membimbing manusia ke jalan yang benar.</p>
      <p>Ada <b>25 nabi dan rasul</b> yang wajib kita ketahui, dari Nabi Adam a.s. hingga Nabi Muhammad saw., penutup para nabi. Lima di antaranya bergelar <b>Ulul Azmi</b> (sangat sabar dan teguh): Nuh, Ibrahim, Musa, Isa, dan Muhammad.</p>
      <p><small>Di game ini para nabi tidak digambarkan; kita hanya menelusuri nama-nama mereka.</small></p>`;
  }
  get dalil() { return '"Muhammad itu bukanlah bapak dari seorang laki-laki di antara kamu, tetapi dia adalah utusan Allah dan penutup para nabi." (QS. Al-Ahzab: 40)'; }
  get mission() { return 'Telusuri <b>Jejak 25 Nabi & Rasul</b>: injak batu-batu bertuliskan nama nabi <b>sesuai urutan</b>, dari Adam hingga Muhammad (batu emas = Ulul Azmi). Setelah itu kumpulkan <b>4 sifat wajib rasul</b>.'; }
  get completion() {
    return `<p>MasyaAllah! Kamu telah menelusuri jejak 25 nabi dan rasul dan mengenal 4 sifat wajib rasul:</p>
      <p>${RasulZone.SIFAT.map(([s, m]) => `• <b>${s}</b>: ${m}`).join('<br>')}</p>
      <p>Mari meneladani akhlak para rasul, terutama Nabi Muhammad saw., teladan terbaik bagi kita (QS. Al-Ahzab: 21).</p>`;
  }
  objective() {
    if (this.phase === 0) return `Telusuri jejak 25 nabi & rasul secara berurutan (<b>${this.next}</b>/25)<br>Berikutnya: <b>Nabi ${RasulZone.NABI[this.next]}</b>`;
    return `Kumpulkan 4 sifat wajib rasul di tengah: <b>${this.got}</b> / 4`;
  }
  buildStatic() {
    this.stones = []; this.stoneMesh = [];
    let th = 180, r = 14.5;
    RasulZone.NABI.forEach((n, k) => {
      const p = this.polar(th, r), ul = RasulZone.ULUL.includes(n);
      const m = mk(G.cyl, ul ? 0xe0b43a : 0xb8a98a, p.x, 0.13, p.z, 1.7, 0.26, 1.7, { flat: true });
      label(m, `${k + 1}. ${n}`, { y: 0.7, max: 20, cls: ul ? 'gold' : '' });
      this.stones.push(p); this.stoneMesh.push(m);
      th += (3.0 / r) / DEG; r -= 0.42;
    });
    const c = this.center;
    const pl = mk(G.box, MARBLE, c.x, 0.6, c.z, 2.2, 1.2, 2.2, { ry: this.ang });
    colBox(c.x, c.z, 2.2, 2.2, this.ang);
    label(pl, 'Jejak 25 Nabi & Rasul', { y: 1.8, max: 45, cls: 'gold' });
  }
  onBegin() {
    this.phase = 0; this.next = 0; this.got = 0; this.wrongCd = 0;
    this.stoneMesh.forEach((m, k) => { m.material = mat(RasulZone.ULUL.includes(RasulZone.NABI[k]) ? 0xe0b43a : 0xb8a98a); });
    this.ring = this.marker(this.stones[0], 1.1);
  }
  tick(dt) {
    this.wrongCd -= dt;
    const NB = RasulZone.NABI;
    if (this.phase === 0) {
      if (flatDist(this.pp, this.stones[this.next]) < 1.15) {
        const n = NB[this.next], ul = RasulZone.ULUL.includes(n);
        this.stoneMesh[this.next].material = mat(ul ? GOLD : 0x7fe0a0, true);
        if (ul) toast(`Nabi <b>${n}</b> — termasuk <b>Ulul Azmi</b>, rasul yang sangat sabar dan teguh.`);
        else { toast(`${this.next + 1}. Nabi <b>${n}</b>`); }
        this.next++;
        if (this.next >= NB.length) {
          this.phase = 1;
          this.dyn.remove(this.ring);
          this.sifat = RasulZone.SIFAT.map(([s], k) => this.orb(this.polar(k * 90 + 45, 2.9), 0x7fe0a0, s, 0.9));
          toast('MasyaAllah, 25 nabi dan rasul! Sekarang kumpulkan 4 sifat wajib rasul di tengah.');
        } else {
          const p = this.stones[this.next];
          this.ring.position.set(p.x, 0.1, p.z);
        }
      } else if (this.wrongCd <= 0) {
        for (let k = this.next + 1; k < NB.length; k++) {
          if (flatDist(this.pp, this.stones[k]) < 0.9) {
            this.wrongCd = 2.5;
            toast(`Urutannya belum tepat. Berikutnya: Nabi <b>${NB[this.next]}</b> (batu bercincin emas).`, C_WARN);
            break;
          }
        }
      }
    } else {
      this.sifat.forEach((m, k) => {
        if (!m || flatDist(m.position, this.pp) > 1.6) return;
        const [s, d] = RasulZone.SIFAT[k];
        toast(`<b>${s}</b>: ${d}.`);
        this.dyn.remove(m); this.sifat[k] = null; this.got++;
      });
      if (this.got >= 4) this.finish();
    }
  }
}

// ---------------------------------------------------- 5. Iman kepada Hari Akhir
class HariAkhirZone extends Zone {
  static RADIUS = 20;
  static NEED = 7;
  static STAGES = [
    ['Alam Barzakh', 'alam kubur, tempat menanti setelah kematian hingga hari kebangkitan', -12],
    ["Yaumul Ba'ats", 'hari kebangkitan, ketika semua manusia dibangkitkan dari kubur', -6.5],
    ['Yaumul Mahsyar', 'hari ketika semua manusia dikumpulkan di padang yang sangat luas', -1],
    ['Yaumul Hisab', 'hari perhitungan seluruh amal perbuatan', 4],
    ['Mizan', 'penimbangan amal baik dan amal buruk', 8.5],
  ];
  static AMAL = ['Shalat', 'Sedekah', 'Jujur', 'Berbakti', 'Menolong', 'Tadarus', 'Memaafkan', 'Menuntut ilmu', 'Menjaga lisan', 'Senyum'];
  get intro() {
    return `<p>Rukun iman kelima adalah <b>beriman kepada hari akhir</b>: meyakini bahwa kehidupan dunia akan berakhir (kiamat), lalu semua manusia dibangkitkan untuk mempertanggungjawabkan amalnya.</p>
      <p>Tahapannya antara lain: <b>alam barzakh</b>, <b>yaumul ba'ats</b> (kebangkitan), <b>yaumul mahsyar</b> (dikumpulkan), <b>yaumul hisab</b> (perhitungan), <b>mizan</b> (penimbangan amal), <b>shirath</b>, lalu surga atau neraka.</p>
      <p><small>Gambaran di game ini hanyalah simbol untuk belajar. Hakikatnya hanya Allah yang Maha Mengetahui.</small></p>`;
  }
  get dalil() { return '"Barang siapa mengerjakan kebaikan seberat zarrah, niscaya dia akan melihat (balasan)nya. Dan barang siapa mengerjakan kejahatan seberat zarrah, niscaya dia akan melihat (balasan)nya." (QS. Az-Zalzalah: 7–8)'; }
  get mission() { return `Lalui gerbang tahapan hari akhir <b>secara berurutan</b>. Sepanjang jalan, kumpulkan minimal <b>${HariAkhirZone.NEED} amal saleh</b> sebagai bekal agar timbangan kebaikanmu berat di <b>Mizan</b>. Terakhir, seberangi <b>Shirath</b> dengan hati-hati hingga ke taman.`; }
  get completion() {
    return `<p>Alhamdulillah, kamu sampai di taman dengan <b>${this.amal} amal saleh</b>!</p>
      <p>Beriman kepada hari akhir membuat kita bersemangat beramal saleh dan menjauhi maksiat, karena sekecil apa pun amal akan diperhitungkan.</p>
      <p>"Berbekallah, dan sesungguhnya sebaik-baik bekal adalah takwa." (QS. Al-Baqarah: 197)</p>`;
  }
  objective() {
    if (this.next < 5) {
      return 'Lalui tahapan secara berurutan:<br>' + HariAkhirZone.STAGES.map(([n], i) =>
        i < this.next ? `<span style="color:var(--gold)">${n}</span>` : i === this.next ? `<b>[${n}]</b>` : `<span style="color:var(--muted)">${n}</span>`).join(' → ') +
        `<br>Amal saleh: <b>${this.amal}</b> / ${HariAkhirZone.NEED} (bekal untuk Mizan)`;
    }
    return 'Seberangi <b>Shirath</b>: tetap di jalur hingga sampai ke taman.';
  }
  buildStatic() {
    const a = this.ang, col = 0x8f86d9;
    HariAkhirZone.STAGES.forEach(([n], i) => {
      const z = HariAkhirZone.STAGES[i][2], g = this.L(0, z);
      for (const sx of [2.3, -2.3]) {
        const p = g.clone().addScaledVector(this.right, sx);
        mk(G.box, col, p.x, 1.8, p.z, 0.6, 3.6, 0.6, { ry: a });
        colBox(p.x, p.z, 0.6, 0.6, a);
      }
      const top = mk(G.box, col, g.x, 3.75, g.z, 5.2, 0.4, 0.7, { ry: a });
      label(top, `${i + 1}. ${n}`, { y: 0.9, max: 40 });
    });
    // timbangan Mizan
    const sp = this.L(5, 8.5);
    mk(G.cyl, 0x8a7350, sp.x, 1.5, sp.z, 0.25, 3, 0.25);
    colCircle(sp.x, sp.z, 0.3);
    const piv = new THREE.Group(); piv.position.set(sp.x, 3, sp.z); piv.rotation.y = a; scene.add(piv);
    mk(G.box, GOLD, 0, 0, 0, 3.6, 0.15, 0.15, { parent: piv });
    for (const [sx, txt, c] of [[1.7, 'Amal baik', 0x7fe0a0], [-1.7, 'Amal buruk', 0xe08080]]) {
      mk(G.cyl, 0xbdbdbd, sx, -0.5, 0, 0.04, 1, 0.04, { parent: piv, cast: false });
      const pan = mk(G.cyl, c, sx, -1, 0, 1.1, 0.08, 1.1, { parent: piv });
      label(pan, `<small>${txt}</small>`, { y: 0.4, max: 22 });
    }
    this.scale = piv;
    // Shirath (titian) & taman
    const s0 = this.L(0, 13.25);
    mk(G.box, 0x2a2840, s0.x, 0.04, s0.z, 7, 0.02, 5.6, { ry: a, flat: true });
    mk(G.box, 0xe8dcb8, s0.x, 0.12, s0.z, 1.4, 0.24, 5.6, { ry: a, flat: true });
    const lbS = new THREE.Object3D(); lbS.position.copy(this.L(0, 10.6)); scene.add(lbS);
    label(lbS, 'Shirath', { y: 1.6, max: 30 });
    const gd = this.L(0, 17.6);
    disc(gd.x, 0.07, gd.z, 2.6, 0x7cc576);
    const fn = mk(G.cyl, 0xbfe3ff, gd.x, 0.4, gd.z, 1.2, 0.8, 1.2, { glow: true });
    for (let k = 0; k < 10; k++) {
      const ang = k * 0.63, x = gd.x + Math.cos(ang) * 2, z = gd.z + Math.sin(ang) * 2;
      mk(G.sph, [0xff6fa8, 0xffd23f, 0xffffff, 0xb980ff][k % 4], x, 0.35, z, 0.4, 0.3, 0.4, { cast: false });
    }
    label(fn, 'Taman<br><small>simbol balasan bagi orang beriman yang beramal saleh</small>', { y: 1.6, max: 35, cls: 'gold' });
  }
  setTilt() {
    const f = clamp(this.amal / HariAkhirZone.NEED, 0, 1);
    this.scale.rotation.set(0, this.ang, lerp(0.28, -0.32, f));
  }
  onBegin() {
    this.next = 0; this.amal = 0; this.cd = 0;
    this.setTilt();
    const A = HariAkhirZone.AMAL;
    this.amalOrbs = A.map((n, k) => {
      const side = k % 2 ? 1 : -1, x = side * rand(4.5, 10.5), z = -14 + k * 2.2 + rand(-0.8, 0.8);
      return { m: this.orb(this.L(x, z), 0x7fe0a0, n, 0.85), n };
    });
    const g = this.L(0, HariAkhirZone.STAGES[0][2]);
    this.ring = this.marker(g, 1.6);
  }
  tick(dt) {
    this.cd -= dt;
    const pp = this.pp, ST = HariAkhirZone.STAGES;
    for (const o of this.amalOrbs) {
      if (!o.m || flatDist(o.m.position, pp) > 1.6) continue;
      this.dyn.remove(o.m); o.m = null; this.amal++;
      this.setTilt();
      toast(`+1 amal saleh: ${o.n}`);
    }
    if (this.next < 5) {
      const g = this.L(0, ST[this.next][2]);
      if (flatDist(pp, g) < 2.3) {
        if (this.next === 4 && this.amal < HariAkhirZone.NEED) {
          if (this.cd <= 0) { this.cd = 3; toast(`Timbangan kebaikanmu belum berat. Kumpulkan amal saleh dulu (${this.amal}/${HariAkhirZone.NEED}).`, C_WARN); }
          return;
        }
        toast(`<b>${ST[this.next][0]}</b>: ${ST[this.next][1]}.`);
        this.next++;
        if (this.next < 5) {
          const q = this.L(0, ST[this.next][2]);
          this.ring.position.set(q.x, 0.1, q.z);
        } else {
          const q = this.L(0, 17.6);
          this.ring.position.set(q.x, 0.1, q.z);
          toast('Timbangan kebaikanmu berat, alhamdulillah! Sekarang seberangi Shirath dengan hati-hati.');
        }
      }
      return;
    }
    const l = this.toLocal(pp);
    if (l.z > 10.6 && l.z < 15.9 && Math.abs(l.x) > 0.95) {
      const s = this.L(0, 9.8);
      player.position.set(s.x, 0, s.z);
      if (this.cd <= 0) { this.cd = 2; toast('Pelan-pelan, tetaplah di jalur Shirath. Coba lagi!', C_WARN); }
      return;
    }
    if (l.z >= 16.4 && Math.abs(l.x) < 3) this.finish();
  }
}

// ---------------------------------------------------- 6. Iman kepada Qada dan Qadar
class QadarZone extends Zone {
  get intro() {
    return `<p>Rukun iman keenam adalah <b>beriman kepada qada dan qadar</b> (takdir Allah).</p>
      <p><b>Qada</b> adalah ketetapan Allah sejak zaman azali, dan <b>qadar</b> adalah perwujudan ketetapan itu sesuai ukuran yang Allah kehendaki.</p>
      <p>Sikap seorang mukmin terhadap takdir: <b>ikhtiar</b> (berusaha sungguh-sungguh), <b>doa</b>, lalu <b>tawakal</b> (berserah diri kepada Allah). Jika mendapat nikmat ia <b>bersyukur</b>, jika mendapat musibah ia <b>bersabar</b>.</p>`;
  }
  get dalil() { return '"Sesungguhnya Kami menciptakan segala sesuatu menurut ukuran (qadar)." (QS. Al-Qamar: 49)'; }
  get mission() { return '<b>Ikhtiar</b>: timba air di sumur dan siram tanaman di kebun 3 kali. <b>Doa</b>: berdirilah di sajadah untuk berdoa. <b>Tawakal</b>: serahkan hasilnya kepada Allah dan lihat apa yang terjadi.'; }
  get completion() {
    const top = this.outcome === 'panen'
      ? '<p><b>Alhamdulillah, panen melimpah!</b> Ketika mendapat nikmat, kita <b>bersyukur</b> kepada Allah dan tidak sombong, karena semua terjadi atas izin-Nya.</p>'
      : '<p><b>Angin kencang menggugurkan sebagian buah</b>, tetapi masih ada yang bisa dipanen. Ketika ditimpa musibah, kita <b>bersabar</b>, tetap berprasangka baik kepada Allah, dan terus berusaha.</p>';
    return top + `<p>Usaha dan doa adalah bagian dari takdir. "Sesungguhnya Allah tidak akan mengubah keadaan suatu kaum sebelum mereka mengubah keadaan diri mereka sendiri." (QS. Ar-Ra'd: 11)</p>
      <p><small>Main lagi untuk melihat hasil yang berbeda.</small></p>`;
  }
  objective() {
    if (this.phase === 0) return `<b>Ikhtiar</b>: ${this.bucket ? 'siram tanaman di <b>kebun</b>' : 'timba air di <b>sumur</b>'} (${this.water}/3)`;
    if (this.phase === 1) return `<b>Doa</b>: berdirilah di <b>sajadah</b> dan berdoa (${Math.round(clamp(this.prayT / 3, 0, 1) * 100)}%)`;
    return '<b>Tawakal</b>: serahkan hasilnya kepada Allah... (tunggu sebentar)';
  }
  buildStatic() {
    const a = this.ang;
    this.well = this.L(-9, 6); this.field = this.L(4, 5); this.mat = this.L(9, -6);
    const w = this.well;
    mk(G.cyl, 0x9e9e9e, w.x, 0.5, w.z, 2.3, 1, 2.3);
    disc(w.x, 1.02, w.z, 0.9, 0x2f6fb0);
    colCircle(w.x, w.z, 1.2);
    for (const sx of [1, -1]) { const p = w.clone().addScaledVector(this.right, sx * 1.1); mk(G.box, 0x6d4c2f, p.x, 1.6, p.z, 0.15, 2.2, 0.15, { ry: a }); }
    const roof = mk(G.box, 0x8c4026, w.x, 2.8, w.z, 2.8, 0.15, 1.4, { ry: a });
    label(roof, 'Sumur', { y: 0.8, max: 40 });
    const f = this.field;
    const soil = disc(f.x, 0.07, f.z, 2.4, 0x6b4a2e);
    label(soil, 'Kebun', { y: 1.2, max: 40 });
    const m = this.mat;
    mk(G.box, 0xc9a227, m.x, 0.05, m.z, 1.6, 0.04, 2.6, { ry: a, flat: true });
    const sj = mk(G.box, 0x1f7a4d, m.x, 0.08, m.z, 1.3, 0.04, 2.3, { ry: a, flat: true });
    label(sj, 'Sajadah (tempat berdoa)', { y: 1.0, max: 40 });
  }
  onBegin() {
    this.phase = 0; this.water = 0; this.bucket = null; this.prayT = 0; this.waitT = 0;
    this.outcome = Math.random() < 0.5 ? 'panen' : 'angin';
    const f = this.field;
    this.plant = new THREE.Group(); this.plant.position.set(f.x, 0, f.z); this.dyn.add(this.plant);
    this.trunk = mk(G.cyl, 0x73502e, 0, 1.4, 0, 0.45, 2.8, 0.45, { parent: this.plant });
    this.crown = mk(G.sph, 0x3f8f3f, 0, 3.4, 0, 3.4, 2.8, 3.4, { parent: this.plant });
    this.fruits = [];
    for (let k = 0; k < 8; k++) {
      const ang = k * 0.8;
      this.fruits.push(mk(G.sph, 0xff9800, Math.cos(ang) * 1.5, 3 + (k % 3) * 0.4, Math.sin(ang) * 1.5, 0.38, 0.38, 0.38, { parent: this.plant }));
    }
    this.fruits.forEach((fr) => { fr.visible = false; });
    this.plant.scale.setScalar(0.15);
    this.ring = this.marker(this.well, 1.6);
  }
  tick(dt) {
    const pp = this.pp;
    if (this.phase === 0) {
      if (!this.bucket && flatDist(pp, this.well) < 2.6) {
        this.bucket = mk(G.cyl, 0x4a90d9, 0.45, 1.0, 0.25, 0.4, 0.45, 0.4, { parent: player, cast: false });
        const f = this.field; this.ring.position.set(f.x, 0.1, f.z);
        toast(`Ikhtiar: kamu menimba air (${this.water + 1}/3). Bawa ke kebun!`);
      } else if (this.bucket && flatDist(pp, this.field) < 2.8) {
        player.remove(this.bucket); this.bucket = null; this.water++;
        this.plant.scale.setScalar(0.15 + this.water * 0.12);
        if (this.water < 3) {
          const w = this.well; this.ring.position.set(w.x, 0.1, w.z);
          toast(`Tanaman disiram (${this.water}/3). Terus berusaha!`);
        } else {
          this.phase = 1;
          const m = this.mat; this.ring.position.set(m.x, 0.1, m.z);
          toast('Ikhtiar sudah dilakukan. Sekarang berdoalah di sajadah.');
        }
      }
    } else if (this.phase === 1) {
      if (flatDist(pp, this.mat) < 1.6) this.prayT += dt; else this.prayT = Math.max(0, this.prayT - dt);
      if (this.prayT >= 3) {
        this.phase = 2;
        this.dyn.remove(this.ring);
        toast('Aamiin. Sekarang <b>bertawakal</b>: hasilnya kita serahkan kepada Allah.');
      }
    } else {
      this.waitT += dt;
      const g = clamp(this.waitT / 4, 0, 1);
      this.plant.scale.setScalar(lerp(0.51, 1, g));
      if (this.waitT > 2) this.fruits.forEach((fr) => { fr.visible = true; });
      if (this.outcome === 'angin' && this.waitT > 4) {
        const s = Math.sin(this.waitT * 9) * 0.12;
        this.plant.rotation.z = s;
        this.fruits.forEach((fr, k) => { if (k % 2 === 0) fr.position.y = Math.max(0.2, fr.position.y - dt * 4); });
      }
      if (this.waitT >= 6.5) { this.plant.rotation.z = 0; this.finish(); }
    }
  }
  onCleanup() { if (this.bucket) player.remove(this.bucket); this.bucket = null; }
}

const QUIZ_IMAN = [
  [
    Q('Rukun iman yang pertama adalah beriman kepada...', 0, 'Iman kepada Allah adalah dasar dari seluruh rukun iman.', 'Allah', 'Malaikat', 'Kitab-kitab Allah', 'Hari akhir'),
    Q('Surah yang menjelaskan bahwa Allah Maha Esa adalah...', 2, 'QS. Al-Ikhlas: "Katakanlah: Dialah Allah, Yang Maha Esa."', 'Al-Fatihah', 'An-Nas', 'Al-Ikhlas', 'Al-Falaq'),
    Q('Asmaul Husna "Ar-Razzaq" artinya...', 1, 'Ar-Razzaq berarti Allah Maha Pemberi Rezeki kepada seluruh makhluk-Nya.', 'Maha Pengasih', 'Maha Pemberi Rezeki', 'Maha Pencipta', 'Maha Mengetahui'),
    Q('Jumlah Asmaul Husna yang disebutkan dalam hadis adalah...', 2, 'Nabi saw. bersabda bahwa Allah memiliki 99 nama (HR. Bukhari dan Muslim).', '25', '50', '99', '114'),
  ],
  [
    Q('Malaikat diciptakan Allah dari...', 1, 'Malaikat diciptakan dari cahaya (nur), sebagaimana disebutkan dalam hadis riwayat Muslim.', 'Tanah', 'Cahaya (nur)', 'Api', 'Air'),
    Q('Malaikat yang bertugas menyampaikan wahyu kepada para nabi adalah...', 0, 'Malaikat Jibril menyampaikan wahyu kepada para nabi dan rasul.', 'Jibril', 'Mikail', 'Israfil', 'Ridwan'),
    Q('Malaikat yang meniup sangkakala pada hari kiamat adalah...', 2, 'Malaikat Israfil bertugas meniup sangkakala.', 'Malik', 'Munkar', 'Israfil', 'Raqib'),
    Q('Malaikat yang mencatat amal perbuatan manusia adalah...', 3, 'Raqib dan Atid mencatat amal perbuatan manusia (QS. Qaf: 18).', 'Munkar dan Nakir', 'Malik dan Ridwan', 'Jibril dan Mikail', 'Raqib dan Atid'),
  ],
  [
    Q('Kitab Taurat diturunkan kepada...', 1, 'Taurat diturunkan kepada Nabi Musa a.s.', 'Nabi Daud a.s.', 'Nabi Musa a.s.', 'Nabi Isa a.s.', 'Nabi Ibrahim a.s.'),
    Q('Kitab Zabur diturunkan kepada...', 0, 'Zabur diturunkan kepada Nabi Daud a.s.', 'Nabi Daud a.s.', 'Nabi Sulaiman a.s.', 'Nabi Musa a.s.', 'Nabi Nuh a.s.'),
    Q('Kitab Injil diturunkan kepada...', 2, 'Injil diturunkan kepada Nabi Isa a.s.', 'Nabi Yahya a.s.', 'Nabi Zakariya a.s.', 'Nabi Isa a.s.', 'Nabi Musa a.s.'),
    Q("Kitab terakhir yang menyempurnakan kitab-kitab sebelumnya adalah...", 3, "Al-Qur'an diturunkan kepada Nabi Muhammad saw. dan dijaga keasliannya oleh Allah (QS. Al-Hijr: 9).", 'Taurat', 'Zabur', 'Injil', "Al-Qur'an"),
  ],
  [
    Q('Jumlah nabi dan rasul yang wajib kita ketahui adalah...', 1, 'Ada 25 nabi dan rasul yang wajib diketahui, dari Nabi Adam hingga Nabi Muhammad saw.', '10', '25', '50', '99'),
    Q('Nabi yang pertama adalah...', 0, 'Nabi Adam a.s. adalah manusia dan nabi pertama.', 'Nabi Adam a.s.', 'Nabi Nuh a.s.', 'Nabi Idris a.s.', 'Nabi Ibrahim a.s.'),
    Q('Sifat wajib rasul "Amanah" artinya...', 2, 'Amanah berarti dapat dipercaya. Sifat wajib lainnya: Shiddiq, Tabligh, Fathanah.', 'Selalu jujur', 'Cerdas', 'Dapat dipercaya', 'Menyampaikan wahyu'),
    Q('Yang BUKAN termasuk rasul Ulul Azmi adalah...', 2, 'Ulul Azmi: Nabi Nuh, Ibrahim, Musa, Isa, dan Muhammad.', 'Nabi Nuh a.s.', 'Nabi Ibrahim a.s.', 'Nabi Yusuf a.s.', 'Nabi Musa a.s.'),
  ],
  [
    Q('Alam setelah kematian, tempat menanti hari kebangkitan, disebut...', 0, 'Alam barzakh adalah alam kubur, antara kematian dan hari kebangkitan.', 'Alam barzakh', 'Yaumul mahsyar', 'Yaumul hisab', 'Mizan'),
    Q('Penimbangan amal baik dan amal buruk disebut...', 3, 'Mizan adalah penimbangan amal pada hari akhir.', "Yaumul ba'ats", 'Shirath', 'Yaumul mahsyar', 'Mizan'),
    Q('Hari ketika semua manusia dikumpulkan di padang yang luas disebut...', 1, 'Yaumul mahsyar adalah hari dikumpulkannya seluruh manusia.', 'Yaumul hisab', 'Yaumul mahsyar', "Yaumul ba'ats", 'Alam barzakh'),
    Q('Menurut QS. Al-Baqarah: 197, sebaik-baik bekal adalah...', 2, 'Sebaik-baik bekal adalah takwa.', 'Harta', 'Ilmu dunia', 'Takwa', 'Keturunan'),
  ],
  [
    Q('Ketetapan Allah sejak zaman azali disebut...', 0, 'Qada adalah ketetapan Allah sejak azali; qadar adalah perwujudannya.', 'Qada', 'Qadar', 'Ikhtiar', 'Tawakal'),
    Q('Sikap yang benar dalam menghadapi takdir adalah...', 1, 'Seorang mukmin berikhtiar, berdoa, lalu bertawakal kepada Allah.', 'Diam saja menunggu nasib', 'Berikhtiar, berdoa, lalu bertawakal', 'Menyalahkan orang lain', 'Berputus asa'),
    Q('Ketika ditimpa musibah, seorang mukmin hendaknya...', 2, 'Musibah dihadapi dengan sabar; nikmat disyukuri.', 'Marah', 'Mengeluh terus', 'Bersabar', 'Menyerah'),
    Q('Tawakal artinya...', 3, 'Tawakal adalah berserah diri kepada Allah setelah berusaha dan berdoa.', 'Bermalas-malasan', 'Berusaha sendirian tanpa doa', 'Meminta bantuan orang lain', 'Berserah diri kepada Allah setelah berusaha'),
  ],
];

// ================================================================== UX: partikel, penunjuk arah, kualitas, suara latar, narasi
const parts = [];
const PGEO = new THREE.SphereGeometry(0.09, 6, 4);
function burst(p, color = 0xffe27a, n = 16) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(PGEO, mat(color, true));
    m.position.set(p.x, (p.y || 0) + 1.4, p.z);
    scene.add(m);
    const a = Math.random() * 6.28, u = rand(1.5, 4);
    parts.push({ m, vx: Math.cos(a) * u, vy: rand(2, 5), vz: Math.sin(a) * u, life: 0.8 });
  }
}
function updateParticles(dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const q = parts[i];
    q.life -= dt; q.vy -= 9 * dt;
    q.m.position.x += q.vx * dt; q.m.position.y += q.vy * dt; q.m.position.z += q.vz * dt;
    q.m.scale.setScalar(Math.max(0.01, q.life / 0.8));
    if (q.life <= 0) { scene.remove(q.m); parts.splice(i, 1); }
  }
}
function confetti(n = 80) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cols = ['#ffcc47', '#39c46a', '#4099f2', '#ff6fa8', '#ffffff', '#9e66e6'];
  for (let i = 0; i < n; i++) {
    const c = document.createElement('i');
    c.className = 'confetti';
    c.style.left = Math.random() * 100 + 'vw';
    c.style.background = cols[i % cols.length];
    c.style.animationDuration = 2 + Math.random() * 2.5 + 's';
    c.style.animationDelay = Math.random() * 0.6 + 's';
    document.body.appendChild(c);
    setTimeout(() => c.remove(), 5500);
  }
}

// Panah emas di depan pemain + pilar cahaya di tujuan
const guide = new THREE.Group();
let beam = null;
function buildGuide() {
  const a = new THREE.Mesh(G.cone, mat(GOLD, true));
  a.scale.set(0.45, 0.8, 0.45); a.rotation.x = Math.PI / 2;
  guide.add(a); guide.visible = false; scene.add(guide);
  beam = new THREE.Mesh(G.cyl, new THREE.MeshBasicMaterial({ color: 0xfff2a8, transparent: true, opacity: 0.25, depthWrite: false, blending: THREE.AdditiveBlending }));
  beam.scale.set(1.1, 40, 1.1); beam.visible = false; scene.add(beam);
}
function currentTarget() {
  if (state === S.EXPLORE) { const n = done.findIndex((d) => !d); return n >= 0 && zones[n] ? zones[n].gatePos : null; }
  if (state === S.ZONE && activeZone && activeZone.target) return activeZone.target() || null;
  return null;
}
function updateGuide(t) {
  const tg = currentTarget();
  const show = !!tg && flatDist(tg, player.position) > 2.6;
  guide.visible = show; beam.visible = !!tg;
  if (!tg) return;
  beam.position.set(tg.x, 20, tg.z);
  beam.material.opacity = 0.18 + Math.sin(t * 3) * 0.07;
  if (!show) return;
  const dx = tg.x - player.position.x, dz = tg.z - player.position.z, d = Math.hypot(dx, dz);
  guide.position.set(player.position.x + dx / d * 1.7, 0.35 + Math.sin(t * 5) * 0.06, player.position.z + dz / d * 1.7);
  guide.rotation.y = Math.atan2(dx, dz);
}

// Kualitas grafis otomatis: turunkan bayangan & resolusi bila FPS rendah
const QL = { level: 2, t: 0, frames: 0 };
const defaultQ = () => (isTouch ? 1 : 2);
function applyQuality(l) {
  QL.level = l;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, [1, 1.25, 1.75][l]));
  renderer.setSize(innerWidth, innerHeight);
  const sh = l > 0;
  if (renderer.shadowMap.enabled !== sh) { renderer.shadowMap.enabled = sh; matCache.forEach((m) => { m.needsUpdate = true; }); }
  sun.castShadow = sh;
  const ms = l === 2 ? 2048 : 1024;
  if (sun.shadow.mapSize.x !== ms) { sun.shadow.mapSize.set(ms, ms); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
}
function monitorQuality(dt) {
  if (SET.quality !== 'auto' || state === S.TITLE) return;
  QL.t += dt; QL.frames++;
  if (QL.t >= 2.5) {
    const fps = QL.frames / QL.t; QL.t = 0; QL.frames = 0;
    if (fps < 38 && QL.level > 0) applyQuality(QL.level - 1);
  }
}

// Suara latar: angin lembut (derau cokelat) + kicau burung sesekali
const ambient = { started: false, g: null };
function startAmbient() {
  if (!SET.sound || ambient.started) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const len = 2 * actx.sampleRate, buf = actx.createBuffer(1, len, actx.sampleRate), d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
    const src = actx.createBufferSource(); src.buffer = buf; src.loop = true;
    const f = actx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 480;
    const g = actx.createGain(); g.gain.value = 0.05;
    src.connect(f); f.connect(g); g.connect(actx.destination); src.start();
    ambient.started = true; ambient.g = g;
    birds();
  } catch (e) { /* tanpa suara latar */ }
}
function birds() {
  setTimeout(() => {
    if (SET.sound && playing() && sunDeg > 3 && sunDeg < 175) { const b = rand(2300, 3200); [0, 90, 170].forEach((d, i) => setTimeout(() => beep(b + i * 180, 0.07, 'sine', 0.016), d)); }
    birds();
  }, rand(6000, 14000));
}
const setAmbient = (on) => { if (ambient.g) ambient.g.gain.value = on ? 0.05 : 0; };

// Narasi (Web Speech API)
const TTS_OK = 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
function speakCard() {
  if (!TTS_OK) return;
  const d = card.cloneNode(true);
  d.querySelectorAll('.ar, .no-tts, button, input, label').forEach((n) => n.remove());
  const txt = d.textContent.replace(/\s+/g, ' ').replace(/saw\./g, 'shallallahu alaihi wasallam').replace(/a\.s\./g, 'alaihissalam')
    .replace(/QS\./g, 'Surah').replace(/HR\./g, 'hadis riwayat').trim();
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(txt);
  u.lang = 'id-ID'; u.rate = 0.95;
  const v = speechSynthesis.getVoices().find((x) => /^id/i.test(x.lang));
  if (v) u.voice = v;
  speechSynthesis.speak(u);
}
function stopSpeak() { if (TTS_OK) speechSynthesis.cancel(); }
actions.speak = speakCard;

// Pengaturan & buku catatan
let panelReturn = null;
function pauseForPanel() { if (panelReturn === null) panelReturn = state; state = S.MSG; }
function showSettings() {
  pauseForPanel();
  const row = (k, lbl, on) => `<button class="btn opt ${on ? 'right' : ''}" data-act="setT" data-arg="${k}">${on ? '☑' : '☐'} ${lbl}</button>`;
  const qn = { auto: 'Otomatis', low: 'Ringan', high: 'Tinggi' };
  openPanel(`<h1>⚙️ Pengaturan</h1>
    ${row('sound', 'Suara, suara latar & getar', SET.sound)}
    ${TTS_OK ? row('tts', 'Bacakan materi otomatis (narasi)', SET.tts) : ''}
    ${row('kids', 'Mode Anak (kuis 3 pilihan, misi Puasa lebih mudah)', SET.kids)}
    ${row('joy', 'Joystick sentuh', showJoy)}
    ${row('big', 'Huruf lebih besar', SET.fs > 1)}
    ${row('mp', 'Bermain bersama (lihat pemain lain yang sedang bermain)', SET.mp)}
    <p>${avatarPicker()}</p>
    <p>Kualitas grafis: ${['auto', 'low', 'high'].map((q) => `<button class="btn ${SET.quality === q ? '' : 'alt'} sm" data-act="setQ" data-arg="${q}">${qn[q]}</button>`).join(' ')}</p>
    <div class="row"><button class="btn" data-act="panelDone">Selesai</button><button class="btn alt" data-act="switchMode">← Menu utama</button></div>`, false);
}
actions.settings = showSettings;
actions.setT = (k) => {
  if (k === 'joy') { showJoy = !showJoy; store.set('ri_touch', showJoy); }
  else if (k === 'big') SET.fs = SET.fs > 1 ? 1 : 1.15;
  else SET[k] = !SET[k];
  if (k === 'sound') { if (SET.sound) startAmbient(); setAmbient(SET.sound); }
  if (k === 'tts' && !SET.tts) stopSpeak();
  if (k === 'mp') { if (SET.mp) mpJoin(); else mpLeave(); }
  saveSet(); showSettings();
};
actions.setQ = (q) => { SET.quality = q; saveSet(); applyQuality(q === 'low' ? 0 : q === 'high' ? 2 : defaultQ()); showSettings(); };
actions.panelDone = () => {
  const r = panelReturn; panelReturn = null;
  closePanel();
  if (r === S.TITLE || r === null) showTitle(); else if (r === S.FINISH) showFinish(); else state = r;
};
actions.notes = () => {
  pauseForPanel();
  const items = zones.filter((z) => done[z.index]);
  openPanel(`<h1>📒 Buku Catatan</h1><p class="center">Materi dari misi yang sudah kamu selesaikan.</p>
    ${items.length ? items.map((z) => `<details class="note"><summary><b>${MODE.unit} ke-${z.index + 1}: ${MODE.prefix}${z.title}</b></summary>${z.intro}<p class="dalil">${z.dalil}</p></details>`).join('')
      : '<p class="center muted">Belum ada catatan. Selesaikan misi untuk membuka materinya di sini.</p>'}
    <div class="row"><button class="btn" data-act="panelDone">Tutup</button></div>`, false);
};
actions.tpNext = (i) => {
  const z = zones[+i];
  const p = z.gatePos.clone().addScaledVector(z.outward, -3.5);
  player.position.set(p.x, 0, p.z); vel.set(0, 0, 0);
  cam.yaw = Math.atan2(z.outward.x, z.outward.z);
  closePanel(); state = S.EXPLORE; msgNext = null;
  burst(player.position, GOLD, 28); sfx.good();
};
$('#setBtn').addEventListener('click', () => { if (playing() || state === S.FINISH) showSettings(); });
$('#notesBtn').addEventListener('click', () => { if (playing() || state === S.FINISH) actions.notes(); });

// ------------------------------------------------------------------ target penunjuk untuk tiap zona
const nearest = (list, from) => list.reduce((b, p) => (!b || flatDist(p, from) < flatDist(b, from) ? p : b), null);
SyahadatZone.prototype.target = function () { const o = (this.orbs || []).find((x) => x.m && x.part === this.next); return o && o.m.position; };
ShalatZone.prototype.target = function () { const o = (this.orbs || []).find((x) => x.m && x.w === this.next); return o && o.m.position; };
ZakatZone.prototype.target = function () {
  if (this.carried) return nearest(this.door.filter((_, k) => !this.served[k]), this.pp);
  return nearest((this.sacks || []).map((s) => s.position), this.pp);
};
PuasaZone.prototype.target = function () { return nearest((this.goods || []).map((g) => g.m.position), this.pp); };
HajiZone.prototype.target = function () { return this.phase === 1 || !this.mk ? null : this.mk.children[0].position; };
AllahZone.prototype.target = function () { return nearest((this.signPos || []).filter((_, i) => !this.found[i]), this.pp); };
MalaikatZone.prototype.target = function () { return this.carried ? null : nearest((this.orbs || []).filter((o) => o.m).map((o) => o.m.position), this.pp); };
KitabZone.prototype.target = function () { const b = (this.books || [])[this.next]; return b && b.grp ? b.p : null; };
RasulZone.prototype.target = function () { return this.phase === 0 ? this.stones[this.next] : nearest((this.sifat || []).filter(Boolean).map((m) => m.position), this.pp); };
HariAkhirZone.prototype.target = function () {
  if (this.next >= 5) return this.L(0, 17.6);
  if (this.next === 4 && this.amal < HariAkhirZone.NEED) return nearest(this.amalOrbs.filter((o) => o.m).map((o) => o.m.position), this.pp);
  return this.L(0, HariAkhirZone.STAGES[this.next][2]);
};
QadarZone.prototype.target = function () { return this.phase === 0 ? (this.bucket ? this.field : this.well) : this.phase === 1 ? this.mat : null; };

// ================================================================== ZONA MANASIK HAJI & UMRAH
class ManasikZone extends Zone {
  holdMarker(p, r, secs, dt) {
    if (flatDist(this.pp, p) < r) this.hold = (this.hold || 0) + dt; else this.hold = Math.max(0, (this.hold || 0) - dt * 2);
    return this.hold >= secs;
  }
  setMk(p, r = 1.8) {
    if (this.mkG) this.dyn.remove(this.mkG);
    if (!p) { this.mkG = null; this.mkP = null; return; }
    const g = new THREE.Group(); this.dyn.add(g);
    this.marker(p, r, GOLD, g);
    this.mkG = g; this.mkP = p;
  }
  onCleanup() { setIhram(false); }
}

class IhramZone extends ManasikZone {
  static PARTS = ['Labbaik Allahumma labbaik', 'Labbaika la syarika laka labbaik', "Innal hamda wan ni'mata laka wal mulk", 'La syarika lak'];
  get intro() {
    return `<p><b>Ihram</b> adalah niat memulai ibadah haji atau umrah. Ihram dimulai dari <b>miqat</b>, yaitu batas tempat yang telah ditentukan.</p>
      <p>Laki-laki memakai dua helai kain putih tanpa jahitan; perempuan memakai pakaian yang menutup aurat dengan wajah dan telapak tangan terbuka.
      Selama ihram dilarang memakai wangi-wangian, memotong rambut dan kuku, berburu, serta bertengkar.</p>
      <p>Setelah berihram, perbanyak membaca <b>talbiyah</b>.</p>`;
  }
  get dalil() { return '"(Musim) haji itu (pada) bulan-bulan yang telah dimaklumi. Barang siapa mengerjakan (ibadah) haji dalam (bulan-bulan) itu, maka janganlah dia berkata jorok (rafats), berbuat maksiat, dan bertengkar..." (QS. Al-Baqarah: 197)'; }
  get mission() { return 'Masuki <b>Masjid Miqat</b> (lingkaran emas) untuk berganti pakaian ihram dan berniat. Lalu kumpulkan 4 potongan kalimat <b>talbiyah</b> sesuai urutan.'; }
  get completion() {
    return `<p>Kamu sudah berihram dan bertalbiyah:</p><p class="center"><b>Labbaik Allahumma labbaik, labbaika la syarika laka labbaik, innal hamda wan ni'mata laka wal mulk, la syarika lak.</b></p>
      <p>Artinya: "Aku penuhi panggilan-Mu ya Allah, aku penuhi panggilan-Mu. Aku penuhi panggilan-Mu, tiada sekutu bagi-Mu, aku penuhi panggilan-Mu. Sesungguhnya segala puji, nikmat, dan kerajaan adalah milik-Mu. Tiada sekutu bagi-Mu." (HR. Bukhari dan Muslim)</p>`;
  }
  objective() {
    if (this.phase === 0) return 'Masuki <b>Masjid Miqat</b> (lingkaran emas) untuk berihram dan berniat.';
    const P = IhramZone.PARTS;
    return 'Kumpulkan talbiyah sesuai urutan:<br>' + P.map((p, i) => i < this.next ? `<span style="color:var(--gold)">${p}</span>` : i === this.next ? `<b>[${p}]</b>` : `<span style="color:var(--muted)">${p}</span>`).join(' · ');
  }
  buildStatic() {
    const a = this.ang, m = this.L(0, 9);
    mk(G.box, MARBLE, m.x, 2, m.z, 9, 4, 8, { ry: a });
    colBox(m.x, m.z, 9, 8, a);
    mk(G.hemi, 0xd9d2c0, m.x, 4, m.z, 5.5, 5.5, 5.5);
    const mn = this.L(5.8, 12.5);
    const t = mk(G.cyl, MARBLE, mn.x, 5, mn.z, 1.2, 10, 1.2);
    colCircle(mn.x, mn.z, 0.65);
    label(t, 'Masjid Miqat', { y: 6, max: 60, cls: 'gold' });
    this.door = this.L(0, 3.4);
  }
  onBegin() { this.phase = 0; this.next = 0; this.wrongCd = 0; this.orbs = []; this.setMk(this.door, 1.7); }
  tick(dt) {
    this.wrongCd -= dt;
    if (this.phase === 0) {
      if (flatDist(this.pp, this.door) < 1.9) {
        this.phase = 1; setIhram(true); this.setMk(null);
        const order = shuffle([0, 1, 2, 3]);
        this.orbs = order.map((part, k) => ({ part, m: this.orb(this.polar(135 + k * 30 + rand(-6, 6), rand(6, 12)), 0xffffff, IhramZone.PARTS[part]) }));
        toast('Kamu berganti pakaian ihram dan berniat: <b>"Labbaika Allahumma hajjan"</b> (aku penuhi panggilan-Mu ya Allah untuk berhaji).');
      }
      return;
    }
    for (const o of this.orbs) {
      if (!o.m || flatDist(o.m.position, this.pp) > 1.7) continue;
      if (o.part === this.next) { toast(`"${IhramZone.PARTS[this.next]}"`); this.dyn.remove(o.m); o.m = null; this.next++; if (this.next >= 4) { this.finish(); return; } }
      else if (this.wrongCd <= 0) { this.wrongCd = 2; toast(`Belum urutannya. Carilah "${IhramZone.PARTS[this.next]}".`, C_WARN); }
    }
  }
  target() { return this.phase === 0 ? this.door : (this.orbs.find((o) => o.m && o.part === this.next) || {}).m?.position; }
}

class WukufZone extends ManasikZone {
  static DZ = ['Istighfar', 'Tahlil', 'Doa untuk orang tua', 'Doa untuk umat', 'Talbiyah'];
  get intro() {
    return `<p><b>Wukuf</b> adalah berdiam diri di <b>Padang Arafah</b> pada tanggal <b>9 Dzulhijjah</b>, sejak matahari tergelincir (waktu Dzuhur) hingga terbit fajar 10 Dzulhijjah. Wukuf adalah puncak dan rukun haji yang paling utama: tanpa wukuf, hajinya tidak sah.</p>
      <p>Saat wukuf, jamaah memperbanyak dzikir, istighfar, dan doa. Di Arafah terdapat bukit <b>Jabal Rahmah</b>.</p>`;
  }
  get dalil() { return 'Nabi saw. bersabda: "Haji itu adalah (wukuf di) Arafah." (HR. Tirmidzi, Abu Dawud, dan lainnya)'; }
  get mission() { return 'Kumpulkan 5 cahaya <b>dzikir dan doa</b> di Padang Arafah, lalu berdiamlah di <b>tenda wukuf</b> (lingkaran emas) hingga matahari terbenam.'; }
  get completion() { return '<p>Matahari telah terbenam. Wukufmu selesai, alhamdulillah!</p><p>Setelah matahari terbenam, jamaah bergerak menuju <b>Muzdalifah</b> untuk mabit (bermalam).</p><p>Hari Arafah adalah hari yang sangat mulia; bagi yang tidak berhaji, disunnahkan berpuasa Arafah.</p>'; }
  objective() {
    if (this.phase === 0) return `Kumpulkan dzikir & doa: <b>${this.got}</b> / 5`;
    return `<b>Wukuf</b>: berdiam di tenda (lingkaran emas) hingga Maghrib — ${Math.round(clamp((this.hold || 0) / 8, 0, 1) * 100)}%`;
  }
  buildStatic() {
    const h = this.L(0, 11);
    const hill = mk(G.cone, 0xa08a6a, h.x, 3, h.z, 9, 6, 9);
    colCircle(h.x, h.z, 3.8);
    mk(G.cyl, 0xffffff, h.x, 7, h.z, 0.4, 2.2, 0.4);
    label(hill, 'Jabal Rahmah', { y: 4.6, max: 70, cls: 'gold' });
    for (let k = 0; k < 7; k++) {
      const p = this.polar(120 + k * 20, 14);
      mk(G.cone, 0xf5f5f0, p.x, 1.2, p.z, 3, 2.4, 3);
      colCircle(p.x, p.z, 1.3);
    }
    this.tent = this.L(-7, -4);
    mk(G.cone, 0xf5f5f0, this.tent.x, 1.6, this.tent.z, 5, 3.2, 5, { cast: true });
    const lb = new THREE.Object3D(); lb.position.copy(this.center); scene.add(lb);
    label(lb, 'Padang Arafah', { y: 3, max: 60 });
  }
  onBegin() {
    this.phase = 0; this.got = 0; this.hold = 0;
    setIhram(true); setSun(97, 1.1);
    this.orbs = WukufZone.DZ.map((n, k) => ({ n, m: this.orb(this.polar(k * 72 + 30, rand(6, 12)), 0xfff7c2, n, 0.9) }));
  }
  tick(dt) {
    if (this.phase === 0) {
      for (const o of this.orbs) {
        if (!o.m || flatDist(o.m.position, this.pp) > 1.6) continue;
        this.dyn.remove(o.m); o.m = null; this.got++;
        toast(`${o.n} — semoga Allah mengabulkan doamu.`);
      }
      if (this.got >= 5) { this.phase = 1; this.setMk(this.tent, 2.6); toast('Sekarang berdiamlah di tenda wukuf hingga matahari terbenam.'); }
      return;
    }
    const doneHold = this.holdMarker(this.tent, 2.8, 8, dt);
    setSun(lerp(97, 178, clamp(this.hold / 8, 0, 1)), lerp(1.1, 0.45, clamp(this.hold / 8, 0, 1)));
    if (doneHold) this.finish();
  }
  target() { return this.phase === 0 ? nearest(this.orbs.filter((o) => o.m).map((o) => o.m.position), this.pp) : this.tent; }
}

class MuzdalifahZone extends ManasikZone {
  get intro() {
    return `<p>Setelah wukuf, jamaah bergerak ke <b>Muzdalifah</b> dan <b>bermalam (mabit)</b> di sana pada malam 10 Dzulhijjah. Mabit di Muzdalifah termasuk <b>wajib haji</b>.</p>
      <p>Di sini jamaah berdzikir di Masy'aril Haram, beristirahat, dan biasanya mengumpulkan <b>kerikil</b> untuk melontar jumrah.</p>`;
  }
  get dalil() { return '"...Maka apabila kamu bertolak dari Arafah, berdzikirlah kepada Allah di Masy\'aril Haram..." (QS. Al-Baqarah: 198)'; }
  get mission() { return 'Malam telah tiba. Kumpulkan <b>7 kerikil</b> untuk melontar jumrah, lalu beristirahatlah di <b>tempat mabit</b> hingga fajar.'; }
  get completion() { return '<p>Fajar 10 Dzulhijjah telah terbit. Kamu sudah mabit di Muzdalifah dan membawa kerikil.</p><p>Jumlah kerikil untuk seluruh lontaran: 7 untuk Jumrah Aqabah (10 Dzulhijjah), lalu 21 per hari pada hari-hari tasyrik (11–13 Dzulhijjah).</p>'; }
  objective() {
    if (this.phase === 0) return `Kumpulkan kerikil: <b>${this.got}</b> / 7`;
    return `<b>Mabit</b>: beristirahat di tempat mabit hingga fajar — ${Math.round(clamp((this.hold || 0) / 4, 0, 1) * 100)}%`;
  }
  buildStatic() {
    const c = this.center;
    disc(c.x, 0.06, c.z, 15, 0x9c8f78);
    for (let k = 0; k < 8; k++) {
      const p = this.polar(k * 45, 16);
      mk(G.cyl, 0x4d4033, p.x, 1.8, p.z, 0.2, 3.6, 0.2);
      colCircle(p.x, p.z, 0.15);
      mk(G.sph, 0xfff1b8, p.x, 3.8, p.z, 0.6, 0.6, 0.6, { glow: true, cast: false });
    }
    const m = this.L(0, 11);
    mk(G.box, MARBLE, m.x, 1.5, m.z, 6, 3, 4, { ry: this.ang });
    colBox(m.x, m.z, 6, 4, this.ang);
    const d = mk(G.hemi, 0xd9d2c0, m.x, 3, m.z, 3.5, 3.5, 3.5);
    label(d, "Masy'aril Haram", { y: 2.4, max: 55, cls: 'gold' });
    this.camp = this.L(-6, -5);
    for (let k = 0; k < 4; k++) mk(G.box, [0x3a6ea5, 0xa53a3a, 0x3aa56e, 0xa5873a][k], this.camp.x + (k % 2) * 1.6 - 0.8, 0.08, this.camp.z + Math.floor(k / 2) * 2.2 - 1.1, 1.2, 0.08, 2, { flat: true });
  }
  onBegin() {
    this.phase = 0; this.got = 0; this.hold = 0;
    setIhram(true); setSun(205, 0.12);
    this.pebbles = Array.from({ length: 7 }, (_, k) => {
      const p = this.polar(60 + k * 40 + rand(-8, 8), rand(5, 13));
      resolve(p, 1.0);
      const m = mk(G.sph, 0xd6d0c4, p.x, 0.18, p.z, 0.36, 0.3, 0.36, { glow: true, parent: this.dyn, cast: false });
      return m;
    });
  }
  tick(dt) {
    if (this.phase === 0) {
      this.pebbles.forEach((m, k) => {
        if (!m || flatDist(m.position, this.pp) > 1.4) return;
        this.dyn.remove(m); this.pebbles[k] = null; this.got++;
        toast(`Kerikil ke-${this.got} terkumpul.`);
      });
      if (this.got >= 7) { this.phase = 1; this.setMk(this.camp, 2.6); toast('Kerikil lengkap. Beristirahatlah di tempat mabit hingga fajar.'); }
      return;
    }
    const ok = this.holdMarker(this.camp, 2.8, 4, dt);
    setSun(lerp(205, 362, clamp(this.hold / 4, 0, 1)) % 360, lerp(0.12, 0.5, clamp(this.hold / 4, 0, 1)));
    if (ok) this.finish();
  }
  target() { return this.phase === 0 ? nearest(this.pebbles.filter(Boolean).map((m) => m.position), this.pp) : this.camp; }
}

class JumrahZone extends ManasikZone {
  static N = ['Jumrah Ula', 'Jumrah Wustha', 'Jumrah Aqabah'];
  get intro() {
    return `<p><b>Melontar jumrah</b> dilakukan di <b>Mina</b>. Pada 10 Dzulhijjah jamaah melontar <b>Jumrah Aqabah</b> dengan 7 kerikil. Pada hari-hari tasyrik (11–13 Dzulhijjah) jamaah melontar ketiga jumrah secara berurutan: <b>Ula, Wustha, Aqabah</b>, masing-masing 7 kerikil sambil bertakbir.</p>
      <p>Melontar jumrah termasuk <b>wajib haji</b>, meneladani Nabi Ibrahim a.s. dalam menolak godaan setan.</p>`;
  }
  get dalil() { return '"Dan berdzikirlah kepada Allah pada hari-hari yang telah ditentukan (hari-hari tasyrik)..." (QS. Al-Baqarah: 203)'; }
  get mission() { return 'Ini latihan hari tasyrik. Dekati tiap jumrah secara berurutan (Ula → Wustha → Aqabah) dan tekan <b>Lempar</b> (atau E) 7 kali di setiap jumrah sambil bertakbir.'; }
  get completion() { return '<p>Allahu Akbar! Kamu telah melontar ketiga jumrah, masing-masing 7 kerikil.</p><p>Setelah melontar Jumrah Aqabah pada 10 Dzulhijjah, jamaah melakukan <b>tahallul awal</b> (mencukur atau memotong rambut), lalu <b>tawaf ifadhah</b> dan <b>sa\'i</b>.</p>'; }
  objective() {
    const n = JumrahZone.N[this.cur];
    const near = flatDist(this.pp, this.pos[this.cur]) <= 7;
    return `Lontar <b>${n}</b>: ${this.count}/7 kerikil &nbsp; (${this.cur + 1}/3)<br>` +
      (near ? '<button class="btn sm" data-zact="1" style="margin-top:6px">🪨 Lempar (E)</button>' : '<small>Mendekatlah ke jumrah (lingkaran emas).</small>');
  }
  buildStatic() {
    this.pos = [this.L(-8, -2), this.L(0, 4), this.L(8, 10)];
    this.pos.forEach((p, i) => {
      disc(p.x, 0.07, p.z, 2.6, 0xbdb5a5);
      const t = mk(G.box, 0x8a8275, p.x, 2.5, p.z, 1.3, 5, 1.3, { ry: this.ang });
      colCircle(p.x, p.z, 1.1);
      label(t, JumrahZone.N[i], { y: 3.3, max: 55, cls: 'gold' });
    });
    const lb = new THREE.Object3D(); lb.position.copy(this.L(0, -12)); scene.add(lb);
    label(lb, 'Mina', { y: 3, max: 50 });
  }
  onBegin() { this.cur = 0; this.count = 0; this.cd = 0; this.proj = []; setIhram(true); setSun(60, 1); this.setMk(this.pos[0], 3.6); }
  act() {
    if (this.cd > 0 || this.cur >= 3) return;
    const P = this.pos[this.cur];
    if (flatDist(this.pp, P) > 7) { toast(`Mendekatlah ke ${JumrahZone.N[this.cur]} dulu.`, C_WARN); return; }
    this.cd = 0.35;
    const m = mk(G.sph, 0xd6d0c4, this.pp.x, 1.6, this.pp.z, 0.25, 0.25, 0.25, { parent: this.dyn, cast: false });
    this.proj.push({ m, t: 0, a: this.pp.clone().setY(1.6), b: P.clone().setY(1.2) });
    beep(400, 0.06, 'triangle', 0.04);
  }
  tick(dt) {
    this.cd -= dt;
    for (let i = this.proj.length - 1; i >= 0; i--) {
      const q = this.proj[i];
      q.t += dt / 0.5;
      const k = Math.min(1, q.t);
      q.m.position.lerpVectors(q.a, q.b, k);
      q.m.position.y += Math.sin(k * Math.PI) * 2.2;
      if (k >= 1) {
        this.dyn.remove(q.m); this.proj.splice(i, 1);
        this.count++;
        burst(q.b.clone().setY(0), 0xd6d0c4, 8);
        toast(`Allahu Akbar! (${this.count}/7)`);
        if (this.count >= 7) {
          this.cur++; this.count = 0;
          if (this.cur >= 3) { this.finish(); return; }
          this.setMk(this.pos[this.cur], 3.6);
          toast(`${JumrahZone.N[this.cur - 1]} selesai. Lanjut ke <b>${JumrahZone.N[this.cur]}</b>.`);
        }
      }
    }
  }
  target() { return this.pos[this.cur]; }
}

class TawafIfadhahZone extends ManasikZone {
  get intro() {
    return `<p><b>Tawaf ifadhah</b> adalah mengelilingi Ka'bah <b>7 putaran</b> setelah wukuf di Arafah. Tawaf ifadhah termasuk <b>rukun haji</b>: hajinya tidak sah tanpa tawaf ini.</p>
      <p>Tawaf dimulai dari sudut <b>Hajar Aswad</b>, berjalan berlawanan arah jarum jam dengan Ka'bah di sebelah kiri. Sebelum pulang ke tanah air, jamaah melakukan <b>tawaf wada'</b> (tawaf perpisahan).</p>`;
  }
  get dalil() { return '"...dan hendaklah mereka melakukan tawaf sekeliling rumah yang tua itu (Baitullah)." (QS. Al-Hajj: 29)'; }
  get mission() { return 'Pergilah ke garis awal sejajar sudut Hajar Aswad, lalu kelilingi Ka\'bah <b>7 putaran berlawanan arah jarum jam</b>.'; }
  get completion() { return '<p>Alhamdulillah, tawaf ifadhah 7 putaran selesai!</p><p>Setelah tawaf, disunnahkan shalat dua rakaat di belakang Maqam Ibrahim bila memungkinkan, lalu melaksanakan <b>sa\'i</b>.</p>'; }
  objective() {
    if (this.phase === 0) return 'Pergilah ke <b>garis awal tawaf</b> (lingkaran emas, sejajar sudut Hajar Aswad).';
    const laps = clamp(Math.floor(this.accum / 360), 0, 7);
    const pct = clamp(Math.round((((Math.max(0, this.accum) % 360) + 360) % 360) / 3.6), 0, 100);
    return `<b>Tawaf</b>: putaran <b>${laps}</b> / 7 (putaran berjalan ${pct}%)<br><small>Berlawanan arah jarum jam — Ka'bah di sebelah kirimu.</small>`;
  }
  buildStatic() {
    const a = this.ang, c = this.center;
    this.cornerDir = this.right.clone().sub(this.outward).normalize();
    disc(c.x, 0.06, c.z, 13.5, 0xffffff);
    const kb = mk(G.box, 0x0f0f12, c.x, 3.5, c.z, 6, 7, 6, { ry: a });
    colBox(c.x, c.z, 6, 6, a);
    mk(G.box, GOLD, c.x, 5.3, c.z, 6.06, 0.7, 6.06, { ry: a });
    const d = this.L(1.1, -3.02);
    mk(G.box, GOLD, d.x, 2.6, d.z, 1.3, 2.4, 0.08, { ry: a });
    label(kb, "Ka'bah (Baitullah)", { y: 5, max: 70, cls: 'gold big' });
    const ln = c.clone().addScaledVector(this.cornerDir, 8.9);
    mk(G.box, 0x80522e, ln.x, 0.09, ln.z, 0.35, 0.03, 9.2, { ry: Math.atan2(this.cornerDir.x, this.cornerDir.z), flat: true });
    this.start = c.clone().addScaledVector(this.cornerDir, 7.5);
  }
  onBegin() { this.phase = 0; this.accum = 0; this.lastLaps = 0; this.hintCd = 0; setIhram(true); this.setMk(this.start, 1.8); }
  tick(dt) {
    this.hintCd -= dt;
    const d = flatDist(this.pp, this.center), ang = Math.atan2(this.pp.z - this.center.z, this.pp.x - this.center.x) / DEG;
    if (this.phase === 0) {
      if (flatDist(this.pp, this.start) < 2.2) { this.phase = 1; this.prevAng = ang; this.setMk(null); toast("Bismillahi Allahu Akbar! Mulailah tawaf — Ka'bah di sebelah kirimu."); }
      return;
    }
    if (d > 3.8 && d < 14.5) {
      this.accum -= deltaAngle(this.prevAng, ang);
      if (this.accum < -40 && this.hintCd <= 0) { this.hintCd = 4; toast("Arah tawaf berlawanan jarum jam: putar balik, Ka'bah harus di sebelah kirimu.", C_WARN); }
      this.accum = Math.max(this.accum, -90);
    }
    this.prevAng = ang;
    const laps = Math.floor(this.accum / 360);
    if (laps > this.lastLaps) { this.lastLaps = laps; if (laps < 7) toast(`Putaran ke-${laps} selesai. Allahu Akbar!`); }
    if (laps >= 7) this.finish();
  }
  target() { return this.phase === 0 ? this.start : null; }
}

class SaiTahallulZone extends ManasikZone {
  get intro() {
    return `<p><b>Sa'i</b> adalah berjalan antara bukit <b>Shafa</b> dan <b>Marwah</b> sebanyak <b>7 kali</b>, dimulai dari Shafa dan berakhir di Marwah. Sa'i termasuk rukun haji dan umrah.</p>
      <p>Setelah sa'i, jamaah melakukan <b>tahallul</b>: mencukur atau memotong sebagian rambut. Dengan tahallul, larangan-larangan ihram menjadi halal kembali.</p>
      <p><b>Umrah</b> terdiri dari: ihram, tawaf, sa'i, dan tahallul (dilakukan secara tertib).</p>`;
  }
  get dalil() { return '"Sesungguhnya Shafa dan Marwah merupakan sebagian syiar (agama) Allah..." (QS. Al-Baqarah: 158)'; }
  get mission() { return 'Mulai dari <b>Bukit Shafa</b>, berjalanlah ke Marwah dan sebaliknya hingga <b>7 kali</b> (berakhir di Marwah). Lalu pergilah ke <b>tempat tahallul</b> untuk memotong rambut.'; }
  get completion() { return '<p>Alhamdulillah, sa\'i 7 kali dan tahallul telah selesai. Kamu sudah melepas pakaian ihram.</p><p>Semoga Allah menerima ibadah kita dan menjadikannya haji yang <b>mabrur</b>: "Tidak ada balasan bagi haji mabrur kecuali surga." (HR. Bukhari dan Muslim)</p>'; }
  objective() {
    if (this.phase === 0) return "<b>Sa'i</b>: pergilah ke <b>Bukit Shafa</b> untuk memulai.";
    if (this.phase === 1) return `<b>Sa'i</b>: perjalanan ke-<b>${this.trips + 1}</b> / 7 menuju <b>${this.trips % 2 === 0 ? 'Marwah' : 'Shafa'}</b>`;
    return '<b>Tahallul</b>: pergilah ke tempat tahallul untuk memotong rambut.';
  }
  buildStatic() {
    const a = this.ang;
    const ms = this.L(0, 2);
    mk(G.box, MARBLE, ms.x, 0.05, ms.z, 30, 0.03, 6, { ry: a, flat: true });
    for (const [x, n] of [[-16, 'Bukit Shafa'], [16, 'Bukit Marwah']]) {
      const h = this.L(x, 2);
      const hill = mk(G.sph, 0x8c8070, h.x, -1, h.z, 5, 5, 5);
      colCircle(h.x, h.z, 2.3);
      label(hill, n, { y: 4.4, max: 60 });
    }
    this.shafa = this.L(-12.5, 2); this.marwah = this.L(12.5, 2); this.barber = this.L(0, -9);
    const st = mk(G.box, 0xc9a227, this.barber.x, 1, this.barber.z, 3, 2, 2, { ry: a });
    colBox(this.barber.x, this.barber.z, 3, 2, a);
    label(st, 'Tempat Tahallul', { y: 1.8, max: 45 });
    this.barberSpot = this.L(0, -6.8);
  }
  onBegin() { this.phase = 0; this.trips = 0; setIhram(true); this.setMk(this.shafa, 2.2); }
  tick() {
    const pp = this.pp;
    if (this.phase === 0) {
      if (flatDist(pp, this.shafa) < 3) { this.phase = 1; this.setMk(this.marwah, 2.2); toast('Kamu di Bukit Shafa. Berjalanlah menuju Marwah (1 dari 7).'); }
    } else if (this.phase === 1) {
      const tg = this.trips % 2 === 0 ? this.marwah : this.shafa;
      if (flatDist(pp, tg) < 3) {
        this.trips++;
        if (this.trips >= 7) { this.phase = 2; this.setMk(this.barberSpot, 1.6); toast("Sa'i 7 kali selesai di Marwah! Sekarang pergilah ke tempat tahallul."); }
        else { const toM = this.trips % 2 === 0; this.setMk(toM ? this.marwah : this.shafa, 2.2); toast(`Perjalanan ke-${this.trips} selesai. Lanjut ke ${toM ? 'Marwah' : 'Shafa'}.`); }
      }
    } else if (flatDist(pp, this.barberSpot) < 1.8) {
      setIhram(false);
      toast('Tahallul: rambut dipotong, ihram selesai. Alhamdulillah!');
      this.finish();
    }
  }
  target() { return this.mkP; }
}

const QUIZ_MANASIK = [
  [
    Q('Miqat adalah...', 1, 'Miqat adalah batas tempat (dan waktu) untuk memulai ihram haji atau umrah.', 'Nama masjid di Madinah', 'Batas tempat untuk memulai ihram', 'Hari terakhir haji', 'Nama kain ihram'),
    Q('Talbiyah dimulai dengan lafaz...', 0, 'Talbiyah: "Labbaik Allahumma labbaik..." (HR. Bukhari dan Muslim).', 'Labbaik Allahumma labbaik', 'Subhanallah walhamdulillah', 'Allahumma shalli ala Muhammad', "Rabbana atina fid-dunya hasanah"),
    Q('Pakaian ihram bagi laki-laki adalah...', 2, 'Laki-laki memakai dua helai kain putih tanpa jahitan.', 'Baju koko dan peci', 'Jubah berwarna', 'Dua helai kain putih tanpa jahitan', 'Pakaian sehari-hari'),
    Q('Yang BOLEH dilakukan saat berihram adalah...', 3, 'Saat ihram dilarang memakai wangi-wangian, memotong kuku/rambut, dan berburu. Membaca talbiyah justru dianjurkan.', 'Memakai wangi-wangian', 'Memotong kuku', 'Berburu binatang', 'Membaca talbiyah'),
  ],
  [
    Q('Wukuf di Arafah dilaksanakan pada tanggal...', 1, 'Wukuf dilaksanakan pada 9 Dzulhijjah.', '1 Syawal', '9 Dzulhijjah', '10 Muharram', '27 Rajab'),
    Q('Wukuf termasuk...', 0, 'Wukuf adalah rukun haji; tanpa wukuf hajinya tidak sah.', 'Rukun haji', 'Sunnah haji', 'Kegiatan wisata', 'Wajib umrah'),
    Q('Bukit terkenal di Padang Arafah adalah...', 2, 'Jabal Rahmah berada di Padang Arafah.', 'Bukit Shafa', 'Jabal Nur', 'Jabal Rahmah', 'Bukit Uhud'),
    Q('Selama wukuf, jamaah sebaiknya...', 3, 'Waktu wukuf dimanfaatkan untuk dzikir, istighfar, dan doa.', 'Berbelanja', 'Tidur sepanjang hari', 'Berfoto saja', 'Memperbanyak dzikir dan doa'),
  ],
  [
    Q('Setelah wukuf di Arafah, jamaah bergerak ke...', 0, 'Jamaah bertolak ke Muzdalifah setelah matahari terbenam.', 'Muzdalifah', 'Madinah', 'Jeddah', 'Thaif'),
    Q('Mabit di Muzdalifah dilakukan pada malam tanggal...', 1, 'Mabit di Muzdalifah pada malam 10 Dzulhijjah.', '1 Dzulhijjah', '10 Dzulhijjah', '1 Muharram', '17 Ramadhan'),
    Q('Di Muzdalifah, jamaah biasanya mengumpulkan...', 2, 'Kerikil untuk melontar jumrah biasa dikumpulkan di Muzdalifah.', 'Air zamzam', 'Kurma', 'Kerikil untuk melontar jumrah', 'Kain ihram'),
    Q("Tempat berdzikir di Muzdalifah yang disebut dalam QS. Al-Baqarah: 198 adalah...", 3, "Allah memerintahkan berdzikir di Masy'aril Haram.", 'Masjid Quba', 'Gua Hira', 'Jabal Rahmah', "Masy'aril Haram"),
  ],
  [
    Q('Tiga jumrah yang dilontar pada hari tasyrik adalah...', 0, 'Urutannya: Jumrah Ula, Wustha, lalu Aqabah.', 'Ula, Wustha, Aqabah', 'Shafa, Marwah, Arafah', 'Mina, Muzdalifah, Arafah', 'Quba, Nabawi, Haram'),
    Q('Setiap jumrah dilontar dengan berapa kerikil?', 1, 'Masing-masing jumrah dilontar 7 kerikil sambil bertakbir.', '3', '7', '10', '33'),
    Q('Pada 10 Dzulhijjah, jumrah yang dilontar adalah...', 2, 'Pada hari Nahar (10 Dzulhijjah) hanya Jumrah Aqabah yang dilontar.', 'Jumrah Ula', 'Jumrah Wustha', 'Jumrah Aqabah', 'Ketiganya'),
    Q('Hari-hari tasyrik adalah tanggal...', 3, 'Hari tasyrik: 11, 12, dan 13 Dzulhijjah.', '1–3 Syawal', '7–9 Dzulhijjah', '15–17 Ramadhan', '11–13 Dzulhijjah'),
  ],
  [
    Q('Tawaf ifadhah termasuk...', 0, 'Tawaf ifadhah adalah rukun haji.', 'Rukun haji', 'Sunnah haji', 'Kegiatan pilihan', 'Wajib umrah'),
    Q('Tawaf dimulai dari sudut...', 1, 'Tawaf dimulai dan diakhiri sejajar sudut Hajar Aswad.', 'Rukun Yamani', 'Hajar Aswad', 'Pintu Ka\'bah', 'Hijir Ismail'),
    Q('Berapa putaran tawaf?', 2, 'Tawaf dilakukan 7 putaran.', '3', '5', '7', '9'),
    Q('Tawaf yang dilakukan sebelum meninggalkan Makkah disebut...', 3, "Tawaf wada' adalah tawaf perpisahan.", 'Tawaf qudum', 'Tawaf ifadhah', 'Tawaf sunnah', "Tawaf wada'"),
  ],
  [
    Q("Sa'i dimulai dari... dan berakhir di...", 0, "Sa'i dimulai di Shafa dan berakhir di Marwah (7 kali).", 'Shafa, Marwah', 'Marwah, Shafa', "Ka'bah, Shafa", 'Arafah, Mina'),
    Q('Tahallul dilakukan dengan...', 1, 'Tahallul: mencukur atau memotong sebagian rambut.', 'Mandi besar', 'Mencukur atau memotong rambut', 'Memakai wangi-wangian', 'Membaca talbiyah'),
    Q('Yang TIDAK termasuk rukun umrah adalah...', 2, 'Rukun umrah: ihram, tawaf, sa\'i, tahallul, dan tertib. Wukuf di Arafah hanya ada dalam haji.', 'Ihram', 'Tawaf', 'Wukuf di Arafah', "Sa'i"),
    Q('Balasan bagi haji mabrur adalah...', 3, '"Tidak ada balasan bagi haji mabrur kecuali surga." (HR. Bukhari dan Muslim)', 'Harta yang banyak', 'Gelar haji', 'Oleh-oleh', 'Surga'),
  ],
];

// ================================================================== MODE GAME
const MODES = {
  islam: {
    key: 'ri', slug: 'rukun-islam', unit: 'Rukun', title: 'Petualangan Rukun Islam', short: 'Rukun Islam', prefix: '', other: 'iman',
    sub: 'Game 3D edukasi · 5 gerbang · 5 misi · 5 kuis', countWord: 'lima', allPillars: 'kelima tiangnya',
    pav: 'PAVILIUN RUKUN ISLAM', pavName: 'Paviliun Rukun Islam', dome: 0x339e73,
    titles: ['Syahadat', 'Shalat', 'Zakat', 'Puasa', 'Haji'],
    colors: [0x26b36b, 0x4099f2, 0xf2b333, 0x9e66e6, 0xebe6d1],
    makers: () => [SyahadatZone, ShalatZone, ZakatZone, PuasaZone, HajiZone],
    quiz: QUIZ,
    hadith: '"Islam dibangun di atas lima perkara: bersaksi bahwa tiada Tuhan selain Allah dan Muhammad adalah utusan Allah, mendirikan shalat, menunaikan zakat, berhaji, dan berpuasa Ramadhan."<br><small>(HR. Bukhari no. 8 dan Muslim no. 16, dari Ibnu Umar r.a.)</small>',
    finishLine: 'misi kelima Rukun Islam', list: 'Syahadat · Shalat · Zakat · Puasa · Haji',
    doa: 'Ilmu menjadi berkah bila diamalkan. Semoga Allah memudahkan kita menjalankan kelima rukun Islam.',
    blurb: 'Syahadat, Shalat, Zakat, Puasa, Haji',
  },
  iman: {
    key: 'rm', slug: 'rukun-iman', unit: 'Rukun', title: 'Petualangan Rukun Iman', short: 'Rukun Iman', prefix: 'Iman kepada ', other: 'islam',
    sub: 'Game 3D edukasi · 6 gerbang · 6 misi · 6 kuis', countWord: 'enam', allPillars: 'keenam tiangnya',
    pav: 'PAVILIUN RUKUN IMAN', pavName: 'Paviliun Rukun Iman', dome: 0x3567b8,
    titles: ['Allah', 'Malaikat', 'Kitab-kitab', 'Rasul-rasul', 'Hari Akhir', 'Qada & Qadar'],
    colors: [0x27ae60, 0xcfe3ff, 0xc8843a, 0x2e9e8f, 0x7b68ee, 0x3fb8c9],
    makers: () => [AllahZone, MalaikatZone, KitabZone, RasulZone, HariAkhirZone, QadarZone],
    quiz: QUIZ_IMAN,
    hadith: '"Iman adalah engkau beriman kepada Allah, malaikat-malaikat-Nya, kitab-kitab-Nya, rasul-rasul-Nya, hari akhir, dan engkau beriman kepada takdir yang baik maupun yang buruk."<br><small>(HR. Muslim no. 8, dari Umar bin Khattab r.a.)</small>',
    finishLine: 'misi keenam Rukun Iman', list: 'Allah · Malaikat · Kitab · Rasul · Hari Akhir · Qada & Qadar',
    doa: 'Semoga Allah meneguhkan iman kita dan memudahkan kita mengamalkannya.',
    blurb: 'Allah, Malaikat, Kitab, Rasul, Hari Akhir, Qada & Qadar',
  },
  manasik: {
    key: 'mh', slug: 'manasik-haji', unit: 'Tahap', title: 'Manasik Haji & Umrah', short: 'Manasik Haji', prefix: '', other: 'islam',
    sub: 'Latihan manasik 3D · 6 tahap · 6 kuis', countWord: 'enam', allPillars: 'keenam tiangnya',
    pav: 'PAVILIUN MANASIK', pavName: 'Paviliun Manasik', dome: 0xc9a227,
    titles: ['Ihram & Miqat', 'Wukuf di Arafah', 'Mabit di Muzdalifah', 'Melontar Jumrah', 'Tawaf Ifadhah', "Sa'i & Tahallul"],
    colors: [0xf4f4f4, 0xd9b26a, 0x5b6fb5, 0xa0522d, 0x8c8c8c, 0x3fb8c9],
    makers: () => [IhramZone, WukufZone, MuzdalifahZone, JumrahZone, TawafIfadhahZone, SaiTahallulZone],
    quiz: QUIZ_MANASIK,
    hadith: '"Dan sempurnakanlah ibadah haji dan umrah karena Allah." (QS. Al-Baqarah: 196)<br><small>Latihan ini mengikuti urutan umum ibadah haji. Umrah terdiri dari ihram, tawaf, sa\'i, dan tahallul.</small>',
    finishLine: 'latihan manasik haji', list: "Ihram · Wukuf · Muzdalifah · Jumrah · Tawaf · Sa'i & Tahallul",
    doa: 'Semoga Allah memanggil kita ke Baitullah dan menjadikan haji kita mabrur.',
    blurb: "Ihram, wukuf, mabit, jumrah, tawaf, sa'i, tahallul",
  },
};

function progressOf(k) {
  const m = MODES[k], d = store.get(m.key + '_done', []);
  return [d.filter(Boolean).length, m.titles.length];
}
function showChooser() {
  state = S.TITLE;
  const card = (k, icon) => {
    const m = MODES[k], [p, n] = progressOf(k);
    return `<button class="btn mode" data-act="choose" data-arg="${k}">
      <span class="mi">${icon}</span><span class="mt">${m.short}</span>
      <span class="md">${n} rukun: ${m.blurb}</span>
      <span class="mp">${p ? `Progres: ${p}/${n} selesai` : 'Belum dimainkan'}</span></button>`;
  };
  openPanel(`
    <div class="sub">Game 3D edukasi Islami</div>
    <h1>Mau main game apa?</h1>
    <p class="center">Pilih petualangan yang ingin kamu mainkan. Kamu bisa berganti kapan saja.</p>
    <div class="modes">${card('islam', '🕌')}${card('iman', '✨')}</div>
    <p class="center" style="font-size:13px;color:var(--muted)">Main langsung di browser, di komputer maupun HP.</p>`);
}
actions.choose = (k) => {
  if (!MODES[k]) return;
  history.replaceState(null, '', '#' + k);
  closePanel();
  boot(k);
};
actions.switchMode = () => { location.href = './'; };

function boot(k) {
  MODE = MODES[k];
  TITLES = MODE.titles; ZCOL = MODE.colors; N = TITLES.length;
  done = store.get(MODE.key + '_done', []);
  if (!Array.isArray(done) || done.length !== N) done = Array(N).fill(false);
  window.__RI.done = done;
  document.title = MODE.title;
  $('#progName').textContent = MODE.short;
  buildWorld();
  occluders = [];
  scene.traverse((o) => { if (o.isMesh && o.castShadow && o.scale.y >= 1.5 && !attachedTo(o, player)) occluders.push(o); });
  refreshVisuals();
  showTitle();
}
function attachedTo(o, root) { while (o) { if (o === root) return true; o = o.parent; } return false; }

buildPlayer();
buildGuide();
applyFs();
applyQuality(SET.quality === 'low' ? 0 : SET.quality === 'high' ? 2 : defaultQ());
resetSun();
$('#loading').remove();
requestAnimationFrame(frame);
const startKey = location.hash.replace('#', '');
window.__RI = { VERSION, get state() { return state; }, zones, player, done, cam, tryEnter, actions, get activeZone() { return activeZone; }, get mode() { return MODE && MODE.key; }, setIhram, mp: MP };
if (MODES[startKey]) boot(startKey); else location.replace('./');
// Ganti mode lewat tautan (#islam / #iman) saat halaman sudah terbuka → muat ulang dengan mode baru
addEventListener('hashchange', () => { const k = location.hash.replace('#', ''); if (!MODE || k !== Object.keys(MODES).find((m) => MODES[m] === MODE)) location.reload(); });

console.log('Petualangan Rukun Islam & Iman', VERSION);
