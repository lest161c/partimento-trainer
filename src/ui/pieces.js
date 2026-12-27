// The library: a shelf with books, a search with tags, and the reader's own pieces.
import { COLLECTIONS, PIECES, homeKey, parsePiece, patternsOf } from '../library/build.js';
import { BLOCK_BY_ID } from '../shared/catalogue.js';
import { dia } from '../shared/pitch.js';
import { download, el, svg } from './dom.js';
import { cleanTags, listSaved, putSaved, readSavedFile, removeSaved, savedFile } from './saved.js';
import { blockName, keyText } from './text.js';

const ROMAN = { 1: 'I', 2: 'II', 3: 'III', 4: 'IV' };
const slug = (t) => t.toLowerCase().replace(/[^\p{L}\p{N}/]+/gu, '-').replace(/^-|-$/g, '');
const patternTag = (id) => ({ ro_up: 'rising scale', ro_down: 'falling scale' })[id] ?? blockName(BLOCK_BY_ID[id]).toLowerCase();
/** The first notes of the bass: [place on the staff, length in quarters]. */
const firstNotes = (list) => list.filter((n) => n.pitch).slice(0, 9).map((n) => [dia(n.pitch), n.dur]);
export const incipitOf = (exercise) => firstNotes(exercise.notes.B.map((n) => ({ pitch: n.pitch, dur: n.dur[0] / n.dur[1] })));

function incipit(list) {
  const root = svg('svg', { viewBox: '0 0 132 44', class: 'incipit', 'aria-hidden': 'true' }), y = (d) => 32 - (d - 18) * 2.5; // lowest line of the bass staff = G2
  for (let i = 0; i < 5; i++) root.append(svg('line', { x1: 2, x2: 130, y1: 32 - i * 5, y2: 32 - i * 5 }));
  root.append(svg('path', { class: 'clef', d: 'M5 26.5C11 24 13.5 20 13.5 16.6C13.5 13.6 11.6 12 9.3 12C7 12 5.4 13.5 5.4 15.4' }), svg('circle', { class: 'clef-dot', cx: 7, cy: 15.6, r: 1.6 }), svg('circle', { class: 'clef-dot', cx: 16.5, cy: 14.6, r: 0.9 }), svg('circle', { class: 'clef-dot', cx: 16.5, cy: 19.6, r: 0.9 }));
  list.forEach(([d, dur], i) => {
    const x = 27 + i * 12, cy = Math.max(4, Math.min(41, y(d))), up = d < 22;
    for (let l = 37; l <= cy + 0.1; l += 5) root.append(svg('line', { x1: x - 5, x2: x + 5, y1: l, y2: l }));
    for (let l = 7; l >= cy - 0.1; l -= 5) root.append(svg('line', { x1: x - 5, x2: x + 5, y1: l, y2: l }));
    root.append(svg('ellipse', { class: dur >= 2 ? 'open' : 'full', cx: x, cy, rx: 3.1, ry: 2.2, transform: `rotate(-20 ${x} ${cy})` }));
    if (dur < 4) root.append(svg('line', { class: 'stem', x1: up ? x + 2.8 : x - 2.8, x2: up ? x + 2.8 : x - 2.8, y1: cy, y2: up ? cy - 14 : cy + 14 }));
  });
  return root;
}
/** All volumes on the shelf, the reader's own last. */
const BOOKS = [...COLLECTIONS.flatMap((c) => (c.id === 'handel'
  ? [{ id: 'handel', c, author: 'G. F. Handel', title: 'Figured bass exercises', volume: '', parts: Object.entries(c.books).map(([n, t]) => ({ n: +n, title: `${c.heading(+n)}: ${t}` })) }]
  : Object.entries(c.books).map(([n, t]) => ({ id: `${c.id}-${n}`, c, author: 'F. Fenaroli', title: 'Partimenti', volume: `Book ${ROMAN[n]}`, text: t, parts: [{ n: +n, title: '' }] })))), { id: 'own', author: 'My shelf', title: 'Saved pieces', volume: '', parts: [] }];

