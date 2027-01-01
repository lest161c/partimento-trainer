// Pictures of the harmony beside the score: tone net, circle of fifths, chromatic circle, bass steps, lines.
// They only receive what the reader may see: covered bars and hidden voices never reach this file.
import { el, select, svg } from './dom.js';
import { CIRCLE, degreeText, keyFromSettings, keyText, pcText } from './text.js';
import { churchScale } from '../shared/motet.js';
import { modeDegree } from '../xml/degrees.js';
import { chordOf, chordPcs, lineOfFifths, pcAt } from '../shared/chord.js';
import { degreePc, fifths, midi } from '../shared/pitch.js';

const mod12 = (n) => ((n % 12) + 12) % 12;
const pcOf = (pc) => mod12(midi({ ...pc, octave: 4 }));
/** The seven steps of a key; in a motet those of its church mode. */
const stepsOf = (key) => (key.church ? churchScale(key.church) : ['1', '2', '3', '4', '5', '6', '7']);
const scaleOf = (key) => stepsOf(key).map((d) => degreePc(key, d));
const chordName = (c) => (c ? pcText(c.root) + c.suffix : '');
const points = (list) => list.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
const TRAIL = 7;

/** Tone net: fifths to the right, major thirds up to the right, minor thirds down to the right. */
function tonnetz() {
  const DX = 54, DY = 47, W = 380, H = 250, R = 17;
  const xy = ({ f, t }) => [W / 2 + (f + t / 2) * DX, H / 2 - t * DY];
  const root = svg('svg', { viewBox: `0 0 ${W} ${H}` }), nodes = [];
  let home = 0;
  const near = (a, b) => { const f = b.f - a.f, t = b.t - a.t; return (Math.abs(f) + Math.abs(t) === 1) || (f === 1 && t === -1) || (f === -1 && t === 1); };
  const far = (a, b) => { const x = a.f + a.t / 2 - b.f - b.t / 2, y = (a.t - b.t) * 0.87; return Math.hypot(x, y); };
  const mid = (list) => ({ f: list.reduce((s, n) => s + n.f, 0) / list.length, t: list.reduce((s, n) => s + n.t, 0) / list.length });
  /** Places for the notes of a chord: close to each other, then close to the chord before. */
  function place(pcs, centre) {
    const choices = pcs.map((p) => { const l = lineOfFifths(p) - home, exact = nodes.filter((n) => n.l === l); return exact.length ? exact : nodes.filter((n) => mod12(n.l - l) === 0); }).filter((c) => c.length);
    let best = null;
    const walk = (i, taken, cost) => {
      if (best && cost >= best.cost) return;
      if (i === choices.length) { const total = cost + (taken.length ? far(mid(taken), centre) * 0.4 : 0); if (!best || total < best.cost) best = { list: taken, cost: total }; return; }
      for (const n of choices[i]) walk(i + 1, [...taken, n], cost + taken.reduce((s, m) => s + far(m, n) - 0.9, 0));
    };
    walk(0, [], 0);
    return best?.list ?? [];
  }
  const lines = svg('g', { class: 'net-lines' }), faces = svg('g'), trail = svg('g'), dots = svg('g');
  for (let t = -2; t <= 2; t++) for (let f = -5; f <= 5; f++) if (Math.abs(f + t / 2) <= 3) nodes.push({ f, t, l: f + 4 * t });
  for (const a of nodes) for (const b of nodes) if (near(a, b) && (b.f > a.f || (b.f === a.f && b.t > a.t))) { const [x1, y1] = xy(a), [x2, y2] = xy(b); lines.append(svg('line', { x1, y1, x2, y2 })); }
  for (const n of nodes) { const [x, y] = xy(n); n.text = svg('text', { x, y, dy: '0.36em' }); n.g = svg('g', { class: 'net-note' }, svg('circle', { cx: x, cy: y, r: R }), n.text); dots.append(n.g); }
  root.append(lines, faces, trail, dots);
  let centres = [];
  return {
    root,
    load(index) {
      home = lineOfFifths(index.keys[0].key.tonic);
      for (const n of nodes) { const l = home + n.l; n.text.textContent = pcText(pcAt(l < -15 ? l + 12 : l > 19 ? l - 12 : l)); }
      let at = { f: 0, t: 0 };
      centres = index.harmonies.map((h) => { const list = place(chordPcs(h), at); return (at = list.length ? mid(list) : at); });
    },
    show({ pcs, sounding, bass, key, i, open }) {
      const list = place(pcs, centres[i] ?? { f: 0, t: 0 }), scale = new Set(key ? scaleOf(key).map((p) => lineOfFifths(p) - home) : []);
      const lit = new Set(sounding.map(pcOf)), low = bass && pcOf(bass);
      for (const n of nodes) {
        const on = list.includes(n), pc = mod12((home + n.l) * 7);
        n.g.setAttribute('class', `net-note${scale.has(n.l) ? ' in-key' : ''}${on ? ` on${pc === low ? ' low' : ''}${lit.has(pc) ? ' sounds' : ''}` : ''}`);
      }
      const shapes = [];
      for (let a = 0; a < list.length; a++) for (let b = a + 1; b < list.length; b++) {
        if (!near(list[a], list[b])) continue;
        const [x1, y1] = xy(list[a]), [x2, y2] = xy(list[b]);
        shapes.push(svg('line', { class: 'net-edge', x1, y1, x2, y2 }));
        for (let c = b + 1; c < list.length; c++) if (near(list[a], list[c]) && near(list[b], list[c])) shapes.unshift(svg('polygon', { class: 'net-face', points: points([list[a], list[b], list[c]].map(xy)) }));
      }
      faces.replaceChildren(...shapes);
      const path = open ? centres.slice(Math.max(0, i - TRAIL + 1), i + 1).map(xy) : [];
      trail.replaceChildren(...path.slice(1).map(([x2, y2], k) => svg('line', { class: 'trail', x1: path[k][0], y1: path[k][1], x2, y2, opacity: ((k + 1) / path.length).toFixed(2) })));
    },
  };
}

