// Finds chords and a bass for a given melody. SPEC-PRACTICE.md, "Harmonising melodies". The inner voices come from realise/ afterwards.
// A dynamic programme over (chord, bass note) at every place where the harmony may change. Prices are our own decisions [D].
import { degreePc, dia, midi, pcDegree, samePc } from '../shared/pitch.js';

// name: [tones (root first), bass notes with a price, rank: 0 triads, 1 sevenths, 2 applied dominants, where it may go]
// `to`: names with a price; what is not named costs FAR. A star stands for every triad.
const FAR = 9;
const c = (name, tones, basses, rank, to, extra = {}) => ({ name, tones: tones.split(' '), basses, rank, to, ...extra });
const CHORDS = {
  major: [
    c('I', '1 3 5', { 1: 0, 3: 0.6 }, 0, { '*': 0, V7: 0, K: 0.5, 'V/V': 0.8, 'V/vi': 0.8, 'V/IV': 0.6, 'V/ii': 0.8, ii7: 0.4, iii: 2.5 }),
    c('ii', '2 4 6', { 2: 0.4, 4: 0.3 }, 0, { V: 0, V7: 0, K: 0, 'vii°': 1, ii7: 0.6, 'V/V': 0.6, I: 4 }),
    c('iii', '3 5 7', { 3: 2 }, 0, { vi: 0, IV: 0.4, 'V/vi': 1 }),
    c('IV', '4 6 1', { 4: 0, 6: 0.8 }, 0, { V: 0, V7: 0, I: 0.5, ii: 0.3, ii7: 0.3, K: 0, 'vii°': 0.8, 'V/V': 0.4 }),
    c('V', '5 7 2', { 5: 0, 7: 0.5 }, 0, { I: 0, vi: 1.2, V7: 0.2, 'V/vi': 1.5, 'V/IV': 1.5 }),
    c('vi', '6 1 3', { 6: 0.5 }, 0, { ii: 0, ii7: 0, IV: 0.2, V: 0.6, V7: 1, 'V/V': 0, I: 3, iii: 2, K: 2 }),
    c('vii°', '7 2 4', { 2: 1 }, 0, { I: 0 }),
    c('V7', '5 7 2 4', { 5: 0.2, 7: 0.5, 2: 0.7, 4: 0.8 }, 1, { I: 0, vi: 1.4 }, { seventh: '4' }),
    c('ii7', '2 4 6 1', { 2: 0.9, 4: 0.5 }, 1, { V: 0, V7: 0, K: 0 }, { seventh: '1' }),
    c('K', '1 3 5', { 5: 0 }, 0, { V: -0.6, V7: -0.6 }),
    c('V/V', '2 #4 6 1', { 2: 0.6, '#4': 0.4 }, 2, { V: 0, V7: 0.4, K: 0.4 }, { seventh: '1' }),
    c('V/vi', '3 #5 7 2', { 3: 0.8, '#5': 0.6 }, 2, { vi: 0 }, { seventh: '2' }),
    c('V/IV', '1 3 5 b7', { 1: 0.8, 3: 0.6, b7: 0.9 }, 2, { IV: 0 }, { seventh: 'b7' }),
    c('V/ii', '6 #1 3 5', { 6: 0.8, '#1': 0.6 }, 2, { ii: 0, ii7: 0.6 }, { seventh: '5' }),
  ],
  minor: [
    c('i', '1 3 5', { 1: 0, 3: 0.6 }, 0, { '*': 0, V7: 0, K: 0.5, 'V/V': 0.8, 'V/iv': 0.6, 'V/III': 0.8, ii7: 0.4, 'v': 0.8 }),
    c('ii°', '2 4 6', { 4: 0.6 }, 0, { V: 0, V7: 0, K: 0 }),
    c('III', '3 5 7', { 3: 0.8, 5: 2.5 }, 0, { VI: 0, iv: 0.2, 'ii°': 0.4, ii7: 0.4, VII: 0.4, i: 1.2, V: 1.5, v: 1 }),
    c('iv', '4 6 1', { 4: 0, 6: 0.6 }, 0, { V: 0, V7: 0, i: 0.6, 'ii°': 0.4, ii7: 0.4, K: 0, VII: 0.6, 'V/III': 0.6 }),
    c('v', '5 7 2', { 7: 1, 5: 1.8 }, 0, { iv: 0.2, VI: 0.2, i: 1 }),
    c('V', '5 #7 2', { 5: 0, '#7': 0.5 }, 0, { i: 0, VI: 1, V7: 0.2 }),
    c('VI', '6 1 3', { 6: 0.4 }, 0, { iv: 0, 'ii°': 0, ii7: 0, V: 0.5, VII: 0.4, III: 0.5, 'V/III': 0.4, i: 2 }),
    c('VII', '7 2 4', { 7: 0.6, 2: 1.2 }, 0, { III: 0, i: 1.4, VI: 1.5 }),
    c('vii°', '#7 2 4', { 2: 1 }, 0, { i: 0 }),
    c('V7', '5 #7 2 4', { 5: 0.2, '#7': 0.5, 2: 0.7, 4: 0.8 }, 1, { i: 0, VI: 1.2 }, { seventh: '4' }),
    c('ii7', '2 4 6 1', { 4: 0.4, 2: 1.2 }, 1, { V: 0, V7: 0, K: 0 }, { seventh: '1' }),
    c('K', '1 3 5', { 5: 0 }, 0, { V: -0.6, V7: -0.6 }),
    c('V/V', '2 #4 #6 1', { 2: 1, '#4': 0.6 }, 2, { V: 0, V7: 0.4, K: 0.4 }, { seventh: '1' }),
    c('V/iv', '1 #3 5 7', { 1: 0.8, '#3': 0.6, 7: 1 }, 2, { iv: 0 }, { seventh: '7' }),
    c('V/III', '7 2 4 6', { 7: 0.8, 2: 0.8 }, 2, { III: 0 }, { seventh: '6' }),
  ],
};
const TRIADS = /^(I|i|ii|ii°|III|IV|iv|V|vi|VI|VII)$/;
/** Where a bass note that is a leading note or a seventh has to go. */
const goalOf = (chord, bass) => (chord.seventh === bass ? -1 : bass[0] === '#' || (bass === '7' && /^V7?$/.test(chord.name)) ? 1 : 0);
const FIGURE = { 0: { 1: '', 3: '6', 5: '6/4' }, 1: { 1: '7', 3: '6/5', 5: '4/3', 7: '4/2' } };
/** "V6/5", "V4/2/V"; K is the six-four before the dominant. */
export function chordName(name, bass, tones) {
  if (name === 'K') return 'cadential 6/4';
  const [head, of] = name.split('/'), i = tones.indexOf(bass), fig = FIGURE[tones.length > 3 ? 1 : 0][2 * i + 1];
  return `${head.replace(/7$/, '')}${fig}${of ? ` of ${of}` : ''}`;
}
const semis = (a, b) => (((midi(a) - midi(b)) % 12) + 12) % 12, perfect = (s, b) => { const x = semis(s, b); return x === 0 ? 8 : x === 7 ? 5 : 0; };
const LOW = 40, HIGH = 60;

