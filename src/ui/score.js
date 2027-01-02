// Draws MusicXML with Verovio and lays the moving parts (cursor, key areas, block spans) over it.
import { el } from './dom.js';
import { shownText } from './language.js';
import { untouched } from './lang/translate.js';
import { keyText } from './text.js';
import { blockTitle, tellsChords } from './form-map.js';
import { relationLabel } from '../shared/modulations.js';
import { huesOf } from './form-picture.js';

let toolkit = null;
/** The page starts Verovio in a script of its own; see index.html. */
export async function verovioToolkit() {
  await window.verovioReady;
  return (toolkit ??= new window.verovio.toolkit());
}
const SCALE = 48;

export class Score {
  /** @param {{onBar: (bar: number) => void}} o */
  constructor({ onBar }) {
    this.under = el('div', { class: 'under' }); this.sheet = el('div', { class: 'sheet' }); this.over = el('div', { class: 'over' });
    this.cursor = el('div', { class: 'cursor', hidden: true });
    this.page = el('div', { class: 'score-page' }, this.under, this.sheet, this.over);
    this.lit = []; this.systems = []; this.system = -1; this.marked = [];
    this.sheet.addEventListener('click', (e) => { const bar = this.barAtPoint(e.clientX, e.clientY); if (bar) onBar(bar); });
  }
  async render(xml, index, { size = 1, width }) {
    const tk = await verovioToolkit();
    const scale = Math.round(SCALE * size);
    tk.setOptions({
      scale, pageWidth: Math.floor((Math.max(320, width) * 100) / scale), adjustPageHeight: true, pageHeight: 60000, breaks: 'auto', header: 'none', footer: 'none', minLastJustification: 0.5,
      pageMarginTop: 140, pageMarginBottom: 60, pageMarginLeft: 20, pageMarginRight: 20, spacingSystem: 16, spacingStaff: 9, lyricSize: 4,
    });
    if (!tk.loadData(xml)) throw new Error('The score could not be read.');
    this.sheet.innerHTML = tk.renderToSVG(1);
    const drawing = this.sheet.querySelector('svg');
    drawing.setAttribute('role', 'img'); drawing.setAttribute('aria-label', shownText(`Score, ${index.exercise.piece?.kind === 'import' ? untouched(index.exercise.title) : index.exercise.title}, ${index.bars} bars`));
    this.index = index;
    this.measure();
    this.lay();
    this.lit = []; this.system = -1; this.marked = [];
  }
  note(id) { return this.sheet.querySelector(`[id="${id}"]`); }

