// Circle of fifths as a key picker: majors outside, minors inside, related keys of the tonal plan marked.
import { svg } from './dom.js';
import { CIRCLE, keyFromSettings, keyText, pcText, signatureText } from './text.js';
import { fifths } from '../shared/pitch.js';
import { churchSignature } from '../shared/motet.js';

const C = 170, RINGS = { major: [112, 166], minor: [62, 110] };
const polar = (r, a) => [C + r * Math.sin(a), C - r * Math.cos(a)].map((x) => x.toFixed(2));
function sector([r0, r1], i) {
  const gap = 0.012, a = ((i - 0.5) * Math.PI) / 6 + gap, b = ((i + 0.5) * Math.PI) / 6 - gap;
  return `M${polar(r0, a)}L${polar(r1, a)}A${r1} ${r1} 0 0 1 ${polar(r1, b)}L${polar(r0, b)}A${r0} ${r0} 0 0 0 ${polar(r0, a)}Z`;
}
/** @param {(tonic: string, mode: string) => void} onpick */
export function circlePicker(onpick) {
  const cells = [];
  const root = svg('svg', { viewBox: '0 0 340 340', class: 'circle', role: 'radiogroup', 'aria-label': 'Key, circle of fifths. Left and right move by fifths, up and down change between major and minor.' });
  for (const mode of ['major', 'minor']) CIRCLE[mode].forEach((tonic, i) => {
    const [r0, r1] = RINGS[mode], [x, y] = polar((r0 + r1) / 2, (i * Math.PI) / 6), key = keyFromSettings({ tonic, mode });
    const [mx, my] = polar(r1 - 8, (i * Math.PI) / 6);
    const label = svg('text', { x, y, dy: '0.36em' });
    const cell = svg('g', { class: `cell ${mode}`, role: 'radio', 'aria-label': `${keyText(key)}, ${signatureText(fifths(key))}`, onclick: () => onpick(tonic, mode) },
      svg('path', { d: sector(RINGS[mode], i) }), label,
      svg('circle', { class: 'visit', cx: mx, cy: my, r: 3.5 }));
    cells.push({ cell, label, tonic, mode, i, key });
    root.append(cell);
  });
  const name = svg('text', { class: 'circle-name', x: C, y: C - 4 }), sign = svg('text', { class: 'circle-sign', x: C, y: C + 20 });
  root.append(name, sign);
  let current = null;
  root.addEventListener('keydown', (e) => {
    if (!current) return;
    const turn = { ArrowRight: 1, ArrowLeft: -1 }[e.key], ring = { ArrowUp: 'major', ArrowDown: 'minor' }[e.key];
    if (!turn && !ring && e.key !== ' ' && e.key !== 'Enter') return;
    e.preventDefault();
    const mode = ring ?? current.mode, tonic = CIRCLE[mode][(current.i + (turn ?? 0) + 12) % 12];
    onpick(tonic, mode);
    cells.find((c) => c.tonic === tonic && c.mode === mode).cell.focus();
  });
  return {
    root,
    /** @param {{tonic:string, mode:string}} k @param {object[]} visited related keys that the exercise may reach @param {string} [church] church mode of a motet on this final */
    set(k, visited, church) {
      for (const c of cells) {
        const on = c.tonic === k.tonic && c.mode === k.mode;
        if (on) current = c;
        c.cell.setAttribute('aria-checked', on); c.cell.setAttribute('tabindex', on ? 0 : -1);
        // compare by sound: G-flat major as a related key sits on the F-sharp place
        const same = visited.find((v) => v.mode === c.mode && (fifths(v) - fifths(c.key)) % 12 === 0);
        c.cell.classList.toggle('visited', Boolean(same));
        const name = pcText((same ?? c.key).tonic); // spelled as in the list of related keys
        c.label.textContent = c.mode === 'minor' ? name.toLowerCase() : name;
      }
      const key = keyFromSettings(k);
      name.textContent = keyText({ ...key, church }); name.classList.toggle('long', Boolean(church)); sign.textContent = signatureText(church ? churchSignature(church, key.tonic) : fifths(key));
    },
  };
}
