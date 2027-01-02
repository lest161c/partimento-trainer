// Moves a finished exercise to another tonic of the same mode, so that the same music can be practised in every key.
import { TONICS, rangesFor } from '../shared/constants.js';
import { STEPS, degreePc, dia, fifths, midi } from '../shared/pitch.js';
import { parseTonic } from '../shared/settings.js';
import { churchName } from '../shared/motet.js';
import { tonicName } from './text.js';

const SEMI = [0, 2, 4, 5, 7, 9, 11];
const pitchFrom = (d, m) => {
  const octave = Math.floor(d / 7), s = d - octave * 7;
  return { step: STEPS[s], alter: m - 12 * (octave + 1) - SEMI[s], octave };
};
const WORDS = { '-2': '-double-flat', '-1': '-flat', 0: '', 1: '-sharp', 2: '-double-sharp' };
const spoken = (k) => `${k.tonic.step}${WORDS[k.tonic.alter]} ${k.mode}`;
/** An accidental in a figure names the note itself, so a sharp in one key can be a natural in another. */
function moveFigures(figures, harmony, key) {
  const bass = degreePc(key, harmony.bass);
  return figures.map((f) => {
    if (f.accidental === null) return f;
    const interval = f.number === null ? 3 : ((f.number - 1) % 7) + 1;
    const pc = harmony.tones.map((t) => degreePc(key, t)).find((p) => ((STEPS.indexOf(p.step) - STEPS.indexOf(bass.step) + 7) % 7) + 1 === interval);
    return pc ? { ...f, accidental: pc.alter } : f;
  });
}

/** Tonics in which the exercise can still be read: no key beyond seven signs, no triple accidentals. Remote keys narrow the choice. */
export function readableTonics(exercise) {
  const own = exercise.settings.key.tonic;
  return TONICS[exercise.key.mode].filter((t) => {
    if (t === own) return true;
    const moved = transposeExercise(exercise, parseTonic(t));
    return moved.keys.every((k) => Math.abs(moved.churchMode ? moved.fifths : fifths(k.key)) <= 7) && Object.values(moved.notes).flat().every((n) => !n.pitch || Math.abs(n.pitch.alter) <= 2);
  });
}
/** What only a motet has. The facts about its points and cadences name notes by id, steps and degrees: they stay true in every key. */
function moveMotet(exercise, movePc, movePitch) {
  const churchMode = { ...exercise.churchMode, final: movePc(exercise.churchMode.final) };
  return { churchMode, title: exercise.title.replace(/ in .*/, ` in ${churchName(churchMode)}`),
    ...(exercise.lowest ? { lowest: exercise.lowest.map((n) => ({ ...n, pitch: movePitch(n.pitch) })) } : {}) };
}
/** "Cadence on A" -> "Cadence on B", in the spelling of the label. */
const SPELL = [['-flat', '-sharp'], ['b', '#'], ['♭', '♯']];
function moveCadence(label, movePc) {
  const m = /^(Cadence on )([A-G])(-flat|-sharp|b|#|♭|♯)?(.*)$/.exec(label);
  if (!m) return label;
  const alter = !m[3] ? 0 : SPELL.some(([flat]) => flat === m[3]) ? -1 : 1, pc = movePc({ step: m[2], alter }), [flat, sharp] = SPELL.find((s) => s.includes(m[3])) ?? SPELL[1];
  return m[1] + pc.step + (pc.alter < 0 ? flat : sharp).repeat(Math.abs(pc.alter)) + m[4];
}
/** @param {import('../shared/types').Exercise} exercise @param {{step:string, alter:number}} tonic @param {import('../shared/types').Exercise} like decides the octave, so that other upper voices keep the same bass @returns {import('../shared/types').Exercise} */
export function transposeExercise(exercise, tonic, like = exercise) {
  const from = { ...exercise.key.tonic, octave: 4 }, to = { ...tonic, octave: 4 };
  if (from.step === to.step && from.alter === to.alter) return exercise;
  const base = { d: dia(to) - dia(from), m: midi(to) - midi(from) };
  // Of the possible octaves take the one that leaves the ranges least, then the smallest move.
  const all = Object.entries(like.notes).flatMap(([v, list]) => list.filter((n) => n.pitch).map((n) => [v, midi(n.pitch)]));
  const RANGES = rangesFor(exercise.settings.language), cost = (m) => all.reduce((s, [v, x]) => s + Math.max(0, RANGES[v][0] - x - m, x + m - RANGES[v][1]), 0);
  const { d, m } = [-1, 0, 1].map((o) => ({ d: base.d + 7 * o, m: base.m + 12 * o }))
    .sort((a, b) => cost(a.m) - cost(b.m) || Math.abs(a.m) - Math.abs(b.m))[0];

  const movePitch = (p) => p && pitchFrom(dia(p) + d, midi(p) + m);
  const movePc = (p) => { const { step, alter } = pitchFrom(dia({ ...p, octave: 4 }) + d, midi({ ...p, octave: 4 }) + m); return { step, alter }; };
  const moveKey = (k) => ({ tonic: movePc(k.tonic), mode: k.mode });
  const keyed = (x) => ({ ...x, key: moveKey(x.key) });
  const key = moveKey(exercise.key);
  return {
    ...exercise,
    ...(exercise.plain ? { plain: transposeExercise(exercise.plain, tonic, like.plain) } : {}),
    id: `${exercise.id}-${tonicName(key.tonic)}`,
    title: exercise.piece ? exercise.title : exercise.title.replace(/ in .*/, ` in ${spoken(key)}`),
    settings: { ...exercise.settings, key: { tonic: tonicName(key.tonic), mode: key.mode }, ...(exercise.churchMode ? { motet: { ...exercise.settings.motet, churchMode: exercise.churchMode.name } } : {}) }, // "automatic" would mean another mode on another final
    key, fifths: fifths(key) + exercise.fifths - fifths(exercise.key), // an old signature stays one flat short
    notes: Object.fromEntries(Object.entries(exercise.notes).map(([v, list]) => [v, list.map((n) => ({ ...n, pitch: movePitch(n.pitch), ...(n.with ? { with: n.with.map(movePitch) } : {}) }))])),
    harmonies: exercise.harmonies.map((h) => ({ ...keyed(h), figures: moveFigures(h.figures, h, moveKey(h.key)) })),
    blocks: exercise.blocks.map((b) => ({ ...keyed(b), label: b.role === 'modulation' ? b.label.replace(/^(To|Back to) .*/, (_, w) => `${w} ${spoken(moveKey(b.key))}`) : b.label })).map((b) => (exercise.churchMode ? { ...b, label: moveCadence(b.label, movePc) } : b)),
    keys: exercise.keys.map(keyed),
    plan: { ...exercise.plan, items: exercise.plan.items.map(keyed) },
    ...(exercise.churchMode ? moveMotet(exercise, movePc, movePitch) : {}),
  };
}
