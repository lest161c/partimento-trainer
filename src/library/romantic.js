// A romantic melody as an exercise: four suggestions, and the composer's own harmony where the source gives it. SPEC-LIBRARY.md, "Romantic melodies".
import { frac } from '../shared/fraction.js';
import { fifths, midi, pcDegree, samePc } from '../shared/pitch.js';
import { assemble } from './assemble.js';
import { chordName } from './harmonise.js';
import { choices, demands, grid, plan, specialName, voice } from './romantic-harmony.js';

const PLACE = ['root', 'third', 'fifth', 'seventh'];
/** What the melody does at the start of a chord, in words. */
function says(chord, first, key) {
  const name = specialName(chord.name) ?? chordName(chord.name, chord.bass, chord.tones), i = chord.tones.indexOf(pcDegree(key, first));
  return `${name}. ${i < 0 ? 'The melody leans on a note outside the chord' : `The melody has ${chord.name === 'K' ? 'a note of the six-four' : `its ${PLACE[i]}`}`}.`;
}
/** Melody notes marked for the checker: a foreign note on the chord is an appoggiatura, any other a passing note. */
const marked = (line, chords) => line.flatMap((n) => { // a note held into the next chord is written as two with a tie
  if (!n.pitch) return [n];
  const cuts = [n.start, ...chords.map((c) => c.start).filter((t) => t > n.start && t < n.start + n.dur)];
  return cuts.map((start, i) => ({ ...n, start, dur: (cuts[i + 1] ?? n.start + n.dur) - start, tie: n.tie || i < cuts.length - 1 }));
}).map((n) => {
  const c = n.pitch && chords.findLast((x) => x.start <= n.start);
  return !c ? n : { ...n, role: c.pcs.some((p) => samePc(p, n.pitch)) ? undefined : c.start === n.start ? 'appoggiatura' : 'passing' };
});
function lay(id, h, { line, key, bar, time }, chords, extra) {
  const voiced = voice(chords, line), ends = h.phrases.map((_, i) => h.phrases.slice(0, i + 1).reduce((a, b) => a + b) * 8 + (h.up ? bar - h.up * 8 : 0));
  if (!voiced) return null;
  const sung = (c) => line.filter((n) => n.pitch && n.start < c.start + c.dur && n.start + n.dur > c.start && c.pcs.some((p) => samePc(p, n.pitch)))[0]?.pitch;
  // a chord of the score may reach into the next phrase, which then has no mark of its own
  const made = assemble({ id, title: h.title, metre: h.metre, key, fifths: fifths(key), bpm: h.bpm, length: line.at(-1).start + line.at(-1).dur, time, unitsPerBar: bar, soprano: marked(line, chords),
    chords: chords.map((c, i) => ({ start: c.start, dur: c.dur, pitch: c.pitch, bass: pcDegree(key, c.pitch), held: false, tones: c.pcs.map((p) => ({ degree: pcDegree(key, p) })), note: c.note, voices: [sung(c) ?? voiced.voices[i][0], ...voiced.voices[i]] })),
    blocks: [0, ...ends.slice(0, -1).map((t) => chords.findIndex((c) => c.start + c.dur > t + 8 * h.up))].map((from, i) => ({ id: '', label: `Phrase ${i + 1}`, from })).filter((b, i, l) => !i || b.from > l[i - 1].from), piece: { id, kind: 'melody', figured: false, by: h.by, work: h.work, ...extra } });
  return { ...made, forced: voiced.broken.length, forcedAt: voiced.broken };
}

/** A grade shows at least one chord of its own kind; where the melody does not ask for it, it is wanted more. */
export function suggest(id, h, rank, view) {
  for (const lure of [1, 2, 3]) { const v = attempt(id, h, rank, view, lure); if (rank < 2 || lure === 3 || !v.forced && v.kinds.has(rank)) return v; }
}
function attempt(id, h, rank, view, lure) {
  const { line, key } = view, slots = grid(line, view, h.pace * 8), ban = new Map(), states = choices(slots, key, rank), tired = {};
  // the same special chord again and again is dull: from the third time on it costs, and the chords are searched anew
  for (let round = 0; round < 3; round++) {
    const heard = {};
    for (const p of plan(slots, key, { rank, lure, tired, states }) ?? []) if (p.chord.rank && p.name !== 'V7') heard[p.name] = (heard[p.name] ?? 0) + 1;
    for (const [name, n] of Object.entries(heard)) if (n > 2) tired[name] = (tired[name] ?? 0) + 0.4 * (n - 2);
  }
  let best = null;
  for (let tries = 0; tries < 40 && best?.forced !== 0; tries++) {
    const way = plan(slots, key, { rank, ban, lure, tired, states });
    if (!way) break;
    const refuse = (j, price) => { const [p, q] = [way[j - 1], way[j]], b = ban.get(q.from) ?? ban.set(q.from, new Map()).get(q.from), step = `${p.name}${p.bass}>${q.name}${q.bass}`; b.set(step, (b.get(step) ?? 0) + price); };
    if (way.at(-2)?.chord.group !== 'D') { refuse(way.length - 1, 4); continue; } // the last tonic comes from the dominant
    const chords = way.map((p) => ({ start: slots[p.from].start, dur: (slots[p.to + 1]?.start ?? slots[p.to].end) - slots[p.from].start, pitch: p.pitch, ...demands(p.chord, key), note: says(p, slots[p.from].top, key) }));
    const laid = lay(id, h, view, chords, {}), made = laid && { ...laid, kinds: new Set(way.map((p) => p.chord.rank)) };
    if (made && (!best || made.forced < best.forced)) best = made;
    if (!made) break;
    for (const i of made.forcedAt) refuse(Math.max(i, 1), 2);
  }
  if (!best) throw Object.assign(new Error(`no harmonisation of ${id}`), { code: 'NO_SOLUTION' });
  return best;
}

/** The composer's bass and chords as reduced from the score: "bass/other tones:length" in quarters. Alto and tenor are ours, so that it can be compared. */
export function composers(id, h, view) {
  const pitch = (t) => { const [, step, a, o] = /^([A-G])(#*|b*)(\d?)$/.exec(t); return { step, alter: a[0] === 'b' ? -a.length : a.length, octave: +o }; }, chords = [];
  let at = h.up ? view.bar : 0;
  for (const word of h.own.split(' ')) {
    const [, bass, tones, len] = /^(\w[#b]*\d)\/([\w#.]+):([\d.]+)$/.exec(word), dur = Number(len) * 8;
    chords.push({ start: at, dur, pitch: pitch(bass), pcs: [...new Set([bass.replace(/\d/, ''), ...tones.split('.')])].map(pitch) });
    at += dur;
  }
  return { ...lay(id, h, view, chords, { printed: true, own: h.by }), forced: 0 };
}