/** Circle of fifths as a map: keys visited and chords, on three rings. */
function fifthsMap() {
  const C = 150, RINGS = { major: 125, minor: 88, diminished: 54 }, root = svg('svg', { viewBox: '0 0 300 300' }), cells = new Map();
  const turn = { major: 0, minor: -3, diminished: -5 };
  const xy = (ring, i) => [C + RINGS[ring] * Math.sin((i * Math.PI) / 6), C - RINGS[ring] * Math.cos((i * Math.PI) / 6)];
  const base = svg('g'), path = svg('g'), trail = svg('g'), dots = svg('g');
  for (const r of [144, 106, 70, 36]) base.append(svg('circle', { class: 'ring', cx: C, cy: C, r }));
  for (let i = 0; i < 12; i++) { const a = ((i + 0.5) * Math.PI) / 6; base.append(svg('line', { class: 'ring', x1: C + 36 * Math.sin(a), y1: C - 36 * Math.cos(a), x2: C + 144 * Math.sin(a), y2: C - 144 * Math.cos(a) })); }
  for (const ring of Object.keys(RINGS)) for (let i = 0; i < 12; i++) {
    const [x, y] = xy(ring, i), plain = ring === 'diminished' ? pcText(pcAt(i > 6 ? i - 7 : i + 5)) + '°' : ring === 'major' ? pcText(keyFromSettings({ tonic: CIRCLE.major[i], mode: 'major' }).tonic) : `${pcText(keyFromSettings({ tonic: CIRCLE.minor[i], mode: 'minor' }).tonic)}m`;
    const text = svg('text', { x, y, dy: '0.36em' }, plain), g = svg('g', { class: `cell ${ring}` }, svg('circle', { cx: x, cy: y, r: ring === 'major' ? 17 : ring === 'minor' ? 16 : 14 }), text);
    cells.set(`${ring}${i}`, { g, text, plain }); dots.append(g);
  }
  root.append(base, path, trail, dots);
  const spot = (ring, pc) => [ring, mod12(lineOfFifths(pc) + turn[ring])];
  const keySpot = (k) => spot(k.mode, k.tonic);
  const chordSpot = (pcs) => { const c = chordOf(pcs); return c && { at: spot(RINGS[c.quality] ? c.quality : 'major', c.root), chord: c }; };
  let index = null, chords = [];
  return {
    root,
    load(x) { index = x; chords = x.harmonies.map((h) => chordSpot(chordPcs(h))); },
    show({ key, pcs, i, open, q }) {
      for (const c of cells.values()) { c.g.setAttribute('class', c.g.getAttribute('class').replace(/ (seen|now|on|hue-\S+)/g, '')); c.text.textContent = c.plain; }
      const been = index.keys.filter((k) => k.q0 <= q + 1e-6);
      for (const k of been) { const [r, n] = keySpot(k.key), c = cells.get(r + n); c.g.classList.add('seen', `hue-${k.relation}`); c.text.textContent = pcText(k.key.tonic) + (k.key.mode === 'minor' ? 'm' : ''); }
      if (key) cells.get(keySpot(key).join('')).g.classList.add('now');
      const line = (cls, list) => list.slice(1).map(([x2, y2], k) => svg('line', { class: cls, x1: list[k][0], y1: list[k][1], x2, y2, opacity: ((k + 1.5) / (list.length + 0.5)).toFixed(2) }));
      path.replaceChildren(...line('key-path', been.map((k) => xy(...keySpot(k.key)))));
      const chord = open ? chordSpot(pcs) : null;
      if (chord) { const c = cells.get(chord.at.join('')); c.g.classList.add('on'); c.text.textContent = pcText(chord.chord.root) + ({ minor: 'm', diminished: '°' }[chord.chord.quality] ?? ''); }
      trail.replaceChildren(...line('trail', open ? chords.slice(Math.max(0, i - TRAIL + 1), i + 1).filter(Boolean).map((c) => xy(...c.at)) : []));
    },
  };
}

