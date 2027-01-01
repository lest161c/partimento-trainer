// Reads the patterns out of finished four-part music: local keys first, then cadences, scales, bass motions and schemata, as spans with
// the block that drills them. Works on what sounds, not on how it was made. SPEC-LIBRARY.md, "Reading patterns".
import { BLOCK_BY_ID, standaloneLabel } from '../shared/catalogue.js';
import { METRES } from '../shared/constants.js';
import { frac, toNumber } from '../shared/fraction.js';
import { degreePc, dia, midi, pcDegree, samePc, STEPS } from '../shared/pitch.js';
import { localKeys } from './build.js';

const E = 1e-6, num = toNumber;
const plain = (d) => d?.at(-1), sharp = (d) => d.replace('#', '♯').replace('b', '♭');
const over = (bass, pc) => ((STEPS.indexOf(pc.step) - STEPS.indexOf(bass.step) + 7) % 7) + 1;
const lead = (key) => degreePc(key, key.mode === 'major' ? '7' : '#7');

/** Everything the rules ask for: chords, bass notes with all chords over them, and what sounds when. */
function reading(ex, ends) {
  const metre = METRES[ex.metre], bar = num(metre.bar), beat = num(metre.beat), notes = {};
  for (const { id } of ex.voices) {
    notes[id] = [];
    for (const n of ex.notes[id]) { const q0 = num(n.start), q1 = q0 + num(n.dur), l = notes[id].at(-1); if (!n.pitch) continue; if (n.tieStop && l && Math.abs(l.q1 - q0) < E) l.q1 = q1; else notes[id].push({ q0, q1, pitch: n.pitch, m: midi(n.pitch) }); }
  }
  const all = Object.values(notes).flat(), onsets = [...new Set(all.map((n) => n.q0))].sort((a, b) => a - b);
  const at = (q) => all.filter((n) => n.q0 <= q + E && n.q1 > q + E).map((n) => n.pitch), voiceAt = (v, q) => notes[v].find((n) => n.q0 <= q + E && n.q1 > q + E);
  /** The sonorities between two times: a chord that changes while the bass stays counts anew. */
  const slices = (q0, q1) => [...new Set([q0, ...onsets.filter((q) => q > q0 + E && q < q1 - E)])].map((q, i, l) => ({ q, len: (l[i + 1] ?? q1) - q, pcs: at(q) }));
  const list = ex.harmonies.map((h) => { const q0 = num(h.start), b = voiceAt('B', q0) ?? voiceAt('B', q0 + 0.25), bass = b?.pitch ?? degreePc(h.key, h.bass); return { h, q0, q1: q0 + num(h.dur), bass: { step: bass.step, alter: bass.alter }, pitch: b?.pitch, tones: at(q0).map((pc) => ({ pc })) }; });
  const closes = (q0, q1) => ends.some((e) => e > q0 + E && e <= q1 + E);
  return { list, slices, at, voiceAt, notes, bar, beat, ends, closes, strong: (q) => { const p = ((q % bar) + bar) % bar; return p < E || (bar / beat === 4 && Math.abs(p - bar / 2) < E); } };
}

/** Bass notes: chords over the same bass are one group. */
function groupsOf(r) {
  const out = [];
  r.list.forEach((x, i) => { const l = out.at(-1); if (l && samePc(l.bass, x.bass) && !r.ends.some((e) => Math.abs(e - x.q0) < E)) { l.to = i; l.q1 = x.q1; } else out.push({ from: i, to: i, q0: x.q0, q1: x.q1, bass: x.bass, pitch: x.pitch }); });
  for (const g of out) {
    g.key = r.list[g.to].key; g.d = pcDegree(g.key, g.bass);
    g.parts = r.slices(g.q0, g.q1).map((s) => ({ ...s, ns: new Set(s.pcs.map((p) => over(g.bass, p))) }));
    g.end = r.closes(g.q0, g.q1); g.first = r.list.slice(g.from, g.to + 1).map((x) => x.q0);
    g.ns = new Set(r.at(g.q0).map((p) => over(g.bass, p)));
  }
  return out;
}
const sounds = (g, pc) => g.parts.some((s) => s.pcs.some((p) => samePc(p, pc)));
/** Does the tune have this degree over the bass note, on a chord or for a beat? */
const topHas = (r, g, key, degree) => r.notes.S.some((n) => n.q0 < g.q1 - E && n.q1 > g.q0 + E && (g.first.some((q) => n.q0 <= q + E && n.q1 > q + E) || n.q1 - n.q0 >= r.beat - E) && pcDegree(key, n.pitch) === degree);

