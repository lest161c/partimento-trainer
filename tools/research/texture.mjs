// How the romantic combinations are played, set beside real piano music.
//   node tools/research/texture.mjs [seeds = 4] [combination, or several with commas]   composes them as the page does; a table, then the whole store
//   node tools/research/texture.mjs --show SEED [--bars 1-8] combination                 one piece as text, to be read: both hands, position:notes~length, * = tune
//   --pieces adds one line for each piece. More seeds or more pieces: at most 4 threads.
// The ranges were measured on 344 scores (62 lyric pieces, 14 waltzes and 56 mazurkas are compared); only numbers are kept here, no notes. Sources: first editions of
// Chopin by the NIFC (pl-wnifc/humdrum-chopin-first-editions) and craigsapp/chopin-preludes; the DCML corpora (Chopin mazurkas, Schumann op. 15, Grieg Lyric Pieces,
// Liszt Années de pèlerinage, Tchaikovsky op. 37a, Dvořák op. 8); Mutopia (Mendelssohn Songs without Words, Schubert D. 780, 899, 935, Schumann op. 28/2 and op. 68,
// Liszt Consolations, Brahms op. 39/10, 39/15, 118/2, Field Nocturne 5). Targets for the store are a judgement, not a measurement.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { generate } from '../../src/generate.js';
import { figurate } from '../../src/figuration/index.js';
import { COMBINATIONS, COMBINATION_BY_ID, combinationSettings, figurationOf } from '../../src/shared/combinations.js';
import { METRES } from '../../src/shared/constants.js';
import { midi } from '../../src/shared/pitch.js';
import { toNumber } from '../../src/shared/fraction.js';
import { tuneBelow } from '../../src/shared/staves.js';
import { completeSettings } from '../../src/ui/storage.js';

const { playOf } = await import('../../src/figuration/scenes.js').catch((e) => { if (e.code !== 'ERR_MODULE_NOT_FOUND') throw e; return { playOf: () => null }; });

/** What each kind of piece should keep to. [from, to]; the lyric numbers are roughly the middle 80 % of the real pieces. Widened a little in tests/romantic-presets.test.js. */
export const TARGETS = {
  lyric: { chordal: [0, 35], plain: [0, 20], indep: [50, 100], lh: [3.7, 12], onTune: [25, 75], tune: [2.5, 7], gap: [8, 17], bass: [38, 48], low: [0, 36], span: [12, 28], top: [36, 91], last: [0, 0.5], before: [0, 1] },
  waltz: { chordal: [20, 50], plain: [0, 20], indep: [3, 40], lh: [2.5, 3], onTune: [58, 86], tune: [3.2, 4.7], gap: [10, 16], bass: [42, 50], low: [0, 38], top: [45, 88], last: [0, 0.5], before: [0, 1] },
  mazurka: { chordal: [35, 65], plain: [0, 30], indep: [2, 26], lh: [2.4, 3.4], onTune: [70, 94], tune: [3.4, 4.7], gap: [10, 14], bass: [41, 50], low: [0, 40], top: [32, 87], last: [0, 0.5], before: [0, 1] },
  chords: { chordal: [70, 95], lh: [3.5, 4.5], onTune: [85, 100], tune: [3, 5], gap: [10, 13], bass: [33, 40], low: [0, 31], top: [50, 90], last: [0, 0.5], before: [0, 1] },
};
TARGETS.march = { ...TARGETS.lyric, indep: [18, 100] };
/** The targets for some pieces of one kind. A long bar of 12/8 holds more notes of the tune: 4 to 11 in the nocturnes measured. */
export const targetsOf = (rows) => { const t = TARGETS[kindOf(rows[0])]; return rows.every((r) => r.metre === '12/8') ? { ...t, tune: [3.5, 11.5] } : t; };
/** Real lyric pieces, for reading: 10, 50 and 90 %. */
const REAL = { chordal: '6 24 53', plain: '1 9 39', indep: '30 77 96', lh: '3.2 5.3 10.9', onTune: '26 49 74', tune: '2.5 4.4 6.9', gap: '8 12 17', bass: '38 44 50', low: '25 31 40', span: '9 17 28', top: '24 58 91', last: '.08 .17 .75', before: '.11 .8 1', alone: '0 26 57', same: '15 59 88', sounding: '2.5 3.3 4.3', rest: '1 6 17', harm: '1.6 2.5 3.5' };
export const MEASURES = Object.keys(REAL);
/** The targets a piece is held to: by its dance, or chordal if that way of playing was drawn. */
export const kindOf = (p) => (p.play?.first === 'full_chords' ? 'chords' : { waltz: 'waltz', mazurka: 'mazurka', funeral_march: 'march' }[COMBINATION_BY_ID[p.preset]?.genre] ?? 'lyric');