/** The twelve notes in a circle; the scale and the chord as shapes. */
function clock() {
  const C = 150, R = 122, root = svg('svg', { viewBox: '0 0 300 300' }), xy = (pc, r = R) => [C + r * Math.sin((pc * Math.PI) / 6), C - r * Math.cos((pc * Math.PI) / 6)];
  const scale = svg('polygon', { class: 'scale-shape' }), shape = svg('polygon', { class: 'chord-shape' }), notes = [];
  root.append(svg('circle', { class: 'ring', cx: C, cy: C, r: R }), scale, shape);
  for (let pc = 0; pc < 12; pc++) { const [x, y] = xy(pc), text = svg('text', { x, y, dy: '0.36em' }), g = svg('g', { class: 'net-note' }, svg('circle', { cx: x, cy: y, r: 18 }), text); notes.push({ g, text }); root.append(g); }
  return {
    root, load() {},
    show({ pcs, sounding, bass, key }) {
      const inKey = key ? scaleOf(key) : [], names = new Map([...inKey, ...pcs, ...sounding].map((p) => [pcOf(p), pcText(p)])), chord = [...new Set(pcs.map(pcOf))].sort((a, b) => a - b), lit = new Set(sounding.map(pcOf)), low = bass && pcOf(bass);
      const centre = key ? lineOfFifths(key.tonic) : 0;
      notes.forEach(({ g, text }, pc) => {
        const on = chord.includes(pc);
        g.setAttribute('class', `net-note${inKey.some((p) => pcOf(p) === pc) ? ' in-key' : ''}${on ? ` on${pc === low ? ' low' : ''}${lit.has(pc) ? ' sounds' : ''}` : ''}`);
        text.textContent = names.get(pc) ?? pcText(pcAt([...Array(12).keys()].map((n) => centre - 5 + n).find((n) => mod12(n * 7) === pc)));
      });
      scale.setAttribute('points', points(inKey.map(pcOf).sort((a, b) => a - b).map((pc) => xy(pc)))); shape.setAttribute('points', points(chord.map((pc) => xy(pc))));
    },
  };
}

