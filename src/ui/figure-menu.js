// Choice of figurations and ornaments: a historical manner as a palette, single patterns with a small picture of each contour, and how much is painted.
import { check, el, radios, setRadio, svg } from './dom.js';
import { figureFits, motetChoice } from './motet.js';
import { cleanChoice, FIGURATIONS, FIGURATION_BY_ID, FIGURATION_GROUPS, MANNER_BY_ID, mannerChoice, mannersFor } from '../figuration/index.js';
import { LANGUAGES } from '../shared/languages.js';
import { listText } from './text.js';

const SHAPES = { none: [[0, 1, 2]], appoggiatura: [1, 0], appoggiatura_low: [-1, 0], mordent: [0, -1, 0], upper_mordent: [0, 1, 0], turn: [1, 0, -1, 0], trill: [1, 0, 1, 0, 1, 0], slide: [-2, -1, 0], passing: [0, 1, 2], passing_bass: [2, 1, 0], neighbour: [0, 1, 0], division: [0, 1, 2, 1, 3], mixed: [0, 1, 0, -1, 0, 2] };
const steps = (text) => String(text).trim().split(/\s+/).map(Number);
/** The heights to draw; null = rest, a list = notes struck together. */
function heights(f) {
  if (Array.isArray(f.contour)) return f.contour;
  if (SHAPES[f.id]) return SHAPES[f.id];
  const s = Array.isArray(f.shapes) ? f.shapes[0] : f.shapes, signs = f.four ?? f.six;
  if (s?.start || s?.tail) return s.start ? [...steps(s.start), 0] : [0, ...steps(s.tail), s.next?.[0] ?? 0];
  return signs ? [...signs, ...(signs.length < 4 ? signs.repeat(3) : '')].map((c) => (c === '.' ? null : c === '8' ? 3 : Number(c))) : [0];
}
export function contour(f) {
  const list = heights(f), flat = list.flat().filter(Number.isFinite), low = Math.min(...flat), high = Math.max(...flat, low + 2), step = 44 / Math.max(3, list.length - 1), y = (v) => 21 - ((v - low) * 16) / (high - low), at = list.map((v, i) => [6 + i * step, v]);
  const root = svg('svg', { viewBox: '0 0 56 26', class: `contour ${f.group}`, 'aria-hidden': 'true' });
  if (f.id !== 'none') root.append(svg('polyline', { points: at.filter(([, v]) => v !== null).map(([x, v]) => `${x},${y([v].flat()[0])}`).join(' ') }));
  for (const [x, v] of at) for (const one of [v].flat()) if (one !== null) root.append(svg('circle', { cx: x, cy: y(one), r: 2.7 }));
  return root;
}

const AMOUNT_WORDS = { cadence: 'at cadences only', few: 'in a few places', some: 'mixed in', all: 'wherever it fits' };
const kept = ({ pace, model }) => ({ pace, model }); // speed and "two bars only" belong to the reader, not to a manner
export const plainChoice = (now) => mannerChoice(null, kept(now));
/** One pattern everywhere, as an exercise. */
export const drillChoice = (id, now) => cleanChoice({ ...kept(now), patterns: [id], amount: 'all' });
/** The next pattern as a drill; after the last one plain chords. From a mixture it starts at the first one (backwards: at the last). */
export function nextFiguration(now, step = 1, motet = false) {
  const list = FIGURATIONS.filter((f) => figureFits(f.id, motet) || (now.patterns.length === 1 && f.id === now.patterns[0])), at = now.patterns.length > 1 ? 0 : Math.max(0, list.findIndex((f) => f.id === now.patterns[0]));
  return drillChoice(list[(at + step + list.length) % list.length].id, now);
}
const names = (ids) => ids.map((id) => FIGURATION_BY_ID[id].label);
const few = (ids) => (ids.length > 4 ? `${names(ids.slice(0, 3)).join(', ')} and ${ids.length - 3} more` : listText(names(ids)));
/** For a button: the one pattern, the manner, or how many. */
export const figurationName = ({ manner, patterns }) => (!patterns.length ? 'Figuration' : manner !== 'own' ? MANNER_BY_ID[manner].label : patterns.length === 1 ? names(patterns)[0] : `${patterns.length} figurations`);
/** The choice in one line. */
export function figurationLine({ manner, patterns, amount }) {
  if (!patterns.length) return 'Plain chords, as composed.';
  return `${manner !== 'own' ? `${MANNER_BY_ID[manner].label} (${patterns.length} ${patterns.length === 1 ? 'figure' : 'figures'})` : few(patterns)}, ${AMOUNT_WORDS[amount]}.`;
}
/** What was really painted, for the line below the title. */
export function paintedLine(now, painted) {
  const ids = painted?.patterns ?? [], title = figurationName(now);
  if (!ids.length) return `${title}: no place for it here`;
  return now.manner === 'own' ? few(ids) : `${title} (${few(ids)})`;
}