/** What the rule of the octave puts over each degree. The numbers are the intervals that sound. */
function byRule(g, up) {
  const n = g.ns, any = (f) => g.parts.some((s) => f(s.ns)), six = n.has(6), d = plain(g.d);
  if (d === '1') return !six && !n.has(4);
  if (d === '5') return any((x) => !x.has(6) && !x.has(4) && x.has(3));
  if (d === '4') return up ? !n.has(2) && !n.has(4) : any((x) => x.has(2) || x.has(6));
  return six || (d === '6' && g.d === '6' && up && any((x) => x.has(6)));
}

/** Over the dominant: L = the leading note sounds, 4 = the tonic note keeps its place on a beat. */
const stages = (r, g, key) => g.parts.map((s) => (s.pcs.some((p) => samePc(p, lead(key))) ? 'L' : s.pcs.some((p) => samePc(p, key.tonic)) && (s.len >= r.beat - E || Math.abs((s.q - g.q0) % r.beat) < E) ? '4' : '')).join('').replace(/(.)\1+/g, '$1');

const ROMAN = { 1: 'I', 2: 'II', 3: 'III', 4: 'IV', 5: 'V', 6: 'VI', 7: 'VII' }, half = (a, b) => (((midi({ ...b, octave: 4 }) - midi({ ...a, octave: 4 })) % 12) + 12) % 12;
/** The chord over its root: {root, minor, dim, seventh, dominant}, or null if the notes do not stand in thirds. */
function chordOf(pcs) {
  const gap = (a, b) => (STEPS.indexOf(b.step) - STEPS.indexOf(a.step) + 7) % 7;
  const root = pcs.filter((a) => pcs.every((b) => [0, 2, 4, 6].includes(gap(a, b))) && pcs.some((b) => gap(a, b) === 2)).sort((a, b) => Math.max(...pcs.map((x) => gap(a, x))) - Math.max(...pcs.map((x) => gap(b, x))))[0];
  if (!root) return null;
  const note = (n) => pcs.find((x) => gap(root, x) === n), third = half(root, note(2)), fifth = note(4) ? half(root, note(4)) : 7, seventh = note(6) ? half(root, note(6)) : null;
  return third === 3 || third === 4 ? { root, third, fifth, seventh } : null;
}
const scaleNote = (key, pc) => { const d = pcDegree(key, pc); return Boolean(d) && (/^[1-7]$/.test(d) || (key.mode === 'minor' && d === '#7')); };
/** Roman numeral of a chord in a key: "V7", "vi", "vii°", and for a borrowed dominant "V7/IV". `next` is the chord after it, {root}. */
export function numeralOf(pcs, key, next = null) {
  const c = chordOf(pcs); if (!c) return null;
  const { root, third, fifth, seventh } = c, sign = (fifth === 6 ? (seventh === 10 ? 'ø' : '°') : fifth === 8 ? '+' : '') + (seventh === null ? '' : '7'), cased = (d, low) => (low ? ROMAN[d].toLowerCase() : ROMAN[d]);
  const degree = pcDegree(key, root); if (pcs.every((pc) => scaleNote(key, pc)) && degree) return cased(degree.at(-1), third === 3) + sign;
  const major = third === 4 && fifth === 7 && (seventh === null || seventh === 10), dim = third === 3 && fifth === 6, leads = (by, step) => STEPS.map((_, i) => degreePc(key, String(i + 1))).find((x) => half(root, x) === by && (STEPS.indexOf(x.step) - STEPS.indexOf(root.step) + 7) % 7 === step);
  const name = (x) => { const d = pcDegree(key, x), up = degreePc(key, String(((Number(d) + 1) % 7) + 1)); return cased(d, half(x, up) === 3); };
  const goal = major ? leads(5, 3) : dim ? leads(1, 1) : null;
  if (goal && !samePc(goal, key.tonic)) return `${major ? 'V' : 'vii'}${sign}/${name(goal)}`;
  const two = third === 3 && !goal ? leads(10, 6) : null; // the chord before a borrowed dominant
  if (two && next && !samePc(two, key.tonic) && (samePc(next.root, two) || half(two, next.root) === 7)) return `ii${sign}/${name(two)}`;
  return degree ? `${/^[b#]/.test(degree) && !(key.mode === 'minor' && degree === '#7') ? (degree[0] === 'b' ? '♭' : '♯') : ''}${cased(degree.at(-1), third === 3)}${sign}` : null;
}
/** One numeral or null for each chord of the list; a six-four that waits on the dominant counts with it. */
function numerals(list) {
  const pcs = list.map((x) => [x.bass, ...x.tones.map((t) => t.pc)].filter((p, i, l) => l.findIndex((o) => samePc(o, p)) === i));
  return list.map((x, i) => {
    const c = chordOf(pcs[i]), after = pcs.slice(i + 1, i + 3).map(chordOf).find(Boolean);
    if (c && samePc(c.root, x.key.tonic) && samePc(x.bass, degreePc(x.key, '5')) && list[i + 1] && samePc(list[i + 1].bass, x.bass)) return null;
    if (c && samePc(c.root, degreePc(x.key, '3')) && samePc(x.bass, degreePc(x.key, '5')) && c.seventh === null) return 'V'; // the sixth over 5 stands for its fifth
    return numeralOf(pcs[i], x.key, after);
  });
}

