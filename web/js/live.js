import { $, shuffle, sfx, confetti, topbar, esc, playerName, setPlayerName, toast } from './common.js?v=1.2.0';
import { BANK } from './live-bank.js?v=1.2.0';

const API = './api/live';
const COL = ['#d64541', '#2f80d1', '#d4a017', '#27a85a'];
const SHP = ['▲', '◆', '●', '■'];
topbar('Kuis Live');
const app = $('#app');
const qs = new URLSearchParams(location.search);
let es = null, tick = null;

async function post(path, body) {
  const r = await fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Gagal menghubungi server.');
  return j;
}
const ss = { get(k) { try { return JSON.parse(sessionStorage.getItem(k)); } catch (e) { return null; } }, set(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* */ } } };
function closeStream() { if (es) { es.close(); es = null; } clearInterval(tick); }
function countdown(el, ms) {
  clearInterval(tick);
  const end = Date.now() + ms;
  const upd = () => { const s = Math.max(0, Math.ceil((end - Date.now()) / 1000)); if (el && el.isConnected) el.textContent = s; if (s <= 0) clearInterval(tick); };
  upd(); tick = setInterval(upd, 250);
}
function stream(url, onData, onFail) {
  closeStream();
  let fails = 0;
  es = new EventSource(url);
  es.onmessage = (e) => { fails = 0; try { onData(JSON.parse(e.data)); } catch (err) { /* */ } };
  es.onerror = () => { if (++fails === 4) onFail && onFail(); };
}

// ------------------------------------------------------------ beranda
function home() {
  closeStream();
  history.replaceState(null, '', location.pathname);
  app.innerHTML = `<h1>📺 Kuis Live</h1><p class="sub">Kuis langsung untuk majelis, kelas, dan keluarga: soal tampil di layar besar, peserta menjawab dari HP.</p>
    <div class="two">
      <div class="panel"><h2>🎤 Saya Ustadz / Guru</h2><p>Buat ruangan kuis, tampilkan di proyektor atau TV, lalu jamaah memindai kode QR.</p>
        <div class="row"><button class="btn gold" id="host">Buat Kuis</button></div></div>
      <div class="panel"><h2>📱 Saya Peserta</h2><p>Masukkan kode ruangan yang tampil di layar.</p>
        <input type="text" id="code" maxlength="5" placeholder="KODE" style="text-transform:uppercase;font-size:1.6em;text-align:center;letter-spacing:6px">
        <div class="row"><button class="btn" id="join">Ikut Kuis</button></div></div>
    </div>
    <p class="center muted"><small>Tidak perlu akun. Nama peserta hanya tersimpan sementara selama kuis berlangsung.</small></p>`;
  $('#host').onclick = setup;
  $('#join').onclick = () => joinForm(($('#code').value || '').trim().toUpperCase());
  $('#code').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('#join').click(); });
}

