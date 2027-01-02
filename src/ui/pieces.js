// The library: a shelf with books, a search with tags, and the reader's own pieces.
import { shownText } from './language.js';
import { untouched } from './lang/translate.js';
import { COLLECTIONS, PIECES, homeKey, parsePiece, patternsOf } from '../library/build.js';
import { OCTAVES } from '../library/octaves.js';
import { buildOctave, octaveId, octaveRow, settingOf } from '../library/octave.js';
import { BACH } from '../library/bach.js';
import { CATEGORIES, COMBINATIONS, metresOf, modesOf } from '../shared/combinations.js';
import { FORM_BY_ID } from '../shared/forms.js';
import { GENRE_BY_ID } from '../shared/genres.js';
import { LANGUAGES } from '../shared/languages.js';
import { HYMNS } from '../library/hymns.js';
import { ROMANTIC } from '../library/romantic-melodies.js';
import { keyOf, lineOf } from '../library/melody.js';
import { METRES } from '../shared/constants.js';
import { BLOCK_BY_ID } from '../shared/catalogue.js';
import { dia } from '../shared/pitch.js';
import { rolesList } from './controls.js';
import { formPicture } from './form-picture.js';
import { download, el, svg } from './dom.js';
import { folderField, inFolder, lastFolder, rememberFolder, titleOf } from './folders.js';
import { cleanTags, listFolders, listSaved, moveSaved, putSaved, readSavedFile, removeSaved, savedFile } from './saved.js';
import { blockName, degreeText, figureRows, keyText } from './text.js';

const ROMAN = { 1: 'I', 2: 'II', 3: 'III', 4: 'IV' };
const slug = (t) => t.toLowerCase().replaceAll('\u00ad', '').replace(/[^\p{L}\p{N}/]+/gu, '-').replace(/^-|-$/g, '');
const patternTag = (id) => ({ ro_up: 'rising scale', ro_down: 'falling scale' })[id] ?? blockName(BLOCK_BY_ID[id]).toLowerCase();
/** The first notes of the bass: [place on the staff, length in quarters]. */
const firstNotes = (list) => list.filter((n) => n.pitch).slice(0, 9).map((n) => [dia(n.pitch), n.dur]);
export const incipitOf = (exercise) => firstNotes((exercise.lowest ?? exercise.notes.B).map((n) => ({ pitch: n.pitch, dur: n.dur[0] / n.dur[1] })));

export function incipit(list, treble = false) {
  if (treble) list = list.map(([d, dur]) => [d - 12, dur]); // the same lines, read in the treble clef
  const root = svg('svg', { viewBox: '0 0 132 44', class: 'incipit', 'aria-hidden': 'true' }), y = (d) => 32 - (d - 18) * 2.5; // lowest line of the bass staff = G2
  for (let i = 0; i < 5; i++) root.append(svg('line', { x1: 2, x2: 130, y1: 32 - i * 5, y2: 32 - i * 5 }));
  if (treble) root.append(svg('path', { class: 'clef', d: 'M10 40C6.5 41 6 37 8.5 37M10 40C12 38 8 20 9 12C9.6 7 12.5 7 12 11C11.5 16 4.5 19 4.5 26C4.5 33 14.5 33 14.5 27C14.5 22 8 22 8 26.5' }));
  else root.append(svg('path', { class: 'clef', d: 'M5 26.5C11 24 13.5 20 13.5 16.6C13.5 13.6 11.6 12 9.3 12C7 12 5.4 13.5 5.4 15.4' }), svg('circle', { class: 'clef-dot', cx: 7, cy: 15.6, r: 1.6 }), svg('circle', { class: 'clef-dot', cx: 16.5, cy: 14.6, r: 0.9 }), svg('circle', { class: 'clef-dot', cx: 16.5, cy: 19.6, r: 0.9 }));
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
  : Object.entries(c.books).map(([n, t]) => ({ id: `${c.id}-${n}`, c, author: 'F. Fenaroli', title: 'Partimenti', volume: `Book ${ROMAN[n]}`, text: t, parts: [{ n: +n, title: '' }] })))), 
  { id: 'octave', author: 'Palestrina to Debussy', title: 'Rules of the octave', volume: '', kind: 'octave', parts: [] },
  { id: 'melody', author: 'Hymns and songs', title: 'Melodies to harmonise', volume: '', kind: 'melody', parts: [1, 2, 3].map((n) => ({ n, title: ['First steps', 'More movement', 'Leading notes and other keys'][n - 1] })) },
  { id: 'bach', author: 'J. S. Bach', title: 'Bach\'s melodies', volume: '', kind: 'bach', parts: [1, 2, 3].map((n) => ({ n, title: ['Chorales from the Passions', 'Chorales from cantatas and the Christmas Oratorio', 'Songs and instrumental pieces'][n - 1] })) },
  { id: 'romantic', author: 'Chopin, Mendelssohn, Schumann', title: 'Romantic melodies', volume: '', kind: 'romantic', parts: ['Chopin', 'Mendelssohn', 'Schumann'].map((title) => ({ n: title, title })) },
  { id: 'combi', author: 'Combinations to try', title: 'Recipes', volume: '', kind: 'combi', parts: [] },
  { id: 'own', author: 'My shelf', title: 'Saved pieces', volume: '', parts: [] }];