function cadences(r, G) {
  const out = [], names = numerals(r.list);
  for (let k = 1; k < G.length; k++) {
    const g = G[k], p = G[k - 1], key = g.key, was = pcDegree(key, p.bass), before = G[k - 2], prior = before && pcDegree(key, before.bass), seventh = was === '5' && p.parts.some((x) => ['4', '2'].every((d) => x.pcs.some((pc) => samePc(pc, degreePc(key, d))))), led = sounds(p, lead(key)) || seventh, triad = !g.ns.has(6) && !g.ns.has(4);
    const done = (id, weight, extra = {}) => out.push({ from: k - 1, to: k, id, key, weight, prep: 2, ...extra });
    if (p.end) continue; // a phrase begins here
    const ready = !before?.end && /^(4|#4|2|6)$/.test(prior ?? ''), way = was === '5' ? stages(r, p, key) : '', inner = ready && r.strong(g.q0) && p.q1 - p.q0 >= r.beat - E;
    if (was === '5' && led) {
      const tonic = g.d === '1' && triad, sung = topHas(r, g, key, '1');
      const id = /L4L$/.test(way) && p.q1 - p.q0 >= 2 * r.beat - E ? 'cad_double' : /4L$/.test(way) ? 'cad_compound' : 'cad_simple';
      if (tonic && (g.end || (inner && (sung || id !== 'cad_simple')))) done(id, 20 + (g.end ? 10 : 0));
      else if (/^6$/.test(g.d ?? '') && triad && (g.end || (inner && id !== 'cad_simple'))) done('cad_deceptive', 18);
      else if (g.d === '3' && !triad && (g.end || (inner && id !== 'cad_simple'))) done('cad_evaded', 16);
      if (tonic || g.end) continue;
    }
    if (g.d === '4' && was === '5' && led && g.parts[0].ns.has(2) && G[k + 1] && pcDegree(key, G[k + 1].bass) === '3' && ready && /4/.test(way)) out.push({ from: k - 1, to: k + 1, id: 'cad_evaded', key, weight: 16, prep: 2 });
    if (!g.end) continue;
    const before0 = out.length;
    if (g.d === '5' && sounds(g, lead(key)) && was !== '5') {
      if (key.mode === 'minor' && was === '6' && p.parts.some((s) => s.ns.has(6))) done('cad_phrygian', 28, { prep: 1 });
      else if (was === '#4' && prior === '4' && topHas(r, g, key, lead(key) && (key.mode === 'major' ? '7' : '#7'))) out.push({ from: k - 2, to: k, id: 'sch_converging', key, weight: 28, prep: 1 });
      else done('cad_half', 26, { prep: 1 });
    } else if (g.d === '1' && triad) {
      if (was === '2' && led) done('ren_tenor', 24, { prep: 1 });
      else if (was === '4' && !p.parts.some((x) => x.len >= r.beat - E && x.pcs.some((pc) => samePc(pc, lead(key))))) done('ren_plagal', 22, { prep: 0 });
    }
    // a line that ends in another way is told by its last chord and the step of the bass
    const last = names.slice(g.from, g.to + 1).findLast(Boolean);
    if (out.length === before0 && !out.some((x) => x.to === k) && last && was && g.d) done('', 24, { prep: 0, close: last, label: `Close on ${last}${scaleNote(key, p.bass) && scaleNote(key, g.bass) ? `, bass ${sharp(was)} to ${sharp(g.d)}` : ''}` });
  }
  return out;
}

const mod7 = (n) => ((n % 7) + 7) % 7;
const step = (a, b) => (a.pitch && b.pitch ? mod7(dia(b.pitch) - dia(a.pitch)) : null), semitones = (a, b) => { const s = (((midi({ ...b.bass, octave: 4 }) - midi({ ...a.bass, octave: 4 })) % 12) + 12) % 12; return s > 6 ? s - 12 : s; };
/** Two moves of the bass in turn, or one direction by step. */
const PAIRS = [[3, 3, 'seq_fifths'], [4, 1, 'seq_romanesca'], [5, 1, 'seq_down3_up2'], [2, 6, 'seq_up3_down2'], [4, 4, 'seq_rising_fifths']];
function motions(r, G) {
  const out = [];
  const longest = (k, test) => { let n = 0; while (k + n + 1 < G.length && test(G[k + n], G[k + n + 1], n)) n++; return n; };
  for (let k = 0; k < G.length - 1; k++) {
    const key = G[k].key;
    for (const [a, b, id] of PAIRS) { const n = longest(k, (x, y, i) => step(x, y) === (i % 2 ? b : a)); if (n >= 4) out.push({ from: k, to: k + n, id, key, weight: 10 + n, least: 5 }); }
    for (const dir of [1, -1]) {
      const c = longest(k, (x, y) => semitones(x, y) === dir);
      if (c >= 3) out.push({ from: k, to: k + c, id: 'seq_chromatic', key, weight: 12 + c, least: 4 });
      const turn = (g, a, b) => { const i = g.parts.findIndex((s) => s.ns.has(a) && !s.ns.has(b)); return i >= 0 && g.parts.slice(i + 1).some((s) => s.ns.has(b) && !s.ns.has(a)); };
      const [a, b, id] = dir > 0 ? [5, 6, 'seq_step56'] : [7, 6, 'seq_step76'], steps = (x, y) => step(x, y) === mod7(dir), chain = longest(k, (x, y) => steps(x, y) && turn(x, a, b));
      if (chain >= 3 || (chain === 2 && turn(G[k + 2], a, b))) out.push({ from: k, to: k + chain, id, key, weight: 12 + chain, least: 3 });
      const n = longest(k, (x, y) => steps(x, y) && samePc(x.key.tonic, y.key.tonic) && !x.end);
      if (n >= 3) out.push({ from: k, to: k + n, scale: dir, key, weight: 6 + Math.min(n, 5) });
    }
    const held = longest(k, (x, y) => step(x, y) === 6 && x.parts.slice(1).some((s) => s.ns.has(2)) && !x.parts[0].ns.has(2));
    if (held >= 1) out.push({ from: k, to: k + held, id: held > 1 ? 'sus_chain' : 'sus_23', key, weight: held > 1 ? 11 + held : 4, least: 2 });
  }
  G.forEach((g, k) => {
    const kinds = new Set(g.parts.filter((s) => s.len >= r.beat / 2 - E).map((s) => [...s.ns].sort().join('')));
    if (g.q1 - g.q0 >= Math.max(1.5 * r.bar, 4 * r.beat) - E && kinds.size >= 3 && g.parts.some((s) => s.ns.has(4) || s.ns.has(2)) && /^[15]$/.test(g.d ?? '')) out.push({ from: k, to: k, id: g.d === '1' ? 'ped_tonic' : 'ped_dominant', key: g.key, weight: 9 });
  });
  return out;
}

/** Degrees of bass and tune. A place in the bass may offer several degrees; "-" = the tune is free. */
const SCHEMATA = [
  ['sch_prinner', '4 3 2 1', '6 5 4 3', 15], ['sch_prinner', '4 3 2 5 1', '6 5 4 - 3', 16],
  ['sch_do_re_mi', '1 7,5 1', '1 2 3', 9], ['sch_meyer', '1 2,5 7,5 1', '1 7 4 3', 15], ['sch_sol_fa_mi', '1 2 7,5 1', '5 4 4 3', 13],
  ['sch_romanesca', '1 7,5 6 3', '- - - -', 13], ['sch_comma', '7 1', '4 3', 3],
];
function schemata(r, G) {
  const out = [], minor = (d) => (d === '7' ? '#7' : d);
  for (const [id, bass, top, weight] of SCHEMATA) {
    const B = bass.split(' ').map((x) => x.split(',')), T = top.split(' ');
    for (let k = 0; k + B.length <= G.length; k++) {
      const span = G.slice(k, k + B.length), key = span.at(-1).key, tr = (d) => (key.mode === 'minor' ? minor(d) : d), falls = id === 'sch_romanesca' && key.mode === 'minor';
      if (span.slice(0, -1).some((g) => g.end)) continue;
      if (span.every((g, i) => (B[i].some((d) => (falls ? d : tr(d)) === pcDegree(key, g.bass))) && (T[i] === '-' || topHas(r, g, key, tr(T[i]))))) out.push({ from: k, to: k + B.length - 1, id, key, weight: weight + (id === 'sch_do_re_mi' && k && !G[k - 1].end ? -4 : 0) });
    }
  }
  // two dominants with their chords, a step lower (Fonte) or higher (Monte) the second time
  const resolves = (a, b) => { if (!a || !b || a.end) return false; const up = semitones(a, b), leading = { ...b.bass }, third = lead({ tonic: leading, mode: 'major' }); return (up === 1 || step(a, b) === 3) && sounds(a, third) && !b.ns.has(6) && !b.ns.has(4); };
  for (let k = 0; k + 3 < G.length; k++) {
    if (!resolves(G[k], G[k + 1]) || !resolves(G[k + 2], G[k + 3])) continue;
    const by = semitones(G[k + 1], G[k + 3]), minorFirst = sounds(G[k + 1], degreePc({ tonic: G[k + 1].bass, mode: 'minor' }, '3'));
    // the second goal of a Fonte is the tonic, a Monte goes to 4 and 5: of the home key, or of the key before or after
    const near = [r.home, G[k].key, G[k - 1]?.key, G[k + 4]?.key ?? G[k + 3].key].filter(Boolean), goals = (a, b) => near.some((key) => pcDegree(key, G[k + 1].bass) === a && pcDegree(key, G[k + 3].bass) === b && near.slice(0, 1).concat(G[k + 4]?.key ?? []).includes(key));
    if (by === -2 && minorFirst && goals('2', '1')) out.push({ from: k, to: k + 3, id: 'sch_fonte', key: { tonic: G[k + 3].bass, mode: 'major' }, weight: 17 });
    if (by === 2 && !minorFirst && goals('4', '5')) out.push({ from: k, to: k + 3, id: 'sch_monte', key: G[k + 3].key, weight: 17 });
  }
  G.forEach((g, k) => {
    const key = g.key;
    if (g.d === '4' && g.q1 - g.q0 >= 2 * r.beat - E && g.to > g.from && G[k + 2] && !g.end && pcDegree(key, G[k + 1].bass) === '#4' && pcDegree(key, G[k + 2].bass) === '5') out.push({ from: k, to: k + 2, id: 'sch_indugio', key, weight: 14 });
    if (g.d === '4' && g.parts.some((s) => s.ns.has(2) && s.pcs.some((p) => samePc(p, lead(key)))) && G[k + 1] && pcDegree(key, G[k + 1].bass) === '3' && G[k + 1].ns.has(6)) out.push({ from: k, to: k + 1, id: 'sch_passo_indietro', key, weight: 3 });
    const flat = g.d === '1' && degreePc(key, 'b7'), order = flat ? g.parts.map((s) => (s.pcs.some((p) => samePc(p, lead(key))) ? 'L' : s.pcs.some((p) => key.mode === 'major' && samePc(p, flat)) ? 'b' : '')).join('') : '';
    if (/bL/.test(order) && k && plain(pcDegree(key, G[k - 1].bass)) === '5') out.push({ from: k, to: k, id: 'sch_quiescenza', key, weight: 12 });
  });
  return out;
}

const NAMED_BY_TOP = new Set(['sch_prinner', 'sch_do_re_mi', 'sch_meyer', 'sch_sol_fa_mi', 'sch_comma']);
/** Degree of the root: the note over which the others stand in thirds. Without one the bass counts. */
function rootOf(g) {
  const pcs = g.parts[0].pcs, apart = (a, b) => (STEPS.indexOf(b.step) - STEPS.indexOf(a.step) + 7) % 7;
  const roots = pcs.filter((a) => pcs.every((b) => [0, 2, 4, 6].includes(apart(a, b))) && pcs.some((b) => apart(a, b) === 2)).sort((a, b) => Math.max(...pcs.map((x) => apart(a, x))) - Math.max(...pcs.map((x) => apart(b, x))));
  return plain(pcDegree(g.key, roots[0] ?? g.bass)) ?? null;
}

/** What the rule of the octave explains is named by its degrees, other runs are scales. Fewer than five notes are only a piece of a scale: the drill is the same, the name is smaller. */
function scaleName(G, { from, to, dir }) {
  const run = G.slice(from, to + 1), up = dir > 0, name = (g) => plain(g.d), right = run.filter((g) => byRule(g, up)).length;
  const last = up && name(run.at(-1)) === '1' ? '8' : name(run.at(-1)), first = !up && name(run[0]) === '1' ? '8' : name(run[0]);
  return right >= Math.max(3, run.length * 0.7) && first !== last ? { id: up ? 'ro_up' : 'ro_down', label: `${run.length >= 5 ? 'Rule of the octave' : up ? 'Rising scale' : 'Falling scale'}, ${first} to ${last}` } : { id: '', label: up ? 'Rising scale' : 'Falling scale' };
}
/** The weightiest first. Neighbours may share a bass note; a scale or a chain gives way and keeps what is left of it. `fixed` has its place already. */
function choose(G, found, fixed) {
  const taken = [...fixed], lone = (x) => x.from === x.to;
  const apart = (x, t) => (lone(x) || lone(t) ? x.from > t.to || x.to < t.from : x.from >= t.to || x.to <= t.from), free = (x) => taken.every((t) => apart(x, t));
  const trim = (x) => {
    let { from, to } = x;
    for (const t of taken) { if (apart({ from, to }, t)) continue; if (t.from - from >= to - t.to) to = t.from; else from = t.to; }
    return to - from + 1 >= (x.least ?? 4) ? { ...x, from, to } : null;
  };
  const scale = (x) => {
    const y = trim(x), name = y && scaleName(G, { ...y, dir: x.scale });
    return name && (name.id || y.to - y.from >= 4) ? { ...y, ...name } : null;
  };
  for (const x of found.sort((a, b) => b.weight - a.weight || a.from - b.from)) { const y = x.scale ? scale(x) : x.least ? trim(x) : x; if (y && free(y)) taken.push(y); }
  // a cadence takes in what prepares it, if nothing else needs it
  for (const t of taken.sort((a, b) => a.from - b.from)) for (let n = 0; n < (t.prep ?? 0) && t.from; n++) {
    const p = G[t.from - 1], d = pcDegree(t.key, p.bass);
    if (p.end || !/^(1|2|3|4|#4|6|#6)$/.test(d ?? '') || (n && !/^(1|3|6)$/.test(d)) || !taken.every((o) => o === t || apart({ from: t.from - 1, to: t.to }, o))) break;
    t.from--;
  }
  return taken.sort((a, b) => a.from - b.from || a.to - b.to);
}

/** Does a chord belong to the plain scale of a key? In minor the raised 7 of the dominant counts as its own. */
const belongs = (x, key) => [x.bass, ...x.tones.map((t) => t.pc)].every((pc) => { const d = pcDegree(key, pc); return d && (/^[1-7]$/.test(d) || (key.mode === 'minor' && d === '#7')); });
/** Where the key changes: the chord both keys share, and the first note that only the new key has. `i` is the first harmony of the new key. */
function turnings(list) {
  const out = [];
  list.forEach((x, i) => {
    const old = list[i - 1];
    if (!old || old.key === x.key) return;
    let signal = null;
    for (let k = i; k < list.length && list[k].key === x.key && !signal; k++) for (const pc of [list[k].bass, ...list[k].tones.map((t) => t.pc)]) { const d = pcDegree(old.key, pc); const fresh = !d || !(/^[1-7]$/.test(d) || (old.key.mode === 'minor' && d === '#7')), own = pcDegree(x.key, pc); if (fresh && own && (/^[1-7]$/.test(own) || (x.key.mode === 'minor' && own === '#7'))) { signal = own; break; } }
    out.push({ i, pivot: belongs(x, old.key) && belongs(x, x.key) ? { harmony: x.h.id, oldDegree: pcDegree(old.key, x.bass), newDegree: pcDegree(x.key, x.bass), signal } : null, signal });
  });
  return out;
}

/** A place without a cadence of its own that lasts less than two bars has not changed the key: its chords are borrowed. They go to the neighbour that explains them better. */
function settle(r, patterns) {
  const { list } = r, spans = [];
  list.forEach((x, i) => { if (spans.at(-1)?.key === x.key) spans.at(-1).to = i; else spans.push({ key: x.key, relation: x.relation, from: i, to: i }); });
  const foreign = (s, key) => list.slice(s.from, s.to + 1).reduce((n, x) => n + [x.bass, ...x.tones.map((t) => t.pc)].filter((pc) => !/^[1-7]$/.test(pcDegree(key, pc) ?? '')).length, 0);
  const weak = spans.filter((s, n) => spans.length > 1 && list[s.to].q1 - list[s.from].q0 < 2 * r.bar - E && !patterns.some((p) => /^(cad_|ren_tenor)/.test(p.id) && p.key === s.key && p.q1 > list[s.from].q0 + E && p.q1 <= list[s.to].q1 + E) && !((n === 0 || n === spans.length - 1) && s.key === r.home))
    .sort((a, b) => list[a.to].q1 - list[a.from].q0 - (list[b.to].q1 - list[b.from].q0))[0];
  if (!weak) return false;
  const n = spans.indexOf(weak), to = [spans[n - 1], spans[n + 1]].filter(Boolean).sort((a, b) => foreign(weak, a.key) - foreign(weak, b.key))[0];
  for (let i = weak.from; i <= weak.to; i++) { list[i].key = to.key; list[i].relation = to.relation; }
  return true;
}

/** @param {object} ex an exercise @param {number[]} ends ends of the phrases in quarters
 *  @param {{given?: boolean, ownTop?: boolean, fixed?: object[]}} [o] given: the harmonies already carry their local keys; ownTop = false: the top voice is a suggestion of ours, so no schema is named after it; fixed: patterns {id, label, q0, q1, key, relation} that stay
 *  @returns {{patterns: {id:string,label:string,key:object,relation:string,q0:number,q1:number}[], keys: {key:object,relation:string}[], turns: {i:number,pivot:object|null,signal:string|null}[], groups: object[]}} one key for each harmony */
export function readPatterns(ex, ends = [], { given = false, ownTop = true, fixed = [] } = {}) {
  const r = reading(ex, ends), { list } = r;
  if (given) for (const x of list) x.tones = [...x.tones, ...x.h.tones.map((d) => ({ pc: degreePc(x.h.key, d) }))]; // printed tones count even where the hand has no room for them
  const path = given ? list.map((x) => ({ key: x.h.key, relation: ex.keys.findLast((k) => num(k.start) <= x.q0 + E).relation })) : localKeys(list.map((x) => ({ ...x, close: r.closes(x.q0, x.q1) })), ex.key);
  list.forEach((x, i) => { x.key = path[i].key; x.relation = path[i].relation; });
  r.home = list.find((x) => x.key.mode === ex.key.mode && samePc(x.key.tonic, ex.key.tonic))?.key;
  let G = null, patterns = null;
  const keyUntil = (q) => { const { key, relation } = list.findLast((x) => x.q0 < q - E); return { key, relation }; }; // a bass note may arrive in one key and go on in the next
  const read = () => {
    G = groupsOf(r);
    const moves = motions(r, G), chained = (f) => /^ro_/.test(f.id) && G.filter((g, n) => g.q0 >= f.q0 - E && g.q1 <= f.q1 + E && moves.some((m) => /^(seq_step|sus_)/.test(m.id) && m.from <= n && n <= m.to)).reduce((sum, g) => sum + g.q1 - g.q0, 0) > 0.6 * (f.q1 - f.q0); // a scale that carries a chain of suspensions is that chain
    const own = fixed.filter((f) => !chained(f)).map((f) => { const from = Math.max(0, G.findLastIndex((g) => g.q0 <= f.q0 + E)), to = Math.max(from, G.findLastIndex((g) => g.q0 < f.q1 - E)), dir = { ro_up: 1, ro_down: -1 }[f.id]; return { ...f, from, to, own: f, ...(dir ? { label: scaleName(G, { from, to, dir }).label } : {}) }; });
    const found = [...cadences(r, G), ...moves, ...schemata(r, G)].filter((x) => ownTop || !NAMED_BY_TOP.has(x.id));
    patterns = choose(G, found, own).map((t) => (t.own ? { ...t.own, label: t.label, ...keyUntil(t.own.q1) } : { id: t.id, label: t.label ?? standaloneLabel(t.id) ?? BLOCK_BY_ID[t.id].label, key: t.key, relation: list[G[t.to].to].relation, ...(t.close ? { short: t.close, close: true } : {}), q0: G[t.from].q0, q1: G[t.to].q1 }));
  };
  read();
  while (settle(r, patterns)) read();
  // a piece that leaves home within its first two bars stays there until the pattern in which that happens is over, if home has all its chords
  const away = list.findIndex((x) => x.key !== list[0].key), run = away > 0 && list[0].key === r.home && list[away].q0 < 2 * r.bar - E && patterns.find((p) => !/^(cad_|ren_|sch_)/.test(p.id) && p.q0 < list[away].q0 - E && p.q1 > list[away].q0 + E);
  if (run) {
    const last = G.findLast((g) => g.q0 < run.q1 - E), rest = list.slice(away).filter((x) => x.q0 < last.q0 - E);
    if (rest.every((x) => x.key === list[away].key && belongs(x, r.home))) { for (const x of rest) { x.key = r.home; x.relation = list[0].relation; } run.key = r.home; run.relation = list[0].relation; }
  }
  // the chord before a change, if both keys have it and no phrase ends there, is where the new key begins
  for (let i = 2; i < list.length; i++) {
    const [old, x] = [list[i - 1], list[i]];
    if (old.key !== x.key && !belongs(x, old.key) && list[i - 2].key === old.key && !r.closes(old.q0, old.q1) && !patterns.some((p) => /^cad_/.test(p.id) && p.key === old.key && Math.abs(p.q1 - old.q1) < E) && belongs(old, x.key) && belongs(old, old.key)) { old.key = x.key; old.relation = x.relation; i++; }
  }
  return { keys: list.map(({ key, relation }) => ({ key, relation })), patterns, turns: turnings(list), numerals: numerals(list), groups: groupsOf(r).map((g) => ({ q0: g.q0, q1: g.q1, pitch: g.pitch, key: g.key, degree: g.d, root: rootOf(g) })) };
}
