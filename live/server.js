// Kuis Live — server ruangan kuis waktu-nyata untuk majelis & kelas.
// Tanpa dependensi (Node >= 18). Transport: Server-Sent Events (GET) + JSON POST,
// sehingga bisa berjalan di belakang reverse proxy HTTP biasa tanpa dukungan WebSocket.
// Semua data hanya di memori; ruangan otomatis dihapus setelah tidak aktif.
'use strict';
const http = require('http');
const crypto = require('crypto');
const world = require('./world');

const PORT = +process.env.PORT || 3000;
const PREFIX = '/api/live';
const MAX_ROOMS = +process.env.MAX_ROOMS || 200;
const MAX_PLAYERS = +process.env.MAX_PLAYERS || 200;
const ROOM_IDLE_MS = 45 * 60 * 1000;
const ROOM_MAX_MS = 4 * 60 * 60 * 1000;
const MAX_BODY = 64 * 1024;

const rooms = new Map();
const rnd = (n) => crypto.randomBytes(n).toString('hex');
const safeEq = (a, b) => typeof a === 'string' && typeof b === 'string' && a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
const clean = (s, max) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, max);

// ---- pembatas laju sederhana per IP
const buckets = new Map();
function limited(ip, key, max, windowMs) {
  const k = ip + '|' + key, now = Date.now();
  let b = buckets.get(k);
  if (!b || now - b.t > windowMs) b = { t: now, n: 0 };
  b.n++; buckets.set(k, b);
  return b.n > max;
}
// IP asli peserta: ambil entri X-Forwarded-For yang ditambahkan proxy tepercaya (bukan entri paling kiri yang bisa dipalsukan).
// TRUSTED_HOPS = jumlah reverse proxy di depan server ini (mis. proxy publik + nginx container = 2).
const HOPS = Math.max(1, +process.env.TRUSTED_HOPS || 1);
function clientIp(req) {
  const xf = String(req.headers['x-forwarded-for'] || '').split(',').map((x) => x.trim()).filter(Boolean);
  return xf[xf.length - HOPS] || xf[0] || req.socket.remoteAddress || '?';
}

function newCode() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let t = 0; t < 50; t++) {
    let c = '';
    for (let i = 0; i < 5; i++) c += A[crypto.randomInt(A.length)];
    if (!rooms.has(c)) return c;
  }
  return null;
}

function validQuestions(list) {
  if (!Array.isArray(list) || list.length < 1 || list.length > 50) return null;
  const out = [];
  for (const q of list) {
    const text = clean(q && q.q, 300);
    const opts = Array.isArray(q && q.o) ? q.o.map((o) => clean(o, 160)).filter(Boolean) : [];
    const a = Number(q && q.a);
    if (!text || opts.length < 2 || opts.length > 4 || !Number.isInteger(a) || a < 0 || a >= opts.length) return null;
    out.push({ q: text, o: opts, a, e: clean(q.e, 300) });
  }
  return out;
}

// ---- tampilan status untuk host & pemain
function leaderboard(room, n = 10) {
  return [...room.players.values()].sort((x, y) => y.score - x.score || x.joined - y.joined).slice(0, n).map((p) => ({ name: p.name, score: p.score }));
}
function rankOf(room, pid) {
  const sorted = [...room.players.values()].sort((x, y) => y.score - x.score || x.joined - y.joined);
  return sorted.findIndex((p) => p.pid === pid) + 1;
}
function hostView(room) {
  const q = room.qi >= 0 ? room.questions[room.qi] : null;
  const v = {
    role: 'host', code: room.code, title: room.title, phase: room.phase, qi: room.qi, total: room.questions.length,
    players: room.players.size, names: [...room.players.values()].slice(-60).map((p) => p.name),
    seconds: room.seconds, remaining: room.deadline ? Math.max(0, room.deadline - Date.now()) : 0,
  };
  if (q) {
    v.question = { q: q.q, o: q.o };
    v.answered = room.answers.size;
    if (room.phase !== 'question') { v.correct = q.a; v.explain = q.e; v.counts = q.o.map((_, i) => [...room.answers.values()].filter((a) => a.choice === i).length); }
  }
  if (room.phase === 'reveal' || room.phase === 'final') v.leaderboard = leaderboard(room, room.phase === 'final' ? 10 : 5);
  return v;
}
function playerView(room, p) {
  const q = room.qi >= 0 ? room.questions[room.qi] : null;
  const a = room.answers.get(p.pid);
  const v = {
    role: 'player', code: room.code, title: room.title, phase: room.phase, qi: room.qi, total: room.questions.length,
    name: p.name, score: p.score, players: room.players.size, remaining: room.deadline ? Math.max(0, room.deadline - Date.now()) : 0,
  };
  if (q && room.phase === 'question') v.question = { q: q.q, o: q.o };
  if (q && room.phase !== 'question') v.question = { q: q.q, o: q.o };
  if (a) v.choice = a.choice;
  if (q && room.phase !== 'question' && room.phase !== 'lobby') { v.correct = q.a; v.gained = a ? a.points : 0; v.rank = rankOf(room, p.pid); }
  if (room.phase === 'final') v.leaderboard = leaderboard(room, 5);
  return v;
}