/** @param {{state: object, onOpen: (id: string) => void, onOpenSaved: (entry: object) => void, onChange: () => void, onImport: () => void, say: (text: string) => void}} o */
export function piecesPage({ state, onOpen, onOpenSaved, onTry, onChange, onImport, say }) {
  let entries = null, own = [], book = 'fenaroli-1', words = '', tags = new Set(), asked = null, unfolded = new Set([lastFolder()]), arrived = null; // arrived = what was just imported
  const label = (b) => (b.c ? b.id === 'handel' ? 'Handel' : `Fenaroli, Book ${b.parts[0].n}` : b.kind ? b.title : 'Saved pieces');
  function historical() {
    return PIECES.map((p) => {
      const { bars, notes } = parsePiece(p), key = homeKey(p), b = BOOKS.find((x) => x.c?.id === p.collection && x.parts.some((q) => q.n === p.book));
      const list = [p.collection, key.mode, p.metre, p.figures ? 'figured' : 'unfigured', bars <= 16 ? 'short' : bars >= 48 ? 'long' : 'medium length', ...patternsOf(p).map(patternTag)];
      return { id: p.id, book: b.id, part: p.book, name: `No. ${p.no}`, full: collectionOf(p), key: keyText(key), metre: p.metre, bars, tags: list, incipit: firstNotes(notes.map((n) => ({ pitch: n.pitch, dur: n.dur / 64 }))) };
    });
  }
  let scale = 'major', way = 'up';
  const rules = () => OCTAVES.flatMap((o) => ['major', 'minor'].map((mode) => {
    const { exercise: x } = buildOctave(octaveId(o.id, mode));
    return { id: octaveId(o.id, mode), book: 'octave', mode, name: o.name, full: `Rule of the octave: ${o.name}`, key: keyText(x.key), metre: x.metre, bars: x.bars, tags: ['rule of the octave', 'rising scale', 'falling scale', mode, o.kind === 'written' ? 'written rule' : 'style study'], incipit: incipitOf(x) };
  }));
  const melodies = () => [...HYMNS, ...BACH, ...ROMANTIC].map((h) => {
    const line = lineOf(h, 'S'), key = keyOf(h), bars = Math.ceil((line.at(-1).start + line.at(-1).dur) / 8 / (METRES[h.metre].bar[0] / METRES[h.metre].bar[1]));
    return { id: `melody-${h.id}`, book: h.bwv ? 'bach' : h.work ? 'romantic' : 'melody', part: h.work ? h.by : h.level, name: h.title, sub: h.work, full: h.bwv ? `${h.title}, BWV ${h.bwv}` : `${h.title} (${h.by}${h.work ? `, ${h.work}` : ''})`, key: keyText(key), metre: h.metre, bars, treble: true, tags: ['melody to harmonise', ...(h.bwv ? ['bach'] : h.work ? [h.by] : []), key.mode, h.metre, bars <= 16 ? 'short' : 'medium length'], incipit: firstNotes(line.map((n) => ({ pitch: n.pitch, dur: n.dur / 8 }))) };
  });
  let period = '', category = '';
  const lengthsText = (x) => { const list = [...new Set(x.shape.map((s) => s.bars))].sort((a, b) => a - b); return `${list.join(' or ')} bars of ${metresOf(x).join(' or ')}`; };
  const combinations = () => COMBINATIONS.map((x) => ({ id: `combi-${x.id}`, book: 'combi', combi: x, name: x.label, full: `${x.label} ${x.about}`, key: '', metre: metresOf(x).join(' '), bars: x.shape[0].bars,
    tags: ['combination', ...x.categories.map((c) => CATEGORIES.find((q) => q.id === c).label.toLowerCase()), LANGUAGES[x.language].label.toLowerCase(), ...modesOf(x), ...metresOf(x)] }));
  const collectionOf = (p) => COLLECTIONS.find((c) => c.id === p.collection).name(p);
  const saved = () => listSaved().map((x) => ({ id: x.id, saved: x, book: 'own', name: x.name, full: titleOf(x), folder: x.folder, key: x.about.key, metre: x.about.metre, bars: x.about.bars, tags: [...x.tags, 'saved', ...x.about.tags], incipit: x.about.incipit }));
  const learned = (e) => !e.saved && state.learned.includes(e.id);
  const tagsOf = (e) => (learned(e) ? [...e.tags, 'learned'] : e.tags);

  // Search: words are looked for in the name, the key and the tags; "#cadence" looks at tags only.
  const alike = (t) => t.replaceAll('cadenz', 'kadenz'); // "Kadenz" also finds the Cadenza doppia
  const plainText = (t) => alike(t.toLowerCase()).replaceAll('\u00ad', '').replaceAll('♯', '#').replaceAll('♭', 'b');
  function hit(e) {
    const own2 = tagsOf(e), slugs = own2.flatMap((t) => [slug(t), alike(slug(shownText(t)))]);
    if (![...tags].every((t) => own2.includes(t))) return false;
    const all = [e.full, e.name, e.folder ?? '', e.key, e.metre, ...own2], text = plainText([...all, ...all.map(shownText)].join(' ')); // English and the language of the page
    return words.toLowerCase().split(/\s+/).filter(Boolean).every((w) => (w[0] === '#' && w.length > 1 ? slugs.some((s) => s.includes(alike(slug(w.slice(1))))) : w === '#' || text.includes(plainText(w))));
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
    const f = file.files[0]; file.value = ''; if (f) say(await add(f));
  } });
  /** Puts the pieces of a shelf file on the shelf. @returns {Promise<string>} what came of it */
  async function add(f) {
    try { const n = readSavedFile(await f.text()); own = saved(); book = 'own'; draw(); return n ? `${n} ${n === 1 ? 'piece' : 'pieces'} added to your shelf.` : 'Your shelf already holds these pieces.'; } catch (e) { return `This file could not be used: ${e.message}.`; }
  }
  // Moving a piece into another folder
  let moving = null;
  const target = folderField('move-folder'), moveName = el('b', { translate: 'no' });
  const moveMenu = el('form', { id: 'move-menu', popover: 'auto', class: 'pop', onsubmit: (e) => {
    e.preventDefault(); if (target.unnamed()) return;
    const ok = moveSaved(moving, target.value); if (ok) { rememberFolder(target.value); unfolded.add(target.value); }
    moveMenu.hidePopover(); own = saved(); draw(); document.getElementById(`move-${moving}`)?.focus();
    say(ok ? 'The piece was moved.' : 'The browser did not keep it: its storage is full or switched off. Use Export instead.');
  } }, el('h2', { text: 'Move to a folder' }), moveName, target.root, el('div', { class: 'row' }, el('button', { type: 'submit', class: 'primary', id: 'move-go', text: 'Move' }), el('button', { type: 'button', id: 'move-cancel', text: 'Cancel', onclick: () => moveMenu.hidePopover() })));
  const askFolder = (x) => { moving = x.id; moveName.textContent = titleOf(x); target.sync(x.folder); moveMenu.showPopover(); document.getElementById('move-folder').focus(); };
  const root = el('main', { class: 'library', id: 'pieces-page', hidden: true },
    el('div', { class: 'library-search' }, search, found), chips,
    el('div', { class: 'shelf', role: 'group', 'aria-label': 'Books' }, [...covers.values()].map((c) => c.root)), pages, moveMenu);

  /** A combination as a recipe: what opens, what goes on, what closes, and what to change next. */
  function recipe(e) {
    const x = e.combi, modes = modesOf(x), form = x.shape.find((s) => FORM_BY_ID[s.form]), plan = form && FORM_BY_ID[form.form].plans[form.bars / METRES[metresOf(x)[0]].barsPerFrame], genre = x.genre && GENRE_BY_ID[x.genre].label;
    return el('li', { class: 'recipe', id: `piece-${e.id}` }, el('h4', { text: x.label }), el('p', { class: 'help', text: `${lengthsText(x)}, ${modes.length === 2 ? 'major or minor' : modes[0]}${genre && genre !== x.label ? `, played as a ${genre.toLowerCase()}` : ''}` }), plan && formPicture(plan),
      el('p', { text: x.about }), rolesList(x), el('p', { class: 'recipe-tip' }, el('b', { text: 'Then try: ' }), x.tip),
      el('div', { class: 'row' }, el('button', { type: 'button', id: `try-${x.id}`, 'aria-label': `Compose: ${x.label}`, text: 'Compose', onclick: () => onTry(x.id, true) }), el('button', { type: 'button', class: 'quiet', id: `lay-${x.id}`, 'aria-label': `Show the settings: ${x.label}`, text: 'Show the settings', onclick: () => onTry(x.id, false) })));
  }
  function card(e) {
    if (e.combi) return recipe(e);
    const open = el('button', { type: 'button', id: `piece-${e.id}`, class: 'sheet-cover', 'aria-label': `${e.saved ? untouched(e.full) : e.full}, ${e.key}, ${e.bars} bars of ${e.metre}`, onclick: () => (e.saved ? onOpenSaved(e.saved) : onOpen(e.id)) },
      e.saved?.composer && el('span', { class: 'sheet-by', text: e.saved.composer, translate: 'no' }), el('b', { text: book === null && !e.saved ? e.full : e.name, translate: e.saved && 'no' }), el('span', { class: 'sheet-key', text: e.key }), e.book === 'octave' && el('span', { class: 'sheet-kind', text: e.tags.includes('written rule') ? 'His own rule' : 'Our reading' }), e.sub && el('span', { class: 'sheet-kind', text: e.sub }), incipit(e.incipit, e.treble), el('small', { text: `${e.bars} bars of ${e.metre}` }));
    const foot = e.saved
      ? el('div', { class: 'card-foot' }, el('span', { class: 'own-tags' }, e.saved.tags.map((t) => el('button', { type: 'button', class: 'tag', text: t, onclick: () => pickTag(t) }))), el('button', { type: 'button', class: 'quiet', id: `move-${e.id}`, text: 'Move', title: 'Move to a folder', onclick: () => askFolder(e.saved) }),
        el('button', { type: 'button', class: 'quiet', id: `remove-${e.id}`, onclick: () => { if (asked !== e.id) { asked = e.id; draw(); return; } asked = null; removeSaved(e.id); own = saved(); draw(); say(`"${untouched(e.name)}" was removed.`); }, text: asked === e.id ? 'Really remove?' : 'Remove' }))
      : el('label', { class: 'check' }, el('input', { type: 'checkbox', id: `learned-${e.id}`, 'aria-label': `${e.full}: learned`, checked: learned(e), onchange: (x) => { state.learned = x.target.checked ? [...new Set([...state.learned, e.id])] : state.learned.filter((y) => y !== e.id); onChange(); draw(); } }), el('span', { text: 'Learned' }));
    return el('li', { class: `piece${learned(e) ? ' is-learned' : ''}` }, open, foot);
  }
  function pickTag(t) { tags.has(t) ? tags.delete(t) : tags.add(t); if (searching()) book = null; else book ??= 'fenaroli-1'; draw(); }
  const segments = (id, label, options, get, put) => el('div', { class: 'segments', role: 'group', 'aria-label': label }, options.map(([v, text]) => el('button', { type: 'button', class: 'segment-button', id: `${id}-${v}`, 'aria-pressed': String(get() === v), text, onclick: () => { put(v); draw(); } })));
  /** All composers side by side, step by step. */
  function comparison() {
    const table = OCTAVES.map((o) => [o, octaveRow(o.id, scale, way)]), order = way === 'up' ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];
    const plain = scale === 'major' ? ['1', '2', '3', '4', '5', '6', '7', '1'] : ['1', '2', '3', '4', '5', way === 'up' ? '#6' : '6', way === 'up' ? '#7' : '7', '1'];
    const chord = (c, i) => { const rows = figureRows(c.figures); return el('span', { class: 'cell-chord' }, c.bass !== plain[i] && !c.held && el('i', { text: degreeText(c.bass) }), el('span', { class: rows.length ? 'cell-figure' : 'cell-figure implied' }, (rows.length ? rows : ['5', '3']).map((r) => el('span', { text: r })))); };
    return el('div', { class: 'compare', tabindex: 0, role: 'region', 'aria-label': 'Comparison of the rules' }, el('table', { id: 'octave-table' },
      el('caption', { text: `The ${way === 'up' ? 'rising' : 'falling'} scale in ${scale}. Pale 5 3 = plain triad, not written in a figured bass. Small slanted numbers name a bass note other than the plain step.` }),
      el('thead', {}, el('tr', {}, el('th', { scope: 'col', text: 'Bass step' }), order.map((i) => el('th', { scope: 'col' }, el('span', { class: 'ringed', text: degreeText(plain[i]) }))))),
      el('tbody', {}, table.map(([o, cells]) => el('tr', {}, el('th', { scope: 'row' }, el('button', { type: 'button', class: 'quiet', id: `compare-${o.id}`, onclick: () => onOpen(octaveId(o.id, scale, way)), title: `Practise this scale as ${o.name} might have harmonised it`, text: o.name }), el('small', { text: o.kind === 'written' ? `his rule, ${o.years}` : 'our reading' })),
        order.map((i) => el('td', {}, cells[i].map((c) => chord(c, i))))))) ));
  }
  const about = { combi: () => [
    el('p', { text: 'A good exercise is more than a list of blocks: something opens, something moves, something closes, in a form and a length that have room for it. These sets have been tried out together. "Or" marks blocks that can replace each other, and each time you compose, the program draws one version and a key.' }),
    book && [el('details', { class: 'how' }, el('summary', { text: 'How to make your own on the Compose page' }), el('ol', { class: 'steps' }, ['Press "Show the settings" on a combination. The Compose page opens with everything filled in.', 'Look at the building blocks first: one that opens, one or two that move, one that closes. That is enough for 16 bars.', 'Change one thing only, for example the block in the middle, the mode or the form. Compose, and listen for the difference.',
      'Unsure what fits? Tick many blocks, or press "Select all". Every exercise then draws a few of them that go well together.', 'Give a block the focus "much" if it should come up more often.'].map((text) => el('li', { text })))),
      segments('combi-language', 'Style period', [['', 'All periods'], ...Object.entries(LANGUAGES).map(([id, x]) => [id, x.label])], () => period, (v) => { period = v; if (!COMBINATIONS.some((x) => x.language === v && x.categories.includes(category))) category = ''; }),
      el('div', { class: 'tags', id: 'combi-categories', role: 'group', 'aria-label': 'Kind of exercise' }, [{ id: '', label: 'Anything' }, ...CATEGORIES].filter((c) => !c.id || COMBINATIONS.some((x) => (!period || x.language === period) && x.categories.includes(c.id))).map((c) => el('button', { type: 'button', class: 'tag', id: `combi-${c.id || 'any'}`, title: c.hint, 'aria-pressed': String(category === c.id), text: c.label, onclick: () => { category = c.id; draw(); } })))]],
    octave: () => [
    el('p', { text: 'One scale in the bass, thirteen ways to harmonise it. Each opens as a small piece in the manner of the composer, with a metre, a tempo and a texture of its own. Change the composer on the practice page and hear the same bass in another century.' }),
    book && [el('p', { class: 'help', text: '"His own rule" means that the composer or teacher wrote the chords down; the source is named. "Our reading" means that no such rule from his hand is known to us: the chords are this program\'s suggestion of how his music treats a bass that moves by step. The settings and their upper voices are always ours. "Played as" on the practice page switches to the plain chords, on which ornaments and figurations are drilled.' }),
      el('div', { class: 'row' }, segments('octave-scale', 'Mode', [['major', 'Major'], ['minor', 'Minor']], () => scale, (v) => { scale = v; }), segments('octave-direction', 'Direction', [['up', 'Rising'], ['down', 'Falling']], () => way, (v) => { way = v; })), comparison()]],
  melody: () => [el('p', { text: 'The other way round: the melody is given, and you find the bass and the chords. This is not partimento, but the usual exercise of every harmony class since the 19th century.' }),
    book && el('p', { class: 'help', text: 'Play the melody, write or play your own bass, then compare it. Under "Harmony" are three suggestions of this program, from plain triads to applied dominants, and the setting from the hymn book. Melodies and settings: Mutopia Project, released by their typesetters under CC0. The composers\' names are given as the source gives them.' })],
  bach: () => [el('p', { text: 'Tunes that Bach wrote or made famous. Find a bass and chords of your own; the solution is what Bach himself wrote.' }),
    book && el('p', { class: 'help', text: 'Many chorale tunes are older than Bach; the harmony is his. "Harmony" on the practice page starts with his setting. Where this program finds simpler chords that keep its rules, they stand below it for comparison. The same tunes come back in the schema puzzle.' })],
  romantic: () => [el('p', { text: 'Tunes that everybody knows, to be harmonised like the hymns. The melody leans on notes outside the chord more often than not, and one chord may last for bars: listen for the harmony, not for every note.' }),
    book && el('p', { class: 'help', text: 'Under "Harmony" are four suggestions of this program, up to borrowed and altered chords, and for most tunes the composer\'s own bass and chords, reduced from the score; the inner voices there are ours. Fast ornaments are left out. Sources: the first editions of the Fryderyk Chopin Institute (CC BY 4.0), the Mutopia Project (public domain; Wedding March and op. 68 CC BY-SA), OpenScore Lieder (CC0) and old prints.' })] };
  /** What was just imported, with the way to practise it. */
  const arrival = () => arrived && el('div', { class: 'arrived-note', id: 'import-note', role: 'status' },
    el('p', {}, arrived.entries.length === 1 ? [el('b', { translate: 'no', text: titleOf(arrived.entries[0]) }), ' is on your shelf now.'] : `${arrived.entries.length} pieces are on your shelf now.`),
    arrived.entries.length === 1 && el('button', { type: 'button', class: 'primary', id: 'import-practise', text: 'Practise it now', onclick: () => onOpenSaved(listSaved().find((x) => x.id === arrived.entries[0].id) ?? arrived.entries[0]) }),
    arrived.failed.length > 0 && el('details', { id: 'import-failures', open: arrived.failed.length < 4 }, el('summary', { text: `${arrived.failed.length} ${arrived.failed.length === 1 ? 'file' : 'files'} could not be imported.` }), el('ul', {}, arrived.failed.map((x) => el('li', {}, el('b', { translate: 'no', text: x.file }), ': ', el('span', { text: x.why }))))));
  /** The shelf by folders; what lies in none comes last. */
  function folders(mine) {
    const names = listFolders(mine.map((e) => e.saved)), card2 = new Map(mine.map((e) => [e.id, e])), cards = (l) => el('ul', { class: 'pieces' }, l.map((x) => card(card2.get(x.id))));
    if (!names.length) return mine.length > 0 && el('ul', { class: 'pieces' }, mine.map(card));
    const loose = mine.filter((e) => !e.folder);
    return [names.map(({ name, pieces: n }, i) => el('details', { class: 'folder', open: searching() || unfolded.has(name), ontoggle: (x) => { if (!searching()) x.target.open ? unfolded.add(name) : unfolded.delete(name); } },
      el('summary', { id: `folder-${i}` }, el('b', { translate: 'no', text: name }), ' ', el('small', { text: `${n} ${n === 1 ? 'piece' : 'pieces'}` })), cards(inFolder(name, mine.map((e) => e.saved))))),
    loose.length > 0 && [el('h3', { text: 'In no folder' }), el('ul', { class: 'pieces' }, loose.map(card))]];
  }
  const notes = () => book === 'octave' && el('dl', { class: 'octave-notes' }, OCTAVES.flatMap((o) => [el('dt', {}, `${o.name} `, el('small', { text: `${o.years}. ${o.kind === 'written' ? 'His own rule' : 'Our reading'}` })), el('dd', {}, el('p', { text: o.about }), [...new Map(['major', 'minor'].map((m) => { const s = settingOf(o, m); return [s.label, s.how]; }))].map(([name, how]) => el('p', {}, el('b', { text: `${name}. ` }), how)), el('p', { class: 'help' }, o.basis, o.link && [' ', el('a', { href: o.link, target: '_blank', rel: 'noopener', text: 'Source' })]))]));
  function drawPages(list) {
    const shown = BOOKS.filter((b) => (book ? b.id === book : list.some((e) => e.book === b.id)));
    pages.replaceChildren(...shown.map((b) => {
      const mine = list.filter((e) => e.book === b.id && (book !== 'octave' || e.mode === scale) && (book !== 'combi' || ((!period || e.combi.language === period) && (!category || e.combi.categories.includes(category))))), all = entries.filter((e) => e.book === b.id), n = all.filter(learned).length;
      const intro = b.kind ? [about[b.kind](), n > 0 && el('p', { text: `${n} of ${all.length} learned.` })] : b.c ? [el('p', { text: `${b.c.title}${b.text ? `. ${b.text}` : ''}. ${n ? `${n} of ${all.length} learned` : `${all.length} pieces`}.` }), book && el('p', { class: 'help', text: `${b.c.note} ${b.c.source}.` })]
        : [el('p', { text: own.length ? `${own.length} ${own.length === 1 ? 'piece' : 'pieces'}, kept in this browser. A file is the safe copy: clearing the browser's data clears this shelf as well.` : 'Nothing here yet. Press "Save" on the practice page to keep an exercise or a piece here, with its key, upper voices, figuration and your tags. Or import a score.' }), arrival(),
          el('div', { class: 'row' }, el('button', { type: 'button', class: 'primary', id: 'import-scores', text: 'Import scores', onclick: onImport }), own.length > 0 && el('button', { type: 'button', id: 'shelf-export', text: 'Save the shelf to a file', onclick: () => download('partimento-shelf.json', savedFile(), 'application/json') }), el('button', { type: 'button', id: 'shelf-import', text: 'Add pieces from a file', onclick: () => file.click() }), file), el('p', { class: 'help', text: own.length ? 'You can also drop scores and shelf files anywhere on this page.' : 'A score in MusicXML becomes a partimento: its bass, with the printed figures or with figures read from the other parts. MuseScore, Sibelius, Finale and Dorico export MusicXML. You can also drop files anywhere on this page. Nothing leaves your computer.' })];
      const parts = b.parts.length > 1 ? b.parts : [{ title: '' }];
      return el('section', { class: 'open-book', 'aria-label': label(b) }, el('h2', { text: b.c ? [b.author, b.title, b.volume].filter(Boolean).join(', ') : b.kind === 'combi' ? 'Recipes: combinations to try' : b.kind ? b.title : 'My shelf' }), intro,
        b.kind === 'combi' ? Object.entries(LANGUAGES).map(([id, L]) => [L, mine.filter((e) => e.combi.language === id)]).filter(([, l]) => l.length).map(([L, l]) => [el('h3', { text: L.label }), el('ul', { class: 'recipes' }, l.map(card))]) : b.id === 'own' ? folders(mine) : parts.map((q) => { const own3 = b.parts.length > 1 ? mine.filter((e) => e.part === q.n) : mine; return own3.length > 0 && [q.title && el('h3', { text: q.title }), el('ul', { class: 'pieces' }, own3.map(card))]; }), b.kind === 'octave' && notes());
    }), !shown.length ? el('p', { class: 'nothing', text: 'Nothing on the shelf fits this search. Take a tag away, or search for less.' }) : '',
    el('details', { class: 'how' }, el('summary', { text: 'How to learn a piece' }), el('ol', { class: 'steps' }, ['Play the bass alone and say its degrees, the numbers in circles. Loop one pattern at a time: press it in the form line.', 'Add the upper voices with the realisation set to "Top voice", then to "Hidden". "Uncover" helps for a moment.',
      '"Drill patterns" composes new exercises from the patterns of the piece. If one pattern is looped, only that one is drilled.', '"Figuration" turns the chords into arpeggios or an Alberti bass, or puts ornaments on the top voice.', 'Play the piece in other keys with "Next key".'].map((text) => el('li', { text }))),
    el('p', {}, el('a', { href: 'https://lest161c.github.io/partimento-trainer/guide/', target: '_blank', rel: 'noopener', text: 'Guide with pictures' }), ' (online)'),
    el('p', { class: 'help', text: 'The upper voices, the names of the patterns and the keys are suggestions of this program, not the composer\'s.' })));
  }
  function draw() {
    entries = [...(draw.old ??= [...historical(), ...rules(), ...melodies(), ...combinations()]), ...own];
    const hits = searching() ? entries.filter(hit) : entries, count = new Map();
    for (const e of hits) for (const t of tagsOf(e)) count.set(t, (count.get(t) ?? 0) + 1);
    const focus = document.activeElement?.id;
    const order = ['major', 'minor', '4/4', '2/2', '3/4', '2/4', '3/2', '3/8', '6/8', '9/8', '12/8', '6/4', '4/2', 'short', 'medium length', 'long', 'figured', 'unfigured', 'learned', 'saved', 'imported'];
    const rank = (t) => (order.includes(t) ? order.indexOf(t) : 100);
    const useful = [...new Set([...tags, ...count.keys()])].filter((t) => tags.has(t) || (!['fenaroli', 'handel', 'rule of the octave', 'melody to harmonise', 'combination'].includes(t) && count.get(t) < (searching() ? hits.length : entries.length)));
    chips.replaceChildren(...useful.sort((a, b) => rank(a) - rank(b) || (count.get(b) ?? 0) - (count.get(a) ?? 0) || a.localeCompare(b)).map((t) => el('button', { type: 'button', class: 'tag', id: `tag-${slug(t).replace('/', '-')}`, 'aria-pressed': String(tags.has(t)), onclick: () => pickTag(t) }, t, el('small', { text: count.get(t) ?? 0 }))),
      searching() ? el('button', { type: 'button', class: 'quiet', id: 'library-clear', text: 'Clear the search', onclick: () => { words = search.value = ''; tags = new Set(); book ??= 'fenaroli-1'; draw(); search.focus(); } }) : '');
    for (const { b, root: cover, count: n } of covers.values()) {
      const list = hits.filter((e) => e.book === b.id).length;
      cover.setAttribute('aria-pressed', book === b.id); cover.classList.toggle('empty', searching() && !list); n.textContent = searching() ? `${list} found` : b.id === 'combi' ? `${list} sets` : `${list} ${list === 1 ? 'piece' : 'pieces'}`; cover.setAttribute('aria-label', `${label(b)}, ${n.textContent}`);
    }
    const sets = (l) => l.filter((e) => e.combi).length; found.textContent = searching() ? `${hits.length - sets(hits)} of ${entries.length - sets(entries)} pieces${sets(hits) ? `, ${sets(hits)} combinations` : ''}` : `${entries.length - sets(entries)} pieces, ${sets(entries)} combinations`;
    drawPages(hits);
    if (focus && !document.activeElement?.id) document.getElementById(focus)?.focus();
  }
  return {
    root,
    sync() { own = saved(); asked = arrived = null; draw(); },
    add,
    /** Shows the shelf with what was just imported. */
    imported(entries, folder, failed) { own = saved(); arrived = { entries, failed }; unfolded.add(folder); this.open('own'); document.getElementById(entries.length === 1 ? 'import-practise' : 'import-scores')?.focus(); document.getElementById('import-note')?.scrollIntoView({ block: 'start' }); },
    /** Tags a composed exercise gets by itself. */
    tagsFor(ex) { return cleanTags([...(ex.churchMode ? [ex.churchMode.name, 'motet'] : [ex.key.mode]), ex.metre, ...(ex.piece?.kind === 'import' ? ['imported', ex.piece.given === 'printed' ? 'figured' : 'unfigured', ex.bars <= 16 ? 'short' : ex.bars >= 48 ? 'long' : 'medium length'] : [ex.settings.language]), ...new Set(ex.blocks.filter((b) => b.drilled && BLOCK_BY_ID[b.id]).map((b) => patternTag(b.id)))]); },
    save(entry) { const ok = putSaved(entry); own = saved(); return ok; },
    redraw: draw,
    open(id) { book = id; words = search.value = ''; tags = new Set(); draw(); const c = covers.get(id)?.root, s = c?.parentElement; if (c && c.offsetLeft + c.offsetWidth > s.scrollLeft + s.clientWidth) s.scrollLeft = s.scrollWidth; },
  };
}
