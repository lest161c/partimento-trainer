// Entry point: holds the state, switches between the two pages, stores and shares.
import { byId, el } from './dom.js';
import { settingsPage } from './controls.js';
import { practicePage } from './practice.js';
import { viewControls } from './view-controls.js';
import { completeSettings, completeView, load, makeHash, readHash, save } from './storage.js';
import { normaliseSettings } from '../shared/settings.js';
import { cancelComposing, composeExercise } from './compose.js';

const draw32 = () => crypto.getRandomValues(new Uint32Array(1))[0];
let notice = '';
function initial() {
  try { const shared = readHash(location.hash); if (shared) return shared; } catch { notice = 'The link was damaged, so your last settings are shown.'; }
  return load() ?? { settings: { ...completeSettings({}), seed: draw32() }, view: completeView({}), shown: null, open: false };
}
const state = initial();
let composed = false; // state.shown is on the practice page

const setupView = viewControls({ view: () => state.view, onChange: viewChanged });
const settings = settingsPage({ state, onChange: settingsChanged, onCompose: composeHere,
  viewControls: [el('div', { class: 'field' }, el('span', { class: 'field-label', text: 'Realisation' }), setupView.realisation()), ...setupView.display, ...setupView.playback] });
const practice = practicePage({ state, onView: viewChanged, onShown: (tonic, voicing) => { Object.assign(state.shown, { tonic, voicing }); store(); }, onNew: variant, onShare: share, onRenew: () => compose({ settings: state.settings }) });
byId('app').append(settings.root, settings.bar, practice.root);
const tabs = { settings: byId('tab-settings'), practice: byId('tab-practice') };

const text = (s) => JSON.stringify(normaliseSettings(s).settings);
const stale = () => composed && text(state.settings) !== text(state.shown.settings);
function store() {
  save(state);
  try { history.replaceState(null, '', makeHash(state)); } catch { /* some browsers forbid this for local files */ }
}
function settingsChanged() { settings.sync(); store(); }
function viewChanged() { setupView.sync(); practice.changed(); store(); }
function say(text) { const t = byId('toast'); t.textContent = text; t.classList.add('shown'); clearTimeout(say.timer); say.timer = setTimeout(() => t.classList.remove('shown'), 4000); }
/** The link describes the exercise on the page, also when the settings have changed since. */
async function share() {
  byId('export-menu').hidePopover();
  const url = location.href.replace(/#.*$/, '') + makeHash({ settings: state.shown.settings, view: state.view, shown: state.shown, open: true });
  try { await navigator.clipboard.writeText(url); say('Link copied. It holds the settings of this exercise, its key and upper voices.'); } catch { window.prompt('Copy this link', url); }
}
function show(page) {
  const practising = page === 'practice';
  state.open = practising;
  settings.root.hidden = settings.bar.hidden = practising;
  practice.stale(stale()); practice.visible(practising);
  document.body.dataset.page = page;
  tabs.settings.toggleAttribute('aria-current', !practising); tabs.practice.toggleAttribute('aria-current', practising);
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
  const same = !stale(), seed = draw32();
  if (same) { state.settings.seed = seed; settings.sync(); }
  return compose({ settings: { ...state.shown.settings, seed }, tonic: state.shown.tonic });
}
let composing = false;
const working = byId('working');
byId('cancel').addEventListener('click', cancelComposing);
/** @param {{settings: object, tonic?: string|null, voicing?: number}} wish */
async function compose({ settings: wanted, tonic = null, voicing = 0 }) {
  if (composing) return;
  composing = true;
  settings.busy(true); document.body.classList.add('busy');
  const slow = setTimeout(() => { working.hidden = false; }, 300);
  try {
    const own = structuredClone(wanted), result = await composeExercise(own);
    composed = true; state.shown = { settings: own, tonic, voicing };
    show('practice'); practice.load(result, { tonic, voicing });
    settings.busy(false, '');
    const lost = result.exercise.plan.dropped.filter((d) => !d.startsWith('relaxed'));
    if (result.report.errors) say('No version without mistakes was found. See the check below the score.');
    else if (lost.length) say('Not every block found a place in this length.');
    else if (practice.advice) say(practice.advice.replace(/^\. /, '').concat('.'));
  } catch (e) {
    if (e.code !== 'CANCELLED' && e.code !== 'NO_SOLUTION') console.error(e);
    settings.busy(false, e.code === 'CANCELLED' ? 'Composing was cancelled.' : e.code === 'NO_SOLUTION' ? 'No exercise fits these choices. Try more bars, fewer blocks, another related key or a wider reach.' : `Composing failed: ${e.message}`);
    if (!composed && !practice.root.hidden) show('settings');
    if (!settings.root.hidden) return; // the message stands in the bar
    say(e.code === 'CANCELLED' ? 'Cancelled. The exercise is unchanged.' : 'No exercise fits these choices. Change the settings or try again.');
  } finally { clearTimeout(slow); working.hidden = true; composing = false; document.body.classList.remove('busy'); }
}

tabs.settings.addEventListener('click', () => show('settings'));
tabs.practice.addEventListener('click', () => (composed ? show('practice') : compose({ settings: state.settings })));
// After a click the focus stays on the clicked control. Space then still means "play", as long as the keyboard is not used to move around.
let clicked = false;
document.addEventListener('pointerdown', () => { clicked = true; }, true);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Tab') clicked = false;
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
if (notice) say(notice);
if (state.open) { show('practice'); compose(state.shown ?? { settings: state.settings }); } else show('settings');
window.partimento = { state, practice }; // for tests and the curious