// ---- SSE
function send(res, obj) { try { res.write('data: ' + JSON.stringify(obj) + '\n\n'); } catch (e) { /* koneksi tertutup */ } }
function broadcast(room) {
  room.touched = Date.now();
  for (const res of room.hostStreams) send(res, hostView(room));
  for (const p of room.players.values()) for (const res of p.streams) send(res, playerView(room, p));
}

// ---- alur permainan
function startQuestion(room) {
  room.qi++;
  if (room.qi >= room.questions.length) { finish(room); return; }
  room.phase = 'question';
  room.answers = new Map();
  room.qStart = Date.now();
  room.deadline = room.qStart + room.seconds * 1000;
  clearTimeout(room.timer);
  room.timer = setTimeout(() => reveal(room), room.seconds * 1000 + 300);
  broadcast(room);
}
function reveal(room) {
  if (room.phase !== 'question') return;
  clearTimeout(room.timer);
  room.phase = 'reveal'; room.deadline = 0;
  broadcast(room);
}
function finish(room) {
  clearTimeout(room.timer);
  room.phase = 'final'; room.deadline = 0;
  broadcast(room);
}

// ---- HTTP
function json(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(body);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let n = 0; const chunks = [];
    req.on('data', (c) => { n += c.length; if (n > MAX_BODY) { reject(new Error('too large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); } catch (e) { reject(e); } });
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const path = url.pathname;
  const ip = clientIp(req);
  if (!path.startsWith(PREFIX)) return json(res, 404, { error: 'not found' });
  const parts = path.slice(PREFIX.length).split('/').filter(Boolean);

  try {
    if (req.method === 'GET' && parts[0] === 'health') return json(res, 200, { ok: true, rooms: rooms.size, world: world.stats() });
    if (await world.handle(req, res, parts, url, ip, { json, readBody, limited })) return;

    if (req.method === 'POST' && parts.length === 1 && parts[0] === 'rooms') {
      if (limited(ip, 'create', 15, 10 * 60 * 1000)) return json(res, 429, { error: 'Terlalu banyak ruangan dibuat. Coba lagi nanti.' });
      if (rooms.size >= MAX_ROOMS) return json(res, 503, { error: 'Server sedang penuh. Coba lagi nanti.' });
      const b = await readBody(req);
      const questions = validQuestions(b.questions);
      if (!questions) return json(res, 400, { error: 'Soal tidak valid (1–50 soal, 2–4 pilihan per soal).' });
      const code = newCode();
      if (!code) return json(res, 503, { error: 'Gagal membuat kode ruangan.' });
      const room = {
        code, hostKey: rnd(24), title: clean(b.title, 80) || 'Kuis Live', seconds: Math.min(60, Math.max(10, Number(b.seconds) || 20)),
        questions, phase: 'lobby', qi: -1, players: new Map(), answers: new Map(), hostStreams: new Set(),
        created: Date.now(), touched: Date.now(), deadline: 0, timer: null, seq: 0,
      };
      rooms.set(code, room);
      return json(res, 200, { code, hostKey: room.hostKey });
    }

    const room = parts[0] === 'rooms' ? rooms.get(String(parts[1] || '').toUpperCase()) : null;
    if (!room) return json(res, 404, { error: 'Ruangan tidak ditemukan atau sudah berakhir.' });
    const act = parts[2];

    if (req.method === 'POST' && act === 'join') {
      if (limited(ip, 'join', 40, 60 * 1000)) return json(res, 429, { error: 'Terlalu banyak percobaan. Tunggu sebentar.' });
      if (room.phase === 'final') return json(res, 409, { error: 'Kuis sudah selesai.' });
      if (room.players.size >= MAX_PLAYERS) return json(res, 409, { error: 'Ruangan sudah penuh.' });
      const b = await readBody(req);
      let name = clean(b.name, 20) || 'Peserta';
      const taken = new Set([...room.players.values()].map((p) => p.name.toLowerCase()));
      if (taken.has(name.toLowerCase())) { let k = 2; while (taken.has((name + ' ' + k).toLowerCase())) k++; name = name + ' ' + k; }
      const p = { pid: rnd(8), token: rnd(24), name, score: 0, joined: ++room.seq, streams: new Set() };
      room.players.set(p.pid, p);
      broadcast(room);
      return json(res, 200, { pid: p.pid, token: p.token, name: p.name, title: room.title });
    }

    if (req.method === 'GET' && act === 'stream') {
      const role = url.searchParams.get('role');
      let p = null;
      if (role === 'host') { if (!safeEq(url.searchParams.get('key') || '', room.hostKey)) return json(res, 403, { error: 'Kunci host salah.' }); }
      else {
        p = room.players.get(url.searchParams.get('pid') || '');
        if (!p || !safeEq(url.searchParams.get('token') || '', p.token)) return json(res, 403, { error: 'Sesi peserta tidak valid.' });
      }
      res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
      res.write('retry: 2000\n\n');
      const set = p ? p.streams : room.hostStreams;
      set.add(res);
      send(res, p ? playerView(room, p) : hostView(room));
      const hb = setInterval(() => { try { res.write(': ping\n\n'); } catch (e) { /* */ } }, 15000);
      req.on('close', () => { clearInterval(hb); set.delete(res); });
      return;
    }

    if (req.method === 'POST' && act === 'answer') {
      const b = await readBody(req);
      const p = room.players.get(String(b.pid || ''));
      if (!p || !safeEq(String(b.token || ''), p.token)) return json(res, 403, { error: 'Sesi peserta tidak valid.' });
      if (room.phase !== 'question') return json(res, 409, { error: 'Waktu menjawab sudah habis.' });
      if (room.answers.has(p.pid)) return json(res, 409, { error: 'Kamu sudah menjawab.' });
      const q = room.questions[room.qi], choice = Number(b.choice);
      if (!Number.isInteger(choice) || choice < 0 || choice >= q.o.length) return json(res, 400, { error: 'Pilihan tidak valid.' });
      const left = Math.max(0, room.deadline - Date.now()), total = room.seconds * 1000;
      const points = choice === q.a ? 500 + Math.round(500 * Math.min(1, left / total)) : 0;
      room.answers.set(p.pid, { choice, points });
      p.score += points;
      if (room.answers.size >= room.players.size) reveal(room); else broadcast(room);
      return json(res, 200, { ok: true });
    }

    if (req.method === 'POST' && act === 'host') {
      const b = await readBody(req);
      if (!safeEq(String(b.key || ''), room.hostKey)) return json(res, 403, { error: 'Kunci host salah.' });
      const a = b.action;
      if (a === 'start' && room.phase === 'lobby') startQuestion(room);
      else if (a === 'reveal' && room.phase === 'question') reveal(room);
      else if (a === 'next' && room.phase === 'reveal') startQuestion(room);
      else if (a === 'end') finish(room);
      else return json(res, 409, { error: 'Aksi tidak sesuai dengan tahap kuis.' });
      return json(res, 200, { ok: true });
    }

    return json(res, 404, { error: 'not found' });
  } catch (e) {
    return json(res, 400, { error: 'Permintaan tidak valid.' });
  }
});

// ---- bersih-bersih ruangan lama
setInterval(() => {
  const now = Date.now();
  for (const [code, r] of rooms) {
    const idle = now - r.touched > ROOM_IDLE_MS, old = now - r.created > ROOM_MAX_MS;
    if (idle || old) {
      clearTimeout(r.timer);
      for (const s of r.hostStreams) try { s.end(); } catch (e) { /* */ }
      for (const p of r.players.values()) for (const s of p.streams) try { s.end(); } catch (e) { /* */ }
      rooms.delete(code);
    }
  }
  for (const [k, b] of buckets) if (now - b.t > 15 * 60 * 1000) buckets.delete(k);
}, 60 * 1000).unref();

server.keepAliveTimeout = 65000;
server.listen(PORT, '0.0.0.0', () => console.log(`Kuis Live mendengarkan di :${PORT}${PREFIX}`));
process.on('SIGTERM', () => server.close(() => process.exit(0)));