// ---- a piece as plain notes ----

/** @returns {{metre: number[], bars: number[], notes: [number, number, number, 0|1, string, boolean][]}} onset, length (quarters, ties joined), MIDI number, hand (1 = left), voice, whether it is the tune. */
export function pieceOf(ex) {
  const notes = [], bar = toNumber(METRES[ex.metre].bar);
  for (const v of ex.voices) {
    const open = new Map(), hand = v.staff === 2 || v.id === 'B' ? 1 : 0;
    for (const n of ex.notes[v.id]) for (const p of n.pitch ? [n.pitch, ...(n.with ?? [])] : []) {
      const m = midi(p), t = toNumber(n.start), d = toNumber(n.dur), o = open.get(m);
      if (n.tieStop && o && Math.abs(o[0] + o[1] - t) < 1e-6) { o[1] += d; continue; }
      const q = [t, d, m, v.id === 'S' && tuneBelow(ex, n.start) ? 1 : hand, v.id, v.id === 'S' && p === n.pitch]; open.set(m, q); notes.push(q);
    }
  }
  notes.sort((a, b) => a[0] - b[0] || a[2] - b[2]);
  return { metre: ex.metre.split('/').map(Number), bars: Array.from({ length: ex.bars + 1 }, (_, i) => i * bar).filter((b) => b <= toNumber(ex.length) + 1e-6), notes, harm: ex.harmonies?.map((h) => [toNumber(h.start), `${h.bass}:${h.tones}`]) };
}
/** The top line of the upper staff, for scores without named voices: the highest note struck, unless a higher one still sounds. */
export function skyline(notes) {
  const by = group(notes.filter((n) => n[3] === 0), (n) => n[0]), tune = new Set(); let live = [];
  for (const [t, l] of [...by].sort((a, b) => a[0] - b[0])) {
    live = live.filter((x) => x[0] + x[1] > t + 0.02);
    const top = l.reduce((a, b) => (b[2] > a[2] ? b : a));
    if (!live.some((x) => x[2] > top[2])) tune.add(top);
    live.push(...l);
  }
  return tune;
}

// ---- measures ----

const at = (x) => Math.round(x * 1000) / 1000, sorted = (l) => [...l].sort((a, b) => a - b), middle = (l) => sorted(l)[l.length >> 1] ?? null, share = (n, all) => (100 * n) / Math.max(1, all);
const median = (l) => { const s = sorted(l), k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };
const most = (l) => Math.max(0, ...[...group(l, (x) => x).values()].map((x) => x.length));
function group(list, of) { const out = new Map(); for (const x of list) { const k = typeof of(x) === 'number' ? at(of(x)) : of(x); if (!out.has(k)) out.set(k, []); out.get(k).push(x); } return out; }