/** Places of harmony: every beat on which the melody strikes a note. slots: {start, dur, top, rest: pitches after it, strong, phrase: the last of its line}
 *  @param {{start:number, dur:number, pitch:object|null}[]} melody in whole numbers @param {{beat:number, bar:number, ends:number[]}} m */
export function slotsOf(melody, { beat, bar, ends }) {
  const slots = [], sung = melody.filter((n) => n.pitch), half = bar / beat === 4 ? bar / 2 : bar;
  sung.forEach((n, i) => {
    if (n.start % beat === 0 && !sung[i - 1]?.tie || !slots.length) slots.push({ start: n.start, dur: n.dur, top: n.pitch, rest: [], strong: n.start % bar === 0 ? 2 : n.start % half === 0 ? 1 : 0 });
    else { const s = slots.at(-1); s.dur = n.start + n.dur - s.start; s.rest.push({ pitch: n.pitch, next: sung[i + 1]?.pitch ?? null, prev: sung[i - 1].pitch, dur: n.dur }); }
  });
  slots.forEach((s) => { s.phrase = ends.some((e) => e > s.start && e <= s.start + s.dur); });
  return slots;
}

/** @returns {{name:string, bass:string, pitch:object, tones:string[]}[]|null} one chord per slot
 *  rank: the richest kind of chord allowed; ban: Map(slot -> Map('chord>chord' -> price)) of the steps the inner voices refused. */
