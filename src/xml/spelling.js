// A far key is written as nobody would write it, C flat major in the middle of E flat major, as long as every chord is counted from the
// old tonic. For the eye it is B major. Here a finished exercise gets the simpler spelling; its sound, degrees, lengths and ids stay as they were.
import { FAR_RELATIONS } from '../shared/modulations.js';
import { dia, fifths, midi, STEPS } from '../shared/pitch.js';
import { cmp } from '../shared/fraction.js';
import { figuresFor } from '../engine/figures.js';

const SEMI = [0, 2, 4, 5, 7, 9, 11];
/** turn 1: the same sound twelve fifths up (C flat becomes B), -1: twelve fifths down (C sharp becomes D flat), 0: as it is. */
export function respell(p, turn) {
  if (!p || !turn) return p;
  const d = dia({ octave: 4, ...p }) - turn, octave = Math.floor(d / 7), s = d - 7 * octave, alter = midi({ octave: 4, ...p }) - 12 * (octave + 1) - SEMI[s];
  return { ...p, step: STEPS[s], alter, ...(p.octave === undefined ? {} : { octave }) };
}
/** C flat major is read as B. C sharp major stays: it is reached from A or E, where D flat would change the sign of every note and bring more double flats. */
const unusual = (f) => f < -6 || f > 7;
/** A far key by the name it has on the page. */
export const simplerKey = (k) => (unusual(fifths(k)) ? { ...k, tonic: respell(k.tonic, fifths(k) < 0 ? 1 : -1) } : k);
const WORDS = { '-1': '-flat', 0: '', 1: '-sharp' }, spoken = (k) => `${k.tonic.step}${WORDS[k.tonic.alter]} ${k.mode}`;
const done = new WeakMap();

/** The exercise with its far keys in the simpler spelling: no more than six flats or seven sharps, and of two equal ones the one without double signs. */
export function spelled(ex) {
  if (!ex?.keys || !['romantic', 'impressionist'].includes(ex.settings?.language)) return ex;
  if (!done.has(ex)) { const out = simpler(ex); done.set(ex, out); done.set(out, out); }
  return done.get(ex);
}
function simpler(ex) {
  const all = Object.values(ex.notes).flat().filter((n) => n.pitch), inside = (list, t) => list.findLastIndex((x) => cmp(x.start, t) <= 0);
  const doubles = (k, turn) => all.filter((n) => cmp(n.start, k.start) >= 0 && cmp(n.start, k.end) < 0 && n.harmony !== k.pivot?.harmony).flatMap((n) => [n.pitch, ...(n.with ?? [])]).filter((p) => Math.abs(respell(p, turn).alter) > 1).length;
  const turns = ex.keys.map((k) => {
    const f = fifths(k.key), turn = f < 0 ? 1 : -1;
    if (!(k.relation in FAR_RELATIONS[ex.key.mode]) || Math.abs(f) < 6) return 0;
    return unusual(f) || (Math.abs(f) === 6 && doubles(k, turn) < doubles(k, 0)) ? turn : 0;
  });
  if (!turns.some(Boolean)) return ex;
  const keyed = (k, turn) => ({ ...k, tonic: respell(k.tonic, turn) });
  // the chord in which both keys meet is the old tonic, and is still written in the old key, and so is what follows over the same held bass
  let meets = false;
  const own = ex.harmonies.map((h) => { const i = inside(ex.keys, h.start), k = ex.keys[i]; meets = i > 0 && (k.pivot?.harmony === h.id || (meets && h.held)); return meets ? turns[i - 1] : turns[i]; });
  const harmonies = ex.harmonies.map((h, i) => (own[i] ? { ...h, key: keyed(h.key, own[i]) } : h));
  harmonies.forEach((h, i) => { if (own[i] || own[i - 1]) harmonies[i] = { ...h, figures: figuresFor(h.key, h, harmonies[i - 1], harmonies[i + 1], ex.key, ex.fifths) }; });
  const turnAt = (t) => own[Math.max(0, inside(ex.harmonies, t))];
  const notes = Object.fromEntries(Object.entries(ex.notes).map(([v, list]) => [v, list.map((n) => { const turn = n.pitch ? turnAt(n.start) : 0; return turn ? { ...n, pitch: respell(n.pitch, turn), ...(n.with ? { with: n.with.map((p) => respell(p, turn)) } : {}) } : n; })]));
  const keys = ex.keys.map((k, i) => (turns[i] ? { ...k, key: keyed(k.key, turns[i]) } : k));
  const blocks = ex.blocks.map((b) => { const turn = turns[Math.max(0, inside(ex.keys, b.start))], key = keyed(b.key, turn); return turn ? { ...b, key, label: b.label.replace(spoken(b.key), spoken(key)) } : b; });
  return { ...ex, harmonies, notes, keys, blocks };
}