/** Texture of every bar. A single notes in motion (broken chord, running line), R repeated chords, W a bass and then chords, F another busy figure, P slow free parts, B chords only together with the tune, H one held chord, . nothing. */
export function classes({ metre: [n, d], bars, notes }, tune = new Set(notes.filter((x) => x[5]))) {
  const beats = (n / ([6, 9, 12].includes(n) && d === 8 ? 3 : 1)) * (d === 2 ? 2 : 1), near = (x) => Math.round(x * 100) / 100;
  return bars.slice(1).map((end, k) => {
    const from = bars[k], sung = new Set(), under = new Map();
    for (const x of notes) if (x[0] >= from - 1e-3 && x[0] < end - 1e-3) { const t = near(x[0] - from); if (tune.has(x)) sung.add(t); else under.set(t, [...(under.get(t) ?? []), x[2]]); }
    const times = sorted(under.keys()), c = times.length; if (!c) return '.';
    const chords = times.map((t) => under.get(t)), sets = chords.map((l) => String(sorted(new Set(l)))), one = chords.filter((l) => l.length === 1).length / c, [first, ...rest] = chords, low = Math.min(...first);
    const again = sets.slice(1).filter((s, i) => s === sets[i]).length / Math.max(1, c - 1), busy = c >= 1.5 * beats;
    const bass = times[0] < 0.01 && rest.length && (first.length === 1 || Math.max(...first) - low === 12) && rest.filter((l) => l.length > 1 && Math.min(...l) >= low + 5).length >= Math.max(1, rest.length * 0.45);
    if (busy && one >= 0.6) return 'A';
    if (busy && again >= 0.5) return 'R';
    if (bass) return 'W';
    if (c === 1) return 'H';
    if (times.filter((t) => sung.has(t)).length / c >= 0.99 && one < 0.5) return 'B';
    return busy ? 'F' : 'P';
  });
}
/** Stretches of equal bars: [texture, first bar, bars]. Lasting = four bars or more. */
export function stretches(list) { const out = []; list.forEach((x, i) => { if (out.at(-1)?.[0] === x) out.at(-1)[2]++; else out.push([x, i, 1]); }); return out; }
export const lasting = (list) => stretches(list).filter((x) => x[2] >= 4 && x[0] !== '.');

