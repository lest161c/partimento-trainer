// Entry point: holds the state, switches between the two pages, stores and shares.
import { byId, el } from './dom.js';
import { languageSwitch } from './language.js';
import { settingsPage } from './controls.js';
import { homePage } from './home.js';
import { practicePage } from './practice.js';
import { viewControls } from './view-controls.js';
import { plainChoice } from './figure-menu.js';
import { completeSettings, completeView, load, makeHash, readHash, save, viewFor as periodView } from './storage.js';
import { normaliseSettings } from '../shared/settings.js';
import { incipitOf, piecesPage } from './pieces.js';
import { puzzlePage } from './puzzle.js';
import { cleanName, cleanTags, listSaved, newId, pack, unpackData, unpackSource } from './saved.js';
import { nextSaved } from './folders.js';
import { importDialog } from './import.js';
import { untouched } from './lang/translate.js';
import { keyOfPiece, keyText } from './text.js';
import { isMotet } from '../shared/motet.js';
import { fromLayers } from '../shared/sonata.js';
import { genreSettings } from '../shared/genres.js';
import { check } from '../check/index.js';
import { BLOCK_BY_ID } from '../shared/catalogue.js';
import { analyse } from '../library/analyse.js';
import { buildSourceWithVoicings, drillSettings } from '../library/build.js';
import { analysed, kindOf, nextById, openById } from '../library/index.js';
import { COMBINATION_BY_ID, combinationSettings, drawCombination, figurationOf } from '../shared/combinations.js';
import { cleanChoice } from '../figuration/index.js';
import { cancelComposing, composeExercise } from './compose.js';

const draw32 = () => crypto.getRandomValues(new Uint32Array(1))[0];
let notice = '';
/** One's own settings from before there were ways of modulating get all of them. A link stays what it was: it describes one exercise. */
const modern = (own) => { if (own && !own.open && own.settings.form === undefined) own.settings.form = { id: 'auto', returns: 'same' }; if (own && !own.open && own.settings.modulation.means === undefined) own.settings.modulation.means = 'auto'; if (own && !own.open) own.settings.surplus = 'draw'; return own; };
/** A first visitor hears the best the program can do: a whole slow movement, in an easy key. */
const firstSettings = () => { const [tonic, mode] = [['G', 'minor'], ['D', 'major'], ['A', 'minor'], ['F', 'major'], ['C', 'minor'], ['E', 'minor']][draw32() % 6]; return genreSettings('adagio', { key: { tonic, mode } }); };
function initial() {
  const own = load();
  if (own && makeHash(own) === location.hash) return modern(own); // the page was only loaded again
  try { const shared = readHash(location.hash); if (shared) return { ...shared, learned: load()?.learned ?? [] }; } catch { notice = 'The link was damaged, so your last settings are shown.'; }
  return modern(load()) ?? { settings: { ...completeSettings(firstSettings()), seed: draw32() }, view: completeView({}), shown: null, open: false, learned: [] };
}
const state = initial();
let composed = false; // state.shown is on the practice page
let source = null; // of an imported piece, packed as on the shelf: it can be saved again even if it was removed there

const setupView = viewControls({ view: () => state.view, onChange: viewChanged, language: () => state.settings.language });
/** Takes over a choice of figurations. @returns {boolean} whether it is another one */
function figures(choice) {
  if (JSON.stringify(state.view.figuration) === JSON.stringify(choice)) return false;
  state.view.figuration = choice; return true;
}
const settings = settingsPage({ state, onChange: settingsChanged, onCompose: composeHere,
  onFigure: (choice, language = null) => { const other = figures(choice); if (language) { viewFor(null, null, language); lend(language); } if (other || language) viewChanged(); },
  onBook: (book) => { show('pieces'); pieces.open(book); },
  viewControls: [el('div', { class: 'field' }, el('span', { class: 'field-label', text: 'Realisation' }), setupView.realisation()), setupView.figuration(), ...setupView.display, ...setupView.playback] });