/** @param {{state: object, onOpen: (id: string) => void, onOpenSaved: (entry: object) => void, onChange: () => void, say: (text: string) => void}} o */
export function piecesPage({ state, onOpen, onOpenSaved, onChange, say }) {
  let entries = null, own = [], book = 'fenaroli-1', words = '', tags = new Set(), asked = null;
  const label = (b) => (b.c ? b.id === 'handel' ? 'Handel' : `Fenaroli, Book ${b.parts[0].n}` : 'Saved pieces');
  function historical() {
    return PIECES.map((p) => {
      const { bars, notes } = parsePiece(p), key = homeKey(p), b = BOOKS.find((x) => x.c?.id === p.collection && x.parts.some((q) => q.n === p.book));
      const list = [p.collection, key.mode, p.metre, p.figures ? 'figured' : 'unfigured', bars <= 16 ? 'short' : bars >= 48 ? 'long' : 'medium length', ...patternsOf(p).map(patternTag)];
      return { id: p.id, book: b.id, part: p.book, name: `No. ${p.no}`, full: collectionOf(p), key: keyText(key), metre: p.metre, bars, tags: list, incipit: firstNotes(notes.map((n) => ({ pitch: n.pitch, dur: n.dur / 64 }))) };
    });
  }
  const collectionOf = (p) => COLLECTIONS.find((c) => c.id === p.collection).name(p);
  const saved = () => listSaved().map((x) => ({ id: x.id, saved: x, book: 'own', name: x.name, full: x.name, key: x.about.key, metre: x.about.metre, bars: x.about.bars, tags: [...x.tags, 'saved', ...x.about.tags], incipit: x.about.incipit }));
  const learned = (e) => !e.saved && state.learned.includes(e.id);
  const tagsOf = (e) => (learned(e) ? [...e.tags, 'learned'] : e.tags);

  // Search: words are looked for in the name, the key and the tags; "#cadence" looks at tags only.
  const plainText = (t) => t.toLowerCase().replaceAll('♯', '#').replaceAll('♭', 'b');
  function hit(e) {
    const own2 = tagsOf(e), slugs = own2.map(slug);
    if (![...tags].every((t) => own2.includes(t))) return false;
    const text = plainText(`${e.full} ${e.name} ${e.key} ${e.metre} ${own2.join(' ')}`);
    return words.toLowerCase().split(/\s+/).filter(Boolean).every((w) => (w[0] === '#' && w.length > 1 ? slugs.some((s) => s.includes(slug(w.slice(1)))) : w === '#' || text.includes(plainText(w))));
  }
  const searching = () => Boolean(words.trim() || tags.size);

  const search = el('input', { type: 'search', id: 'library-search', placeholder: 'Search: G minor, Handel, #cadence', autocomplete: 'off', 'aria-label': 'Search the library', oninput: (e) => { words = e.target.value; if (searching()) book = null; else book ??= 'fenaroli-1'; draw(); } });
  const chips = el('div', { class: 'tags', id: 'library-tags', role: 'group', 'aria-label': 'Tags' }), found = el('p', { class: 'found', id: 'library-found', role: 'status' });
  const covers = new Map(BOOKS.map((b) => {
    const count = el('span', { class: 'cover-count' });
    const root = el('button', { type: 'button', id: `book-${b.id}`, class: `cover cover-${b.id}`, 'aria-pressed': 'false', 'aria-label': label(b), onclick: () => { book = book === b.id && searching() ? null : b.id; draw(); } },
      el('span', { class: 'cover-author', text: b.author }), el('span', { class: 'cover-title', text: b.title }), b.volume && el('span', { class: 'cover-volume', text: b.volume }), count);
    return [b.id, { b, root, count }];
  }));
  const pages = el('div', { class: 'book-pages', id: 'book-pages' });
  const file = el('input', { type: 'file', id: 'shelf-file', accept: '.json,application/json', hidden: true, onchange: async () => {
    const f = file.files[0]; file.value = ''; if (!f) return;
    try { const n = readSavedFile(await f.text()); own = saved(); book = 'own'; draw(); say(n ? `${n} ${n === 1 ? 'piece' : 'pieces'} added to your shelf.` : 'Your shelf already holds these pieces.'); } catch (e) { say(`This file could not be used: ${e.message}.`); }
  } });
  const root = el('main', { class: 'library', id: 'pieces-page', hidden: true },
    el('div', { class: 'library-search' }, search, found), chips,
    el('div', { class: 'shelf', role: 'group', 'aria-label': 'Books' }, [...covers.values()].map((c) => c.root)), pages);

  function card(e) {
    const open = el('button', { type: 'button', id: `piece-${e.id}`, class: 'sheet-cover', 'aria-label': `${e.full}, ${e.key}, ${e.bars} bars of ${e.metre}`, onclick: () => (e.saved ? onOpenSaved(e.saved) : onOpen(e.id)) },
      el('b', { text: book === null && !e.saved ? e.full : e.name }), el('span', { class: 'sheet-key', text: e.key }), incipit(e.incipit), el('small', { text: `${e.bars} bars of ${e.metre}` }));
    const foot = e.saved
      ? el('div', { class: 'card-foot' }, el('span', { class: 'own-tags' }, e.saved.tags.map((t) => el('button', { type: 'button', class: 'tag', text: t, onclick: () => pickTag(t) }))),
        el('button', { type: 'button', class: 'quiet', id: `remove-${e.id}`, onclick: () => { if (asked !== e.id) { asked = e.id; draw(); return; } asked = null; removeSaved(e.id); own = saved(); draw(); say(`"${e.name}" was removed.`); }, text: asked === e.id ? 'Really remove?' : 'Remove' }))
      : el('label', { class: 'check' }, el('input', { type: 'checkbox', id: `learned-${e.id}`, 'aria-label': `${e.full}: learned`, checked: learned(e), onchange: (x) => { state.learned = x.target.checked ? [...new Set([...state.learned, e.id])] : state.learned.filter((y) => y !== e.id); onChange(); draw(); } }), el('span', { text: 'Learned' }));
    return el('li', { class: `piece${learned(e) ? ' is-learned' : ''}` }, open, foot);
  }
  function pickTag(t) { tags.has(t) ? tags.delete(t) : tags.add(t); if (searching()) book = null; else book ??= 'fenaroli-1'; draw(); }
  function drawPages(list) {
    const shown = BOOKS.filter((b) => (book ? b.id === book : list.some((e) => e.book === b.id)));
    pages.replaceChildren(...shown.map((b) => {
      const mine = list.filter((e) => e.book === b.id), all = entries.filter((e) => e.book === b.id), n = all.filter(learned).length;
      const about = b.c ? [el('p', { text: `${b.c.title}${b.text ? `. ${b.text}` : ''}. ${n ? `${n} of ${all.length} learned` : `${all.length} pieces`}.` }), book && el('p', { class: 'help', text: `${b.c.note} ${b.c.source}.` })]
        : [el('p', { text: own.length ? `${own.length} ${own.length === 1 ? 'piece' : 'pieces'}, kept in this browser. A file is the safe copy: clearing the browser's data clears this shelf as well.` : 'Nothing here yet. Press "Save" on the practice page to keep an exercise or a piece here, with its key, upper voices, figuration and your tags.' }),
          el('div', { class: 'row' }, own.length > 0 && el('button', { type: 'button', id: 'shelf-export', text: 'Save the shelf to a file', onclick: () => download('partimento-shelf.json', savedFile(), 'application/json') }), el('button', { type: 'button', id: 'shelf-import', text: 'Add pieces from a file', onclick: () => file.click() }), file)];
      const parts = b.parts.length > 1 ? b.parts : [{ title: '' }];
      return el('section', { class: 'open-book', 'aria-label': label(b) }, el('h2', { text: b.c ? [b.author, b.title, b.volume].filter(Boolean).join(', ') : 'My shelf' }), about,
        parts.map((q) => { const own3 = b.parts.length > 1 ? mine.filter((e) => e.part === q.n) : mine; return own3.length > 0 && [q.title && el('h3', { text: q.title }), el('ul', { class: 'pieces' }, own3.map(card))]; }));
    }), !shown.length ? el('p', { class: 'nothing', text: 'Nothing on the shelf fits this search. Take a tag away, or search for less.' }) : '',
    el('details', { class: 'how' }, el('summary', { text: 'How to learn a piece' }), el('ol', { class: 'steps' }, ['Play the bass alone and say its degrees, the numbers in circles. Loop one pattern at a time: press it in the form line.', 'Add the upper voices with the realisation set to "Top voice", then to "Hidden". "Uncover" helps for a moment.',
      '"Drill patterns" composes new exercises from the patterns of the piece. If one pattern is looped, only that one is drilled.', '"Figuration" turns the chords into arpeggios or an Alberti bass, or puts ornaments on the top voice.', 'Play the piece in other keys with "Next key".'].map((text) => el('li', { text }))),
    el('p', {}, el('a', { href: 'https://lest161c.github.io/partimento-trainer/guide/', target: '_blank', rel: 'noopener', text: 'Guide with pictures' }), ' (online)'),
    el('p', { class: 'help', text: 'The upper voices, the names of the patterns and the keys are suggestions of this program, not the composer\'s.' })));
  }
  function draw() {
    entries = [...(draw.old ??= historical()), ...own];
    const hits = searching() ? entries.filter(hit) : entries, count = new Map();
    for (const e of hits) for (const t of tagsOf(e)) count.set(t, (count.get(t) ?? 0) + 1);
    const focus = document.activeElement?.id;
    const order = ['major', 'minor', '4/4', '2/2', '3/4', '2/4', '3/2', '3/8', '6/8', '12/8', 'short', 'medium length', 'long', 'figured', 'unfigured', 'learned', 'saved'];
    const rank = (t) => (order.includes(t) ? order.indexOf(t) : 100);
    const useful = [...new Set([...tags, ...count.keys()])].filter((t) => tags.has(t) || (t !== 'fenaroli' && t !== 'handel' && count.get(t) < (searching() ? hits.length : entries.length)));
    chips.replaceChildren(...useful.sort((a, b) => rank(a) - rank(b) || (count.get(b) ?? 0) - (count.get(a) ?? 0) || a.localeCompare(b)).map((t) => el('button', { type: 'button', class: 'tag', id: `tag-${slug(t).replace('/', '-')}`, 'aria-pressed': String(tags.has(t)), onclick: () => pickTag(t) }, t, el('small', { text: count.get(t) ?? 0 }))),
      searching() ? el('button', { type: 'button', class: 'quiet', id: 'library-clear', text: 'Clear the search', onclick: () => { words = search.value = ''; tags = new Set(); book ??= 'fenaroli-1'; draw(); search.focus(); } }) : '');
    for (const { b, root: cover, count: n } of covers.values()) {
      const list = hits.filter((e) => e.book === b.id).length;
      cover.setAttribute('aria-pressed', book === b.id); cover.classList.toggle('empty', searching() && !list); n.textContent = searching() ? `${list} found` : `${list} ${list === 1 ? 'piece' : 'pieces'}`; cover.setAttribute('aria-label', `${label(b)}, ${n.textContent}`);
    }
    found.textContent = searching() ? `${hits.length} of ${entries.length} pieces` : `${entries.length} pieces`;
    drawPages(hits);
    if (focus && !document.activeElement?.id) document.getElementById(focus)?.focus();
  }
  return {
    root,
    sync() { own = saved(); asked = null; draw(); },
    /** Tags a composed exercise gets by itself. */
    tagsFor(ex) { return cleanTags([ex.key.mode, ex.metre, ex.settings.language, ...new Set(ex.blocks.filter((b) => b.drilled && BLOCK_BY_ID[b.id]).map((b) => patternTag(b.id)))]); },
    save(entry) { const ok = putSaved(entry); own = saved(); return ok; },
    open(id) { book = id; words = search.value = ''; tags = new Set(); draw(); },
  };
}