/** A list of the manners, those of the current language first. @param {{language: () => string, choice: () => object, onPick: (choice: object) => void}} o */
export function mannerSelect(id, { language, choice, onPick }) {
  let listed = null;
  const own = el('option', { value: 'own', text: 'My own mixture' });
  const root = el('select', { id, onchange: () => { const v = root.value, now = choice(); onPick(v === 'plain' ? plainChoice(now) : v === 'own' ? { ...now, manner: 'own' } : mannerChoice(v, kept(now))); } });
  return { root, sync() {
    const c = choice(), first = language(), ids = Object.keys(LANGUAGES);
    if (listed !== first) {
      listed = first;
      root.replaceChildren(el('option', { value: 'plain', text: 'Plain chords' }), own, ...[first, ...ids.filter((x) => x !== first)].filter((x) => LANGUAGES[x] && mannersFor(x).length)
        .map((x) => el('optgroup', { label: LANGUAGES[x].label }, mannersFor(x).map((m) => el('option', { value: m.id, text: m.label })))));
    }
    own.hidden = own.disabled = !c.patterns.length; root.value = c.patterns.length ? c.manner : 'plain';
  } };
}

/** @param {{view: () => object, exercise: () => object|null, barAt: (q: number) => number, onChange: () => void, motet?: () => boolean}} o */
export function figureMenu({ view, exercise, barAt, onChange, motet = () => false }) {
  const now = () => view().figuration, put = (choice) => { view().figuration = choice; onChange(); }, set = (k) => (v) => put({ ...now(), [k]: v });
  const items = new Map(), hint = el('p', { class: 'help figure-hint', id: 'figure-hint' }), tell = (f) => { hint.textContent = `${f.label}: ${f.hint}`; };
  const tick = (id, on) => {
    const c = now(), patterns = on ? [...c.patterns, id] : c.patterns.filter((x) => x !== id);
    put(patterns.length ? { ...c, patterns } : plainChoice(c));
  };
  const manner = mannerSelect('figure-manner', { language: () => exercise()?.settings.language ?? 'baroque', choice: now, onPick: put }), about = el('p', { class: 'help', id: 'figure-manner-about' }), line = el('p', { class: 'figure-line', id: 'figure-line', role: 'status' });
  const groups = FIGURATION_GROUPS.filter(([id]) => id !== 'plain').map(([id, label]) => el('fieldset', { class: 'figure-group' }, el('legend', { text: label }), el('div', { class: 'figure-items' }, FIGURATIONS.filter((f) => f.group === id).map((f) => {
    const input = el('input', { type: 'checkbox', id: `figure-${f.id}`, onchange: (e) => tick(f.id, e.target.checked), onfocus: () => tell(f) }); items.set(f.id, input);
    return el('label', { class: 'figure-item', title: f.hint, onpointerenter: () => tell(f) }, input, contour(f), el('span', { text: f.label }));
  }))));
  const field = (label, control) => el('div', { class: 'field' }, el('span', { class: 'field-label', text: label }), control);
  const amount = radios('figure-amount', [['cadence', 'At cadences only'], ['few', 'A few places'], ['some', 'Mixed in'], ['all', 'Wherever it fits']], set('amount'), { label: 'How much is painted' });
  const pace = radios('figure-pace', [['auto', 'Fitting'], ['slow', 'Slower'], ['fast', 'Faster']], set('pace'), { label: 'Speed of the notes' });
  const model = check('figure-model', 'Write out two bars only: you go on, "Uncover" shows the rest', set('model'));
  const again = el('button', { type: 'button', id: 'figure-again', text: 'Other places', title: 'The same figures, distributed anew over the same harmony', onclick: () => put({ ...now(), turn: now().turn + 1 }) });
  const clear = el('button', { type: 'button', id: 'figure-none', text: 'Plain chords', title: 'Take all figures away', onclick: () => put(plainChoice(now())) });
  const mannerField = el('div', { class: 'field' }, el('label', { for: 'figure-manner', text: 'In the manner of' }), manner.root);
  const places = el('ul', {}), where = el('details', { class: 'figure-places', id: 'figure-places' }, el('summary', { text: 'Where they stand' }), places);
  return {
    root: el('div', { id: 'figure-menu', popover: 'auto', class: 'pop wide figures' }, el('h2', { text: 'Figurations and ornaments' }),
      el('div', { class: 'figure-top' }, mannerField, el('div', { class: 'row' }, again, clear)), about, line,
      el('div', { class: 'row' }, field('How much is painted', amount), field('Speed of the notes', pace)), model, where, groups, hint),
    sync() {
      const voices = motet(), c = voices ? motetChoice(now()) : now(), m = MANNER_BY_ID[c.manner], plain = !c.patterns.length, spans = exercise()?.figuration?.spans ?? [];
      manner.sync(); about.textContent = m && !plain ? `${m.hint.replace(/\.$/, '')}. Source: ${m.source}` : 'Choose a manner as a ready palette, or tick single figures below. They are painted into places that suit them; the rest stays as composed.';
      mannerField.hidden = voices; if (voices) about.textContent = 'In a motet only the top voice is divided, as singers did it. Its cadences stay as composed.';
      line.textContent = figurationLine(c);
      for (const [id, input] of items) input.parentElement.hidden = !figureFits(id, voices);
      for (const g of groups) g.hidden = [...g.querySelectorAll('.figure-item')].every((x) => x.hidden);
      for (const [id, input] of items) input.checked = c.patterns.includes(id);
      setRadio(amount, c.amount); setRadio(pace, c.pace); model.querySelector('input').checked = c.model;
      for (const i of [...amount.querySelectorAll('input'), ...pace.querySelectorAll('input'), model.querySelector('input'), again, clear]) i.disabled = plain;
      if (voices) amount.querySelector('input[value=cadence]').disabled = true; // the voices of a motet close one after another
      const heard = new Set(spans.map((s) => s.pattern)), left = c.patterns.filter((id) => !heard.has(id)); // chosen, but not to be heard in this piece
      where.hidden = !spans.length && !(exercise() && left.length);
      const bars = (id) => { // "1 to 4, 9"
        const list = [...new Set(spans.filter((s) => s.pattern === id).flatMap((s) => { const a = barAt(s.from[0] / s.from[1]), b = barAt(s.to[0] / s.to[1] - 0.001); return Array.from({ length: b - a + 1 }, (_, i) => a + i); }))].sort((a, b) => a - b), runs = [];
        for (const b of list) if (runs.length && runs.at(-1)[1] === b - 1) runs.at(-1)[1] = b; else runs.push([b, b]);
        return runs.map(([a, b]) => (a === b ? `${a}` : `${a} to ${b}`)).join(', ');
      };
      places.replaceChildren(...[...new Set(spans.map((s) => s.pattern))].map((id) => el('li', {}, el('b', { text: FIGURATION_BY_ID[id]?.label ?? id }), `${/^\d+$/.test(bars(id)) ? ' Bar' : ' Bars'} ${bars(id)}`)), ...(exercise() && left.length ? [el('li', { class: 'figures-left' }, el('b', { text: 'Not used in this piece:' }), ' ', ...left.flatMap((id, i) => [i ? ', ' : '', FIGURATION_BY_ID[id].label]))] : []));
    },
  };
}