/** @param {object} piece see pieceOf @param {Set} [tune] default: the notes marked as tune. Shares in %, registers in MIDI numbers, attacks for each bar. */
export function measure(piece, tune = new Set(piece.notes.filter((n) => n[5]))) {
  const { metre, bars, notes } = piece, full = (4 * metre[0]) / metre[1], count = bars.length - 1, long = (bars.at(-1) - bars[0]) / full, under = notes.filter((n) => !tune.has(n)), T = [...tune];
  const barOf = (t) => { let k = -1; while (k + 1 < bars.length && bars[k + 1] <= t + 1e-3) k++; return k; };
  const all = group(notes, (n) => n[0]), low = group(under, (n) => n[0]), sung = new Set(T.map((n) => at(n[0]))), held = (t) => notes.some((n) => n[0] < t - 0.02 && n[0] + n[1] > t + 0.02);
  const block = [...all].filter(([t, l]) => l.length >= 3 && new Set(l.map((n) => n[3])).size === 2 && !held(t)).length;
  const chordal = [...low].filter(([t, l]) => sung.has(t) && l.length >= 2 && l.some((n) => n[3] === 1) && !held(t)).length;
  const inBar = Array.from({ length: count }, () => ({ tune: [], under: [] })); for (const n of notes) inBar[barOf(n[0])]?.[tune.has(n) ? 'tune' : 'under'].push(n);
  let indep = 0, longTune = 0, rest = 0; const rhythms = [], bass = [], mid = [];
  inBar.forEach((b, k) => {
    const rel = (n) => at(n[0] - bars[k]), t = new Set(b.tune.map(rel)), u = sorted(new Set(b.under.map(rel))), everyone = [...b.tune, ...b.under].map((n) => n[2]), floor = Math.min(...b.under.map((n) => n[2]));
    if (u.filter((x) => !t.has(x)).length >= 2) indep++;
    rhythms.push(String(u)); if (everyone.length) bass.push(Math.min(...everyone));
    mid.push(...b.under.map((n) => n[2]).filter((m) => m > floor)); if (b.tune.some((n) => n[1] >= full / 2 - 1e-3)) longTune++;
    const from = bars[k], to = bars[k + 1]; let covered = 0, p = from;
    for (const [a, z] of notes.filter((n) => n[3] === 0 && n[0] < to && n[0] + n[1] > from).map((n) => [Math.max(n[0], from), Math.min(n[0] + n[1], to)]).sort((a, b2) => a[0] - b2[0] || a[1] - b2[1])) if (z > p) { covered += z - Math.max(p, a); p = z; }
    rest += 1 - covered / (to - from);
  });
  const inner = count > 4 ? rhythms.slice(1, -1) : rhythms, attacks = (hand) => new Set(notes.filter((n) => n[3] === hand).map((n) => at(n[0]))).size / long;
  const perBar = bars.slice(1).map((end, k) => new Set(notes.filter((n) => n[0] >= bars[k] - 1e-3 && n[0] < end - 1e-3).map((n) => at(n[0] - bars[k]))).size), usual = median(perBar.filter(Boolean));
  const spans = bars.slice(1).flatMap((end, k) => { const l = notes.filter((n) => n[3] === 1 && n[0] >= bars[k] - 1e-3 && n[0] < end - 1e-3).map((n) => n[2]); return l.length > 3 ? [Math.max(...l) - Math.min(...l)] : []; });
  const kinds = classes(piece, tune), together = [...low.keys()].filter((t) => sung.has(t)).length, H = piece.harm?.filter((h, i, l) => h[0] !== null && (!i || l[i - 1][1] !== h[1])), m = middle(T.map((n) => n[2]));
  return { bars: count, chordal: share(chordal, low.size), plain: share(kinds.filter((k) => k === 'B' || k === 'H').length, count), indep: share(indep, count), lh: attacks(1), rh: attacks(0), onTune: share(together, low.size), tune: T.length / long,
    gap: mid.length && T.length ? m - middle(mid) : null, bass: middle(bass), low: Math.min(...bass), high: m, span: spans.length ? middle(spans) : null, top: share(most(inner), inner.length), last: perBar.at(-1) / usual, before: perBar.at(-2) / usual,
    alone: share([...sung].filter((t) => !low.has(t)).length, sung.size), same: share(inner.slice(1).filter((x, i) => x === inner[i]).length, inner.length - 1), sounding: notes.reduce((s, n) => s + n[1], 0) / (bars.at(-1) - bars[0]), rest: share(rest, count),
    block: share(block, all.size), lone: share([...all.values()].filter((l) => l.length === 1).length, all.size), struck: notes.length / all.size, longTune: share(longTune, count), harm: H?.length ? new Set(H.map((h) => h[0])).size / long : null,
    below: share(T.filter((n) => n[3] === 1).length, T.length), kinds: kinds.join('') };
}
/** The lasting textures by ear, not by name: kind, hand that moves (L, R, or both) and attacks a beat, such as "A L 2". */
export function texturesOf(piece, kinds = classes(piece)) {
  const [n, d] = piece.metre, quarters = [6, 9, 12].includes(n) && d === 8 ? 1.5 : 4 / d;
  return [...new Set(lasting(kinds).map(([kind, from, bars]) => {
    const l = piece.notes.filter((x) => !x[5] && x[0] >= piece.bars[from] - 1e-3 && x[0] < piece.bars[from + bars] - 1e-3), on = (h) => new Set(l.filter((x) => h === null || x[3] === h).map((x) => at(x[0]))).size, all = on(null);
    const hand = on(1) > 0.75 * all ? (on(0) > 0.75 * all ? 'LR' : 'L') : on(0) > 0.75 * all ? 'R' : 'LR';
    return `${kind} ${hand} ${Math.max(0.5, Math.round((all / (piece.bars[from + bars] - piece.bars[from])) * quarters))}`;
  }))];
}

// ---- our pieces ----

