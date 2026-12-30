// Choice of a figuration or an ornament to drill, with a small picture of each contour.
import { check, el, radios, setRadio, svg } from './dom.js';
import { figureFits } from './motet.js';
import { FIGURATIONS, FIGURATION_BY_ID, FIGURATION_GROUPS } from '../figuration/index.js';

const SHAPES = { none: [[0, 1, 2]], appoggiatura: [1, 0], appoggiatura_low: [-1, 0], mordent: [0, -1, 0], upper_mordent: [0, 1, 0], turn: [1, 0, -1, 0], trill: [1, 0, 1, 0, 1, 0], slide: [-2, -1, 0], passing: [0, 1, 2], passing_bass: [2, 1, 0], neighbour: [0, 1, 0], division: [0, 1, 2, 1, 3], mixed: [0, 1, 0, -1, 0, 2] };
function contour(f) {
  const list = SHAPES[f.id] ?? [...f.four, ...(f.four.length < 4 ? f.four.repeat(3) : '')].map((c) => (c === '.' ? null : c === '8' ? 3 : Number(c)));
  const flat = list.flat().filter((x) => x !== null), low = Math.min(...flat), high = Math.max(...flat, low + 2), step = 44 / Math.max(3, list.length - 1), y = (v) => 21 - ((v - low) * 16) / (high - low), at = list.map((v, i) => [6 + i * step, v]);
  const root = svg('svg', { viewBox: '0 0 56 26', class: `contour ${f.group}`, 'aria-hidden': 'true' });
  if (f.id !== 'none') root.append(svg('polyline', { points: at.filter(([, v]) => v !== null).map(([x, v]) => `${x},${y(v)}`).join(' ') }));
  for (const [x, v] of at) for (const one of [v].flat()) if (one !== null) root.append(svg('circle', { cx: x, cy: y(one), r: 2.7 }));
  return root;
}
/** @param {{view: () => object, onChange: () => void, motet?: () => boolean}} o */
export function figureMenu({ view, onChange, motet = () => false }) {
  const set = (k) => (v) => { view().figuration[k] = v; onChange(); }, hint = el('p', { class: 'help figure-hint', id: 'figure-hint' });
  const items = new Map();
  const groups = FIGURATION_GROUPS.map(([id, label]) => el('fieldset', { class: 'figure-group' }, el('legend', { text: label }), el('div', { class: 'figure-items' }, FIGURATIONS.filter((f) => f.group === id).map((f) => {
    const input = el('input', { type: 'radio', name: 'figure-kind', id: `figure-${f.id}`, onchange: () => set('kind')(f.id) }); items.set(f.id, input);
    return el('label', { class: 'figure-item', title: f.hint }, input, contour(f), el('span', { text: f.label }));
  }))));
  const pace = radios('figure-pace', [['auto', 'Fitting'], ['slow', 'Slower'], ['fast', 'Faster']], set('pace'), { label: 'Speed of the notes' });
  const where = radios('figure-where', [['all', 'Everywhere'], ['some', 'Here and there'], ['cadence', 'At cadences']], set('where'), { label: 'Where ornaments stand' });
  const whereLine = el('div', { class: 'field' }, el('span', { class: 'field-label', text: 'Where' }), where), model = check('figure-model', 'Write out two bars only: you go on, "Uncover" shows the rest', set('model'));
  return {
    root: el('div', { id: 'figure-menu', popover: 'auto', class: 'pop wide figures' }, el('h2', { text: 'Figurations and ornaments' }), groups, hint, el('div', { class: 'row' }, el('div', { class: 'field' }, el('span', { class: 'field-label', text: 'Speed of the notes' }), pace), whereLine), model),
    sync() {
      const voices = motet(), c = { ...view().figuration }; if (!figureFits(c.kind, voices)) c.kind = 'none';
      const f = FIGURATION_BY_ID[c.kind];
      for (const [id, input] of items) input.parentElement.hidden = !figureFits(id, voices);
      for (const g of groups) g.hidden = [...g.querySelectorAll('.figure-item')].every((x) => x.hidden);
      where.querySelector('input[value=cadence]').disabled = voices; // finds only cadences in the bass
      items.get(c.kind).checked = true; setRadio(pace, c.pace); setRadio(where, c.where); model.querySelector('input').checked = c.model;
      hint.textContent = f.hint; whereLine.hidden = f.group !== 'ornament';
      for (const i of [...pace.querySelectorAll('input'), model.querySelector('input')]) i.disabled = c.kind === 'none';
    },
  };
}
export function nextFiguration(id, step = 1, motet = false) {
  const list = FIGURATIONS.filter((f) => f.id === id || figureFits(f.id, motet));
  return list[(list.findIndex((f) => f.id === id) + step + list.length) % list.length].id;
}
