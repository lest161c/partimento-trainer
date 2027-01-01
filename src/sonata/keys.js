// The building blocks in any key: every interval kept.
import { relatedKey } from '../engine/library.js';
import { STEPS, degreePc, dia, midi } from '../shared/pitch.js';
import { BLOCKS } from './blocks.js';

export const mod = (n, m) => ((n % m) + m) % m;
const pitch = (x) => { const [, s, a, o] = x.match(/^([A-G])(#*|b*)(-?\d)$/); return { step: s, alter: a[0] === 'b' ? -a.length : a.length, octave: +o }; };
const keyOf = (x) => { const [t, mode] = x.split(' '); return { tonic: { step: t[0], alter: t[1] === '#' ? 1 : t[1] === 'b' ? -1 : 0 }, mode }; };
const NEAR = { minor: ['i', 'III', 'iv', 'v', 'VI', 'VII'], major: ['I', 'V', 'vi', 'ii', 'IV', 'iii'] };

function carry(block, key) {
  const from = keyOf(block.key), d0 = dia({ ...from.tonic, octave: 4 }), m0 = midi({ ...from.tonic, octave: 4 }); let to = { ...key.tonic, octave: 4 };
  if (midi(to) - m0 > 6) to = { ...to, octave: 3 }; if (midi(to) - m0 < -6) to = { ...to, octave: 5 };
  const dd = dia(to) - d0, dm = midi(to) - m0;
  const at = (d, m) => { const n = { step: STEPS[mod(d, 7)], alter: 0, octave: Math.floor(d / 7) }; return { ...n, alter: m - midi(n) }; }, move = (p) => at(dia(p) + dd, midi(p) + dm);
  const voice = (text) => { let t = 0; return text.split(' ').map((x) => { const [, tie, n, len] = x.match(/^(-?)([^:]+):(.+)$/), out = { t, len: +len, p: n === 'r' ? null : move(pitch(n)), tie: Boolean(tie) }; t += +len; return out; }); };
  const chord = (x) => {
    const [, root, kind] = x.match(/^([A-G][#b]?)(.*)$/), r = move(pitch(`${root}4`)), third = /^[mo]/.test(kind) ? 3 : 4, fifth = /o|b5/.test(kind) ? 6 : 7, seventh = kind === 'o7' ? 9 : kind.includes('7') ? 10 : null;
    return [[0, 0], [2, third], [4, fifth], ...(seventh ? [[6, seventh]] : [])].map(([steps, semi]) => at(dia(r) + steps, midi(r) + semi));
  };
  const [S, A, B] = block.to.split(' ').map((x) => move(pitch(x)));
  return { id: block.id, from: block.from, at: block.at, arrives: block.arrives, job: block.job, tension: block.tension, key, beats: block.beats, S: voice(block.S), A: voice(block.A), B: voice(block.B), to: { S, A, B }, chords: block.chords.split(' ').flatMap((x) => { const l = x.split('/').map(chord); return [l[0], l[1] ?? l[0]]; }) };
}

/** The beginning of a minor block in the major key on its third degree and its like: the same degrees of the other scale, as far as it stays in the scale. */
function inMajor(x, key) {
  const own = degreesOf(x.key), other = degreesOf(key), dd = mod(dia({ ...key.tonic, octave: 4 }) - dia({ ...x.key.tonic, octave: 4 }) + 3, 7) - 3; let good = true;
  const turn = (p) => { const n = mod(dia({ ...p, octave: 4 }) - dia({ ...x.key.tonic, octave: 4 }), 7); if (p.alter !== own[n].alter && !(p.alter === own[n].alter + 1 && (n === 5 || n === 6))) good = false; return other[n]; };
  const at = (p) => { const pc = turn(p), d = dia(p) + dd; return { ...pc, octave: Math.floor(d / 7) }; };
  const voices = Object.fromEntries(['S', 'A', 'B'].map((v) => [v, x[v].map((n) => { good = true; const p = n.p && at(n.p); return { ...n, p, good }; })]));
  const chords = x.chords.map((c) => { good = true; const l = c.map(turn); return Object.assign(l.length > 3 && c[1].alter === own[mod(dia({ ...c[1], octave: 4 }) - dia({ ...x.key.tonic, octave: 4 }), 7)].alter && mod(midi({ ...c[0], octave: 4 }) - midi({ ...x.key.tonic, octave: 4 }), 12) === 7 ? l.slice(0, 3) : l, { good }); });
  let beats = 0; while (beats < x.beats && chords[2 * beats].good && chords[2 * beats + 1].good && ['S', 'A', 'B'].every((v) => voices[v].every((n) => n.good || n.t >= beats + 1 || n.t + n.len <= beats))) beats++;
  if (beats < 4 || beats === x.beats) beats = Math.min(beats, x.beats - 1); if (beats < 4) return null;
  const cut = (l) => l.filter((n) => n.t < beats).map(({ good: _, ...n }) => ({ ...n, len: Math.min(n.len, beats - n.t) }));
  return { ...x, key, job: 'theme', beats, S: cut(voices.S), A: cut(voices.A), B: cut(voices.B), to: null, chords: chords.slice(0, 2 * beats) };
}
/** The beginning of a major block in a minor key: the same degrees, the seventh raised where it is the leading note of a dominant; as far as no other note stands outside the scale. */
function inMinor(x, key) {
  const own = degreesOf(x.key), other = degreesOf(key), raised = degreePc(key, '#7'), tonic = dia({ ...x.key.tonic, octave: 4 }), dd = mod(dia({ ...key.tonic, octave: 4 }) - tonic + 3, 7) - 3, place = (p) => mod(dia({ ...p, octave: 4 }) - tonic, 7);
  const plain = (p) => p.alter === own[place(p)].alter, dominant = (c) => [4, 6].includes(place(c[0])), turn = (p, c) => (place(p) === 6 && dominant(c) ? raised : other[place(p)]);
  const good = (i) => { const c = x.chords[i]; return c.every(plain) && (dominant(c) || !c.some((p) => place(p) === 6) || place(c[0]) === 2) && place(c[0]) !== 2; };
  const voices = Object.fromEntries(['S', 'A', 'B'].map((v) => [v, x[v].map((n) => ({ ...n, good: !n.p || plain(n.p), p: n.p && { ...turn(n.p, x.chords[Math.floor(2 * n.t)]), octave: Math.floor((dia(n.p) + dd) / 7) } }))]));
  for (const v of ['S', 'A', 'B']) voices[v].forEach((n, i) => { const q = voices[v][i - 1]; if (n.p && q?.p && Math.abs(dia(n.p) - dia(q.p)) === 1 && Math.abs(midi(n.p) - midi(q.p)) === 3) n.good = false; });
  let beats = 0; while (beats < x.beats - 1 && good(2 * beats) && good(2 * beats + 1) && ['S', 'A', 'B'].every((v) => voices[v].every((n) => n.good || n.t >= beats + 1 || n.t + n.len <= beats))) beats++;
  if (beats < 5) return null; const cut = (l) => l.filter((n) => n.t < beats).map(({ good: _, ...n }) => ({ ...n, len: Math.min(n.len, beats - n.t) }));
  return { ...x, key, job: 'theme', beats, S: cut(voices.S), A: cut(voices.A), B: cut(voices.B), to: null, chords: x.chords.slice(0, 2 * beats).map((c) => c.map((p) => turn(p, c))) };
}
const degreesOf = (key) => ['1', '2', '3', '4', '5', '6', '7'].map((d) => degreePc(key, d));

const pools = new Map();
/** All blocks in the home key and its near keys, worked out once. rel = the key against the home key. */
export function poolOf(home) {
  const k = `${home.tonic.step}${home.tonic.alter}${home.mode}`;
  if (!pools.has(k)) pools.set(k, Object.assign(NEAR[home.mode].flatMap((rel) => { const key = relatedKey(home, rel); const same = BLOCKS.filter((b) => keyOf(b.key).mode === key.mode).map((b) => ({ ...carry(b, key), rel }));
    if (home.mode === 'major' && key.mode === 'minor') return [...same, ...BLOCKS.filter((b) => b.job === 'open' && keyOf(b.key).mode === 'major').map((b) => inMinor(carry(b, home), key)).filter(Boolean).map((x) => ({ ...x, rel }))];
    return home.mode === 'minor' && rel === 'III' ? [...same, ...BLOCKS.filter((b) => b.job === 'open' && keyOf(b.key).mode === 'minor').map((b) => inMajor(carry(b, home), key)).filter(Boolean).map((x) => ({ ...x, rel }))] : same;
  }), { parts: new Map() }));
  return pools.get(k);
}
/** Only the blocks in these keys; the same list each time, because what fits together is remembered with it. */
export function within(pool, rels) {
  const k = rels.join(); if (!pool.parts.has(k)) pool.parts.set(k, pool.filter((x) => rels.includes(x.rel))); return pool.parts.get(k);
}
