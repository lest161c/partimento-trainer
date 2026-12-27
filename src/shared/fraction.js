// Exact time. A Frac is [numerator, denominator] in lowest terms, denominator > 0. Unit: quarter note.
const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
export function frac(n, d = 1) {
  if (!Number.isInteger(n) || !Number.isInteger(d) || d === 0) throw new TypeError(`bad fraction ${n}/${d}`);
  if (d < 0) { n = -n; d = -d; }
  const g = gcd(n, d);
  return [n / g || 0, d / g];
}
export const add = (a, b) => frac(a[0] * b[1] + b[0] * a[1], a[1] * b[1]);
export const sub = (a, b) => frac(a[0] * b[1] - b[0] * a[1], a[1] * b[1]);
export const mul = (a, b) => frac(a[0] * b[0], a[1] * b[1]);
export const div = (a, b) => frac(a[0] * b[1], a[1] * b[0]);
export const cmp = (a, b) => Math.sign(a[0] * b[1] - b[0] * a[1]);
export const eq = (a, b) => cmp(a, b) === 0;
export const toNumber = (a) => a[0] / a[1];
/** a mod b for a >= 0, b > 0 */
export const mod = (a, b) => sub(a, mul(b, frac(Math.floor((a[0] * b[1]) / (a[1] * b[0])))));
export const key = (a) => `${a[0]}/${a[1]}`;
