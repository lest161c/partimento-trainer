// Importing scores: files dropped on the page or chosen, a dialog with a few choices, and the way onto the shelf. SPEC-IMPORT.md, section 5.
import { ImportError, SIGNS, TICKS, barsIn, describe, noticeText, readScore, reduce, typedFigures } from '../import/index.js';
import { buildSource } from '../library/build.js';
import { METRES } from '../shared/constants.js';
import { toNumber } from '../shared/fraction.js';
import { toMusicXml } from '../xml/index.js';
import { cleanChoice } from '../figuration/index.js';
import { el, select } from './dom.js';
import { folderField, lastFolder, rememberFolder } from './folders.js';
import { incipitOf } from './pieces.js';
import { indexExercise } from './position.js';
import { cleanName, listSaved, newId, pack, putAllSaved } from './saved.js';
import { Score } from './score.js';
import { shownText } from './language.js';
import { completeSettings } from './storage.js';
import { allKeys, figureRows, keyFromSettings, keyText, pcText, signatureText } from './text.js';

const SIZE = 30 * 1024 * 1024; // larger files are refused before they are loaded
const breath = () => new Promise((done) => { setTimeout(done, 0); });
/** Figures of a harmony as one types them: "6/5", "#". */
const typed = (figures) => figures.map((f) => (f.accidental === null ? '' : SIGNS[f.accidental]) + (f.number ?? '')).join('/');
const HOW = { printed: 'Figures as printed', parts: 'Figures read from the other parts, a suggestion', octave: 'Figures by the rule of the octave, a suggestion' };
/** How many full bars one bar of the score fills in the source; corrections are kept by their place in the whole score, so that another excerpt keeps them. */
const filled = (b) => Math.max(1, barsIn(b));
const barsBefore = (score, i) => score.bars.slice(0, i).reduce((s, b) => s + filled(b), 0);
/** A short bar at the head of an excerpt stands behind rests; in the middle the rests are behind it. The difference, in 1/16 of a quarter. */
const shiftAt = (score, i) => { const b = score.bars[i], [n, d] = b.metre.split('/').map(Number); return b.upbeat || filled(b) > 1 ? 0 : Math.max(0, Math.round((((n * 4) / d) * TICKS - b.length) * 16 / TICKS)); };

/**
 * @param {{onShelfFile: (file: File) => Promise<string>, onOpen: () => void, onDone: (entries: object[], folder: string, failed: {file: string, why: string}[]) => void, tagsFor: (exercise: object) => string[], say: (text: string) => void}} o
 * onShelfFile reads a file with a saved shelf and returns what to say about it
 */