const practice = practicePage({ state, onView: viewChanged, onShown: (tonic, voicing) => { Object.assign(state.shown, { tonic, voicing }); store(); }, onNew: variant, onShare: share, onRenew: () => compose({ settings: state.settings }), onDrill: drillPiece, onSave: savePiece, onOpen: openPiece });
const pieces = piecesPage({ state, onOpen: (id) => openPiece(id), onOpenSaved: (entry) => openSaved(entry), onTry: tryCombination, onChange: () => store(), onImport: () => importer.choose(), say });
const importer = importDialog({ say, onShelfFile: (file) => pieces.add(file), onOpen: () => practice.player.pause(), tagsFor: (ex) => pieces.tagsFor(ex), onDone: (entries, folder, failed) => { show('pieces'); pieces.imported(entries, folder, failed); } });
const puzzle = puzzlePage({ state });
const home = homePage({ state, puzzles: () => puzzle.count(), onPage: (page) => show(page), onBook: (book) => { show('pieces'); pieces.open(book); },
  onContinue: () => { if (composed) return show('practice'); const s = state.shown, saved = s.saved && listSaved().find((x) => x.id === s.saved); return saved ? openSaved({ ...saved, tonic: s.tonic, voicing: s.voicing }) : s.imported ? undefined : s.piece ? openPiece(s.piece, s) : compose(s); },
  onTry: (id) => tryCombination(id, true),
  onCompose: (wish, figuration = plainChoice(state.view.figuration)) => {
    if (composing) return;
    state.settings = { ...completeSettings(wish), seed: draw32() }; settings.resetTouched(); settings.sync();
    figures(figuration); viewFor(null, null, state.settings.language); lend(state.settings.language); setupView.sync();
    compose({ settings: state.settings });
  } });
byId('app').append(home.root, settings.root, settings.bar, pieces.root, puzzle.root, practice.root, importer.root, importer.chooser);
document.body.append(importer.over);
const tabs = { home: byId('tab-home'), settings: byId('tab-settings'), pieces: byId('tab-pieces'), practice: byId('tab-practice') };