export const ROMANTIC = COMBINATIONS.filter((x) => x.language === 'romantic').map((x) => x.id);
const bpmOf = (ex, s) => { const t = ex.tempo ?? s.tempo; return typeof t === 'number' ? t : t?.bpm ?? null; };
export const settingsOf = (id, seed) => ({ ...completeSettings(combinationSettings(id, { seed })), surplus: 'draw' });
/** As tryCombination in src/ui/main.js and the practice page do it. */
export function compose(id, seed) { const s = settingsOf(id, seed), choice = figurationOf(COMBINATION_BY_ID[id], {}); return { settings: s, ex: figurate(generate(s).exercise, choice) }; }
export function study(id, seed) {
  const { settings: s, ex } = compose(id, seed), p = pieceOf(ex), m = measure(p), play = playOf(ex.settings ?? s), first = Math.min(...p.notes.map((n) => n[0]));
  return { preset: id, seed, mode: s.key.mode, metre: ex.metre, tempo: bpmOf(ex, s), play: play && { id: play.id, first: play.first }, patterns: ex.figuration?.patterns ?? [], opening: ex.blocks[0]?.id,
    upbeat: Boolean(ex.pickup ?? ex.upbeat) || Math.abs(first) > 1e-3, textures: texturesOf(p, [...m.kinds]), lasting: new Set(lasting([...m.kinds]).map((x) => x[0])).size, ...m };
}
/** Composes the cases [id, seed] in at most four threads. A case without a solution comes back as { failed }. */
export async function studies(cases, threads = 4) {
  const todo = cases.map((c, i) => [i, ...c]), out = [];
  await Promise.all(Array.from({ length: Math.min(4, threads, todo.length) }, () => new Promise((done, fail) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { texture: true } }), give = () => { const c = todo.shift(); if (c) w.postMessage(c); else w.terminate().then(done); };
    w.on('message', ([i, r]) => { out[i] = r; give(); }); w.on('error', fail); give();
  })));
  return out;
}
export const mean = (rows, k) => { const l = rows.map((r) => r[k]).filter((x) => x !== null && x !== undefined); return l.length ? l.reduce((a, b) => a + b, 0) / l.length : null; };
/** Tempi within about a fifth of each other count as one. */
export const pace = (metre, tempo) => `${metre} ${Math.round(2 ** (Math.round(Math.log2(tempo) * 4) / 4))}`;
/** In how many different ways some pieces are played; all plain chords together are one. */
export const waysOf = (rows) => new Set(rows.flatMap((r) => r.textures).map((t) => (/^[BH]/.test(t) ? 'chords' : t))).size;
/** Shares over many pieces, largest first: [what, %]. */
export const shares = (list) => [...group(list, (x) => String(x))].map(([k, l]) => [k, share(l.length, list.length)]).sort((a, b) => b[1] - a[1]);

// ---- text ----

const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'], short = (x) => String(Number(x.toFixed(3)));
/** Bars as text; lengths only from a quarter on. */
export function text(piece, from = 1, to = Infinity) {
  const kinds = classes(piece);
  return piece.bars.slice(1).flatMap((end, k) => (k + 1 < from || k + 1 > to ? [] : [0, 1].map((hand) => {
    const on = group(piece.notes.filter((n) => n[3] === hand && n[0] >= piece.bars[k] - 1e-3 && n[0] < end - 1e-3), (n) => n[0] - piece.bars[k]);
    const line = [...on].sort((a, b) => a[0] - b[0]).map(([t, l]) => `${short(t)}:${l.sort((a, b) => a[2] - b[2]).map((n) => `${NAMES[n[2] % 12]}${Math.floor(n[2] / 12) - 1}${n[5] ? '*' : ''}${n[1] < 0.99 ? '' : `~${short(n[1])}`}`).join('+')}`).join('  ');
    return `${hand ? ` ${kinds[k]}` : String(k + 1).padStart(2)} ${'RL'[hand]}: ${line}`;
  }))).join('\n');
}

// ---- command line ----

