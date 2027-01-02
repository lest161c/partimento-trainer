// Small things about voices written as [{t, len, p, tie}], times in quarters.
import { dia, midi } from '../shared/pitch.js';
import { mod } from './keys.js';

export const perfect = (x, y) => { const [a, b] = midi(x) >= midi(y) ? [x, y] : [y, x], m = mod(midi(a) - midi(b), 12), d = mod(dia(a) - dia(b), 7); return m === 7 && d === 4 ? 5 : m === 0 && d === 0 ? 8 : 0; };
export const sounding = (v, t) => v.findLast((n) => n.t <= t + 1e-6)?.p ?? null;
/** The augmented second. */
export const hard = (p, q) => Math.abs(midi(p) - midi(q)) === 3 && Math.abs(dia(p) - dia(q)) === 1;
/** Fifths or octaves in a row between two voices within a span of time. */
export function parallels(x, y, from, to) {
  const times = [...new Set([...x, ...y].map((n) => n.t))].filter((t) => t >= from - 1e-6 && t <= to + 1e-6);
  return times.some((t) => { const a = sounding(x, t), b = sounding(y, t), c = sounding(x, t - 0.01), d = sounding(y, t - 0.01); return a && b && c && d && midi(a) !== midi(c) && midi(b) !== midi(d) && (midi(a) >= midi(b)) === (midi(c) >= midi(d)) && perfect(a, b) && perfect(a, b) === perfect(c, d); });
}
const below = (out, from, to) => [...out.S, ...out.A, ...out.B].some((n) => n.t >= from && n.t <= to && ['S', 'A'].some((v) => { const p = sounding(out[v], n.t), b = sounding(out.B, n.t); return p && b && midi(p) < midi(b); }));
export const clean = (out, from, to) => ![['S', 'A'], ['S', 'B'], ['A', 'B']].some(([x, y]) => parallels(out[x], out[y], from, to)) && !below(out, from, to);
