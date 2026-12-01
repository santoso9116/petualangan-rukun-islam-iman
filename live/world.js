// Dunia bersama (multiplayer ringan) untuk game 3D: pemain melihat pemain lain berjalan & menjalankan misi.
// Hanya posisi, arah, karakter, dan nama pendek yang dibagikan. Tidak ada chat atau interaksi antarpemain.
// Transport: JSON POST (posisi, ±4x per detik) + Server-Sent Events (cuplikan, 5x per detik).
'use strict';
const crypto = require('crypto');

const MODES = new Set(['islam', 'iman', 'manasik']);
const SHARD_CAP = +process.env.WORLD_SHARD_CAP || 30;
const MAX_TOTAL = +process.env.WORLD_MAX || 600;
const TICK_MS = 200;
const FULL_EVERY = 15; // daftar lengkap tiap 3 detik, di antaranya hanya yang berubah
const TIMEOUT_MS = 20000;

const rnd = (n) => crypto.randomBytes(n).toString('hex');
const safeEq = (a, b) => typeof a === 'string' && typeof b === 'string' && a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
const num = (v, lo, hi, d = 0) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };

// Saring nama: hanya huruf/angka/spasi pendek, kata kasar umum diganti.
const BAD = ['anjing', 'anjg', 'bangsat', 'babi', 'kontol', 'memek', 'ngentot', 'tolol', 'goblok', 'bego', 'kampret', 'jancok', 'jancuk', 'asu', 'tai', 'fuck', 'shit', 'bitch', 'porn', 'sex', 'kafir'];
function cleanName(s) {
  let n = String(s == null ? '' : s).normalize('NFKC').replace(/[^\p{L}\p{N} .'-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14);
  const flat = n.toLowerCase().replace(/[^a-z]/g, '').replace(/0/g, 'o');
  if (!n || BAD.some((w) => flat.includes(w))) n = '';
  return n;
}

const shards = new Map(); // key -> { key, mode, players: Map, seq, tick }
const all = new Map(); // id -> player
let nextShard = 1;

function pickShard(mode) {
  let best = null;
  for (const s of shards.values()) if (s.mode === mode && s.players.size < SHARD_CAP && (!best || s.players.size > best.players.size)) best = s;
  if (!best) {
    best = { key: mode + ':' + nextShard++, mode, players: new Map(), tick: 0, streams: new Set(), gone: [] };
    shards.set(best.key, best);
  }
  return best;
}

function pub(p) { // bentuk ringkas yang dikirim ke pemain lain
  return [p.id, p.name, p.look, Math.round(p.x * 10) / 10, Math.round(p.z * 10) / 10, Math.round(p.r * 100) / 100, Math.round(p.v * 10) / 10, p.zn, p.e];
}

function remove(p) {
  all.delete(p.id);
  const s = shards.get(p.shard);
  if (!s) return;
  s.players.delete(p.id);
  s.gone.push(p.id);
  for (const r of p.streams) try { r.end(); } catch (e) { /* */ }
  if (!s.players.size && !s.streams.size) shards.delete(s.key);
}

function send(res, obj) { try { res.write('data: ' + JSON.stringify(obj) + '\n\n'); } catch (e) { /* */ } }

// Satu jam (timer) untuk semua shard.
setInterval(() => {
  const now = Date.now();
  for (const p of all.values()) if (now - p.seen > TIMEOUT_MS) remove(p);
  for (const s of shards.values()) {
    s.tick++;
    const full = s.tick % FULL_EVERY === 0;
    const list = [];
    for (const p of s.players.values()) if (full || p.dirty) { list.push(pub(p)); p.dirty = false; }
    if (!list.length && !s.gone.length && !full) continue;
    const msg = { t: now, n: s.players.size, full, p: list, g: s.gone };
    s.gone = [];
    for (const p of s.players.values()) for (const r of p.streams) send(r, msg);
  }
}, TICK_MS).unref();

// Mengembalikan true bila permintaan sudah ditangani.
async function handle(req, res, parts, url, ip, h) {
  if (parts[0] !== 'world') return false;
  const act = parts[1];

  if (req.method === 'GET' && act === 'stats') {
    const by = {};
    for (const s of shards.values()) by[s.mode] = (by[s.mode] || 0) + s.players.size;
    h.json(res, 200, { online: all.size, modes: by });
    return true;
  }

  if (req.method === 'POST' && act === 'join') {
    // Banyak murid bisa berbagi satu IP sekolah, jadi batasnya longgar.
    if (h.limited(ip, 'wjoin', 120, 60 * 1000)) return h.json(res, 429, { error: 'Terlalu banyak percobaan.' }), true;
    if (all.size >= MAX_TOTAL) return h.json(res, 503, { error: 'Dunia bersama sedang penuh.' }), true;
    const b = await h.readBody(req);
    const mode = String(b.mode || '');
    if (!MODES.has(mode)) return h.json(res, 400, { error: 'Mode tidak dikenal.' }), true;
    const s = pickShard(mode);
    const look = (b.kind === 'girl' ? 'g' : 'b') + (b.style === 'smooth' ? 's' : 'k');
    const p = {
      id: rnd(5), token: rnd(18), shard: s.key, name: cleanName(b.name), look,
      x: num(b.x, -200, 200), z: num(b.z, -200, 200), r: num(b.r, -10, 10), v: 0, zn: -1, e: 0,
      seen: Date.now(), lastPos: 0, dirty: true, streams: new Set(),
    };
    s.players.set(p.id, p); all.set(p.id, p);
    h.json(res, 200, { id: p.id, token: p.token, shard: s.key, name: p.name, tick: TICK_MS });
    return true;
  }

  const p = all.get(String((req.method === 'GET' ? url.searchParams.get('id') : null) || '')) || null;

  if (req.method === 'GET' && act === 'stream') {
    if (!p || !safeEq(url.searchParams.get('token') || '', p.token)) return h.json(res, 403, { error: 'Sesi tidak valid.' }), true;
    if (p.streams.size >= 2) for (const r of p.streams) try { r.end(); } catch (e) { /* */ }
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    res.write('retry: 3000\n\n');
    p.streams.add(res); p.seen = Date.now();
    const s = shards.get(p.shard);
    send(res, { t: Date.now(), n: s ? s.players.size : 1, full: true, p: s ? [...s.players.values()].map(pub) : [], g: [] });
    const hb = setInterval(() => { try { res.write(': ping\n\n'); } catch (e) { /* */ } }, 15000);
    req.on('close', () => { clearInterval(hb); p.streams.delete(res); });
    return true;
  }

  if (req.method === 'POST' && (act === 'pos' || act === 'leave')) {
    const b = await h.readBody(req);
    const q = all.get(String(b.id || ''));
    if (!q || !safeEq(String(b.token || ''), q.token)) return h.json(res, 403, { error: 'Sesi tidak valid.' }), true;
    if (act === 'leave') { remove(q); h.json(res, 200, { ok: true }); return true; }
    const now = Date.now();
    q.seen = now;
    if (now - q.lastPos >= 120) { // abaikan kiriman yang terlalu rapat
      q.lastPos = now;
      q.x = num(b.x, -200, 200, q.x); q.z = num(b.z, -200, 200, q.z); q.r = num(b.r, -10, 10, q.r);
      q.v = num(b.v, 0, 15); q.zn = Math.round(num(b.zn, -1, 20, -1)); q.e = Math.round(num(b.e, 0, 1e6));
      const look = typeof b.look === 'string' && /^[bg][sk]i?$/.test(b.look) ? b.look : q.look;
      q.look = look;
      q.dirty = true;
    }
    res.writeHead(204, { 'Cache-Control': 'no-store' }); res.end();
    return true;
  }

  h.json(res, 404, { error: 'not found' });
  return true;
}

module.exports = { handle, stats: () => ({ online: all.size, shards: shards.size }) };