/** The seven degrees of the bass and the ways between them, thick where the piece goes often. */
function bassSteps() {
  const C = 150, R = 112, root = svg('svg', { viewBox: '0 0 300 300' }), xy = (d) => [C + R * Math.sin(((d - 1) * 2 * Math.PI) / 7), C - R * Math.cos(((d - 1) * 2 * Math.PI) / 7)];
  const ways = svg('g'), now = svg('g'), notes = [];
  root.append(ways, now);
  for (let d = 1; d <= 7; d++) { const [x, y] = xy(d), text = svg('text', { x, y, dy: '0.36em' }), name = svg('text', { class: 'small', x: C + (R + 31) * Math.sin(((d - 1) * 2 * Math.PI) / 7), y: C - (R + 31) * Math.cos(((d - 1) * 2 * Math.PI) / 7), dy: '0.36em' }), g = svg('g', { class: 'net-note in-key' }, svg('circle', { cx: x, cy: y, r: 19 }), text, name); notes.push({ g, text, name, d }); root.append(g); }
  const degree = (h) => Number(h.bass.at(-1)), alter = (tok) => degreeText(tok);
  const curve = (a, b, props) => { const [x1, y1] = xy(a), [x2, y2] = xy(b), side = 16, dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy); return svg('path', { d: `M${x1.toFixed(1)} ${y1.toFixed(1)}Q${((x1 + x2) / 2 - (dy / l) * side).toFixed(1)} ${((y1 + y2) / 2 + (dx / l) * side).toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`, ...props }); };
  let list = [];
  return {
    root,
    load(index) {
      list = index.harmonies; const count = new Map();
      list.forEach((h, i) => { const p = list[i - 1]; if (!p || p.key !== h.key && keyText(p.key) !== keyText(h.key)) return; const a = degree(p), b = degree(h); if (a !== b) count.set(`${a}${b}`, (count.get(`${a}${b}`) ?? 0) + 1); });
      const most = Math.max(1, ...count.values());
      ways.replaceChildren(...[...count].map(([k, n]) => curve(+k[0], +k[1], { class: 'way', 'stroke-width': (1 + (6 * n) / most).toFixed(1), opacity: (0.25 + (0.6 * n) / most).toFixed(2) })));
    },
    show({ i, key }) {
      const h = list[i], before = list.slice(0, Math.max(0, i)).findLast((x) => degree(x) !== (h && degree(h)));
      for (const n of notes) { const on = h && degree(h) === n.d; n.g.setAttribute('class', `net-note in-key${on ? ' on low sounds' : ''}`); n.text.textContent = on ? alter(modeDegree(h.key.church, h.bass)) : n.d; n.name.textContent = key ? pcText(degreePc(key, on ? h.bass : stepsOf(key)[n.d - 1])) : ''; }
      now.replaceChildren(...(h && before && keyText(before.key) === keyText(h.key) ? [curve(degree(before), degree(h), { class: 'way-now' })] : []));
    },
  };
}

/** The voices as lines over time, three bars at once. */
function lines() {
  const W = 380, H = 250, L = 30, root = svg('svg', { viewBox: `0 0 ${W} ${H}` }), grid = svg('g'), marks = svg('g'), cursor = svg('line', { class: 'roll-now', x1: 0, x2: 0, y1: 4, y2: H - 18 });
  root.append(grid, marks, cursor);
  let index = null, low = 36, high = 84, drawn = '';
  const y = (m) => 10 + ((high - m) * (H - 38)) / Math.max(1, high - low);
  return {
    root, continuous: true,
    load(x) { index = x; const all = x.notes.map((n) => n.midi); low = Math.min(...all) - 1; high = Math.max(...all) + 1; drawn = ''; },
    show({ q, bar, may }) {
      const from = Math.max(1, Math.min(bar - 1, index.bars - 2)), q0 = (from - 1) * index.barLength, span = Math.min(3, index.bars) * index.barLength, x = (t) => L + ((t - q0) * (W - L - 6)) / span;
      const shown = index.notes.filter((n) => n.q1 > q0 && n.q0 < q0 + span && may(n)), id = `${from}|${shown.map((n) => n.id).join()}`;
      if (id !== drawn) {
        drawn = id;
        const step = 12, rows = []; for (let m = Math.ceil(low / step) * step; m <= high; m += step) rows.push(svg('line', { class: 'ring', x1: L, x2: W - 6, y1: y(m), y2: y(m) }), svg('text', { class: 'small', x: 14, y: y(m), dy: '0.36em' }, `C${m / 12 - 1}`));
        for (let b = 0; b <= span / index.barLength; b++) { const t = q0 + b * index.barLength; rows.push(svg('line', { class: 'ring', x1: x(t), x2: x(t), y1: 4, y2: H - 18 })); if (t < q0 + span) rows.push(svg('text', { class: 'small', x: x(t) + 8, y: H - 6 }, String(from + b))); }
        grid.replaceChildren(...rows);
        const out = [];
        for (const v of 'SATBL') {
          const own = shown.filter((n) => n.voice === v);
          own.forEach((n, k) => { const a = Math.max(x(n.q0), L), b = Math.min(x(n.q1), W - 6), next = own[k + 1]; out.push(svg('line', { class: `roll ${v === 'B' || v === 'L' ? 'low' : ''} ${n.role === 'suspension' ? 'held' : ''}`, x1: a + 1, x2: Math.max(a + 1.5, b - 1), y1: y(n.midi), y2: y(n.midi) })); if (next && Math.abs(next.q0 - n.q1) < 1e-6 && next.midi !== n.midi) out.push(svg('line', { class: `roll-join ${v === 'B' || v === 'L' ? 'low' : ''}`, x1: b - 1, x2: b + 1, y1: y(n.midi), y2: y(next.midi) })); });
        }
        marks.replaceChildren(...out);
      }
      cursor.setAttribute('transform', `translate(${x(q).toFixed(1)} 0)`);
    },
  };
}