// ------------------------------------------------------------ host: persiapan
function parseCustom(text) {
  const out = [], bad = [];
  text.split('\n').map((l) => l.trim()).filter(Boolean).forEach((l, i) => {
    const p = l.split('|').map((x) => x.trim());
    const ans = Number(p[p.length - 1]);
    const opts = p.slice(1, -1).filter(Boolean);
    if (p.length >= 4 && opts.length >= 2 && opts.length <= 4 && ans >= 1 && ans <= opts.length) out.push({ q: p[0], o: opts, a: ans - 1, e: '' });
    else bad.push(i + 1);
  });
  return { out, bad };
}
function setup() {
  app.innerHTML = `<h1>🎤 Buat Kuis</h1><div class="panel">
    <label>Judul kuis</label><input type="text" id="title" maxlength="80" value="Kuis Majelis">
    <p style="margin-top:14px"><b>Pilih materi soal:</b><br>${Object.entries(BANK).map(([k, v]) => `<label class="ck"><input type="checkbox" class="cat" value="${k}" ${k === 'islam' || k === 'iman' ? 'checked' : ''}> ${v.t} (${v.q.length})</label>`).join('')}
      <label class="ck"><input type="checkbox" id="useCustom"> Soal buatan sendiri</label></p>
    <div id="customBox" style="display:none"><p class="muted"><small>Satu soal per baris: <code>Pertanyaan | Pilihan A | Pilihan B | Pilihan C | Pilihan D | nomor jawaban benar (1–4)</code><br>Contoh: <code>Berapa jumlah rakaat shalat Subuh? | 2 | 3 | 4 | 2 rakaat... | 1</code></small></p>
      <textarea id="custom" placeholder="Siapakah nabi terakhir? | Nabi Isa | Nabi Muhammad | Nabi Musa | 2"></textarea><p id="cinfo" class="muted"></p></div>
    <div class="two"><div><label>Jumlah soal</label><select id="n"><option>5</option><option selected>10</option><option>15</option><option>20</option></select></div>
      <div><label>Waktu per soal</label><select id="sec"><option value="15">15 detik</option><option value="20" selected>20 detik</option><option value="30">30 detik</option></select></div></div>
    <div class="row"><button class="btn gold" id="create">Buat Ruangan</button><button class="btn alt" id="back">Kembali</button></div><p id="err" class="center" style="color:#ff9c9c"></p></div>`;
  const cbox = $('#customBox');
  $('#useCustom').onchange = (e) => { cbox.style.display = e.target.checked ? 'block' : 'none'; };
  $('#custom').oninput = () => { const { out, bad } = parseCustom($('#custom').value); $('#cinfo').textContent = `${out.length} soal terbaca${bad.length ? ` · baris tidak valid: ${bad.join(', ')}` : ''}`; };
  $('#back').onclick = home;
  $('#create').onclick = async () => {
    const cats = [...document.querySelectorAll('.cat:checked')].map((c) => c.value);
    let pool = cats.flatMap((k) => BANK[k].q);
    const custom = $('#useCustom').checked ? parseCustom($('#custom').value).out : [];
    const n = +$('#n').value;
    const qsel = custom.length ? [...custom, ...shuffle(pool)].slice(0, Math.min(50, Math.max(n, custom.length))) : shuffle(pool).slice(0, n);
    if (!qsel.length) { $('#err').textContent = 'Pilih minimal satu materi atau tulis soal sendiri.'; return; }
    $('#create').disabled = true;
    try {
      const body = { title: $('#title').value, seconds: +$('#sec').value, questions: qsel.map((q) => { const order = shuffle(q.o.map((_, i) => i)); return { q: q.q, o: order.map((i) => q.o[i]), a: order.indexOf(q.a), e: q.e }; }) };
      const r = await post('/rooms', body);
      ss.set('live_host_' + r.code, r.hostKey);
      hostRoom(r.code);
    } catch (e) { $('#err').textContent = e.message; $('#create').disabled = false; }
  };
}

