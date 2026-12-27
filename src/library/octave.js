// Makes an exercise from a rule of the octave. SPEC-PRACTICE.md, "Rules of the octave".
import { fifths, degreePc, dia, midi } from '../shared/pitch.js';
import { frac } from '../shared/fraction.js';
import { parseEvents } from '../engine/pattern-parse.js';
import { OCTAVES, OCTAVE_BY_ID, PART_NAMES } from './octaves.js';
import { assemble } from './assemble.js';

export const WAYS = [{ id: 'both', label: 'Up and down' }, { id: 'up', label: 'Rising' }, { id: 'down', label: 'Falling' }];
export const octaveId = (rule, mode = 'major', way = 'both') => `octave-${rule}-${mode}-${way}`;
export function parseOctaveId(id) {
  const m = /^octave-([a-z]+)-(major|minor)-(both|up|down)$/.exec(id);
  return m && OCTAVE_BY_ID[m[1]] ? { rule: OCTAVE_BY_ID[m[1]], mode: m[2], way: m[3] } : null;
}

/** Steps of a part: each step is a list of events that share its time. */
export const stepsOf = (text) => [...text.matchAll(/\[([^\]]*)\]|((?:[+-]?)(?:~|[#b]?[1-7])\([^)]*\))/g)].reduce((out, m) => {
  const bass = out.at(-1)?.at(-1).bass, body = m[1] ?? m[2];
  out.push(parseEvents(body.startsWith('~') ? `${bass}(1) ${body}` : body).slice(body.startsWith('~') ? 1 : 0));
  return out;
}, []);

const TICKS = 4; // a step lasts two quarters = 4 eighths
const SHARE = { 1: [4], 2: [2, 2], 3: [2, 1, 1] };
/** One chord shape an octave above its bass, for chords that glide. */
const shape = (key, bass, tones) => tones.map((t) => { const pc = degreePc(key, t.degree); return [3, 4, 5].map((octave) => ({ ...pc, octave })).find((p) => dia(p) >= dia(bass) + 7); }).sort((a, b) => midi(b) - midi(a));
/** The parts that belong to a way of playing. */
const partsOf = (set, way) => (way === 'both' ? Object.keys(set) : [way, ...(way === 'up' && set.upper ? ['upper'] : [])]);

/** @returns {{exercise: object, report: object}} */
export function buildOctave(id, { voicing = 0 } = {}) {
  const { rule, mode, way } = parseOctaveId(id), set = rule[mode], key = { tonic: { step: mode === 'major' ? 'C' : 'A', alter: 0 }, mode };
  const chords = [], blocks = [];
  let at = 0, last = null;
  for (const part of partsOf(set, way)) {
    const steps = stepsOf(set[part]), from = chords.length;
    // the falling scale begins above, everything else near the tonic of the bass
    if (part === 'down' && !last) last = { ...key.tonic, octave: mode === 'major' ? 4 : 3 };
    steps.forEach((step, n) => {
      const spare = n === steps.length - 1 ? (8 - ((at + TICKS) % 8)) % 8 : 0, why = rule.tell.find(([p, place, , m]) => p === part && place === n + 1 && (!m || m === mode))?.[2];
      step.forEach((e, k) => {
        const pc = degreePc(key, e.bass), near = (o) => ({ ...pc, octave: o });
        if (!e.held) {
          const base = last ?? { ...key.tonic, octave: mode === 'major' ? 3 : 2 }, options = [1, 2, 3, 4, 5].map(near).filter((p) => midi(p) >= 38 && midi(p) <= 62 && (!e.dir || Math.sign(dia(p) - dia(base)) === e.dir));
          last = options.sort((a, b) => Math.abs(dia(a) - dia(base)) - Math.abs(dia(b) - dia(base)))[0];
        }
        const dur = SHARE[step.length][k] + (k === step.length - 1 ? spare : 0);
        chords.push({ start: at, dur, pitch: last, bass: e.bass, held: e.held, tones: e.tones, note: why ?? null, voices: rule.glide ? shape(key, last, e.tones) : null });
        at += dur;
      });
    });
    blocks.push({ id: part === 'down' ? 'ro_down' : part === 'up' ? 'ro_up' : '', label: PART_NAMES[part], from });
  }
  const T = (n) => frac(n, 2);
  return assemble({ id, title: `Rule of the octave: ${rule.name}`, metre: '4/4', key, fifths: fifths(key), bpm: 60, chords, blocks, length: at, time: T, unitsPerBar: 8, colour: rule.colour, voicing,
    piece: { id, kind: 'octave', figured: rule.kind === 'written', rule: rule.id, mode, way } });
}
const at = (id) => { const { rule, mode, way } = parseOctaveId(id); return { i: OCTAVES.indexOf(rule), mode, way }; };
/** The same scale by the next composer. */
export function nextOctave(id) { const { i, mode, way } = at(id); return octaveId(OCTAVES[(i + 1) % OCTAVES.length].id, mode, way); }

/** One row of the comparison: for each step of the scale (1 to 8) the chords it carries, [{bass, figures}]. */
export function octaveRow(rule, mode, way) {
  const { exercise: x } = buildOctave(octaveId(rule, mode, way)), low = dia({ ...x.key.tonic, octave: mode === 'major' ? 3 : 2 }), cells = Array.from({ length: 8 }, () => []);
  const bass = (h) => x.notes.B.findLast((n) => n.start[0] * h.start[1] <= h.start[0] * n.start[1]).pitch;
  for (const h of x.harmonies) {
    const place = dia(bass(h)) - low, cell = cells[place < 0 ? place + 7 : Math.min(place, 7)], item = { bass: h.bass, held: h.held, figures: h.figures };
    if (!cell.some((c) => JSON.stringify([c.bass, c.figures]) === JSON.stringify([item.bass, item.figures]))) cell.push(item);
  }
  return cells;
}
