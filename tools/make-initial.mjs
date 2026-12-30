// node tools/make-initial.mjs: draws the capital P of the title, in the manner of the white-vine woodcut initials of early
// printed books, and a simpler one for the browser tab. Everything is computed here; no font and no picture is used.
import { writeFileSync } from 'node:fs';

const INK = '#1f1a17', PAPER = '#f3ead6', RED = '#a8281f', DEEP = '#6f1712', GOLD = '#d9a441', GREEN = '#7f9a62';
const n = (x) => +x.toFixed(1), P = ([x, y]) => `${n(x)} ${n(y)}`;
let seed = 7; const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
/** A smooth line through points (Catmull-Rom), sampled. */
function through(points, steps = 8) {
  const p = [points[0], ...points, points.at(-1)], out = [];
  for (let i = 1; i < p.length - 2; i++) for (let k = 0; k < steps; k++) {
    const t = k / steps, f = (j) => 0.5 * (2 * p[i][j] + (p[i + 1][j] - p[i - 1][j]) * t + (2 * p[i - 1][j] - 5 * p[i][j] + 4 * p[i + 1][j] - p[i + 2][j]) * t * t + (3 * p[i][j] - p[i - 1][j] - 3 * p[i + 1][j] + p[i + 2][j]) * t ** 3);
    out.push([f(0), f(1)]);
  }
  return [...out, points.at(-1)];
}
const angle = (l, i) => { const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)]; return Math.atan2(b[1] - a[1], b[0] - a[0]); };
/** A stem that grows thinner, as a closed shape. */
function stem(line, w0, w1) {
  const side = (s) => line.map((q, i) => { const a = angle(line, i), w = (w0 + (w1 - w0) * (i / (line.length - 1))) / 2; return [q[0] - s * w * Math.sin(a), q[1] + s * w * Math.cos(a)]; });
  return `M${side(1).map(P).join('L')}L${side(-1).reverse().map(P).join('L')}Z`;
}
/** Leaf with three lobes, its foot at 0,0 and its tip to the right. */
const LEAF = 'M0 0C2-3 4-8 9-9C13-9.500 13-5 10.500-3.500C15-6 22-5 26 0C22 5 15 6 10.500 3.500C13 5 13 9.500 9 9C4 8 2 3 0 0Z', VEIN = 'M2 0H20M6-1L9.500-6M6 1L9.500 6';
const leaf = ([x, y], a, size, fill = PAPER) => `<g transform="translate(${n(x)} ${n(y)}) rotate(${n((a * 180) / Math.PI)}) scale(${n(size * 10) / 10})"><path d="${LEAF}" fill="${fill}" stroke="${INK}" stroke-width="1.600"/><path d="${VEIN}" fill="none" stroke="${INK}" stroke-width=".9" stroke-linecap="round"/></g>`;
function vine(line, w0, w1, leaves) {
  const d = stem(line, w0, w1), feet = leaves.map(([at, side, size, fill]) => { const i = Math.round(at * (line.length - 1)); return leaf(line[i], angle(line, i) + side * 0.95, size, fill); }).join('');
  return `<path d="${d}" fill="${PAPER}" stroke="${INK}" stroke-width="3" stroke-linejoin="round" paint-order="stroke"/>${feet}<path d="${d}" fill="${PAPER}"/>`;
}
const rose = ([x, y], r) => `<g transform="translate(${n(x)} ${n(y)})" stroke="${INK}" stroke-width="1.200">${[0, 1, 2, 3, 4].map((i) => `<circle cx="${n(r * 0.72 * Math.cos(i * 1.2566 - 1.57))}" cy="${n(r * 0.72 * Math.sin(i * 1.2566 - 1.57))}" r="${n(r * 0.56)}" fill="${PAPER}"/>`).join('')}<circle r="${n(r * 0.42)}" fill="${GOLD}"/></g>`;

// the letter: a stem with a waist, a swelling bowl that ends in a drop
const STEM = 'M42 27C52 31 72 31 84 28C78 40 76.500 58 76.500 98C76.500 138 78 158 88 173C74 169 54 169 40 173C50 158 51.500 138 51.500 98C51.500 58 50 40 42 27Z';
const BOWL = 'M66 33C92 21 126 22 143 40C161 59 158 92 138 107C121 120 95 118 82 108C78 105 77 100 80 98C84 95 88 100 93 102C108 107 119 97 121 74C122.500 52 113 38 97 37C88 36.500 80 38 66 44Z';
const COUNTER = [99, 69];