// ------------------------------------------------------------ host: ruangan
function joinUrl(code) { return new URL('live.html?code=' + code, location.href).href; }
function qrSvg(text) {
  try { const q = window.qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({ cellSize: 6, margin: 2, scalable: true }); } catch (e) { return ''; }
}
function hostRoom(code) {
  const key = ss.get('live_host_' + code);
  if (!key) { home(); return; }
  history.replaceState(null, '', '?host=' + code);
  let lastPhase = '', lastQi = -2;
  stream(`${API}/rooms/${code}/stream?role=host&key=${encodeURIComponent(key)}`, (s) => renderHost(s), () => toast('Koneksi ke server terputus, mencoba lagi...', 'warn', true));
  const act = (action) => post(`/rooms/${code}/host`, { key, action }).catch((e) => toast(esc(e.message), 'warn'));
  function renderHost(s) {
    const changed = s.phase !== lastPhase || s.qi !== lastQi;
    if (s.phase === 'lobby') {
      app.innerHTML = `<h1>${esc(s.title)}</h1><div class="two">
        <div class="panel center"><p>Buka <b>${esc(new URL('live.html', location.href).host)}/live.html</b> lalu masukkan kode:</p><div class="code">${s.code}</div><p>atau pindai:</p><div id="qr">${qrSvg(joinUrl(s.code))}</div></div>
        <div class="panel center"><h2>👥 ${s.players} peserta</h2><div class="names">${s.names.map((n) => `<span class="chip">${esc(n)}</span>`).join('') || '<span class="muted">Menunggu peserta bergabung...</span>'}</div>
          <p class="muted">${s.total} soal · ${s.seconds} detik per soal</p>
          <div class="row"><button class="btn gold" id="start" ${s.players ? '' : 'disabled'}>Mulai Kuis ▶</button></div>
          <div class="row"><button class="btn alt" id="end">Batalkan</button></div></div></div>`;
      $('#start').onclick = () => act('start');
      $('#end').onclick = () => act('end');
    } else if (s.phase === 'question') {
      if (changed) {
        sfx.tap();
        app.innerHTML = `<div class="sub">Soal ${s.qi + 1} dari ${s.total} · <span id="answered">${s.answered}/${s.players}</span> menjawab</div>
          <div class="timer" id="tm"></div><div class="qbig">${esc(s.question.q)}</div>
          <div class="ans">${s.question.o.map((o, i) => `<div class="a" style="background:${COL[i]}"><span class="s">${SHP[i]}</span>${esc(o)}</div>`).join('')}</div>
          <div class="row"><button class="btn alt" id="rev">Tampilkan Jawaban</button><button class="btn alt" id="end">Akhiri Kuis</button></div>`;
        countdown($('#tm'), s.remaining);
        $('#rev').onclick = () => act('reveal');
        $('#end').onclick = () => act('end');
      } else { const a = $('#answered'); if (a) a.textContent = `${s.answered}/${s.players}`; }
    } else if (s.phase === 'reveal') {
      if (!changed) return;
      clearInterval(tick); sfx.good();
      const max = Math.max(1, ...s.counts);
      app.innerHTML = `<div class="sub">Soal ${s.qi + 1} dari ${s.total}</div><div class="qbig">${esc(s.question.q)}</div>
        <div class="ans">${s.question.o.map((o, i) => `<div class="a ${i === s.correct ? 'ok' : 'dim'}" style="background:${COL[i]}"><span class="s">${i === s.correct ? '✔' : SHP[i]}</span>${esc(o)}</div>`).join('')}</div>
        ${s.explain ? `<p class="center">${esc(s.explain)}</p>` : ''}
        <div class="two"><div class="panel">${s.question.o.map((o, i) => `<div class="barrow"><span style="width:22px">${SHP[i]}</span><div class="b" style="width:${(s.counts[i] / max) * 80}%;background:${COL[i]}"></div><b>${s.counts[i]}</b></div>`).join('')}</div>
          <div class="panel"><h2>🏆 Peringkat</h2><ol class="lb">${(s.leaderboard || []).map((p) => `<li><span>${esc(p.name)}</span><span>${p.score}</span></li>`).join('')}</ol></div></div>
        <div class="row"><button class="btn gold" id="next">${s.qi + 1 < s.total ? 'Soal Berikutnya ▶' : 'Lihat Hasil Akhir 🏆'}</button></div>`;
      $('#next').onclick = () => act('next');
    } else if (s.phase === 'final') {
      if (!changed) return;
      clearInterval(tick); sfx.win(); confetti(140);
      const lb = s.leaderboard || [];
      app.innerHTML = `<h1>🏆 Hasil Akhir</h1><p class="sub">${esc(s.title)} · ${s.players} peserta</p>
        <div class="panel"><ol class="lb" style="font-size:1.25em">${lb.map((p, i) => `<li><span>${['🥇', '🥈', '🥉'][i] || i + 1 + '.'} ${esc(p.name)}</span><span>${p.score}</span></li>`).join('') || '<p class="center muted">Belum ada peserta.</p>'}</ol></div>
        <p class="center">Barakallahu fiikum! Semoga ilmunya bermanfaat.</p><div class="row"><button class="btn gold" id="again">Buat Kuis Baru</button></div>`;
      $('#again').onclick = () => { closeStream(); setup(); };
    }
    lastPhase = s.phase; lastQi = s.qi;
  }
}

