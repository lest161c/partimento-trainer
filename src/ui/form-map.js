// The whole exercise as one line: bars, key areas and building blocks, with the current place and the loop.
import { motetLabel } from '../shared/motet.js';
import { el } from './dom.js';
import { standaloneLabel } from '../shared/catalogue.js';
import { MEANS_BY_ID, meansOf } from '../shared/modulations.js';
import { huesOf } from './form-picture.js';
import { keyText, pcText } from './text.js';

/** Is the name of this place made of chords? They are the solution of a melody. */
export const tellsChords = (b) => b.role === 'filler' || /^Close on/.test(b.label ?? '');
export function blockTitle(exercise, b) {
  if (exercise?.motet) return motetLabel(exercise, b.label).replace(/ ([A-G])(b+|#+)$/, (_, step, signs) => ` ${step}${signs.replaceAll('b', '♭').replaceAll('#', '♯')}`);
  if (b.role !== 'modulation') return b.label ?? standaloneLabel(b.id, b.variant);
  const way = meansOf(b.variant);
  return `${b.id === 'mod_back' ? 'Back to' : 'To'} ${keyText(b.key)}${way === 'pivot' ? '' : `: ${MEANS_BY_ID[way].label}`}`;
}
const SHORT = { ro_up: 'Up', ro_down: 'Down', cad_simple: 'Simple', cad_compound: 'Comp.', cad_double: 'Double', cad_half: 'Half', cad_phrygian: 'Phryg.', cad_deceptive: 'Decept.', cad_evaded: 'Evad.', imitation: 'Imit.', ped_tonic: 'Pedal 1', ped_dominant: 'Pedal 5',
  sus_43: '4 3', sus_76: '7 6', sus_98: '9 8', sus_23: '2 3', sus_chain: 'Chain', seq_fifths: 'Fifths' };
/** A name for a narrow place: the new key, or the block without its kind. In a motet: the number of the point or line, the goal of the cadence. */
const shortTitle = (b, exercise) => (exercise.motet ? /^Line (\d+)/.exec(blockTitle(exercise, b))?.[1] ?? blockTitle(exercise, b).split(' ').at(-1) : b.role === 'modulation' ? pcText(b.key.tonic) + (b.key.mode === 'minor' ? 'm' : '') : b.short ?? SHORT[b.id] ?? blockTitle(null, b).split(/[ ,]/)[0]);
/** @param {{onBar: (bar:number)=>void, onRange: (from:number, to:number)=>void, onBlock: (index:number)=>void}} o bars count from 1, `to` inclusive */
export function formMap({ onBar, onRange, onBlock }) {
  const bars = el('div', { class: 'map-bars' }), keys = el('div', { class: 'map-keys' }), blocks = el('div', { class: 'map-blocks' });
  const loop = el('div', { class: 'map-loop', hidden: true }), head = el('div', { class: 'map-head' });
  const sections = el('div', { class: 'map-form', hidden: true });
  const line = el('div', { class: 'map' }, sections, keys, blocks, bars, loop, head);
  const root = el('div', { class: 'map-scroll', role: 'group', 'aria-label': 'Form of the exercise' }, line);
  let index = null, anchor = 0, last = 0;
  const at = (e) => { const r = bars.getBoundingClientRect(); return Math.min(index.bars, Math.max(1, Math.ceil(((e.clientX - r.left) / r.width) * index.bars))); };
  bars.addEventListener('pointerdown', (e) => { anchor = last = at(e); bars.setPointerCapture(e.pointerId); });
  bars.addEventListener('pointermove', (e) => { if (anchor && at(e) !== last) { last = at(e); onRange(Math.min(anchor, last), Math.max(anchor, last)); } });
  bars.addEventListener('pointerup', (e) => { if (anchor && last === anchor && at(e) === anchor) e.shiftKey ? onRange(Math.min(current, anchor), Math.max(current, anchor)) : onBar(anchor); anchor = 0; });
  bars.addEventListener('pointercancel', () => { anchor = 0; });
  let current = 1;
  const pct = (q) => `${((100 * q) / index.length).toFixed(3)}%`;
  return {
    root,
    load(i) {
      index = i;
      bars.replaceChildren(...Array.from({ length: i.bars }, (_, k) => el('button', { type: 'button', tabindex: k ? -1 : 0, 'aria-label': `Bar ${k + 1}`, text: k + 1,
        onkeydown: (e) => {
          const go = { ArrowRight: k + 1, ArrowLeft: k - 1 }[e.key];
          if (go !== undefined) { e.preventDefault(); e.stopPropagation(); bars.children[go]?.focus(); }
          if (e.key === 'Enter') { e.preventDefault(); e.shiftKey ? onRange(Math.min(current, k + 1), Math.max(current, k + 1)) : onBar(k + 1); }
        } })));
      line.style.setProperty('--bars', i.bars); root.scrollLeft = 0;
      const parts = i.sections, hues = huesOf(parts.map((s) => s.letter));
      sections.hidden = !parts.length;
      sections.replaceChildren(...parts.map((s, n) => el('button', { type: 'button', class: `letter-${hues[n]}`, style: `left:${pct(s.q0)};width:${pct(s.q1 - s.q0)}`, title: `Loop part ${s.letter}`, 'aria-label': `Loop part ${s.letter}, bars ${i.barAt(s.q0)} to ${i.barAt(s.q1 - 0.01)}`, text: s.letter, onclick: () => onRange(i.barAt(s.q0), i.barAt(s.q1 - 0.01)) })));
      keys.replaceChildren(...i.keys.map((k) => el('span', { class: `hue-${k.relation}${k.passing ? ' passing' : ''}`, style: `left:${pct(k.q0)};width:${pct(k.q1 - k.q0)}`, title: `${keyText(k.key)}${k.passing ? ', in passing' : ''}`, text: keyText(k.key) })));
      blocks.replaceChildren(...i.blocks.map((b, n) => {
        const q1 = i.blocks[n + 1] ? Math.min(b.q1, i.blocks[n + 1].q0) : b.q1, name = blockTitle(i.exercise, b);
        return el('button', { type: 'button', class: `${b.drilled ? 'drilled' : ''}${tellsChords(b) ? ' untold' : ''}`, style: `left:${pct(b.q0)};width:${pct(q1 - b.q0)}`, title: `Loop: ${name}`, 'aria-pressed': 'false', 'aria-label': `Loop ${name}, ${keyText(b.key)}`, onclick: () => onBlock(n) }, el('span', { class: 'long', text: name }), el('span', { class: 'short', text: shortTitle(b, i.exercise) }));
      }));
    },
    setLoop(range, block) {
      loop.hidden = !range;
      if (range) loop.style.cssText = `left:${pct(range.from)};width:${pct(range.to - range.from)}`;
      [...blocks.children].forEach((b, n) => b.setAttribute('aria-pressed', n === block));
    },
    show(now, arrive) {
      current = now.bar;
      head.style.left = pct(now.q);
      const x = (now.q / index.length) * line.offsetWidth; // a long form line scrolls along on a narrow screen
      if (arrive && line.offsetWidth > root.clientWidth && (x < root.scrollLeft || x > root.scrollLeft + root.clientWidth - 30)) root.scrollLeft = x - 30;
      [...keys.children].forEach((k, n) => { k.classList.toggle('arrived', !arrive || index.keys[n].q0 <= now.q + 1e-6); k.classList.toggle('current', index.keys[n] === now.key); });
      [...blocks.children].forEach((k, n) => { k.classList.toggle('arrived', !arrive || index.blocks[n].q0 <= now.q + 1e-6); k.classList.toggle('current', index.blocks[n] === now.block); });
    },
  };
}
