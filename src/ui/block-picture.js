// Small picture of a building block: the bass on five lines with its degrees; above it the figures, or for a schema the top voice.
import { svg } from './dom.js';
import { degreeText } from './text.js';
import { PREVIEWS } from './previews.js';

const GAP = 6, W = 232, H = 98;
const row = (text) => text.replace(/^n/, '♮').replace(/^#/, '♯').replace(/^b/, '♭');

export function blockPicture(block, mode) {
  const data = PREVIEWS[block.id]?.[mode] ?? PREVIEWS[block.id]?.[mode === 'major' ? 'minor' : 'major'];
  const root = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'picture', 'aria-hidden': 'true' });
  if (block.id === 'dim_bass') return divided(root);
  if (!data) return root;
  const high = Math.max(...data.map((e) => e[1])), low = Math.min(...data.map((e) => e[1]));
  // Centre the line on the staff; only its contour matters, so there is no clef.
  const mid = (high + low) / 2, bottom = 72, y = (p) => bottom - 2 * GAP - ((p - Math.round(mid)) * GAP) / 2;
  for (let i = 0; i < 5; i++) root.append(svg('line', { class: 'staff-line', x1: 4, x2: W - 4, y1: bottom - i * GAP, y2: bottom - i * GAP }));
  const step = (W - 34) / Math.max(4, data.length - 1), left = data.length < 5 ? 17 + ((5 - data.length) * step) / 2 : 17;
  data.forEach(([bass, pos, held, top, figures], i) => {
    const x = left + i * step, cy = y(pos);
    for (let l = bottom + GAP; l <= cy + 1; l += GAP) root.append(svg('line', { class: 'staff-line', x1: x - 8, x2: x + 8, y1: l, y2: l }));
    for (let l = bottom - 5 * GAP; l >= cy - 1; l -= GAP) root.append(svg('line', { class: 'staff-line', x1: x - 8, x2: x + 8, y1: l, y2: l }));
    if (held) root.append(svg('path', { class: 'tie', d: `M${x - step + 5} ${cy + 5}Q${x - step / 2} ${cy + 11} ${x - 5} ${cy + 5}` }));
    root.append(svg('ellipse', { class: held ? 'head held' : 'head', cx: x, cy, rx: 4.3, ry: 3.1, transform: `rotate(-20 ${x} ${cy})` }));
    if (!held) root.append(svg('circle', { class: 'degree-ring', cx: x + (bass.length > 1 ? 3 : 0), cy: H - 9, r: 7.5 }), svg('text', { class: 'degree', x: x + (bass.length > 1 ? 3 : 0), y: H - 5 }, bass.at(-1)), bass.length > 1 ? svg('text', { class: 'degree', x: x - 9, y: H - 5 }, degreeText(bass)[0]) : '');
    if (block.fixedGuide) {
      root.append(svg('circle', { class: 'top', cx: x, cy: 14, r: 9 }), svg('text', { class: 'top-degree', x, y: 18 }, degreeText(top)));
    } else if (figures) {
      const rows = figures.split('/').map(row);
      rows.forEach((f, r) => root.append(svg('text', { class: 'figure', x, y: 32 - (rows.length - 1 - r) * 10.5 }, f)));
    }
  });
  return root;
}
/** The overlay has no pattern: one plain step and the same step divided. */
function divided(root) {
  for (let i = 0; i < 5; i++) root.append(svg('line', { class: 'staff-line', x1: 4, x2: W - 4, y1: 72 - i * GAP, y2: 72 - i * GAP }));
  const head = (x, p, cls = 'head') => svg('ellipse', { class: cls, cx: x, cy: 72 - (p * GAP) / 2, rx: 4.3, ry: 3.1, transform: `rotate(-20 ${x} ${72 - (p * GAP) / 2})` });
  root.append(head(26, 1), head(70, 5), svg('path', { class: 'tie', d: 'M92 44h20m-5 -4l5 4l-5 4' }));
  const run = [[134, 1], [156, 2], [178, 3], [200, 4], [222, 5]];
  run.forEach(([x, p], i) => root.append(head(x, p, i % 4 ? 'head small' : 'head')));
  root.append(svg('path', { class: 'beam', d: 'M138 66V34H204V57M160 63V34M182 60V34' }));
  return root;
}