export function importDialog({ onShelfFile, onOpen, onDone, tagsFor, say }) {
  let items = [], now = null, busy = false, discard = false, drawing = 0, count = 0, late = []; // late = files that arrived during an import
  const good = () => items.filter((x) => x.score && !x.problem), nameless = () => good().filter((x) => !cleanName(x.composer) && !x.unknown), edited = (x) => Object.keys(x.edits[x.options.bass] ?? {}).length;

  // ---- the files ----
  const chooser = el('input', { type: 'file', id: 'score-files', multiple: true, hidden: true, onchange: () => { const files = [...chooser.files]; chooser.value = ''; take(files); } });
  async function take(files) {
    const shelf = files.filter((f) => /\.json$/i.test(f.name)), scores = files.filter((f) => !shelf.includes(f));
    for (const f of shelf) { const text = await onShelfFile(f); if (root.open || scores.length) tell(text); else say(text); }
    if (!scores.length) return;
    if (busy) { late.push(...scores); tell('These files are read when the import is finished.'); return; }
    if (!root.open) { items = []; now = null; calm(); folder.sync(lastFolder()); tell(''); onOpen(); root.showModal(); }
    const fresh = scores.map((f) => ({ id: `file-${++count}`, file: f.name, size: f.size, source: f, edits: Object.create(null) })); // the names of parts come from the file
    items.push(...fresh); now ??= fresh[0]; if (now === fresh[0]) draw(); else names(); // an open figure stays open
    for (const x of fresh) {
      if (!items.includes(x)) continue; // taken off the list, or the dialog was closed
      await read(x);
      if (!items.includes(x)) continue;
      const turn = now.error && !now.seen && x.score; if (turn) now = x; // the first file that can be read is shown
      if (turn || x === now) draw(); else { names(); ask(); }
    }
    if (root.open && !fields.contains(document.activeElement) && nameless().includes(now) && matchMedia('(pointer: fine)').matches) composer.focus();
  }
  async function read(x) {
    await breath();
    try {
      if (x.size > SIZE) throw new ImportError('too-big');
      let bytes; try { bytes = new Uint8Array(await x.source.arrayBuffer()); } catch { x.error = 'This file could not be opened. If it is a folder, drop the files that are in it.'; return; }
      x.source = null; x.score = await readScore(bytes, x.file); x.about = describe(x.score);
      const usable = x.about.sections.find((s) => s.usable);
      if (!usable) { const { why } = x.about.sections[0] ?? {}; x.score = null; x.error = noticeText(why ?? { code: 'no-bass' }); return; }
      x.options = { ...x.about.suggested }; x.title = x.about.title || x.file.replace(/\.[^.]+$/, '').replace(/_+/g, ' '); x.composer = x.about.composer; x.named = Boolean(cleanName(x.composer));
      work(x);
    } catch (e) { x.score = null; if (e instanceof ImportError) x.error = noticeText(e.notice); else { console.error(e); x.error = noticeText({ code: 'damaged' }); } }
  }
  /** The source from the choices. Corrections outside the excerpt rest until their bars come back. */
  function work(x) {
    const from = barsBefore(x.score, x.options.from), until = barsBefore(x.score, x.options.to + 1), shift = shiftAt(x.score, x.options.from), edits = {};
    for (const [at, text] of Object.entries(x.edits[x.options.bass] ?? {})) { const [bar, t] = at.split(':'); if (+bar >= from && +bar < until) edits[`${bar - from}:${+t + (+bar === from ? shift : 0)}`] = text; }
    try { x.result = reduce(x.score, { ...x.options, edits }); x.problem = null; if (!x.options.key) x.found = x.result.source.key; } catch (e) {
      x.result = null; if (!(e instanceof ImportError)) console.error(e);
      x.problem = e instanceof ImportError ? noticeText(e.notice) : 'These bars cannot be turned into an exercise. Choose others.';
    }
  }

  // ---- the parts of the dialog ----
  const status = el('p', { class: 'import-status', id: 'import-status', role: 'status' }), tell = (text) => { status.textContent = text; };
  const list = el('ul', { class: 'import-files', id: 'import-files', 'aria-label': 'Files' });
  const text = (id, oninput, more = {}) => el('input', { type: 'text', class: 'text', id, autocomplete: 'off', maxlength: 80, oninput: (e) => oninput(e.target.value), ...more });
  const field = (label, control, ...more) => el('div', { class: 'field' }, el('label', { for: control.id, text: label }), control, ...more);
  const title = text('import-title', (v) => { now.title = v; names(); }, { maxlength: 120 });
  const known = el('datalist', { id: 'import-composers', translate: 'no' });
  const composer = text('import-composer', (v) => { now.composer = v; now.unknown = false; tell(''); names(); ask(); }, { list: 'import-composers', 'aria-describedby': 'import-asks' });
  const asks = el('p', { class: 'issue', id: 'import-asks' });
  const unknown = el('button', { type: 'button', class: 'quiet', id: 'import-unknown', text: 'Unknown', onclick: () => { now.unknown = true; now.composer = composer.value = ''; tell(''); names(); ask(); go.focus(); } });
  const spread = el('button', { type: 'button', class: 'quiet', id: 'import-composer-all', onclick: () => { for (const x of items) if (x.score && !x.named) { x.composer = now.composer; x.unknown = now.unknown; } tell(''); names(); ask(); go.focus(); } });
  const change = (fn) => (v) => { if (!settle()) return fill(); fn(now.options, v); work(now); fill(); names(); preview(); };
  const bass = select('import-bass', [], change((o, v) => { o.bass = v; const b = now.about.basses.find((x) => x.id === v); o.figures = b?.figured ? 'printed' : o.figures === 'printed' ? 'parts' : o.figures; }));
  const section = select('import-section', [], change((o, v) => { const s = now.about.sections[v]; o.from = s.from; o.to = s.to - s.from < 48 ? s.to : s.from + 31; }));
  const from = select('import-from', [], change((o, v) => { const wide = o.to - o.from; o.from = +v; if (o.to < o.from) o.to = Math.min(sectionOf(now).to, o.from + wide); }));
  const to = select('import-to', [], change((o, v) => { o.to = +v; if (o.to < o.from) o.from = o.to; }));
  const figures = select('import-figures', [['printed', 'As printed'], ['parts', 'Read from the other parts'], ['octave', 'Rule of the octave']], change((o, v) => { o.figures = v; }));
  const key = select('import-key', [], change((o, v) => { const [tonic, mode] = v.split(' '); o.key = v ? { tonic, mode } : null; }));
  const sectionField = field('Section', section);
  const fields = el('div', { class: 'import-fields' }, field('Title', title), el('div', { class: 'field' }, el('label', { for: 'import-composer', text: 'Composer' }), composer, known, asks, el('div', { class: 'row' }, unknown, spread)),
    field('Bass', bass), field('Figures', figures), sectionField, el('div', { class: 'field' }, el('span', { class: 'field-label', id: 'import-bars', text: 'Bars' }), el('div', { class: 'row', role: 'group', 'aria-labelledby': 'import-bars' }, el('label', { class: 'inline' }, 'from ', from), el('label', { class: 'inline' }, 'to ', to))), field('Key', key));
  const how = el('p', { class: 'import-how', id: 'import-how' }), remarks = el('ul', { class: 'import-remarks', id: 'import-remarks' }), others = el('ul', { class: 'import-remarks' }), rest = el('details', { class: 'import-rest', id: 'import-rest' }, el('summary', { text: 'About the rest of the file' }), others);
  const undo = el('button', { type: 'button', class: 'quiet', id: 'import-undo', text: 'Undo the corrections', onclick: () => { delete now.edits[now.options.bass]; calm(); tell(''); work(now); fill(); preview(); } });
  const score = new Score({ onBar: () => {} }), places = el('div', { class: 'figure-places-layer', role: 'group', 'aria-label': 'Figures, one for each bass note: arrow keys to move, Enter to correct', onkeydown: (e) => move(e) });
  score.page.classList.add('one-staff'); score.page.append(places);
  const paper = el('div', { class: 'import-score no-blocks no-keys', id: 'import-score' }, score.page);
  const failed = el('p', { class: 'import-failed issue', id: 'import-failed' });
  const details = el('div', { class: 'import-details' }, failed, fields, el('div', { class: 'import-say' }, el('div', { class: 'row between' }, how, undo), remarks, rest), el('p', { class: 'help', id: 'import-hint', text: 'Press a figure or a bass note to correct it. On the keyboard: Tab to the score, arrow keys, then Enter.' }), paper);
  const folder = folderField('import-folder'), more = el('button', { type: 'button', id: 'import-more', text: 'Add files', onclick: () => chooser.click() });
  const go = el('button', { type: 'button', class: 'primary', id: 'import-go', onclick: () => finish() }), cancel = el('button', { type: 'button', id: 'import-cancel', text: 'Cancel', onclick: () => leave() });
  const root = el('dialog', { class: 'import', id: 'import-dialog', 'aria-labelledby': 'import-heading', oncancel: (e) => { if (busy || asksFirst()) e.preventDefault(); }, onclose: () => { if (root.open) return; /* this event comes late: the dialog may be open again */ items = []; now = null; score.sheet.replaceChildren(); places.replaceChildren(); } },
    el('header', { class: 'import-head' }, el('h2', { id: 'import-heading', text: 'Import scores' }), more),
    el('div', { class: 'import-body' }, list, details), el('footer', { class: 'import-foot' }, status, folder.root, el('div', { class: 'row' }, cancel, go)));
  /** Corrections are work: leaving asks once. */
  function asksFirst() { if (discard || !(editing?.dirty() || items.some((x) => Object.values(x.edits).some((e) => Object.keys(e).length)))) return false; discard = true; cancel.textContent = 'Really discard?'; tell('Your corrections would be lost.'); cancel.focus(); return true; }
  const calm = () => { discard = false; cancel.textContent = 'Cancel'; };
  const leave = () => { if (!busy && !asksFirst()) root.close(); };
  /** While pieces are made nothing can be changed: it would be lost. */
  const hold = (on) => { busy = on; for (const node of [list, details, folder.root]) node.inert = on; more.disabled = cancel.disabled = on; };

  // ---- drawing ----
  const sectionOf = (x) => x.about.sections.find((s) => x.options.from >= s.from && x.options.from <= s.to) ?? x.about.sections[0];
  const number = (x, i) => x.score.bars[i]?.number || String(i + 1);
  /** The number in the score for every bar of the source. */
  const numbersOf = (x) => x.score.bars.slice(x.options.from, x.options.to + 1).flatMap((b, i) => Array(filled(b)).fill(number(x, x.options.from + i)));
  /** The chosen file is in sight in the list, which scrolls by itself. */
  const pressed = () => { const b = list.querySelector('[aria-pressed=true]')?.getBoundingClientRect(), l = list.getBoundingClientRect(); return b && l.height ? Math.min(0, b.top - l.top - 6) || Math.max(0, b.bottom - l.bottom + 6) : 0; };
  function names() {
    const shown = (x) => (x.score ? cleanName(x.title, 120) || x.file : x.file), twins = new Map(), still = !pressed(); for (const x of items) twins.set(shown(x), (twins.get(shown(x)) ?? 0) + 1);
    const focus = list.contains(document.activeElement) && document.activeElement.id; list.hidden = items.length < 2 && !items[0]?.error;
    list.replaceChildren(...items.map((x) => {
      const state = x.error ?? x.problem ?? (!x.score ? 'Reading' : nameless().includes(x) ? 'Composer missing' : `${x.result.source.notes.split('|').length} bars of ${x.result.source.metre}`);
      return el('li', { class: x.error || x.problem ? 'bad' : '' }, el('button', { type: 'button', class: 'import-file', id: x.id, 'aria-pressed': String(x === now), onclick: () => { if (x !== now && !settle()) return; now = x; x.seen = true; draw(); document.getElementById(x.id)?.focus(); } }, el('b', { translate: 'no', text: shown(x) }), x.score && twins.get(shown(x)) > 1 && el('small', { translate: 'no', text: [cleanName(x.composer), x.file].filter(Boolean).join(', ') }), el('small', { text: state })),
        el('button', { type: 'button', class: 'quiet', id: `${x.id}-off`, 'aria-label': 'Take this file off the list', title: 'Take this file off the list', text: '×', disabled: busy, onclick: () => { if (x !== now && !settle()) return; const i = items.indexOf(x); items.splice(i, 1); if (now === x) now = items[Math.min(i, items.length - 1)]; if (now) { draw(); document.getElementById(now.id)?.focus(); } else root.close(); } }));
    }));
    if (focus) document.getElementById(focus)?.focus(); else if (still) list.scrollTop += pressed();
    const n = good().length, reading = items.some((x) => !x.score && !x.error);
    go.disabled = busy || reading || !n; if (!busy) go.textContent = reading ? 'Reading' : n > 1 ? `Import ${n} pieces` : 'Import';
  }
  function ask() {
    if (!now.score) return;
    const missing = !cleanName(now.composer), others = items.filter((x) => x.score && !x.named).length;
    composer.toggleAttribute('aria-invalid', missing && !now.unknown); composer.placeholder = now.unknown ? 'Unknown' : '';
    asks.textContent = missing && !now.unknown ? 'The file does not name the composer. Who wrote it?' : '';
    unknown.hidden = !missing || now.unknown; spread.hidden = now.named || others < 2 || (missing && !now.unknown); spread.textContent = `Use for all ${others} files without a composer`;
  }
  /** Brings the fields of the chosen file into line. */
  function fill() {
    const x = now, o = x.options, s = sectionOf(x), b = x.about.basses, group = (label, l) => l.length > 0 && el('optgroup', { label }, l.map((y) => el('option', { value: y.id, text: y.label, translate: y.id === 'lowest' ? null : 'no' })));
    if (document.activeElement !== title) title.value = x.title; if (document.activeElement !== composer) composer.value = x.composer;
    bass.replaceChildren(...[group('With printed figures', b.filter((y) => y.figured)), group('Without figures', b.filter((y) => !y.figured))].filter(Boolean)); bass.value = o.bass;
    const figured = b.find((y) => y.id === o.bass)?.figured; figures.options[0].disabled = !figured; figures.options[1].disabled = x.result ? !x.result.parts : x.about.suggested.figures === 'octave'; figures.value = x.result?.source.given ?? o.figures;
    sectionField.hidden = x.about.sections.length < 2;
    section.replaceChildren(...x.about.sections.map((y, i) => el('option', { value: i, disabled: !y.usable, text: `Bars ${number(x, y.from)} to ${number(x, y.to)}: ${y.metre}, ${y.usable ? signatureText(y.fifths) : 'not possible here'}` }))); section.value = x.about.sections.indexOf(s);
    for (const [control, value] of [[from, o.from], [to, o.to]]) { control.replaceChildren(...Array.from({ length: s.to - s.from + 1 }, (_, i) => el('option', { value: s.from + i, text: number(x, s.from + i), translate: 'no' }))); control.value = value; }
    key.replaceChildren(el('option', { value: '', text: x.found ? `${keyText(keyFromSettings(x.found))}, as found` : 'Found by the program' }), ...allKeys().map((k) => el('option', { value: `${k.tonic} ${k.mode}`, text: keyText(keyFromSettings(k)) }))); key.value = o.key ? `${o.key.tonic} ${o.key.mode}` : '';
    const n = edited(x); how.replaceChildren(el('b', { text: `${HOW[x.result?.source.given ?? o.figures]}.` }), n ? ' ' : '', n ? el('span', { text: `${n} ${n === 1 ? 'figure' : 'figures'} corrected by you.` }) : ''); undo.hidden = !n;
    // what concerns other bars, or the file as a whole without changing these bars, waits behind a line of its own
    const inside = new Set(x.score.bars.slice(o.from, o.to + 1).map((y) => y.number)), apart = (y) => (y.bar ? !inside.has(y.bar) : ['ornaments', 'percussion', 'hidden-notes'].includes(y.code)) && (o.from > 0 || o.to < x.score.bars.length - 1), item = (y) => el('li', { text: noticeText(y) });
    remarks.replaceChildren(...[...x.score.notices.filter((y) => !apart(y)), ...(x.result?.notices ?? [])].map(item)); others.replaceChildren(...x.score.notices.filter(apart).map(item)); rest.hidden = !others.childElementCount;
  }
  function draw() {
    if (!now) return;
    names(); list.scrollTop += pressed();
    const ready = Boolean(now.score); failed.hidden = ready; failed.textContent = now.error ?? 'The file is being read.';
    for (const node of details.children) if (node !== failed) node.hidden = !ready;
    if (!ready) return;
    known.replaceChildren(...[...new Set(listSaved().map((x) => x.composer).filter(Boolean))].sort().map((c) => el('option', { value: c })));
    again = null; ask(); fill(); preview();
  }

  // ---- the score, and correcting a figure ----
  let spots = [], editor = null, editing = null, chosen = 0, again = null; // again = the place that gets the focus again after drawing
  async function preview(focus = null) {
    const x = now, mine = ++drawing; editor = editing = null; again = focus ?? (places.contains(document.activeElement) ? spots[chosen]?.place : again) ?? null;
    const hint = details.querySelector('#import-hint'); hint.hidden = paper.hidden = !x.result; failed.hidden = !x.problem; failed.textContent = x.problem ?? '';
    if (!x.result) return;
    await breath(); // the fields answer first
    if (mine !== drawing) return;
    try {
      const { exercise } = buildSource(x.result.source), index = indexExercise(exercise), numbers = numbersOf(x);
      const xml = toMusicXml(exercise, { realisation: 'none', figures: 'full', degrees: false, blockLabels: false, keyLabels: false, sharedStems: true }).replace(/<measure number="(\d+)"/g, (m, n) => (/^\w+$/.test(numbers[n - 1]) ? `<measure number="${numbers[n - 1]}"` : m)); // the bars are numbered as in the score
      await score.render(xml, index, { size: matchMedia('(max-width: 700px)').matches ? 0.8 : 0.9, width: Math.max(280, paper.clientWidth - 24) });
      if (mine !== drawing || !root.open) return;
      const place = again; again = null; lay(x, exercise, place);
    } catch (e) { console.error(e); if (mine === drawing) { score.sheet.textContent = shownText('The score could not be drawn. You can import it all the same.'); places.replaceChildren(); } }
  }
  /** One button over every bass note and figure. Only one of them is in the order of the Tab key. */
  function lay(x, exercise, focus) {
    const bar = toNumber(METRES[exercise.metre].bar), bars = numbersOf(x), at = (q) => { const b = Math.floor(q / bar + 1e-6); return `${b}:${Math.round((q - b * bar) * 16)}`; };
    const notes = exercise.notes.B.filter((n) => n.pitch).map((n) => ({ q0: toNumber(n.start), q1: toNumber(n.start) + toNumber(n.dur), pitch: n.pitch, tied: n.tieStop })), chords = new Map(exercise.harmonies.map((h) => [at(toNumber(h.start)), h]));
    const own = x.edits[x.options.bass] ?? {}, shift = barsBefore(x.score, x.options.from), lead = shiftAt(x.score, x.options.from), all = new Map();
    for (const q of [...notes.filter((n) => !n.tied).map((n) => n.q0), ...exercise.harmonies.map((h) => toNumber(h.start))].sort((a, b) => a - b)) { const note = notes.find((n) => n.q0 <= q + 1e-6 && q < n.q1 - 1e-6); if (note) all.set(at(q), { q, note }); }
    spots = [...all].map(([place, { q, note }]) => { const h = chords.get(place), [b, t] = place.split(':'), kept = `${+b + shift}:${+b ? t : t - lead}`, p = score.place(q); return { place, kept, q, system: p.system, x: p.x, bar: bars[b] ?? String(+b + 1), note: pcText(note.pitch), text: h && !h.held ? typed(h.figures) : '', rows: h ? figureRows(h.figures) : [], chord: Boolean(h), own: kept in own }; });
    chosen = Math.max(0, focus === null ? 0 : spots.findIndex((s) => s.place === focus));
    places.replaceChildren(...spots.map((s, i) => {
      const next = spots[i + 1], right = next && next.system === s.system ? next.x : s.system.right + 8, left = s.x - 9;
      return s.button = el('button', { type: 'button', class: `figure-spot${s.own ? ' own' : ''}`, 'data-at': s.place, tabindex: i === chosen ? 0 : -1, style: `left:${left}px;width:${Math.max(12, right - 9 - left)}px;top:${s.system.top - 12}px;height:${s.system.bottom - s.system.top + 62}px`,
        'aria-label': `Bar ${s.bar}, ${s.note}: ${s.rows.length ? `figure ${s.rows.join(' ')}` : s.chord ? 'plain triad' : 'no chord of its own'}${s.own ? ', corrected' : ''}`, onclick: () => open(i), onfocus: () => pick(i) });
    }));
    if (focus !== null) spots[chosen]?.button.focus({ preventScroll: true });
  }
  function pick(i) { if (spots[chosen]) spots[chosen].button.tabIndex = -1; chosen = i; spots[i].button.tabIndex = 0; }
  function move(e) {
    if (editor?.contains(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
    const to2 = { ArrowRight: chosen + 1, ArrowLeft: chosen - 1, Home: 0, End: spots.length - 1 }[e.key];
    if (to2 !== undefined) { e.preventDefault(); const s = spots[Math.min(spots.length - 1, Math.max(0, to2))]; s.button.focus(); s.button.scrollIntoView({ block: 'nearest' }); } else if (/^[2-9#]$/.test(e.key)) { e.preventDefault(); open(chosen, e.key); }
  }
  /** What stands in the open field counts as if OK had been pressed. false: it cannot be read, and the field says so. */
  function settle() { if (!editing?.dirty()) return true; if (!editing.take()) return false; editing = null; calm(); work(now); return true; }
  async function open(i, first = null) {
    if (editing?.dirty()) { const { place } = spots[i]; if (!settle()) return; fill(); await preview(place); i = spots.findIndex((x) => x.place === place); if (i < 0) return; }
    editor?.remove(); pick(i); for (const [k, x] of spots.entries()) x.button.classList.toggle('open', k === i);
    const s = spots[i], own = (now.edits[now.options.bass] ??= {}), was = own[s.kept] ?? s.text, wrong = el('p', { class: 'issue', role: 'alert' }), see = () => editor.scrollIntoView({ block: 'nearest' });
    const input = el('input', { type: 'text', class: 'text', id: 'figure-input', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', maxlength: 20, value: first ?? was, 'aria-describedby': 'figure-help', translate: 'no' });
    const back = () => { editor.remove(); editor = editing = null; s.button.classList.remove('open'); s.button.focus(); }, redraw = () => { calm(); work(now); fill(); preview(s.place); };
    const same = () => s.chord && typedFigures(input.value)?.join() === typedFigures(was)?.join();
    editing = { dirty: () => input.value !== was, take: () => {
      if (typedFigures(input.value)) { if (!same()) own[s.kept] = input.value; return true; } // the same reading as in `reduce`
      wrong.textContent = noticeText({ code: 'figure-refused', what: input.value.trim().slice(0, 20) }); input.focus({ preventScroll: true }); input.select(); see(); return false;
    } };
    editor = el('form', { class: 'figure-editor', id: 'figure-editor', onsubmit: (e) => { e.preventDefault(); if (same()) back(); else if (editing.take()) redraw(); }, onkeydown: (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); back(); } } },
      el('label', { for: 'figure-input', text: `Figure in bar ${s.bar}, ${s.note}` }), el('div', { class: 'row' }, input, el('button', { type: 'submit', class: 'primary', id: 'figure-ok', text: 'OK' }), s.own && el('button', { type: 'button', class: 'quiet', id: 'figure-back', text: 'As it was', onclick: () => { delete own[s.kept]; redraw(); } })),
      el('p', { class: 'help', id: 'figure-help', text: 'For example 6, 6/5, 7/# or 4/2. Two figures one after the other: 7 6 or 4 3. Leave it empty for a plain triad.' }), wrong);
    places.append(editor);
    const wide = score.page.clientWidth; editor.style.left = `${Math.max(0, Math.min(s.x - 20, wide - editor.offsetWidth))}px`; editor.style.top = `${s.system.bottom + 54}px`;
    input.focus({ preventScroll: true }); if (first === null) input.select(); see();
  }

  // ---- onto the shelf ----
  async function finish() {
    const typing = editing?.dirty();
    if (busy || !settle()) return;
    if (typing) { fill(); preview(); }
    if (folder.unnamed()) return;
    const asked = nameless();
    if (asked.length) { now = asked[0]; draw(); tell(asked.length === 1 ? 'One piece has no composer yet. Enter a name, or press "Unknown".' : `${asked.length} pieces have no composer yet. Enter a name, or press "Unknown".`); composer.focus(); return; }
    hold(true); const list2 = good(), into = folder.value, entries = [], time = Date.now(), failed = items.filter((x) => !list2.includes(x)).map((x) => ({ file: x.file, why: x.error ?? x.problem }));
    for (const [i, x] of list2.entries()) {
      go.disabled = true; go.textContent = `Importing ${i + 1} of ${list2.length}`; await breath();
      try {
        const source = { ...x.result.source, title: cleanName(x.title, 120) || x.file, composer: cleanName(x.composer) }, { exercise } = buildSource(source);
        entries.push({ id: newId(), name: source.title, tags: [], saved: time - i, piece: null, data: null, source: await pack(source), composer: source.composer, folder: into, settings: completeSettings(exercise.settings), tonic: null, voicing: 0, figuration: cleanChoice(), exercise });
      } catch (e) { console.error(e); failed.push({ file: x.file, why: 'These bars cannot be turned into an exercise. Choose others.' }); }
    }
    hold(false);
    const kept = entries.map(({ exercise, ...x }) => ({ ...x, about: { key: keyText(exercise.key), metre: exercise.metre, bars: exercise.bars, tags: tagsFor(exercise), incipit: incipitOf(exercise) } })), more2 = late; late = [];
    names();
    const stay = !kept.length ? 'None of these files could be turned into an exercise.' : !putAllSaved(kept) ? 'The browser did not keep them: its storage is full or switched off. Import fewer files at once, or remove pieces from your shelf.' : '';
    if (stay) tell(stay); else { rememberFolder(into); root.close(); onDone(kept, into, failed); }
    if (more2.length) take(more2);
  }

  // ---- dropping files anywhere ----
  const over = el('div', { class: 'drop-over', id: 'drop-over', popover: 'manual', 'aria-hidden': 'true' }, el('div', {}, el('b', { text: 'Drop the scores here to import them' }), el('span', { text: 'MusicXML: .musicxml, .xml or .mxl. A saved shelf (.json) is added to your shelf.' })));
  let fading = 0;
  const hasFiles = (e) => [...(e.dataTransfer?.types ?? [])].includes('Files'), hide = () => { clearTimeout(fading); if (over.matches(':popover-open')) over.hidePopover(); };
  window.addEventListener('dragover', (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault(); e.dataTransfer.dropEffect = 'copy';
    if (!over.matches(':popover-open')) over.showPopover();
    clearTimeout(fading); fading = setTimeout(hide, 800); // the browser repeats this event as long as the files are over the page
  });
  window.addEventListener('drop', (e) => { if (!hasFiles(e)) return; e.preventDefault(); hide(); take([...e.dataTransfer.files]); });
  let width = 0;
  new ResizeObserver(() => { if (!root.open || !now?.result || Math.abs(paper.clientWidth - width) < 8) return; const first = !width; width = paper.clientWidth; if (!first && !editor) preview(); }).observe(paper);
  return { root, over, chooser, choose: () => chooser.click(), take };
}
