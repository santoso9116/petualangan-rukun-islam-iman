// Utilitas bersama: penyimpanan, suara, narasi (TTS), getar, toast, confetti, sertifikat, bar atas.
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* mode privat */ } },
};

// ---- pengaturan bersama (dipakai juga oleh game 3D)
const DEF = { sound: true, tts: false, fs: 1, kids: false, quality: 'auto' };
export const settings = Object.assign({}, DEF, store.get('rk_settings', {}));
export function saveSettings() { store.set('rk_settings', settings); applyFontScale(); }
export function applyFontScale() { document.documentElement.style.setProperty('--fs', String(settings.fs || 1)); }
applyFontScale();

// ---- suara sintetis kecil (tanpa file audio)
let actx = null;
export function beep(f = 660, d = 0.12, type = 'sine', v = 0.06) {
  if (!settings.sound) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(v, actx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + d);
    o.connect(g); g.connect(actx.destination); o.start(); o.stop(actx.currentTime + d);
  } catch (e) { /* tanpa suara */ }
}
export const vibrate = (p) => { try { if (settings.sound && navigator.vibrate) navigator.vibrate(p); } catch (e) { /* */ } };
export const sfx = {
  good() { beep(660); setTimeout(() => beep(880), 90); vibrate(25); },
  bad() { beep(190, 0.22, 'square', 0.035); vibrate([40, 40, 40]); },
  tap() { beep(520, 0.05, 'triangle', 0.04); },
  win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, 0.2), i * 120)); vibrate([30, 60, 30, 60, 80]); },
};

// ---- narasi (Web Speech API, bahasa Indonesia). Teks Arab (.ar) dilewati.
export const ttsAvailable = 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
let idVoice = null;
function pickVoice() {
  if (!ttsAvailable) return null;
  const vs = speechSynthesis.getVoices();
  idVoice = vs.find((v) => /^id(-|_)?/i.test(v.lang)) || vs.find((v) => /indones/i.test(v.name)) || null;
  return idVoice;
}
if (ttsAvailable) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
export function htmlToSpeech(html) {
  const d = document.createElement('div');
  d.innerHTML = html;
  d.querySelectorAll('.ar, .no-tts, button').forEach((n) => n.remove());
  return d.textContent.replace(/\s+/g, ' ').replace(/saw\./g, 'shallallahu alaihi wasallam').replace(/ﷺ/g, ' shallallahu alaihi wasallam').replace(/r\.a\./g, 'radhiyallahu anhu').replace(/a\.s\./g, 'alaihissalam')
    .replace(/QS\./g, 'Surah').replace(/HR\./g, 'hadis riwayat').trim();
}
export function speak(htmlOrText) {
  if (!ttsAvailable) return false;
  stopSpeak();
  const u = new SpeechSynthesisUtterance(htmlToSpeech(htmlOrText));
  u.lang = 'id-ID'; u.rate = 0.95;
  if (idVoice || pickVoice()) u.voice = idVoice;
  speechSynthesis.speak(u);
  return true;
}
export function stopSpeak() { if (ttsAvailable) speechSynthesis.cancel(); }
/** Tombol 🔊 yang membacakan isi elemen target. */
export function ttsButton(getHtml) {
  if (!ttsAvailable) return '';
  const id = 'tts' + Math.random().toString(36).slice(2, 8);
  setTimeout(() => { const b = document.getElementById(id); if (b) b.onclick = (e) => { e.stopPropagation(); speak(getHtml()); }; });
  return `<button class="iconbtn tts" id="${id}" title="Bacakan">🔊 Bacakan</button>`;
}

// ---- toast
let tt = 0;
export function toast(html, cls = 'good', silent = false) {
  let t = $('#toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.appendChild(t); }
  t.innerHTML = html; t.className = 'show ' + cls;
  clearTimeout(tt); tt = setTimeout(() => { t.className = ''; }, 2400 + String(html).length * 30);
  if (!silent) { if (cls === 'good') sfx.good(); else if (cls === 'bad') sfx.bad(); }
}

// ---- confetti
export function confetti(n = 90) {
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

// ---- sertifikat PNG
export function certificate({ title, name, line1, line2, score, file }) {
  const cv = document.createElement('canvas'); cv.width = 1600; cv.height = 1000;
  const g = cv.getContext('2d');
  g.fillStyle = '#0f3d2e'; g.fillRect(0, 0, 1600, 1000);
  g.strokeStyle = '#ffcc47'; g.lineWidth = 10; g.strokeRect(40, 40, 1520, 920); g.lineWidth = 3; g.strokeRect(62, 62, 1476, 876);
  g.textAlign = 'center';
  const t = (s, y, size, color = '#fff', w = '600') => { g.font = `${w} ${size}px system-ui, sans-serif`; g.fillStyle = color; g.fillText(s, 800, y, 1400); };
  t('SERTIFIKAT', 190, 40, '#bfe8d6', '700');
  t(title, 290, 78, '#ffcc47', '800');
  t('Diberikan kepada', 400, 36);
  t(name || 'Sahabat Muslim', 500, 76, '#ffcc47', '800');
  if (line1) t(line1, 600, 34);
  if (line2) t(line2, 660, 36, '#fff', '700');
  if (score) t(score, 740, 30, '#bfe8d6');
  t(new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) + ' · game.santosoid.com', 870, 26, '#bfe8d6', '500');
  const a = document.createElement('a');
  a.download = (file || 'sertifikat') + '.png'; a.href = cv.toDataURL('image/png'); a.click();
}
export const playerName = () => store.get('ri_name', '') || '';
export const setPlayerName = (n) => store.set('ri_name', String(n || '').trim().slice(0, 24));

// ---- bar atas standar untuk halaman mini game
export function topbar(title) {
  const h = document.createElement('header');
  h.className = 'topbar';
  h.innerHTML = `<a class="back" href="./" aria-label="Kembali ke menu">← Menu</a><span class="title">${esc(title)}</span>
    <button class="iconbtn" id="tbSound" title="Suara">${settings.sound ? '🔔' : '🔕'}</button>
    <button class="iconbtn" id="tbFont" title="Ukuran huruf">A${settings.fs > 1 ? '−' : '+'}</button>`;
  document.body.prepend(h);
  $('#tbSound', h).onclick = () => { settings.sound = !settings.sound; saveSettings(); $('#tbSound', h).textContent = settings.sound ? '🔔' : '🔕'; };
  $('#tbFont', h).onclick = () => { settings.fs = settings.fs > 1 ? 1 : 1.2; saveSettings(); $('#tbFont', h).textContent = 'A' + (settings.fs > 1 ? '−' : '+'); };
  addEventListener('pagehide', stopSpeak);
}
