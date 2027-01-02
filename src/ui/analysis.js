// The analysis under the score: for each part its bars, its keys and how they are reached, and the patterns in it.
import { FORM_NAMES, chordsOf } from '../library/analyse.js';
import { BLOCK_BY_ID } from '../shared/catalogue.js';
import { el } from './dom.js';
import { blockTitle } from './form-map.js';
import { huesOf } from './form-picture.js';
import { resumes, turnText } from './position.js';
import { keyText, listText } from './text.js';

/** ", bar form A A B" for a piece of the library, or nothing if it is one single part. */
export function outlineText(ex) {
  const letters = ex.outline?.sections.map((s) => s.letter).join(' ');
  return letters ? `, ${FORM_NAMES[ex.outline.form] ?? (ex.piece.kind === 'melody' ? 'phrases' : 'parts')} ${letters}` : '';
}
/** One row for each part: {letter, from, to, keys, patterns, turns}. Without parts the keys divide the piece. */
export function rowsOf(index) {
  const { exercise: ex, blocks, keys } = index, E = 1e-6;
  const parts = index.sections.length ? index.sections : keys.filter((k, i) => !k.passing && !resumes(keys, i)).map((k, i, l) => ({ letter: '', q0: k.q0, q1: l[i + 1]?.q0 ?? index.length }));
  return parts.map(({ letter, q0, q1 }) => {
    const here = blocks.filter((b) => b.q0 >= q0 - E && b.q0 < q1 - E), named = here.filter((b) => ex.sonata || BLOCK_BY_ID[b.id] || /^(Sequence|Close on)/.test(b.label ?? ''));
    const names = named.map((b) => blockTitle(ex, b));
    const heard = keys.filter((k) => k.q0 < q1 - E && k.q1 > q0 + E), stay = heard.filter((k) => !k.passing);
    // the chords of a line, key by key; the parts of a partimento are too long for this
    const chords = ex.piece?.kind === 'melody' ? heard.map((k) => ({ key: keyText(k.key), names: chordsOf(index.harmonies.filter((h) => h.q0 >= Math.max(q0, k.q0) - E && h.q0 < Math.min(q1, k.q1) - E)).join(' – ') })).filter((c) => c.names) : [];
    return { letter, chords, from: index.barAt(q0), to: index.barAt(q1 - 0.01), keys: [...new Set((stay.length ? stay : heard).map((k) => keyText(k.key)))],
      patterns: [...new Set(names)].map((name) => [name, names.filter((x) => x === name).length]), turns: keys.filter((k, i) => k.q0 > E && !resumes(keys, i) && k.q0 >= q0 - E && k.q0 < q1 - E && (k.pivot || k.signal)).map((k) => turnText({ ...ex, keys }, k)) };
  });
}
export function analysisPanel({ onLoop }) {
  const root = el('details', { class: 'verdict analysis', id: 'analysis' });
  return {
    root,
    load(index) {
      const ex = index.exercise;
      root.hidden = Boolean(ex.motet) || ex.piece?.kind === 'octave'; // both are explained elsewhere on the page
      if (root.hidden) return root.replaceChildren();
      const rows = rowsOf(index), keys = [...new Set(index.keys.filter((k) => !k.passing).map((k) => keyText(k.key)))], hues = huesOf(rows.map((r) => r.letter));
      root.replaceChildren(el('summary', { text: `Analysis: ${rows.length === 1 ? 'one part' : `${rows.length} parts`}, ${keys.length > 1 ? `keys ${listText(keys)}` : `all in ${keys[0]}`}` }),
        el('ol', {}, rows.map((r, n) => el('li', {},
          el('button', { type: 'button', class: 'quiet', title: 'Loop this part', onclick: () => onLoop(r.from, r.to) }, r.letter && el('b', { class: `letter letter-${hues[n]}`, text: r.letter }), el('span', { text: r.from === r.to ? `Bar ${r.from}` : `Bars ${r.from} to ${r.to}` })),
          el('div', {}, el('p', { class: 'analysis-keys', text: r.keys.join(', ') }),
            r.chords.length > 0 && el('p', {}, r.chords.flatMap((c, i) => [i ? ' · ' : '', r.chords.length > 1 && el('span', { text: `${c.key}: ` }), el('span', { class: 'chord-names', text: c.names })])),
            r.patterns.length > 0 && el('p', {}, r.patterns.flatMap(([name, times], i) => [i ? ' · ' : '', el('span', { text: name }), times > 1 ? ` ×${times}` : ''])),
            r.turns.map((t) => el('p', { class: 'analysis-turn', text: t })))))));
    },
  };
}
