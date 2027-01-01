// Keyboard drawing from C2 to C6, wider if the exercise goes further. Bass = square mark, upper voices = round mark, each with its note name.
import { svg } from './dom.js';
import { pcText } from './text.js';

const W = 22, H = 96, BLACK = new Set([1, 3, 6, 8, 10]);
export function piano() {
  const keys = new Map();
  const root = svg('svg', { class: 'piano', role: 'img', 'aria-label': 'Keyboard' });
  let shown = '', drawn = '';
  function draw(low, high) {
    if (drawn === `${low}-${high}`) return;
    drawn = `${low}-${high}`; shown = ''; keys.clear();
    const whites = [], blacks = [];
    let x = 0;
    for (let m = low; m <= high; m++) {
      const black = BLACK.has(m % 12), kx = black ? x - 7 : x, w = black ? 14 : W, h = black ? 60 : H;
      const cx = kx + w / 2, cy = black ? h - 13 : h - 15;
      const mark = svg('g', { class: 'mark' }), text = svg('text', { x: cx, y: cy, dy: '0.36em' });
      mark.append(svg('circle', { cx, cy, r: black ? 7 : 9.5 }), svg('rect', { x: cx - (black ? 7 : 9), y: cy - 9, width: black ? 14 : 18, height: 18, rx: 2 }), text);
      const g = svg('g', { class: `key ${black ? 'black' : 'white'}` }, svg('rect', { class: 'body', x: kx + 0.5, y: 0.5, width: w - 1, height: h, rx: 2 }), mark);
      if (m === 60) g.append(svg('path', { class: 'middle', d: `M${cx - 3} 6h6` }));
      (black ? blacks : whites).push(g);
      keys.set(m, { g, text });
      if (!black) x += W;
    }
    root.setAttribute('viewBox', `0 0 ${x} ${H + 1}`); root.replaceChildren(...whites, ...blacks);
  }
  draw(36, 84);
  return {
    root,
    /** Makes room for the lowest and the highest note; the ends are always white keys. */
    fit(notes) {
      const all = notes.map((n) => n.midi), white = (m, d) => (BLACK.has(m % 12) ? m + d : m);
      draw(white(Math.min(36, ...all), -1), white(Math.max(84, ...all), 1));
    },
    /** @param {{midi:number, voice:string, pitch:object}[]} notes */
    show(notes) {
      const id = notes.map((n) => n.voice + n.midi).join();
      if (id === shown) return;
      shown = id;
      for (const { g } of keys.values()) g.classList.remove('bass', 'upper');
      for (const n of notes) {
        const k = keys.get(n.midi);
        if (!k) continue;
        k.g.classList.add('BL'.includes(n.voice) ? 'bass' : 'upper'); k.text.textContent = pcText(n.pitch);
      }
      root.setAttribute('aria-label', notes.length ? `Keyboard: ${notes.map((n) => pcText(n.pitch) + n.pitch.octave).join(', ')}` : 'Keyboard');
    },
  };
}