const show = (x) => (x === null ? '-' : Math.abs(x) < 10 ? x.toFixed(Math.abs(x) < 2 ? 2 : 1) : String(Math.round(x))), cell = (s, n = 8) => String(s).padStart(n), list = (l, n = 8) => l.slice(0, n).map(([k, v]) => `${k} ${Math.round(v)} %`).join(', ');
const row = (name, rows, aim) => `${name.padEnd(24)}${MEASURES.map((k) => { const v = mean(rows, k), t = aim?.[k]; return cell(show(v) + (t && v !== null && (v < t[0] || v > t[1]) ? '!' : ' ')); }).join('')}`;
async function main(args) {
  const option = (name) => { const i = args.indexOf(name); return i < 0 ? null : args.splice(i, 2)[1]; }, seed = option('--show'), range = option('--bars'), each = args.includes('--pieces'), plain = args.filter((a) => a !== '--pieces');
  const names = plain.filter((a) => !/^\d+$/.test(a)).flatMap((a) => a.split(',')), seeds = Number(plain.find((a) => /^\d+$/.test(a)) ?? 4), ids = names.length ? names : ROMANTIC, wrong = ids.find((id) => !ROMANTIC.includes(id));
  if (wrong) { console.error(`unknown combination: ${wrong}. There are: ${ROMANTIC.join(' ')}`); process.exitCode = 1; return; }
  if (seed !== null) {
    for (const id of ids) {
      const { ex, settings: s } = compose(id, Number(seed)), p = pieceOf(ex), [from, to] = (range ?? '1-999').split('-').map(Number), play = playOf(ex.settings ?? s);
      console.log(`${id} ${seed}: ${s.key.tonic} ${s.key.mode}, ${ex.metre} at ${bpmOf(ex, s)}, ${ex.bars} bars, form ${(ex.form?.sections ?? []).map((q) => `${q.letter}@${Math.floor(toNumber(q.start) / p.bars[1]) + 1}`).join(' ')}, blocks ${ex.blocks.map((b) => b.id).join(' ')}`);
      console.log(`played: ${play?.id ?? '-'}, ${ex.figuration?.patterns.join(' ') ?? 'no figuration'}; textures ${texturesOf(p).join(', ') || 'none lasting'}\n${text(p, from, to ?? from)}\n`);
    }
    return;
  }
  const all = await studies(ids.flatMap((id) => Array.from({ length: seeds }, (_, i) => [id, i + 1]))), rows = all.filter((r) => !r.failed);
  console.log(`${'means'.padEnd(24)}${MEASURES.map((k) => cell(`${k} `)).join('')}   ! = outside the target`);
  for (const id of ids) for (const [kind, mine] of group(rows.filter((r) => r.preset === id), kindOf)) {
    console.log(row(`${id}${kind === 'chords' ? ' (chords)' : ''}`, mine, targetsOf(mine)));
    if (each) for (const r of mine) console.log(`${row(`  ${r.seed} ${r.mode} ${r.metre} ${r.tempo}`, [r], targetsOf([r]))}  ${r.play?.id ?? '-'} | ${r.kinds} | ${r.textures.join(', ')} | ${r.patterns.join(' ')}`);
  }
  const used = new Set(rows.map(kindOf));
  for (const [kind, t] of Object.entries(TARGETS)) if (used.has(kind)) console.log(`${`target ${kind}`.padEnd(24)}${MEASURES.map((k) => cell(t[k] ? `${t[k][0]}-${t[k][1]} ` : '')).join('')}`);
  console.log(`${'real lyric 10 50 90 %'.padEnd(24)}${MEASURES.map((k) => ` ${REAL[k].split(' ').map((x) => (Number(x) >= 10 ? Math.round(Number(x)) : x)).join('/')}`).join(' ')}`);
  const bars = [...rows.map((r) => r.kinds).join('')];
  console.log(`\n${rows.length} pieces, ${all.length - rows.length} without a solution`);
  console.log(`bars by texture      ${list(shares(bars), 9)}   (A single notes, R repeated, W bass and chords, F busy, P free, B with the tune, H held)`);
  console.log(`lasting textures     ${list(shares(rows.flatMap((r) => r.textures)), 14)}`);
  console.log(`two or more kinds    ${Math.round(share(rows.filter((r) => r.lasting > 1).length, rows.length))} % of the pieces (target: at least 40)`);
  console.log(`metre and tempo      ${list(shares(rows.map((r) => pace(r.metre, r.tempo))), 12)} (target: none above 33)`);
  console.log(`opening              ${list(shares(rows.map((r) => r.opening)), 10)} (target: rom_ctdim at most 20)`);
  console.log(`upbeat at the start  ${Math.round(share(rows.filter((r) => r.upbeat).length, rows.length))} % (target: 30 to 50)`);
  console.log(`ways for each        ${ids.map((id) => `${id} ${waysOf(rows.filter((r) => r.preset === id))}`).join(', ')} (target: at least 3 in 12 seeds)`);
}
if (!isMainThread && workerData?.texture) parentPort.on('message', ([i, id, seed]) => { let r; try { r = study(id, seed); } catch (e) { if (e.code !== 'NO_SOLUTION') throw e; r = { preset: id, seed, failed: true }; } parentPort.postMessage([i, r]); });
else if (isMainThread && process.argv[1] === fileURLToPath(import.meta.url)) await main(process.argv.slice(2));
