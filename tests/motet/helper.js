// A small judge for the tests of the composer, written apart from it: it reads only the finished exercise. The full rules are in src/check.
import { midi, dia, pcDegree } from '../../src/shared/pitch.js';
import { structure } from '../../src/check/rules/structure.js';
import { fifths } from '../../src/shared/pitch.js';

const num = (f) => f[0] / f[1];
/** Attacks of a voice, ties joined, in quarters: [{id, s, e, m, d}]; rests are left out. */
export function sung(notes) {
  const out = []; for (const n of notes) { const s = num(n.start), e = s + num(n.dur); if (!n.pitch) continue; if (n.tieStop) out.at(-1).e = e; else out.push({ id: n.id, s, e, m: midi(n.pitch), d: dia(n.pitch) }); }
  return out;
}
const PERFECT = { 0: 'octaves', 7: 'fifths' };
export function faults(x) {
  const out = [], names = x.voices.map((v) => v.id), V = names.map((v) => sung(x.notes[v])), bar = (t) => `bar ${Math.floor(t / 4) + 1}.${(t % 4) + 1}`, bad = (what, t, who = '') => out.push(`${what} ${bar(t)} ${who}`);
  for (const f of structure({ ...x, fifths: fifths(x.key) })) out.push(`structure: ${f.message}`);
  const on = (v, t) => V[v].find((n) => n.s <= t && n.e > t), prevOf = (v, n) => { const p = V[v][V[v].indexOf(n) - 1]; return p && p.e === n.s ? p : null; }, nextOf = (v, n) => { const q = V[v][V[v].indexOf(n) + 1]; return q && q.s === n.e ? q : null; };
  V.forEach((l, v) => {
    const all = l.map((n) => n.m); if (Math.max(...all) - Math.min(...all) > 16) bad('wide voice', 0, names[v]);
    for (const n of l) { const q = nextOf(v, n), p = prevOf(v, n); if (!q) continue;
      const s = q.m - n.m, d = q.d - n.d, a = Math.abs(d); if ([6, 9, 10, 11].includes(Math.abs(s)) || Math.abs(s) > 12 || s === -8 || (d === 0) !== (s === 0) || (a === 1 && Math.abs(s) > 2)) bad('bad melodic step', q.s, names[v]);
      if (a > 1 && (n.e - n.s < 1 || q.e - q.s < 1) && !(d === -2 && p && p.d === n.d + 1)) bad('leap at a short note', q.s, names[v]);
      if (p && Math.abs(n.d - p.d) >= 4 && (n.d - p.d) * d > 0 && a > 1) bad('two leaps on', q.s, names[v]); } });
  const times = [...new Set(V.flat().flatMap((n) => [n.s, n.e]))].filter((t) => t < num(x.length)).sort((a, b) => a - b);
  for (const t of times) {
    const low = Math.min(...V.map((_, v) => on(v, t)?.m ?? 999));
    for (let i = 0; i < V.length; i++) for (let j = i + 1; j < V.length; j++) {
      const a = on(i, t), b = on(j, t); if (!a || !b) continue;
      const who = names[i] + names[j], c = Math.abs(a.m - b.m) % 12, dd = Math.abs(a.d - b.d) % 7, clash = [1, 2, 10, 11].includes(c) || ((c === 5 || c === 6) && (a.m === low || b.m === low)) || ![[0], [], [3, 4], [5, 6], [6, 7], [8, 9], []][dd].includes(c);
      if (clash) {
        if (a.s === t && b.s === t) { bad('struck dissonance', t, who); continue; }
        if (a.s < t && b.s < t) { /* a voice that strikes the low note itself is judged as a pair of its own */ const before = Math.min(...V.map((_, v) => V[v].find((n) => n.s < t && n.e >= t)?.m ?? 999)); if (before !== low && [5, 6].includes(c) && !V.some((_, v) => on(v, t)?.s === t && on(v, t).m === low)) bad('fourth laid bare', t, who); continue; }
        const [m, mv, h, hv] = a.s === t ? [a, i, b, j] : [b, j, a, i], p = prevOf(mv, m), q = nextOf(mv, m), r = nextOf(hv, h), r2 = r && nextOf(hv, r);
        const step = p && q && Math.abs(p.d - m.d) === 1 && (Math.abs(q.d - m.d) === 1 || (q.d === m.d - 2 && p.d === m.d + 1));
        const passing = step && m.e - m.s <= 0.5 && t % 1 !== 0, quarter = step && t % 2 === 1 && m.e - m.s === 1 && p.d - m.d === m.d - q.d;
        const suspended = t % 2 === 0 && t - h.s >= 1 && r && r.d === h.d - 1 && (h.e === t + 1 || (h.e === t + 0.5 && r2 && (r2.d === r.d))) && m.e >= t + 1;
        const later = r && r.d === h.d - 1 && h.e <= t + 1 && t % 2 !== 0; // the suspension goes on while a third voice moves
        if (!passing && !quarter && !suspended && !(later && step)) bad('unprepared dissonance', t, who);
      } else if (a.s === t && b.s === t && c in PERFECT) {
        const p = prevOf(i, a), q = prevOf(j, b); if (p && q && p.m !== a.m && q.m !== b.m && Math.abs(p.m - q.m) % 12 === c) bad(`parallel ${PERFECT[c]}`, t, who);
      }
      if (t % 1 === 0 && c in PERFECT && (a.s === t || b.s === t)) { const p = on(i, t - 1), q = on(j, t - 1); if (p && q && p.m !== a.m && q.m !== b.m && Math.abs(p.m - q.m) % 12 === c && a.d !== p.d) bad(`${PERFECT[c]} from beat to beat`, t, who); }
    }
  }
  // what the facts say
  const F = x.motet, ends = num(x.length);
  for (const p of F.points) for (const e of p.entries) {
    const v = names.indexOf(e.voice), k = V[v].findIndex((n) => n.id === e.notes[0]), l = V[v].slice(k, k + e.notes.length); let off = 0, shift = 0;
    if (l[0]?.s !== num(e.start) || String(l.map((n) => n.id)) !== String(e.notes)) { bad('entry not found', num(e.start), e.voice); continue; }
    l.forEach((n, i) => { if (!(F.tune && i === l.length - 1) && Math.abs(n.e - n.s - num(p.subject[i].dur)) > 1e-9) bad('entry in another rhythm', n.s, e.voice); const d = n.d - l[0].d - p.subject[i].step - shift; if (d) { off++; shift += d; if (Math.abs(d) > 1) off += 9; } });
    if (off > 1) bad('entry with other steps', l[0].s, e.voice); if (k && V[v][k - 1].e > l[0].s - 1) bad('no rest before an entry', l[0].s, e.voice);
  }
  for (const c of F.cadences) {
    const t = num(c.start); let cant = null; for (const [v, role] of Object.entries(c.roles)) {
      const i = names.indexOf(v), n = on(i, t), p = n && prevOf(i, n); if (!n || n.s !== t || !p) { bad('empty clausula', t, v); continue; }
      const move = n.d - p.d; if (role === 'cantizans') { cant = n; const s = on(i, t - 2), before = on(i, t - 2.5); if (move !== 1 || !s || s !== before || s.d !== n.d) bad('no cantizans', t, v); } else if (role === 'tenorizans' ? move !== -1 : ![3, -4].includes(move)) bad(`no ${role}`, t, v);
      if (pcDegree(x.key, V[i].includes(n) && { ...stepOf(x, v, n.id) }) !== c.degree) bad('other degree', t, v);
    }
    if (!cant) bad('no cantizans', t);
  }
  const chord = V.map((_, v) => on(v, ends - 0.5)).filter(Boolean), low = Math.min(...chord.map((n) => n.m)), set = new Set(chord.map((n) => (n.m - low) % 12)); if (chord.length < V.length || [...set].some((i) => ![0, 4, 7].includes(i))) bad('last chord', ends - 4, [...set]);
  if (stepOf(x, 'B', V.at(-1).at(-1).id).step !== x.churchMode.final.step) bad('last bass', ends - 4);
  const seen = new Set(); for (let b = 0; b < x.bars; b++) { const k = V.map((l) => l.filter((n) => n.s >= 4 * b && n.s < 4 * b + 4).map((n) => `${n.s - 4 * b},${n.m}`)).join('|'); if (k.length > 12 && seen.has(k)) bad('bar returns', 4 * b); seen.add(k); }
  return out;
}
const stepOf = (x, v, id) => x.notes[v].find((n) => n.id === id).pitch;