  /** Reads from the drawing where each moment stands. */
  measure() {
    const base = this.page.getBoundingClientRect();
    const box = (node) => { const r = node.getBoundingClientRect(); return { left: r.left - base.left, right: r.right - base.left, top: r.top - base.top, bottom: r.bottom - base.top }; };
    const { index } = this;
    this.measures = [...this.sheet.querySelectorAll('g.measure')];
    this.systems = []; this.bars = [];
    let current = null;
    this.measures.forEach((m, i) => {
      const sys = m.closest('g.system');
      const lines = [...m.querySelectorAll(':scope > g.staff')].map((s) => [...s.children].filter((c) => c.tagName === 'path').map(box));
      const all = lines.flat();
      const left = Math.min(...all.map((b) => b.left)), right = Math.max(...all.map((b) => b.right));
      if (!current || current.node !== sys) this.systems.push(current = { node: sys, q0: i * index.barLength, points: [], top: Math.min(...all.map((b) => b.top)), bottom: Math.max(...all.map((b) => b.bottom)), split: lines.length > 1 ? (Math.max(...lines[0].map((b) => b.bottom)) + Math.min(...lines[1].map((b) => b.top))) / 2 : -Infinity });
      Object.assign(current, { q1: (i + 1) * index.barLength, right });
      this.bars.push({ left, right, system: current });
      for (const tie of m.querySelectorAll('g.tie')) { const b = box(tie); if ((b.top + b.bottom) / 2 < current.split) tie.classList.add('upper'); }
    });
    for (const n of index.notes) {
      const node = this.note(n.id), head = node?.querySelector('g.notehead');
      const s = this.systems.find((x) => n.q0 >= x.q0 - 1e-6 && n.q0 < x.q1 - 1e-6);
      if (head && s) { const b = box(head); s.points.push({ q: n.q0, x: b.left, c: (b.left + b.right) / 2 }); }
    }
    for (const s of this.systems) {
      const at = new Map();
      for (const p of s.points) if (!at.has(p.q) || p.x < at.get(p.q).x) at.set(p.q, p);
      s.points = [...at.values()].sort((a, b) => a.q - b.q);
      s.points.push({ q: s.q1, x: s.right, c: s.right });
      s.left = s.points[0].x;
      // Labels stand above the highest stem, note or slur of the system.
      const tops = [...s.node.querySelectorAll('g.note, g.stem, g.slur, g.tie')].map((n) => box(n)).filter((b) => b.bottom > b.top).map((b) => b.top);
      s.ceiling = Math.min(s.top - 12, ...tops.map((t) => t - 3));
    }
  }
  /** Place of quarter q: {system, x} with x at the notehead, moving evenly in between. */
  place(q) {
    const i = Math.max(0, this.systems.findIndex((s) => q < s.q1 - 1e-6)), n = q >= (this.systems.at(-1)?.q1 ?? 0) - 1e-6 ? this.systems.length - 1 : i;
    const s = this.systems[n], k = Math.max(0, s.points.findLastIndex((p) => p.q <= q + 1e-6)), a = s.points[k], b = s.points[k + 1] ?? a;
    return { i: n, system: s, x: a.c + (b.q > a.q ? ((b.c - a.c) * (q - a.q)) / (b.q - a.q) : 0) };
  }
  /** Pieces of a time span, one per system. */
  pieces(q0, q1) {
    return this.systems.filter((s) => s.q0 < q1 - 1e-6 && s.q1 > q0 + 1e-6).map((s) => {
      const edge = (q) => s.points.findLast((p) => p.q <= q + 1e-6) ?? s.points[0];
      return { s, left: edge(Math.max(q0, s.q0)).x - 5, right: q1 >= s.q1 - 1e-6 ? s.right : edge(q1).x - 9 };
    });
  }
  lay() {
    const { index } = this, home = index.keys[0];
    const areas = index.keys.flatMap((k) => this.pieces(k.q0, k.q1).map(({ s, left, right }, i) => {
      const area = el('div', { class: `area hue-${k.relation}`, style: `left:${left}px;width:${right - left}px;top:${s.ceiling}px;height:${s.bottom - s.ceiling + 12}px` },
        el('span', { class: `area-label${k.passing ? ' passing' : ''}`, ...(k.passing ? { title: `${keyText(k.key)}, in passing` } : {}) }, i ? `(${keyText(k.key)})` : keyText(k.key), k.relation !== home.relation && !i && !k.passing && el('i', { text: ` ${relationLabel(k.relation)}` })));
      area.span = k; return area;
    }));
    const starts = new Map(index.exercise.motet ? [] : index.sections.map((s) => [index.blocks.find((b) => b.q0 >= s.q0 - 1e-6 && b.q0 < s.q1 - 1e-6), s.letter]).filter(([b]) => b));
    const spans = index.blocks.flatMap((b, i) => {
      const next = index.blocks[i + 1], q1 = next ? Math.min(b.q1, next.q0) : b.q1; // a shared event is shown with the later block
      return this.pieces(b.q0, q1).map(({ s, left, right }, k) => {
        const span = el('div', { class: `span ${b.drilled ? 'drilled' : ''}${tellsChords(b) ? ' untold' : ''}`, style: `left:${left}px;width:${Math.max(12, right - left)}px;top:${s.ceiling - 22}px` }, !k && el('span', {}, starts.has(b) && el('b', { class: 'part-letter', text: starts.get(b) }), el('em', { class: 'name', text: blockTitle(index.exercise, b) })));
        span.span = b; return span;
      });
    });
    this.cursor.hidden = true;
    const base = this.page.getBoundingClientRect(), hues = huesOf(index.sections.map((s) => s.letter));
    this.entries = index.entries.flatMap((e) => {
      const head = e.id && this.note(e.id)?.querySelector('g.notehead')?.getBoundingClientRect();
      if (!head) return [];
      const mark = el('span', { class: `entry letter-${hues[e.point] ?? 0}`, style: `left:${head.left - base.left - 12}px;top:${(head.top + head.bottom) / 2 - base.top - 5}px` });
      return [{ mark, bar: index.barAt(e.q), upper: !this.note(e.id).closest('g.staff').matches('.staff ~ .staff') }];
    });
    this.under.replaceChildren(...areas); this.over.replaceChildren(...spans, ...this.entries.map((e) => e.mark), this.cursor);
    this.areas = areas; this.spans = spans;
    // A label near the right edge ends there: anything that sticks out would call up a scroll bar and push the score about.
    const edge = this.page.getBoundingClientRect().right;
    for (const label of this.under.querySelectorAll('.area-label')) { const out = label.getBoundingClientRect().right - edge; if (out > 0) label.style.translate = `${-Math.ceil(out)}px 0`; }
  }
  /** @param {object} now state from position.js @param {{arrive: boolean, veiled: (bar:number)=>boolean}} o */
  show(now, { arrive, veiled, follow, cursor }) {
    if (!this.systems.length) return;
    const ids = now.notes.map((n) => n.id);
    for (const n of this.lit) if (!ids.includes(n.id)) n.classList.remove('on');
    this.lit = ids.map((id) => this.note(id)).filter(Boolean);
    if (cursor) for (const n of this.lit) n.classList.add('on'); else for (const n of this.lit) n.classList.remove('on');
    for (const a of [...this.areas, ...this.spans]) {
      const s = a.span;
      a.classList.toggle('arrived', !arrive || s.q0 <= now.q + 1e-6);
      a.classList.toggle('current', cursor && (s === now.block || s === now.key));
    }
    this.measures.forEach((m, i) => m.classList.toggle('veiled', veiled(i + 1)));
    for (const e of this.entries) e.mark.classList.toggle('covered', e.upper && veiled(e.bar));
    const { i, system, x } = this.place(now.q);
    this.cursor.hidden = !cursor;
    this.cursor.style.cssText = `transform:translate(${x.toFixed(1)}px,${system.ceiling}px);height:${system.bottom - system.ceiling + 14}px`;
    if (follow && i !== this.system) {
      const pane = this.page.closest('.score-pane'), top = i ? this.page.offsetTop + system.ceiling - 60 : 0;
      if (this.system >= 0 || i) pane.scrollTo({ top, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      this.system = i;
    }
  }
  barAtPoint(x, y) {
    const base = this.page.getBoundingClientRect(); x -= base.left; y -= base.top;
    const i = this.bars.findIndex((b) => x >= b.left && x <= b.right && y > b.system.ceiling && y < b.system.bottom + 50);
    return i + 1;
  }
  mark(ids) {
    for (const n of this.marked) n.classList.remove('marked');
    this.marked = ids.map((id) => this.note(id)).filter(Boolean);
    for (const n of this.marked) n.classList.add('marked');
    this.marked[0]?.scrollIntoView({ block: 'center' });
  }
}

/** Pages for printing, with labels printed by the score itself. */
export async function printPages(xml) {
  const tk = await verovioToolkit();
  tk.setOptions({ scale: 40, pageWidth: 2100, pageHeight: 2790, adjustPageHeight: false, breaks: 'auto', header: 'none', footer: 'none', pageMarginTop: 60, pageMarginBottom: 60, pageMarginLeft: 60, pageMarginRight: 60, spacingSystem: 14, spacingStaff: 9, lyricSize: 4 });
  tk.loadData(xml);
  return Array.from({ length: tk.getPageCount() }, (_, i) => tk.renderToSVG(i + 1));
}