export function harmonise(slots, key, { rank = 1, ban = new Map() } = {}) {
  const table = CHORDS[key.mode], tonic = key.mode === 'major' ? 'I' : 'i', lead = degreePc(key, key.mode === 'major' ? '7' : '#7'), n = slots.length;
  const states = slots.map((s, i) => {
    const degree = pcDegree(key, s.top), out = [], end = i === n - 1;
    for (const ch of table) {
      const sings = ch.name === 'V7' && s.rest.some((r) => pcDegree(key, r.pitch) === ch.seventh && r.next && Math.abs(dia(r.next) - dia(r.pitch)) > 1); // the melody leaps off the seventh: it belongs to the chord
      if (ch.rank > rank && !sings && !(ch.rank === 2 && /^[#b]/.test(degree) && degree !== (key.mode === 'minor' ? '#7' : ''))) continue; // a note outside the key needs its applied dominant at every grade
      const pcs = ch.tones.map((t) => degreePc(key, t));
      if (!ch.tones.includes(degree)) continue;
      let own = 0;
      for (const r of s.rest) if (!pcs.some((p) => samePc(p, r.pitch))) own += ch.name === 'V' && pcDegree(key, r.pitch) === '4' ? 0.5 : // a passing seventh
        Math.abs(dia(r.pitch) - dia(r.prev)) <= 1 && (!r.next || Math.abs(dia(r.next) - dia(r.pitch)) <= 1) ? 0.2 : 6;
      if (ch.name === 'K' && (!s.strong || end || s.phrase)) continue;
      if (s.phrase) own += { I: 0, i: 0, V: 0.4, vi: 2, VI: 1.5, III: 1, VII: 2, v: 2 }[ch.name] ?? 7;
      for (const [bass, price] of Object.entries(ch.basses)) {
        if (end && (ch.name !== tonic || bass !== '1')) continue;
        if (i === 0 && !(ch.name === tonic && bass === '1') && !(ch.name === 'V' && bass === '5' && !s.strong)) continue;
        const pc = degreePc(key, bass);
        if (samePc(pc, s.top) && (bass[0] === '#' || samePc(pc, lead) || bass === ch.seventh)) continue;
        const cost = own + price + (s.phrase && bass !== ch.tones[0] ? 3 : 0) + (ch.rank === rank && rank ? -0.5 : 0) + (samePc(pc, s.top) && ch.tones[0] !== bass ? 1.5 : 0);
        for (const octave of [2, 3, 4]) { const pitch = { ...pc, octave }, m = midi(pitch); if (m >= LOW && m <= HIGH && midi(s.top) - m >= 10) out.push({ ch, bass, pitch, m, d: dia(pitch), cost: cost + Math.abs(m - 50) * 0.04 }); }
      }
    }
    return out;
  });
  const price = (a, b, i) => {
    const s0 = slots[i - 1], s1 = slots[i], last = s0.rest.at(-1)?.pitch ?? s0.top, same = a.ch === b.ch;
    let v = same ? 0.3 : b.ch.to && a.ch.to[b.ch.name] !== undefined ? a.ch.to[b.ch.name] : a.ch.to['*'] !== undefined && TRIADS.test(b.ch.name) ? a.ch.to['*'] : s0.phrase && TRIADS.test(b.ch.name) ? 1.5 : FAR;
    if (a.ch.name === 'K' && (b.m !== a.m && b.m !== a.m - 12)) return Infinity;
    if (a.ch.name === 'K') { const d = dia(s1.top) - dia(last); if (d !== 0 && d !== -1) v += 5; } // the six-four sinks into the dominant
    v += ban.get(i)?.get(`${a.ch.name}${a.bass}>${b.ch.name}${b.bass}`) ?? 0;
    if (same && a.m === b.m) v += s1.strong === 2 && !s0.phrase ? 3 : 0.8; // the same chord across a bar line stands still
    const dd = b.d - a.d, step = Math.abs(dd), goal = goalOf(a.ch, a.bass);
    if (goal && !same && dd !== goal && !(goal === 1 && a.bass === '7' && dd === -1)) return Infinity;
    if (goal === -1 && same && step) v += 2;
    if (step === 1 && Math.abs(b.m - a.m) === 3 || step === 4 && Math.abs(b.m - a.m) === 8) return Infinity; // augmented second and fifth
    if (step > 7 || step === 6) return Infinity;
    v += [0.4, 0.2, 0.7, 0.8, 0.8, 2.5, 0, 1.6][step];
    if (a.ch.seventh && !same && samePc(degreePc(key, a.ch.seventh), last) && dia(s1.top) - dia(last) !== -1) v += last === s0.top ? 7 : 3; // a seventh in the melody has to fall
    // outer voices
    const ds = midi(s1.top) - midi(last), db = b.m - a.m;
    for (const from of new Set([last, s0.top])) {
      const p = perfect(from, a.pitch), q = perfect(s1.top, b.pitch);
      if (q && p === q && midi(s1.top) !== midi(from) && db) { if (from === last || Math.sign(ds) === Math.sign(db)) return Infinity; v += 3; } // hidden behind a passing note: allowed, but dear
    }
    if (perfect(s1.top, b.pitch) && ds && Math.sign(ds) === Math.sign(db) && Math.abs(dia(s1.top) - dia(last)) > 1) v += 5;
    if (ds && db) v += Math.sign(ds) === Math.sign(db) ? 0.4 : -0.2;
    if (i === n - 1) v += /^V7?$/.test(a.ch.name) && a.bass === '5' ? 0 : a.ch.name === 'IV' || a.ch.name === 'iv' ? 5 : 8;
    else if (s1.phrase && /^[Ii]$/.test(b.ch.name)) v += /^V7?$/.test(a.ch.name) ? -0.8 : 1;
    return v;
  };
  let layer = states[0].map((x) => ({ x, total: x.cost, prev: null }));
  for (let i = 1; i < n; i++) {
    layer = states[i].map((x) => { let best = null; for (const l of layer) { const t = l.total + price(l.x, x, i); if (t < Infinity && (!best || t < best.t)) best = { t, l }; } return best && { x, total: best.t + x.cost, prev: best.l }; }).filter(Boolean);
    if (!layer.length) return null;
  }
  const path = [];
  for (let l = layer.sort((a, b) => a.total - b.total)[0]; l; l = l.prev) path.unshift(l.x);
  return path.map((x) => ({ name: x.ch.name, bass: x.bass, pitch: x.pitch, tones: x.ch.tones }));
}
