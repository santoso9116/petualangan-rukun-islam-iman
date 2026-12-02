// Membuat web/js/live-bank.js dari soal-soal yang sudah ada di game (satu sumber kebenaran).
// Jalankan dari root repo: node tools/build-live-bank.mjs
import fs from 'node:fs';
const g = fs.readFileSync('web/game.js', 'utf8');
const Q = (q, a, e, ...o) => ({ q, a, e, o });
const grab = (name) => eval(g.match(new RegExp(`const ${name} = (\\[[\\s\\S]*?\\n\\]);`))[1]);
const strip = (s) => s.replace(/<[^>]+>/g, '');
const flat = (arr) => arr.flat().map((x) => ({ q: strip(x.q), o: x.o.map(strip), a: x.a, e: strip(x.e || '') }));
const r = fs.readFileSync('web/js/ramadhan.js', 'utf8');
const DAYS = eval(r.match(/const DAYS = (\[[\s\S]*?\n\]);/)[1]);
const h = fs.readFileSync('web/js/hijrah.js', 'utf8');
const STOPS = eval(h.match(/const STOPS = (\[[\s\S]*?\n\]);/)[1]);
const { CHAPTERS } = await import('../web/js/sirah-data.js');
const fromTriples = (list, qi, ai, ei) => list.map((d) => ({ q: d[qi], o: d[ai].slice(), a: 0, e: strip(d[ei] || '') }));
const bank = {
  islam: { t: 'Rukun Islam', q: flat(grab('QUIZ')) },
  iman: { t: 'Rukun Iman', q: flat(grab('QUIZ_IMAN')) },
  manasik: { t: 'Manasik Haji & Umrah', q: flat(grab('QUIZ_MANASIK')) },
  ramadhan: { t: 'Ramadhan', q: fromTriples(DAYS, 2, 3, 1) },
  hijrah: { t: 'Jejak Hijrah', q: fromTriples(STOPS, 4, 5, 3) },
  sirah: { t: 'Sirah Nabawiyah', q: CHAPTERS.flatMap((c) => c.quiz.map(([q, ...o]) => ({ q, o, a: 0, e: 'Bab: ' + c.title }))) },
};
for (const k in bank) for (const x of bank[k].q) if (!(x.o.length >= 2 && x.a >= 0 && x.a < x.o.length)) throw new Error('soal rusak di ' + k + ': ' + x.q);
fs.writeFileSync('web/js/live-bank.js', '// DIBUAT OTOMATIS oleh tools/build-live-bank.mjs — jangan diedit manual.\nexport const BANK = ' + JSON.stringify(bank, null, 0) + ';\n');
console.log(Object.entries(bank).map(([k, v]) => `${k}:${v.q.length}`).join(' '));
