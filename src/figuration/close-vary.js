// Closes, part four: small changes to a formula, so that two pieces of one kind do not close with the same notes. Works on the parsed texts of closes.js.
import { cmp, div, eq, frac, mul, sub } from '../shared/fraction.js';

const plainTone = (x) => x && !x.rest && x.next === null && !x.alter && x.len, len = (n, d = 1) => frac(n, d), half = (x) => div(x.len, [2, 1]), near = (x, step, l) => ({ ...x, step: x.step + step, len: l });
/** Each takes one part and a place in it and gives the new part, or null where it does not apply. */
const OPS = {
  dot: (p, i) => (plainTone(p[i]) && plainTone(p[i + 1]) && eq(p[i].len, p[i + 1].len) && cmp(p[i].len, len(1, 2)) >= 0 && cmp(p[i].len, len(1)) <= 0 ? [{ ...p[i], len: mul(p[i].len, len(3, 2)) }, { ...p[i + 1], len: half(p[i]) }, 2] : null),
  even: (p, i) => (plainTone(p[i]) && plainTone(p[i + 1]) && eq(p[i].len, mul(p[i + 1].len, len(3))) ? [{ ...p[i], len: mul(p[i + 1].len, len(2)) }, { ...p[i + 1], len: mul(p[i + 1].len, len(2)) }, 2] : null),
  turn: (p, i) => (plainTone(p[i]) && cmp(p[i].len, len(1)) >= 0 ? [near(p[i], 0, sub(p[i].len, len(1, 2))), near(p[i], 1, len(1, 4)), near(p[i], 0, len(1, 4)), 1] : null),
  below: (p, i) => (plainTone(p[i]) && cmp(p[i].len, len(1)) >= 0 ? [near(p[i], 0, sub(p[i].len, len(1, 2))), near(p[i], -1, len(1, 4)), near(p[i], 0, len(1, 4)), 1] : null),
  pass: (p, i) => (plainTone(p[i]) && plainTone(p[i + 1]) && Math.abs(p[i + 1].step - p[i].step) === 2 && cmp(p[i].len, len(1, 2)) >= 0 ? [near(p[i], 0, half(p[i])), near(p[i], (p[i + 1].step - p[i].step) / 2, half(p[i])), 1] : null),
  third: (p, i) => (plainTone(p[i]) && eq(p[i].len, len(1)) ? [near(p[i], 0, len(1, 2)), near(p[i], 2, len(1, 2)), 1] : null),
  under: (p, i) => (plainTone(p[i]) && eq(p[i].len, len(1)) ? [near(p[i], 0, len(1, 2)), near(p[i], -2, len(1, 2)), 1] : null),
  swap: (p, i) => (plainTone(p[i]) && plainTone(p[i + 1]) && eq(p[i].len, p[i + 1].len) && Math.abs(p[i].step - p[i + 1].step) === 2 ? [p[i + 1], p[i], 2] : null),
};
const applied = (parts, k, i, op) => { const got = OPS[op](parts[k], i); if (!got) return null; const taken = got.at(-1); return parts.map((p, j) => (j === k ? [...p.slice(0, i), ...got.slice(0, -1), ...p.slice(i + taken)] : p)); };
/** One or two random changes with the operations of the style; the formula itself where none fits. */
export function varied(parts, ops, r) {
  let out = parts;
  for (let n = 1 + r.int(2); n; n--) {
    const all = out.flatMap((p, k) => p.flatMap((_, i) => ops.map((op) => applied(out, k, i, op)).filter(Boolean)));
    if (!all.length) break;
    out = all[r.int(all.length)];
  }
  return out;
}
/** Degree of the last note over the dominant, 0 to 6. */
export const lastOf = (parts) => { const x = parts.at(-1)?.at(-1); return plainTone(x) ? ((x.step % 7) + 7) % 7 : null; };
/** The formula with another last note before the tonic, `goal` 0 to 6: a short one is replaced, a long one gives it its second half. The fifth degree lies above (`up`) or below, the others near the note they follow. */
export function ending(parts, goal, up) {
  const last = parts.at(-1), x = last?.at(-1);
  if (!plainTone(x) || cmp(x.len, len(1, 4)) < 0) return null;
  const step = goal === 4 ? (up ? 4 : -3) : goal === 6 ? -1 : goal, short = cmp(x.len, len(1, 2)) <= 0, note = { ...x, step }, before = short ? last.at(-2) : x;
  if (plainTone(before) && (before.step === step || (goal !== 4 && Math.abs(before.step - step) > 3))) return null; // neither struck twice nor reached from afar
  return [...parts.slice(0, -1), short ? [...last.slice(0, -1), note] : [...last.slice(0, -1), { ...x, len: sub(x.len, half(x)) }, { ...note, len: half(x) }]];
}
export const textOf = (parts) => parts.map((p) => p.map((x) => `${x.rest ? 'r' : x.next !== null ? `n${x.next < 0 ? '' : '+'}${x.next}` : (x.alter > 0 ? '#' : x.alter < 0 ? 'b' : '') + (((x.step % 7) + 7) % 7 + 1) + (x.step < 0 ? ','.repeat(Math.ceil(-x.step / 7)) : "'".repeat(Math.floor(x.step / 7)))}/${x.len ? String(+(x.len[0] / x.len[1]).toFixed(3)).replace(/^0/, '') : '*'}`).join(' ')).join(' | ');
