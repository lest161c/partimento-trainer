// Spelled pitch arithmetic. Pitch = {step:'C'..'B', alter:-2..2, octave} (scientific, C4 = middle C).
// Degree token: optional '#' or 'b' (relative to the scale of the mode) plus 1..7.
// Reference scale: major, or NATURAL minor. The leading note in minor is therefore '#7', the raised sixth '#6'.
export const STEPS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const STEP_SEMI = [0, 2, 4, 5, 7, 9, 11];
export const SCALE = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10] };

export const midi = (p) => 12 * (p.octave + 1) + STEP_SEMI[STEPS.indexOf(p.step)] + p.alter;
/** Diatonic number: C0 = 0, D0 = 1 ... C4 = 28. */
export const dia = (p) => p.octave * 7 + STEPS.indexOf(p.step);
export const pcKey = (p) => p.step + p.alter;
export const samePc = (a, b) => a.step === b.step && a.alter === b.alter;
export const samePitch = (a, b) => samePc(a, b) && a.octave === b.octave;

export function parseDegree(tok) {
  const m = /^([#b]?)([1-7])$/.exec(tok);
  if (!m) throw new Error(`bad degree ${tok}`);
  return { shift: m[1] === '#' ? 1 : m[1] === 'b' ? -1 : 0, degree: +m[2] };
}
/** Key = {tonic:{step,alter}, mode:'major'|'minor'} -> pitch class {step, alter}. */
export function degreePc(key, tok) {
  const { shift, degree } = parseDegree(tok);
  const t = STEPS.indexOf(key.tonic.step);
  const s = (t + degree - 1) % 7;
  const semi = STEP_SEMI[t] + key.tonic.alter + SCALE[key.mode][degree - 1] + shift;
  let alter = (((semi - STEP_SEMI[s]) % 12) + 12) % 12;
  if (alter > 6) alter -= 12;
  return { step: STEPS[s], alter };
}
/** Inverse of degreePc; returns a token, or null if more than one semitone from the scale. */
export function pcDegree(key, pc) {
  const d = ((STEPS.indexOf(pc.step) - STEPS.indexOf(key.tonic.step) + 7) % 7) + 1;
  const diff = pc.alter - degreePc(key, String(d)).alter;
  return diff === 0 ? String(d) : diff === 1 ? `#${d}` : diff === -1 ? `b${d}` : null;
}
export const withOctave = (pc, octave) => ({ step: pc.step, alter: pc.alter, octave });
export const fromDia = (pc, d) => withOctave(pc, Math.floor(d / 7));

/** Interval from lower a to upper b: number (1 = unison, 8 = octave, 10 = tenth), semitones, both signed-safe. */
export function interval(a, b) {
  const d = dia(b) - dia(a);
  const semitones = midi(b) - midi(a);
  return { number: d < 0 ? d - 1 : d + 1, semitones, simple: (((d % 7) + 7) % 7) + 1, pc: ((semitones % 12) + 12) % 12 };
}
export function fifths(key) {
  const base = { C: 0, G: 1, D: 2, A: 3, E: 4, B: 5, F: -1 }[key.tonic.step];
  return base + 7 * key.tonic.alter - (key.mode === 'minor' ? 3 : 0);
}
/** Alteration a step has under a key signature with n fifths. */
export function signatureAlter(n, step) {
  const sharps = ['F', 'C', 'G', 'D', 'A', 'E', 'B'];
  if (n > 0 && sharps.indexOf(step) < n) return 1;
  if (n < 0 && 6 - sharps.indexOf(step) < -n) return -1;
  return 0;
}
/** A note may carry more pitches of the same length (`with`), struck together: one entry for each, with an id of its own. */
export const members = (n) => [n, ...(n.with ?? []).map((pitch, i) => ({ ...n, id: `${n.id}-${i + 2}`, pitch, with: undefined }))];
export const pitchName = (p) => p.step + (p.alter > 0 ? '#'.repeat(p.alter) : 'b'.repeat(-p.alter)) + (p.octave ?? '');
export const keyName = (k) => `${pitchName(k.tonic)} ${k.mode}`;