const ground = [];
for (let y = 17; y < 184; y += 6.2) for (let x = 17 + ((y / 6.2) % 2 < 1 ? 0 : 3.1); x < 184; x += 6.2) ground.push(`<circle cx="${n(x + random() - 0.5)}" cy="${n(y + random() - 0.5)}" r="${n(0.6 + random() * 0.45)}"/>`);
const lower = through([[62, 165], [70, 178], [80, 178], [90, 158], [98, 136], [116, 119], [138, 116], [158, 125], [168, 145], [163, 166], [147, 179], [127, 178], [113, 165], [114, 147], [126, 136], [141, 137], [150, 148]], 8);
const right = through([[165, 138], [178, 122], [181, 102], [172, 84], [180, 64], [184, 44], [178, 27], [164, 20], [151, 26], [150, 38], [160, 44], [168, 38]], 8);
const left = through([[68, 165], [62, 179], [40, 183], [23, 172], [30, 148], [20, 126], [32, 106], [20, 86], [31, 66], [20, 46], [26, 27], [44, 18], [66, 19], [88, 16]]);
const inner = through([[76, 104], [86, 98], [98, 93], [108, 88], [114, 78]]);
const frame = `<rect width="200" height="200" fill="${INK}"/><rect x="4" y="4" width="192" height="192" fill="none" stroke="${PAPER}" stroke-width="2"/><rect x="8.500" y="8.500" width="183" height="183" fill="none" stroke="${PAPER}" stroke-width=".8"/>`;
/** A small singing bird that sits in the bowl of the letter. */
const bird = `<g transform="translate(${COUNTER[0] - 3} ${COUNTER[1] + 7})" stroke="${INK}" stroke-width="1.200" stroke-linejoin="round"><path d="M-17 17L-10 5C-9-4-3-10 3-12C4-18 10-20 14-17L21-19.500L16.500-14.500L20.500-12L14-11.500C15-2 9 9-2 10L-14 21Z" fill="${PAPER}"/><path d="M-8 5C-4-3 2-5 7-4C6 3 0 7-8 5Z" fill="${GOLD}"/><path d="M-4 3.500C-1 0 2-2 5-2M-14 17L-7 8" fill="none"/><circle cx="10.500" cy="-14.500" r="1.300" fill="${INK}" stroke="none"/><path d="M0 9L0 18M5 8L6 15" fill="none" stroke="${PAPER}" stroke-width="1.600"/></g>`;
const initial = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">${frame}<g fill="${PAPER}" opacity=".55">${ground.join('')}</g>
${vine(left, 5, 2, [[0.13, 1, 0.65], [0.22, -1, 0.7], [0.31, 1, 0.7], [0.39, -1, 0.75, GREEN], [0.47, 1, 0.7], [0.55, -1, 0.75], [0.63, 1, 0.7, GREEN], [0.71, -1, 0.65], [0.82, 1, 0.6], [0.9, -1, 0.5, GREEN], [1, 0, 0.6]])}
${vine(right, 4.5, 2.2, [[0.13, 1, 0.6], [0.2, -1, 0.7, GREEN], [0.3, -1, 0.65], [0.42, -1, 0.65], [0.5, -1, 0.5, GREEN], [0.68, -1, 0.5]])}
${vine(lower, 5, 3, [[0.12, 1, 0.75, GREEN], [0.26, -1, 0.8], [0.38, -1, 0.75], [0.47, -1, 0.85, GREEN], [0.56, 1, 0.6], [0.7, 1, 0.75], [0.8, -1, 0.7, GREEN]])}${rose([142, 150], 10)}${rose([164, 34], 5.5)}
${vine(inner, 3.6, 2.2, [[1, 0, 0.5, GREEN], [0.3, 1, 0.45]])}
<g stroke="${INK}" stroke-width="5" stroke-linejoin="round" fill="${RED}" paint-order="stroke"><path d="${BOWL}"/><path d="${STEM}"/></g><g fill="none" stroke="${PAPER}" stroke-width="1.300"><path d="${BOWL}"/></g><path d="${STEM}" fill="${RED}" stroke="${PAPER}" stroke-width="1.300"/>
<path d="M136 48C150 62 148 88 133 99C139 84 142 66 136 48Z" fill="${DEEP}" stroke="${GOLD}" stroke-width="1.100"/><path d="M64 46C60 66 60 130 64 152C68 130 68 66 64 46Z" fill="${DEEP}" stroke="${GOLD}" stroke-width="1.100"/>
<g fill="${GOLD}">${[62, 80, 98, 116, 134].map((y) => `<circle cx="64" cy="${y}" r="1.700"/>`).join('')}${[[141.5, 62], [143, 74], [140.5, 86]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.500"/>`).join('')}</g>${bird}</svg>`.replace(/(\d\.\d)00\b/g, '$1').replace(/\n/g, '');
writeFileSync(new URL('../src/ui/initial.svg', import.meta.url), initial);
const small = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" rx="14" fill="${INK}"/><rect x="9" y="9" width="182" height="182" rx="7" fill="none" stroke="${PAPER}" stroke-width="6"/><g transform="translate(-3 0)" fill="${RED}" stroke="${PAPER}" stroke-width="7" stroke-linejoin="round" paint-order="stroke"><path d="${BOWL}"/><path d="${STEM}"/></g></svg>`.replace(/(\d\.\d)00\b/g, '$1');
writeFileSync(new URL('../src/ui/icon.svg', import.meta.url), small);
console.log(`initial ${initial.length} bytes, icon ${small.length} bytes`);