export const PICTURES = [
  { id: 'tonnetz', label: 'Tonnetz', make: tonnetz, note: 'Right: a fifth up. Up to the right: a major third. A triangle is a triad: standing on its base major, on its point minor. The line shows the last chords.' },
  { id: 'fifths', label: 'Circle of fifths', make: fifthsMap, note: 'Outside major, inside minor, innermost diminished. Tinted: keys visited so far; ringed: the key now. The line follows the chords.' },
  { id: 'clock', label: 'Chromatic circle', make: clock, note: 'Pale: the scale of the key. Strong: the chord. The same shape turned is the same chord on another note.' },
  { id: 'steps', label: 'Bass steps', make: bassSteps, note: 'The degrees of the bass. Thick ways are the steps this piece takes often; the strong one is the step just taken.' },
  { id: 'lines', label: 'Lines of the voices', make: lines, note: 'Each voice as a line, height is pitch. Suspensions are drawn darker.' },
];
export const PICTURE_IDS = ['none', ...PICTURES.map((p) => p.id)];

/** The panel beside the score. @param {{onChoose: (id: string) => void}} o */
export function picturePanel({ onChoose }) {
  const made = new Map(), stage = el('div', { class: 'picture-stage' }), name = el('p', { class: 'picture-chord', id: 'picture-chord' }), note = el('p', { class: 'help' });
  const choice = select('picture-kind', PICTURES.map((p) => [p.id, p.label]), onChoose, { 'aria-label': 'Picture' });
  const root = el('aside', { class: 'pictures', id: 'pictures', hidden: true, 'aria-label': 'Picture of the harmony' }, el('div', { class: 'picture-head' }, choice, el('button', { type: 'button', id: 'picture-close', class: 'quiet', 'aria-label': 'Close the picture', onclick: () => onChoose('none') }, 'Close')), stage, name, note);
  let index = null, current = null, last = '', state = null;
  function draw(force) {
    if (!current || !state) return;
    const id = JSON.stringify([state.i, state.open, state.pcs, state.sounding.map(pcOf), state.key && keyText(state.key)]);
    if (!force && id === last && !current.continuous) return;
    if (force || id !== last) {
      const chord = state.open ? chordOf(state.pcs) : null;
      name.replaceChildren(...(chord ? [el('b', { text: chordName(chord) }), state.key ? ` in ${keyText(state.key)}` : ''] : [state.key ? keyText(state.key) : '']));
      current.root.setAttribute('aria-label', `${PICTURES.find((p) => p.id === choice.value).label}. ${name.textContent}${state.sounding.length ? `. Sounding: ${[...new Set(state.sounding.map(pcText))].join(', ')}` : ''}`);
      last = id;
    }
    current.show(state);
  }
  return {
    root,
    load(x) { index = x; for (const p of made.values()) p.load(x); last = ''; state = null; },
    choose(id) {
      root.hidden = id === 'none';
      const p = PICTURES.find((x) => x.id === id);
      if (!p) { current = null; return; }
      choice.value = id; note.textContent = p.note;
      if (!made.has(id)) { const m = p.make(); m.root.setAttribute('class', `picture-${id}`); m.root.setAttribute('role', 'img'); if (index) m.load(index); made.set(id, m); }
      if (current !== made.get(id)) { current = made.get(id); stage.replaceChildren(current.root); draw(true); }
    },
    /** @param {{q: number, bar: number, i: number, key: object|null, open: boolean, pcs: object[], sounding: object[], bass: object|null, may: (n: object) => boolean}} s
     *  open = the chord may be shown; pcs = its notes, or only the visible ones; may = is this note visible? */
    show(s) { state = s; draw(false); },
  };
}