// ------------------------------------------------------------ peserta
function joinForm(code) {
  closeStream();
  const saved = code && ss.get('live_p_' + code);
  if (saved) { playRoom(code, saved); return; }
  app.innerHTML = `<h1>📱 Ikut Kuis</h1><div class="panel">
    <label>Kode ruangan</label><input type="text" id="code" maxlength="5" value="${esc(code || '')}" style="text-transform:uppercase;font-size:1.6em;text-align:center;letter-spacing:6px">
    <label style="margin-top:12px;display:block">Nama kamu</label><input type="text" id="nm" maxlength="20" value="${esc(playerName())}" placeholder="mis. Aisyah">
    <div class="row"><button class="btn gold" id="go">Masuk</button><button class="btn alt" id="back">Kembali</button></div><p id="err" class="center" style="color:#ff9c9c"></p></div>`;
  $('#back').onclick = home;
  $('#go').onclick = async () => {
    const c = ($('#code').value || '').trim().toUpperCase(), nm = ($('#nm').value || '').trim();
    if (!/^[A-Z0-9]{5}$/.test(c)) { $('#err').textContent = 'Kode ruangan terdiri dari 5 huruf/angka.'; return; }
    if (!nm) { $('#err').textContent = 'Isi namamu dulu ya.'; return; }
    setPlayerName(nm);
    $('#go').disabled = true;
    try { const r = await post(`/rooms/${c}/join`, { name: nm }); ss.set('live_p_' + c, r); playRoom(c, r); }
    catch (e) { $('#err').textContent = e.message; $('#go').disabled = false; }
  };
}
function playRoom(code, me) {
  history.replaceState(null, '', '?code=' + code);
  let lastPhase = '', lastQi = -2;
  stream(`${API}/rooms/${code}/stream?pid=${me.pid}&token=${encodeURIComponent(me.token)}`, (s) => render(s), () => {
    app.innerHTML = `<div class="panel center"><h2>Koneksi terputus</h2><p>Ruangan mungkin sudah berakhir atau sinyal sedang lemah.</p>
      <div class="row"><button class="btn" id="retry">Coba Lagi</button><button class="btn alt" id="leave">Keluar</button></div></div>`;
    $('#retry').onclick = () => playRoom(code, me);
    $('#leave').onclick = () => { sessionStorage.removeItem('live_p_' + code); home(); };
  });
  function render(s) {
    const changed = s.phase !== lastPhase || s.qi !== lastQi;
    if (s.phase === 'lobby') {
      app.innerHTML = `<div class="panel center fade-in"><h2>Assalamu'alaikum, ${esc(s.name)}!</h2><p>Kamu sudah masuk ruangan <b>${s.code}</b>.</p>
        <p class="code" style="font-size:40px">⏳</p><p>Tunggu ustadz/guru memulai kuis...</p><p class="muted">${s.players} peserta</p></div>`;
    } else if (s.phase === 'question') {
      if (!changed && s.choice === undefined) return;
      if (s.choice !== undefined) {
        app.innerHTML = `<div class="panel center"><h2>Jawaban terkirim!</h2><p class="code" style="font-size:56px">${SHP[s.choice]}</p><p>Tunggu jawaban benarnya ya...</p></div>`;
        return;
      }
      app.innerHTML = `<div class="sub">Soal ${s.qi + 1}/${s.total}</div><div class="timer" id="tm"></div><p class="center" style="font-weight:700;font-size:1.15em">${esc(s.question.q)}</p>
        <div class="ans player">${s.question.o.map((o, i) => `<button class="a" data-i="${i}" style="background:${COL[i]}"><span class="s">${SHP[i]}</span>${esc(o)}</button>`).join('')}</div>`;
      countdown($('#tm'), s.remaining);
      app.querySelectorAll('[data-i]').forEach((b) => {
        b.onclick = async () => {
          app.querySelectorAll('[data-i]').forEach((x) => { x.disabled = true; if (x !== b) x.classList.add('dim'); });
          sfx.tap();
          try { await post(`/rooms/${code}/answer`, { pid: me.pid, token: me.token, choice: +b.dataset.i }); }
          catch (e) { toast(esc(e.message), 'warn'); }
        };
      });
    } else if (s.phase === 'reveal') {
      if (!changed) return;
      clearInterval(tick);
      const ok = s.choice === s.correct;
      ok ? sfx.good() : sfx.bad();
      app.innerHTML = `<div class="panel center fade-in"><p style="font-size:64px;margin:0">${ok ? '✅' : s.choice === undefined ? '⌛' : '❌'}</p>
        <h2>${ok ? `Benar! +${s.gained}` : s.choice === undefined ? 'Waktu habis' : 'Belum tepat'}</h2>
        ${ok ? '' : `<p>Jawaban benar: <b>${SHP[s.correct]} ${esc(s.question.o[s.correct])}</b></p>`}
        <p>Skor kamu: <b>${s.score}</b> · Peringkat <b>${s.rank}</b> dari ${s.players}</p></div>`;
    } else if (s.phase === 'final') {
      if (!changed) return;
      clearInterval(tick);
      const top = (s.leaderboard || []).findIndex((p) => p.name === s.name);
      if (top >= 0 && top < 3) { sfx.win(); confetti(120); }
      app.innerHTML = `<div class="panel center fade-in"><h1>🏁 Kuis Selesai</h1><p>Skor akhir: <b>${s.score}</b></p>
        <ol class="lb" style="text-align:left">${(s.leaderboard || []).map((p, i) => `<li><span>${['🥇', '🥈', '🥉'][i] || i + 1 + '.'} ${esc(p.name)}</span><span>${p.score}</span></li>`).join('')}</ol>
        <p>Barakallahu fiik! Terima kasih sudah ikut.</p><div class="row"><a class="btn" href="./" style="text-align:center;text-decoration:none">Main game lainnya</a></div></div>`;
      sessionStorage.removeItem('live_p_' + code);
    }
    lastPhase = s.phase; lastQi = s.qi;
  }
}

// ------------------------------------------------------------ mulai
if (qs.get('host')) hostRoom(qs.get('host').toUpperCase());
else if (qs.get('code')) joinForm(qs.get('code').toUpperCase());
else home();