const text = (s) => JSON.stringify(normaliseSettings(s).settings);
const stale = () => composed && !state.shown.piece && !state.shown.imported && text(state.settings) !== text(state.shown.settings);
function store() {
  save(state);
  try { history.replaceState(null, '', makeHash(state)); } catch { /* some browsers forbid this for local files */ }
}
function settingsChanged() { settings.sync(); setupView.sync(); store(); }
function viewChanged() { setupView.sync(); settings.status(); practice.changed(); store(); }
function say(text) { const t = byId('toast'); t.textContent = text; t.classList.add('shown'); clearTimeout(say.timer); say.timer = setTimeout(() => t.classList.remove('shown'), 4000); }
/** The link describes the exercise on the page, also when the settings have changed since. */
async function share() {
  byId('export-menu').hidePopover();
  if (state.shown.imported) return say('An imported piece cannot travel in a link. Save the shelf to a file instead, or export MusicXML.');
  const url = location.href.replace(/#.*$/, '') + makeHash({ settings: state.shown.settings, view: state.view, shown: state.shown, open: true });
  try { await navigator.clipboard.writeText(url); say('Link copied. It holds the settings of this exercise, its key and upper voices.'); } catch { window.prompt('Copy this link', url); }
}
const PAGE = 'partimento-trainer/page';
function show(page) {
  const practising = page === 'practice';
  state.open = practising;
  home.root.hidden = page !== 'home'; settings.root.hidden = settings.bar.hidden = page !== 'settings'; pieces.root.hidden = page !== 'pieces';
  if (page === 'pieces') pieces.sync();
  if (page === 'home') home.sync();
  puzzle.show(page === 'puzzle');
  try { sessionStorage.setItem(PAGE, page); } catch { /* loading again then starts at home */ }
  practice.stale(stale()); practice.visible(practising);
  document.body.dataset.page = page; document.body.classList.toggle('titled', page === 'home');
  for (const [name, tab] of Object.entries(tabs)) tab.toggleAttribute('aria-current', name === page);
  if (!practising) window.scrollTo(0, 0);
  store();
}
function composeHere(fresh) {
  if (fresh && !composing) { state.settings.seed = draw32(); settings.sync(); }
  return compose({ settings: state.settings });
}
/** New music from the settings of the shown exercise, in the key it was moved to. */
function variant() {
  if (composing || !composed) return;
  if (state.shown.imported) { const entry = listSaved().find((x) => x.id === state.shown.saved), next = entry && nextSaved(entry); return next ? openSaved(next) : undefined; }
  if (state.shown.piece) return openPiece(nextById(state.shown.piece), kindOf(state.shown.piece) === 'octave' ? { tonic: state.shown.tonic, voicing: state.shown.voicing === 1 ? 1 : 0 } : {});
  const same = !stale(), seed = draw32();
  if (same) { state.settings.seed = seed; settings.sync(); }
  return compose({ settings: { ...state.shown.settings, seed }, tonic: state.shown.tonic });
}
/** Everything in the library is built at once, without the composer. A melody to harmonise first appears alone. */
/** A motet and a slow movement are composed as a whole and open with all their voices. */
const wholeOf = (ex) => (ex.motet ? 'motet' : ex.sonata ? 'sonata' : null);
let usual = null, group = null;
function viewFor(id, own = null, language = state.shown?.settings.language) {
  if (id || language !== 'romantic') lend(null); // what was lent for a romantic combination goes back before anything else opens
  const kind = own ?? kindOf(id), now = kind === 'historical' ? null : kind; // a setting of the rule of the octave needs its left hand, a motet its entries: they open complete
  if (now !== group && usual !== null) { state.view.realisation = usual; usual = null; }
  if (now === 'melody' && group !== now) { usual = state.view.realisation; state.view.realisation = 'none'; say('Only the melody is shown. Find a bass and chords, then compare: "With bass" adds a bass, "Shown" adds everything.'); }
  if (['octave', 'motet', 'sonata'].includes(now) && group !== now && state.view.realisation === 'guide') { usual = 'guide'; state.view.realisation = 'full'; }
  group = now;
  setupView.sync();
}
function openPiece(id, { tonic = null, voicing = 0, kept = false } = {}) {
  if (composing) return;
  const result = openById(id);
  if (!kept) viewFor(id);
  composed = true; state.shown = { piece: id, settings: completeSettings(state.settings), tonic, voicing };
  show('practice'); practice.load(result, { tonic, voicing });
}
/** Sound and visible voices that suit the period. The object of the view stays the same one: the pages hold on to it. */
function lend(language) { const v = periodView(state.view, language); delete state.view.before; Object.assign(state.view, v); }
/** One version of a combination, drawn anew each time: composed at once, or laid out on the Compose page. */
function tryCombination(id, now) {
  if (composing) return;
  const x = COMBINATION_BY_ID[id];
  state.settings = { ...completeSettings(combinationSettings(id, { seed: draw32() })), surplus: 'draw' };
  settings.resetTouched(); settings.from(id); settings.sync();
  figures(figurationOf(x, state.view.figuration)); viewFor(null, null, x.language); lend(x.language); setupView.sync();
  if (!now) return show('settings');
  say(`${x.label}. ${x.about}`);
  return compose({ settings: state.settings });
}
/** Keeps what is on the practice page on the reader's own shelf. */
async function savePiece({ name, tags, composer, fresh }) {
  const { saved, imported, ...shown } = state.shown, was = saved ? listSaved().find((x) => x.id === saved) : null, old = fresh ? null : was, layers = practice.layers, ex = layers ?? practice.plain, { plan, ...music } = ex;
  const entry = { id: old?.id ?? newId(), name: name.trim() || keyText(keyOfPiece(ex)), tags: cleanTags(tags), saved: Date.now(), ...shown, piece: shown.piece ?? null, voicing: shown.piece || imported || layers ? shown.voicing : 0, figuration: cleanChoice(state.view.figuration),
    data: shown.piece || imported ? null : await pack(music), source: imported ? source : null, composer: imported ? cleanName(composer) : was?.composer ?? '', folder: was?.folder ?? '', about: { key: keyText(keyOfPiece(practice.exercise)), metre: ex.metre, bars: ex.bars, tags: pieces.tagsFor(ex), incipit: incipitOf(practice.exercise) } };
  if (!pieces.save(entry)) return say('The browser did not keep it: its storage is full or switched off. Use Export instead.');
  state.shown.saved = entry.id; practice.named(entry); store();
  return say(`"${untouched(entry.name)}" is on your shelf in the Library.`);
}
async function openSaved(entry) {
  if (composing) return;
  let result;
  try {
    if (entry.piece) result = openById(entry.piece);
    else if (entry.source) result = analysed(buildSourceWithVoicings({ ...await unpackSource(entry.source), title: entry.name, composer: entry.composer }));
    else { const { exercise: music, others } = fromLayers({ ...await unpackData(entry.data), plan: { frameBars: 0, items: [], dropped: [] } }), exercise = analyse(music); result = { exercise, report: check(exercise), voicings: others.map((v) => ({ ...v, report: check(v.exercise) })) }; }
    if (entry.piece !== undefined && kindOf(entry.piece) !== 'melody') viewFor(entry.piece, wholeOf(result.exercise), entry.settings?.language);
    state.view.figuration = cleanChoice(entry.figuration);
    source = entry.source;
    composed = true; state.shown = { ...(entry.piece ? { piece: entry.piece } : {}), saved: entry.id, ...(entry.source ? { imported: true } : {}), settings: structuredClone(entry.settings), tonic: entry.tonic, voicing: entry.voicing };
    show('practice'); practice.load(result, { ...state.shown, saved: entry }); setupView.sync(); store();
  } catch (e) { console.error(e); composed = false; show('pieces'); say('This saved piece is damaged and cannot be opened.'); }
}
/** An exercise from the patterns of the piece on view, or from one of them. */
function drillPiece(only) {
  const wish = drillSettings(practice.exercise, only);
  if (!wish || composing) return undefined;
  state.settings = modern({ settings: { ...completeSettings(wish), seed: draw32() } }).settings; settings.sync();
  say(`Drill: ${wish.blocks.map((b) => BLOCK_BY_ID[b.id].label).join(', ')}. The piece is still in the Library.`);
  return compose({ settings: state.settings });
}
let composing = false;
const working = byId('working');
byId('cancel').addEventListener('click', cancelComposing);
/** @param {{settings: object, tonic?: string|null, voicing?: number}} wish */
async function compose({ settings: wanted, tonic = null, voicing = 0, kept = false }) {
  if (composing) return;
  composing = true;
  settings.busy(true); document.body.classList.add('busy');
  const slow = setTimeout(() => { working.hidden = false; }, 300);
  try {
    const own = structuredClone(wanted), result = await composeExercise(own);
    composed = true; state.shown = { settings: own, tonic, voicing }; if (!kept) viewFor(null, wholeOf(result.exercise));
    settings.composed(); show('practice'); practice.load(result, { tonic, voicing });
    settings.busy(false, '');
    const lost = result.exercise.plan.dropped.filter((d) => !d.startsWith('relaxed'));
    if (result.report.errors) say('No version without mistakes was found. See the check below the score.');
    else if (lost.some((d) => d.startsWith('form:'))) say('The chosen form found no solution with these choices, so the blocks follow each other freely. Four voices, more bars or other blocks help.');
    else if (lost.length) say('Not every block found a place in this length.');
    else if (practice.advice && !(kept && notice)) say(practice.advice.replace(/^\. /, '').concat('.'));
  } catch (e) {
    if (e.code !== 'CANCELLED' && e.code !== 'NO_SOLUTION') console.error(e);
    settings.busy(false, e.code === 'CANCELLED' ? 'Composing was cancelled.' : e.code === 'NO_SOLUTION' ? isMotet(wanted) ? 'No motet was found for these choices. Try a new seed, another church mode or another length.' : 'No exercise fits these choices. Try more bars, fewer blocks, another related key or a wider reach.' : `Composing failed: ${e.message}`);
    if (!composed && !practice.root.hidden) show('settings');
    if (!settings.root.hidden) return; // the message stands in the bar
    say(e.code === 'CANCELLED' ? 'Cancelled. The exercise is unchanged.' : 'No exercise fits these choices. Change the settings or try again.');
  } finally { clearTimeout(slow); working.hidden = true; composing = false; document.body.classList.remove('busy'); }
}

let drawnLast = null;
byId('random-composition').addEventListener('click', () => { if (!composing) tryCombination(drawnLast = drawCombination({ seed: draw32(), not: drawnLast }), true); });
tabs.home.addEventListener('click', () => show('home'));
tabs.settings.addEventListener('click', () => show('settings'));
tabs.pieces.addEventListener('click', () => show('pieces'));
tabs.practice.addEventListener('click', () => (composed ? show('practice') : compose({ settings: state.settings })));
// After a click the focus stays on the clicked control. Space then still means "play", as long as the keyboard is not used to move around.
let clicked = false;
document.addEventListener('pointerdown', () => { clicked = true; }, true);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Tab') clicked = false;
  if (importer.root.open) return;
  if (e.key === 'Enter' && e.ctrlKey && !settings.root.hidden) { e.preventDefault(); composeHere(false); return; }
  if (practice.root.hidden || e.ctrlKey || e.metaKey || e.altKey) return;
  const t = e.target, own = clicked && t.closest('#practice-page') && !t.closest('[popover]');
  if (t.matches('input[type=number], textarea') || t.closest('[popover]')) return;
  if (own && !(e.key === 'Enter') && !(t.matches('input[type=range], select') && e.key !== ' ')) { swallow = e.key === ' '; practice.key(e); return; }
  if (t.matches('input:not([type=checkbox]):not([type=radio]), select') || (t.matches('button, summary, input') && (e.key === ' ' || e.key === 'Enter')) || (t.matches('input[type=radio]') && e.key.startsWith('Arrow'))) return;
  practice.key(e);
});
let swallow = false; // some browsers press a button when the key is let go
document.addEventListener('keyup', (e) => { if (e.key === ' ' && swallow) { swallow = false; e.preventDefault(); } }, true);
// A link pasted into this window replaces what is here.
window.addEventListener('hashchange', () => { if (location.hash !== makeHash(state)) location.reload(); });
settings.sync(); setupView.sync(); practice.changed();
languageSwitch(() => { settings.sync(); pieces.redraw(); window.dispatchEvent(new Event('resize')); }); // labels beside the score change their width
function lastPage() { try { const p = sessionStorage.getItem(PAGE); return ['settings', 'pieces', 'puzzle'].includes(p) ? p : 'home'; } catch { return 'home'; } }
if (notice) say(notice);
const kept = state.open && state.shown?.saved && listSaved().find((x) => x.id === state.shown.saved);
if (kept) openSaved({ ...kept, tonic: state.shown.tonic, voicing: state.shown.voicing, figuration: state.view.figuration });
else if (state.open && state.shown?.imported) { state.shown = null; show('pieces'); pieces.open('own'); say('This piece is no longer on your shelf.'); }
else if (state.open && state.shown?.piece) openPiece(state.shown.piece, { ...state.shown, kept: true });
else if (state.open) { show('practice'); compose({ ...(state.shown ?? { settings: state.settings }), kept: true }); } else show(lastPage());
window.partimento = { state, practice, puzzle, importer }; // for tests and the curious
