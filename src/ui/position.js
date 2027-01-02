// Answers "what is happening at quarter q?" for playback, stepping and drawing. Pure.
import { METRES } from '../shared/constants.js';
import { chordsOf } from '../library/analyse.js';
import { hintOf } from '../shared/catalogue.js';
import { MEANS_BY_ID, meansOf } from '../shared/modulations.js';
import { degreePc, members, midi } from '../shared/pitch.js';
import { toNumber } from '../shared/fraction.js';
import { spelled } from '../xml/spelling.js';
import { motetHint } from './motet.js';
import { partOf } from '../shared/sonata.js';
import { keyText, degreeText, pcText } from './text.js';

const EPS = 1e-6;
/** How a key is entered: the chord it shares with the old one, and the first note that only the new one has. */
export function turnText(exercise, span) {
  const old = exercise.keys[exercise.keys.indexOf(span) - 1], { pivot } = span, signal = pivot ? pivot.signal : span.signal;
  const news = signal ? ` New note: ${degreeText(signal)}, ${pcText(degreePc(span.key, signal))}` : '';
  if (span.passing) return `${keyText(span.key)} is only touched in passing.${news}`;
  return pivot ? `${degreeText(pivot.oldDegree)} of ${keyText(old.key)} = ${degreeText(pivot.newDegree)} of ${keyText(span.key)}.${news}` : `${keyText(span.key)} enters without a common chord.${news}`;
}
/** Does this key only take up again the one before a key touched in passing? */
export const resumes = (keys, i) => i > 1 && Boolean(keys[i - 1].passing) && keyText(keys.slice(0, i).findLast((k) => !k.passing).key) === keyText(keys[i].key);
/** A passage of a given piece in which no pattern of the catalogue was found: its bass is told instead. */
function passageHint(exercise, block) {
  if (/^Sequence/.test(block.label)) return 'The bass says the same again on other steps';
  const from = toNumber(block.start), to = toNumber(block.end), bass = exercise.harmonies.filter((h) => toNumber(h.start) >= from - EPS && toNumber(h.start) < to - EPS).map((h) => degreeText(h.bass)).filter((d, i, l) => d !== l[i - 1]);
  if (/^(Rising|Falling) scale/.test(block.label) && bass.length > 1) return `The bass goes by step from ${bass[0]} to ${bass.at(-1)}`;
  return bass.length ? `Bass: ${bass.slice(0, 8).join(' ')}${bass.length > 8 ? ' …' : ''}` : '';
}
/** Short explanation of a block span, for the "Now" panel. */
export function blockHint(given, block) {
  if (!block) return '';
  const exercise = spelled(given);
  if (exercise.motet) return motetHint(exercise, block);
  if (exercise.sonata) return partOf(block)?.hint ?? '';
  const span = exercise.keys.find((k) => k.pivot && Math.abs(toNumber(k.start) - toNumber(block.start)) < EPS);
  if (block.role === 'modulation' && span && !exercise.outline) {
    const old = exercise.keys[exercise.keys.indexOf(span) - 1];
    const way = MEANS_BY_ID[meansOf(block.variant)], how = way.id === 'pivot' ? '' : `${way.label}. ${way.hint}. `;
    return `${how}${degreeText(span.pivot.oldDegree)} of ${keyText(old.key)} = ${degreeText(span.pivot.newDegree)} of ${keyText(span.key)}.${span.pivot.signal ? ` New note: ${degreeText(span.pivot.signal)}, ${pcText(degreePc(span.key, span.pivot.signal))}` : ''}`;
  }
  if (!exercise.outline) return hintOf(block.id, block.variant);
  // a given piece: a key may also change inside a pattern
  const next = exercise.blocks[block.index + 1], inside = exercise.keys.slice(1).find((k) => toNumber(k.start) >= toNumber(block.start) - EPS && toNumber(k.start) < toNumber(next?.start ?? block.end) - EPS);
  const told = block.role === 'modulation' ? '' : block.id === 'ren_plagal' ? 'The line closes from IV to I, without a dominant' : block.id && !/^(Rising|Falling) scale/.test(block.label) ? hintOf(block.id, block.variant) : passageHint(exercise, block);
  const chords = chordsOf(exercise.harmonies.filter((h) => toNumber(h.start) >= toNumber(block.start) - EPS && toNumber(h.start) < toNumber(block.end) - EPS));
  return [told === 'Opening' ? '' : told, block.role !== 'filler' && chords.length > 1 && chords.length < 9 && `Chords: ${chords.join(' – ')}`, inside && turnText(exercise, inside)].filter(Boolean).join('. ');
}

export function indexExercise(given) {
  const exercise = spelled(given); // far keys as the page writes them
  const church = exercise.churchMode?.name; // every key of a motet carries its church mode, so that it is named and drawn as such
  const num = (x) => ({ ...x, ...(church && x.key ? { key: { ...x.key, church } } : {}), q0: toNumber(x.start), q1: x.end ? toNumber(x.end) : toNumber(x.start) + toNumber(x.dur) });
  const harmonies = exercise.harmonies.map(num), blocks = exercise.blocks.map(num), keys = exercise.keys.map(num), sections = ((exercise.form ?? exercise.outline)?.sections ?? []).map(num);
  const notes = exercise.voices.flatMap(({ id }) => exercise.notes[id].filter((n) => n.pitch).flatMap(members)
    .map((n) => ({ ...num(n), voice: id, midi: midi(n.pitch) })));
  const barLength = toNumber(METRES[exercise.metre].bar), length = toNumber(exercise.length);
  const steps = [...new Set([...harmonies.map((h) => h.q0), ...notes.filter((n) => n.role === 'solo').map((n) => n.q0)])].sort((a, b) => a - b);
  // Where a voice begins the motif of a point: found by time, because a figuration gives the notes new ids.
  const entries = (exercise.motet?.points ?? []).flatMap((p, point) => p.entries.map((e) => ({ point, voice: e.voice, q: toNumber(e.start) }))).map((e) => ({ ...e, id: notes.find((n) => n.voice === e.voice && Math.abs(n.q0 - e.q) < EPS)?.id }));
  const last = (list, q) => list.findLast((x) => x.q0 <= q + EPS && q < x.q1 - EPS) ?? null;
  return {
    exercise, harmonies, blocks, keys, sections, notes, entries, steps, barLength, length, bars: exercise.bars,
    barAt: (q) => Math.min(exercise.bars, Math.floor((q + EPS) / barLength) + 1),
    /** State at q; sounding notes, harmony, block (the later one where two share an event), key span, bar. */
    at(q) {
      return {
        q, bar: this.barAt(q), harmony: last(harmonies, q), block: last(blocks, q), key: last(keys, q),
        notes: notes.filter((n) => n.q0 <= q + EPS && q < n.q1 - EPS),
      };
    },
    step(q, dir) {
      if (dir > 0) return steps.find((s) => s > q + EPS) ?? steps.at(-1);
      return steps.findLast((s) => s < q - EPS) ?? 0;
    },
  };
}
