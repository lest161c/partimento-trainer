// The settings page. Keeps the user's raw choices; `normaliseSettings` says what the engine will really use and why.
import { METRES, LENGTHS, TONICS, STYLES, HAND_SPANS, formFor, stylesOf } from '../shared/constants.js';
import { GROUPS, BLOCKS, BLOCK_BY_ID, inLanguage } from '../shared/catalogue.js';
import { FORMS, FORM_BY_ID, RETURNS, lengthsOf, planOf, schemeOf } from '../shared/forms.js';
import { CATEGORIES, COMBINATION_BY_ID, combinationSettings, combinationsFor, drawCombination, figurationOf, modesOf, rolesOf } from '../shared/combinations.js';
import { GENRES, GENRE_BY_ID, genreFiguration, genreSettings } from '../shared/genres.js';
import { figurationLine, plainChoice } from './figure-menu.js';
import { simplerKey } from '../xml/spelling.js';
import { CHORALES, choraleOf } from '../shared/chorales.js';
import { MANNERS, CHURCH_MODES, DEFAULT_MOTET, MOTET_METRES, MOTET_VOICES, churchSignature, churchModeOf, isMotet, mannerName } from '../shared/motet.js';
import { SONATA_TEMPO, isSonata } from '../shared/sonata.js';
import { formPicture, pointsPicture, sonataPicture } from './form-picture.js';
import { LANGUAGES } from '../shared/languages.js';
import { FAR_RELATIONS, MEANS, MEANS_BY_ID, relationLabel, relationsFor, writable } from '../shared/modulations.js';
import { normaliseSettings, frameBarsOf } from '../shared/settings.js';
import { el, select, radios, setRadio, check, download } from './dom.js';
import { circlePicker } from './circle.js';
import { blockPicture } from './block-picture.js';
import { allKeys, blockName, keyFromSettings, keyOfSettings, keyText, signatureText, listText, relatedKey, tonicText } from './text.js';
import { completeSettings } from './storage.js';
import { sectionedPage } from './sections.js';
import { statusOf } from './section-status.js';

/** Manners that src/motet can compose. Set one to true as soon as it does, and it is on offer (work packets 4 and 5). */
export const MANNERS_READY = { palestrina: true, monteverdi: true, schuetz: true, praetorius: true };
/** Beats of a motet when the tempo is left to the program: a half note is a semibreve. */
const MOTET_TEMPO = { '2/2': 54, '4/4': 108 };
const autoTempo = (n) => (isSonata(n) ? SONATA_TEMPO : isMotet(n) ? MOTET_TEMPO[n.metre] : STYLES[n.style].tempo[n.metre] ?? 72);
const STYLE_NOTE = {
  strict: 'Even motion, scales and plain cadences',
  galant: 'Fixed schemata, three voices, an ornamented top line',
  learned: 'Imitative entry and chains of suspensions',
  siciliana: 'Dotted compound metre, Phrygian cadences',
  toccata: 'Pedal points, a running bass, broken chords',
  chorale: 'Slow chords, many suspensions, no division',
  ren_motet: 'Broad, four voices, clausulae and suspensions',
  ren_dance: 'Folia or passamezzo as a frame, an ornamented top line',
  rom_song: 'Songful openings, seventh on 2, dominant thirteenth',
  rom_nocturne: 'Slow compound metre, sighs, ninths, mediants, omnibus',
  imp_prelude: 'Whole chords gliding, whole-tone colour',
  imp_barcarolle: 'Compound metre, held bass, added sixths',
};
const closingLabel = (id) => (id.startsWith('cad_') ? `${BLOCK_BY_ID[id].label} cadence` : id === 'sch_cudworth' ? 'Cudworth cadence' : BLOCK_BY_ID[id].label);
const closingOptions = (language) => [['auto', 'Automatic'], ...LANGUAGES[language].closings.map((id) => [id, closingLabel(id)])];
const LEVEL = ['', 'First steps', 'Easy', 'Moderate', 'Demanding', 'Hard'];
/** "Opens: Do-Re-Mi or Meyer" and so on, for this page and for the library. */
export const rolesList = (x) => el('dl', { class: 'roles' }, rolesOf(x).map(([role, ids]) => el('div', {}, el('dt', { text: role }), el('dd', { text: role === 'Drills' ? listText(ids.map((id) => blockName(BLOCK_BY_ID[id]))) : ids.map((id) => blockName(BLOCK_BY_ID[id])).join(' or ') }))));
const WEIGHTS = [[1, 'little'], [2, 'normal'], [3, 'much']];
const draw32 = () => crypto.getRandomValues(new Uint32Array(1))[0];

/** @param {{state: {settings: object, view: object}, onChange: () => void, onCompose: (fresh: boolean) => void, onFigure: (choice: object) => void, viewControls: HTMLElement[]}} o */
export function settingsPage({ state, onChange, onCompose, onFigure, onBook, viewControls }) {
  const syncs = [];            // functions run after every change with (normalised, issues, raw)
  const touched = new Set();   // metre and voices follow the style until the user sets them
  let forced = null;           // mode before a preset changed it
  let note = '';               // explains a change that followed from another choice
  const raw = () => state.settings;
  /** A slow movement is composed as a whole. Whoever asks for blocks, keys, a style or a metre of their own gets a piece made of building blocks instead. */
  const PARTS_OF = (s) => JSON.stringify([s.blocks, s.modulation, s.style, s.closing, s.pace, s.difficulty, s.metre, s.bassDiminution, s.upperDiminution, s.texture]);
  const change = (fn, { keepPreset = false } = {}) => {
    note = ''; const s = raw(), whole = isSonata(s), blocks = s.blocks; if (whole) s.blocks = [];
    const before = PARTS_OF(s), keys = JSON.stringify(s.modulation); fn(s);
    if (whole && !s.blocks.length) s.blocks = blocks;
    if (whole && isSonata(s) && PARTS_OF({ ...s, blocks: s.blocks === blocks ? [] : s.blocks }) !== before && !onlyVoices(s, before)) { s.form = { ...s.form, id: 'auto' }; note = 'The piece is now made of building blocks. Choose "Slow sonata movement" under "Form" to go back.'; }
    if (whole && !keepPreset && !isSonata(s) && !isMotet(s) && (s.genre ?? 'adagio') === 'adagio') { // what the slow movement had no use for is on offer again
      delete s.genre; s.tempo = 'auto'; if (JSON.stringify(s.modulation) === keys) s.modulation = { ...s.modulation, enabled: true };
      if (!s.blocks.length) s.blocks = LANGUAGES[s.language].defaultBlocks.map((id) => ({ id, weight: 2 }));
    }
    settle(keepPreset);
  };
  /** Three or four voices are open to a slow movement as well. */
  const onlyVoices = (s, before) => { const [, , , , , , , , , was] = JSON.parse(before); return s.texture.voices !== was.voices && s.texture.voices > 2 && PARTS_OF({ ...s, blocks: [], texture: was }) === before; };
  const settle = (keepPreset) => { raw().surplus = 'draw'; if (!keepPreset) preset.value = 'custom'; onChange(); };
  const norm = () => normaliseSettings(raw()).settings;

  // Combinations: blocks that work well together, with all the finer choices that suit them. Drawn by chance, or picked from the list.
  let period = '', category = '', idea = null, filled = false; // idea = the combination this page was last filled from
  function fill(id, { seed, keep }) {
    const s = raw(), x = COMBINATION_BY_ID[id], { position, handSpan } = s.texture; // the hand stays the same hand
    const next = combinationSettings(id, { seed, keep });
    for (const k of ['genre', 'form', 'idea']) delete s[k];
    Object.assign(s, next, { seed }); Object.assign(s.texture, { position, handSpan });
    idea = id; filled = true; touched.clear(); onFigure(figurationOf(x, state.view.figuration), x.language);
  }
  const preset = el('select', { id: 'preset', onchange: (e) => {
    const x = COMBINATION_BY_ID[e.target.value]; if (!x) return;
    change((s) => {
      const was = s.key.mode, back = forced?.preset === was ? forced.own : null, modes = modesOf(x);
      forced = null;
      if (back && modes.includes(back)) { setMode(s, back); note = `The key is ${keyText(keyFromSettings(s.key))} again.`; }
      if (!modes.includes(s.key.mode)) { const from = back ?? s.key.mode; setMode(s, modes[0]); forced = { preset: modes[0], own: from }; note = `"${x.label}" needs a ${modes[0]} key: the key is now ${keyText(keyFromSettings(s.key))}.`; }
      fill(x.id, { seed: s.seed, keep: { ...s.key } });
    }, { keepPreset: true });
  } });
  const offered = () => combinationsFor(period || null, category || null);
  const draw = el('button', { type: 'button', id: 'draw-combination', class: 'primary', text: 'Draw a combination', onclick: () => {
    const seed = draw32(), id = drawCombination({ language: period || null, category: category || null, seed, not: idea });
    forced = null; change(() => fill(id, { seed, keep: null }), { keepPreset: true });
  } });
  const periods = radios('draw-language', [['', 'Any period'], ...Object.entries(LANGUAGES).map(([id, x]) => [id, x.label])], (v) => { period = v; if (!offered().length) category = ''; sync(); }, { label: 'Style period' });
  const kinds = el('div', { class: 'chips', id: 'draw-category', role: 'radiogroup', 'aria-label': 'Kind of exercise' }, [{ id: '', label: 'Anything', hint: 'All kinds' }, ...CATEGORIES].map((x) => el('label', { class: 'chip', title: x.hint },
    el('input', { type: 'radio', name: 'draw-category', value: x.id, id: `draw-category-${x.id || 'any'}`, onchange: () => { category = x.id; sync(); } }), el('span', { text: x.label }))));
  const about = el('div', { class: 'idea', id: 'idea', 'aria-live': 'polite', hidden: true });
  let listed = '';
  syncs.push(() => {
    setRadio(periods, period); setRadio(kinds, category);
    for (const l of kinds.children) { const id = l.firstElementChild.value; l.hidden = Boolean(id) && !combinationsFor(period || null, id).length; }
    if (listed !== `${period}/${category}`) {
      listed = `${period}/${category}`; const was = preset.value, list = offered();
      preset.replaceChildren(el('option', { value: 'custom', text: `Pick one of ${list.length}` }), ...Object.entries(LANGUAGES).map(([id, x]) => [x, list.filter((c) => c.language === id)]).filter(([, c]) => c.length).map(([x, c]) => el('optgroup', { label: x.label }, c.map((q) => el('option', { value: q.id, text: q.label })))));
      preset.value = list.some((c) => c.id === was) ? was : 'custom';
    }
    if (filled) { filled = false; preset.value = offered().some((c) => c.id === idea) ? idea : 'custom'; }
    const x = COMBINATION_BY_ID[idea]; about.hidden = !x;
    if (x && about.dataset.id !== idea) { about.dataset.id = idea; about.replaceChildren(el('h3', { text: x.label }), el('p', { text: x.about }), rolesList(x), el('p', {}, el('b', { text: 'Then try: ' }), x.tip)); }
  });

  // Dance or kind of piece: one coarse choice that fills in all the finer ones below
  const genre = el('div', { class: 'chips', id: 'genre', role: 'radiogroup', 'aria-label': 'Dance or kind of piece' }, [{ id: 'none', label: 'No particular one' }, ...GENRES].map((x) => el('label', { class: 'chip', title: x.hint },
    el('input', { type: 'radio', name: 'genre', value: x.id, id: `genre-${x.id}`, onchange: () => {
      idea = null;
      if (x.id === 'none') { change((s) => { delete s.genre; delete s.idea; }); return onFigure(plainChoice(state.view.figuration)); }
      change((s) => {
        const was = s.key.mode;
        if (x.mode) setMode(s, x.mode);
        delete s.idea; // the way of playing is now that of the genre
        Object.assign(s, genreSettings(x.id, { key: s.key, seed: s.seed }));
        note = `${x.label}: ${['points', 'sonata'].includes(x.form) ? 'metre, tempo, form and voices' : 'metre, tempo, form, style and building blocks'} are set${s.key.mode !== was ? `, and the key is now ${keyText(keyFromSettings(s.key))}` : ''}. You can change all of them.`;
      });
      forced = null; touched.clear();
      return onFigure(genreFiguration(x.id, state.view.figuration), x.language);
    } }), el('span', { text: x.label }))));
  const genreHint = el('p', { class: 'help', id: 'genre-hint' });
  syncs.push((n) => {
    for (const l of genre.children) { const id = l.firstElementChild.value; l.hidden = id !== 'none' && GENRE_BY_ID[id].language !== n.language; }
    setRadio(genre, n.genre ?? 'none');
    const x = GENRE_BY_ID[n.genre];
    genreHint.textContent = x ? `${x.hint}.${genreFiguration(x.id).patterns.length ? ` Played as: ${figurationLine(genreFiguration(x.id))}` : ''}` : 'A choice here sets metre, tempo, form, style, building blocks and the way of playing. Refine them below.';
  });

  // Form
  const pictures = new Map(), CHOICES = [{ id: 'auto', label: 'Chosen by the program', hint: 'One that is usual in the language and fits the length' }, ...FORMS,
    { id: 'custom', label: 'A form of your own', hint: 'Letters for the parts, for example ABACA. A stands in the home key' }, { id: 'free', label: 'No form', hint: 'Building blocks one after the other, nothing returns' }];
  const form = el('div', { class: 'styles forms', role: 'radiogroup', 'aria-label': 'Form', id: 'form' }, CHOICES.map((x) => {
    const picture = el('span', { class: 'form-place' }); pictures.set(x.id, picture);
    return el('label', { class: 'style' }, el('input', { type: 'radio', name: 'form', value: x.id, id: `form-${x.id}`, onchange: () => change((s) => { s.form = { returns: 'same', ...(s.form ?? {}), id: x.id, ...(x.id === 'custom' ? { scheme: s.form?.scheme ?? 'ABACA' } : {}) }; }) }),
      el('span', {}, el('b', { text: x.label }), picture, el('small', { text: x.hint })));
  }));
  const scheme = el('input', { type: 'text', id: 'form-scheme', maxlength: 8, autocomplete: 'off', spellcheck: 'false', onchange: (e) => { const v = e.target.value; change((s) => { s.form = { returns: 'same', ...(s.form ?? {}), id: 'custom', scheme: v }; }); } });
  const returns = radios('form-returns', RETURNS, (v) => change((s) => { s.form = { id: 'auto', ...(s.form ?? {}), returns: v }; }), { label: 'What comes back' });
  // Only for motets
  const manners = Object.entries(MANNERS).map(([id, x]) => [id, x]), motetOf = (s) => ({ ...DEFAULT_MOTET, ...s.motet });
  const churchMode = select('church-mode', [['auto', 'Automatic'], ...Object.entries(CHURCH_MODES).map(([id, x]) => [id, x.label])], (v) => { forced = null; change((s) => { s.motet = { ...motetOf(s), churchMode: v }; if (v !== 'auto') setMode(s, CHURCH_MODES[v].key); }); });
  const manner = select('manner', manners.map(([id, x]) => [id, x.label]), (v) => change((s) => { s.motet = { ...motetOf(s), manner: v }; }));
  const tune = select('motet-tune', [['new', 'New tune'], ['any', 'Any chorale'], ...CHORALES.map((c) => [c.id, c.title])], (v) => { forced = null; change((s) => { const { tune: _, ...rest } = motetOf(s); s.motet = v === 'new' ? rest : { ...rest, tune: v }; const c = CHORALES.find((x) => x.id === v); if (c) setMode(s, CHURCH_MODES[c.mode].key); }); });
  const modeHint = el('small', { id: 'church-mode-hint' }), mannerHint = el('small', { id: 'manner-hint' }), tuneHint = el('small', { id: 'motet-tune-hint' });
  const tuneText = (n, c) => (!c ? 'The program invents a tune of two to four lines.' : n.motet.tune === 'any' ? `The seed draws one that fits, now "${c.title}". It is in the ${CHURCH_MODES[c.mode].label} mode and sets the church mode.` : `Melody as in ${c.print}. It is in the ${CHURCH_MODES[c.mode].label} mode and sets the church mode.`);
  /** Major or minor was chosen by hand: a church mode with the other third gives way. */
  const freeMode = (s, mode) => { if (s.motet && CHURCH_MODES[s.motet.churchMode] && CHURCH_MODES[s.motet.churchMode].key !== mode) s.motet = { ...s.motet, churchMode: 'auto' }; };
  let motetBox = null, tuneField = null; // built below, where the fields are
  syncs.push((n) => {
    const on = isMotet(n); motetBox.hidden = !on;
    for (const o of metre.options) o.disabled = on && !MOTET_METRES.includes(o.value);
    for (const i of voices.querySelectorAll('input')) i.disabled = on && !MOTET_VOICES.includes(+i.value);
    if (!on) return;
    const name = churchModeOf(n), key = keyOfSettings(n);
    const chorale = choraleOf(n); tuneField.hidden = n.motet.manner !== 'praetorius'; tune.value = n.motet.tune ?? 'new'; tuneHint.textContent = tuneText(n, chorale); churchMode.disabled = Boolean(chorale);
    churchMode.value = chorale?.mode ?? n.motet.churchMode; manner.value = n.motet.manner;
    for (const o of manner.options) o.hidden = o.disabled = !MANNERS_READY[o.value] && o.value !== n.motet.manner;
    modeHint.textContent = `${keyText(key)}, ${signatureText(churchSignature(name, key.tonic))}`; mannerHint.textContent = MANNERS[n.motet.manner].hint;
  });
  syncs.push((n) => {
    const id = n.form?.id ?? 'free', F = frameBarsOf(n);
    setRadio(form, id); setRadio(returns, n.form?.returns ?? 'same');
    for (const i of returns.querySelectorAll('input')) i.disabled = ['free', 'ground', 'points', 'sonata'].includes(id);
    for (const l of form.children) { const f = FORM_BY_ID[l.firstElementChild.value]; l.hidden = Boolean(f) && !f.languages.includes(n.language) && f.id !== id; }
    for (const [k, place] of pictures) {
      if (k === 'sonata') { if (!place.firstChild) place.append(sonataPicture()); continue; }
      if (k === 'points') { if (!place.firstChild) place.append(pointsPicture()); continue; }
      const own = k === 'custom' ? { id: k, scheme: n.form?.scheme ?? 'ABACA' } : { id: k }, fit = ['auto', 'free'].includes(k) ? null : planOf(own, F) ?? planOf(own, (lengthsOf(own, n.metre).at(-1) ?? 0) / METRES[n.metre].barsPerFrame);
      const text = JSON.stringify(fit); if (place.dataset.plan !== text) { place.dataset.plan = text; place.replaceChildren(...(fit ? [formPicture(fit)] : [])); }
    }
    scheme.value = n.form?.scheme ?? 'ABACA'; scheme.disabled = id !== 'custom';
    const fits = ['auto', 'free'].includes(id) ? null : lengthsOf(n.form, n.metre);
    for (const i of bars.querySelectorAll('input')) { i.disabled = (n.metre === '6/8' && i.value === '8') || Boolean(fits && !fits.includes(+i.value)); i.parentElement.title = fits && i.disabled ? 'This form needs another length' : ''; }
    if (fits && !FORM_BY_ID[id]?.still) count.disabled = true; // the form decides
  });

  // Key
  /** The ids of related keys belong to a mode: a romantic piece that changes it gets the usual keys of the new one. */
  const usualKeys = (s, was) => {
    if (s.key.mode === was || s.language !== 'romantic') return;
    s.modulation.targets = GENRE_BY_ID[s.genre]?.language === 'romantic' ? genreSettings(s.genre, { key: s.key, seed: s.seed }).modulation.targets : [...LANGUAGES.romantic.targets[s.key.mode]];
  };
  function setMode(s, mode) {
    if (s.key.mode === mode) return;
    const was = s.key.mode;
    const before = keyText(keyFromSettings({ tonic: s.key.tonic, mode }));
    s.key = { ...normaliseSettings({ key: { tonic: s.key.tonic, mode } }).settings.key };
    usualKeys(s, was);
    if (keyText(keyFromSettings(s.key)) !== before) note = `${before} is written as ${keyText(keyFromSettings(s.key))}.`;
  }
  const circle = circlePicker((tonic, mode) => { forced = null; change((s) => { const was = s.key.mode; freeMode(s, mode); s.key = { tonic, mode }; usualKeys(s, was); }); });
  const tonic = select('tonic', [], (v) => change((s) => { s.key.tonic = v; }));
  const mode = radios('mode', [['major', 'Major'], ['minor', 'Minor']], (v) => { forced = null; change((s) => { freeMode(s, v); setMode(s, v); }); }, { label: 'Mode' });
  const randomKey = el('button', { type: 'button', id: 'random-key', text: 'Draw a random key', onclick: () => change((s) => {
    const others = allKeys().filter((k) => k.tonic !== s.key.tonic || k.mode !== s.key.mode);
      const was = s.key.mode;
      s.key = others[draw32() % others.length]; freeMode(s, s.key.mode); usualKeys(s, was);
  }) });
  let tonicMode = '';
  syncs.push((n) => {
    if (tonicMode !== n.key.mode) { tonicMode = n.key.mode; tonic.replaceChildren(...TONICS[n.key.mode].map((t) => el('option', { value: t, text: tonicText(t) }))); }
    tonic.value = n.key.tonic; setRadio(mode, n.key.mode);
    const home = keyFromSettings(n.key);
    circle.set(n.key, n.modulation.enabled ? n.modulation.targets.map((t) => relatedKey(home, t)) : [], keyOfSettings(n).church);
  });

  // Modulation
  const modOn = check('mod-enabled', 'Visit related keys', (v) => change((s) => { s.modulation.enabled = v; }));
  const targets = el('div', { class: 'chips', id: 'mod-targets', role: 'group', 'aria-label': 'Related keys to visit' });
  const near = el('button', { type: 'button', class: 'quiet', id: 'mod-near', text: 'Nearest keys only', onclick: () => change((s) => { s.modulation.enabled = true; s.modulation.targets = s.key.mode === 'major' ? ['V', 'vi', 'IV'] : ['III', 'v', 'iv']; }) });
  const waysOf = (s) => (Array.isArray(s.modulation.means) ? s.modulation.means : s.modulation.means === undefined ? ['pivot'] : []);
  const ways = el('div', { class: 'way-list', id: 'mod-means', role: 'group', 'aria-label': 'Ways of changing the key' }, MEANS.map((x) => el('label', { class: 'way', id: `way-card-${x.id}` },
    el('input', { type: 'checkbox', id: `mod-means-${x.id}`, onchange: (e) => { const on = e.target.checked; change((s) => { const list = waysOf(s).filter((q) => q !== x.id); s.modulation.means = on ? [...list, x.id] : list.length ? list : 'auto'; }); } }),
    el('span', {}, el('b', { text: x.label }), el('small', { text: x.hint })))));
  const count = select('mod-count', [['auto', 'Automatic'], ...[1, 2, 3, 4, 5].map((n) => [n, String(n)])], (v) => change((s) => { s.modulation.count = v === 'auto' ? v : +v; }));
  syncs.push((n) => {
    const home = keyFromSettings(n.key), focus = document.activeElement?.id;
    for (const x of MEANS) {
      const box = ways.querySelector(`#mod-means-${x.id}`);
      box.checked = waysOf(raw()).includes(x.id); box.disabled = !n.modulation.enabled || !x.reach[n.key.mode].length; box.parentElement.hidden = !x.languages.includes(n.language);
    }
    targets.replaceChildren(...relationsFor(n.language, n.key.mode).filter((r) => writable(home, r)).map((r) => el('label', { class: 'chip' },
      el('input', { type: 'checkbox', id: `mod-targets-${r}`, checked: n.modulation.targets.includes(r), disabled: !n.modulation.enabled,
        onchange: (e) => { const on = e.target.checked; change((s) => { const list = norm().modulation.targets; s.modulation.targets = on ? [...list, r] : list.filter((x) => x !== r); }); } }),
      el('span', {}, el('b', { text: relationLabel(r) }), ` ${keyText(r in FAR_RELATIONS[home.mode] ? simplerKey(relatedKey(home, r)) : relatedKey(home, r))}`))));
    if (focus?.startsWith('mod-targets-')) document.getElementById(focus)?.focus();
    modOn.firstChild.checked = n.modulation.enabled; near.disabled = false;
    const max = formFor(frameBarsOf(n)).foreignKeys[1];
    count.value = n.modulation.count; count.disabled = !n.modulation.enabled;
    for (const o of count.options) o.disabled = o.value !== 'auto' && +o.value > max;
  });

  // Harmonic language: decides which blocks, styles and last cadences are on offer
  const own = {}; // what was chosen in each language, so that a look at another one loses nothing
  const language = el('div', { class: 'styles', role: 'radiogroup', 'aria-label': 'Harmonic language', id: 'language' }, Object.entries(LANGUAGES).map(([id, x]) => el('label', { class: 'style' },
    el('input', { type: 'radio', name: 'language', value: id, id: `language-${id}`, onchange: () => change((s) => {
      const from = s.language ?? 'baroque';
      idea = null; delete s.idea; own[from] = structuredClone({ genre: s.genre, form: s.form, motet: s.motet, tempo: s.tempo, bars: s.bars, modulation: s.modulation, mode: s.key.mode, blocks: s.blocks, style: s.style, closing: s.closing, metre: s.metre, voices: s.texture.voices });
      const st = STYLES[stylesOf(id)[0]], back = own[id] ?? { blocks: x.defaultBlocks.map((b) => ({ id: b, weight: 2 })), style: stylesOf(id)[0], closing: 'auto', metre: st.metres[0], voices: st.voices };
      s.modulation = back.modulation && back.mode === s.key.mode ? structuredClone(back.modulation) : { ...s.modulation, targets: [...x.targets[s.key.mode]], means: 'auto' };
      for (const k of ['genre', 'form', 'motet', 'tempo', 'bars']) if (back[k] !== undefined) s[k] = structuredClone(back[k]); else if (k === 'genre') delete s.genre; else if (k === 'form' && s.form && FORM_BY_ID[s.form.id] && !FORM_BY_ID[s.form.id].languages.includes(id)) s.form = { ...s.form, id: 'auto' }; else if (k === 'tempo') s.tempo = 'auto';
      s.language = id; s.blocks = structuredClone(back.blocks); s.style = back.style; s.closing = back.closing;
      if (!touched.has('metre')) s.metre = back.metre;
      if (!touched.has('voices')) s.texture.voices = back.voices;
      note = `${x.label}: building blocks and style of this language are set.`;
    }) }), el('span', {}, el('b', { text: x.label }), el('small', { text: `${x.period}. ${x.hint}` })))));
  let shownLanguage = '';
  syncs.push((n) => {
    setRadio(language, n.language);
    if (shownLanguage === n.language) return;
    shownLanguage = n.language;
    for (const g of groups) g.root.hidden = !g.list.some((b) => inLanguage(b.id, n.language));
    for (const c of cards.values()) c.root.hidden = !inLanguage(c.b.id, n.language);
    for (const l of style.children) l.hidden = !stylesOf(n.language).includes(l.firstElementChild.value);
    closing.replaceChildren(...closingOptions(n.language).map(([value, text]) => el('option', { value, text })));
  });

  // Building blocks
  const cards = new Map();
  const card = (b) => {
    const box = el('input', { type: 'checkbox', id: `block-${b.id}`, onchange: (e) => { const on = e.target.checked; change((s) => {
      s.blocks = on ? [...s.blocks, { id: b.id, weight: 2 }] : s.blocks.filter((x) => x.id !== b.id);
    }); } });
    const weight = b.kind === 'pattern' && radios(`weight-${b.id}`, WEIGHTS, (v) => change((s) => { s.blocks = s.blocks.map((x) => (x.id === b.id ? { ...x, weight: +v } : x)); }), { label: `Focus on ${b.label}`, className: 'segments weight' });
    const picture = el('span', { class: 'card-picture' }), state = el('p', { class: 'card-state', id: `state-${b.id}` });
    const root = el('div', { class: 'card' },
      el('label', {}, el('span', { class: 'card-head' }, box, el('span', { class: 'card-name', text: b.label }), el('span', { class: 'card-level', title: `Difficulty ${b.difficulty} of 5`, text: `level ${b.difficulty}` })),
        picture, el('span', { class: 'card-hint', text: b.hint })), state, weight);
    box.setAttribute('aria-describedby', state.id);
    cards.set(b.id, { root, box, weight, picture, state, b, mode: '' });
    return root;
  };
  const tally = el('p', { class: 'tally', id: 'block-count' });
  const groups = GROUPS.map((g) => {
    const list = BLOCKS.filter((b) => b.group === g.id);
    return { list, root: el('section', { class: 'group', 'aria-label': g.label },
      el('header', {}, el('h3', { text: g.label }),
        el('button', { type: 'button', class: 'quiet', id: `blocks-all-${g.id}`, 'aria-label': `Select all in ${g.label}`, text: 'Select all', onclick: () => change((s) => {
          const n = norm();
          s.blocks = [...s.blocks, ...list.filter((b) => inLanguage(b.id, n.language) && !s.blocks.some((x) => x.id === b.id) && reachable(b, n)).map((b) => ({ id: b.id, weight: 2 }))];
        }) })),
      el('div', { class: 'cards' }, list.map(card))) };
  });
  const reachable = (b, n) => b.modes.includes(n.key.mode) || n.modulation.enabled;
  syncs.push((n, issues, s) => {
    const pool = issues.some((i) => i.id === 'blocks_drawn');
    for (const c of cards.values()) {
      const mine = !isSonata(n) && s.blocks.find((x) => x.id === c.b.id), used = n.blocks.some((x) => x.id === c.b.id), ok = reachable(c.b, n);
      if (c.mode !== n.key.mode) { c.mode = n.key.mode; c.picture.replaceChildren(blockPicture(c.b, n.key.mode)); }
      c.box.checked = !!mine; c.box.disabled = !ok && !mine;
      c.root.classList.toggle('on', !!mine); c.root.classList.toggle('out', !!mine && !used && !pool && !isMotet(n)); c.root.classList.toggle('off', !ok);
      if (c.weight) setRadio(c.weight, mine?.weight ?? 2);
      c.state.textContent = !ok ? `Exists only in ${c.b.modes[0]}. Choose a ${c.b.modes[0]} key or allow related keys.`
        : pool ? '' : mine && !used ? isMotet(n) ? '' : 'Left out: the exercise is too short.'
          : mine && !c.b.modes.includes(n.key.mode) ? `Will appear in a related ${c.b.modes[0]} key.` : '';
    }
    const max = formFor(frameBarsOf(n)).maxBlocks, chosen = s.blocks.filter((x) => BLOCK_BY_ID[x.id]?.kind === 'pattern').length;
    tally.textContent = isSonata(n) ? 'None: this piece is composed as a whole' : isMotet(n) ? 'Not used in a motet' : pool ? `${chosen} to draw from` : `${chosen} of at most ${max} for ${n.bars} bars of ${n.metre}`;
  });

  // Style
  const style = el('div', { class: 'styles', role: 'radiogroup', 'aria-label': 'Style', id: 'style' }, Object.entries(STYLES).map(([id, x]) => el('label', { class: 'style' },
    el('input', { type: 'radio', name: 'style', value: id, id: `style-${id}`, onchange: () => change((s) => {
      s.style = id;
      const told = [];
      if (!touched.has('metre') && s.metre !== x.metres[0]) { s.metre = x.metres[0]; told.push(`metre ${s.metre}`); }
      if (!touched.has('voices') && s.texture.voices !== x.voices) { s.texture.voices = x.voices; told.push(`${x.voices} voices`); }
      if (told.length) note = `Set to suit "${x.label}": ${listText(told)}. You can change this.`;
    }) }), el('span', {}, el('b', { text: x.label }), el('small', { text: STYLE_NOTE[id] ?? '' })))));
  const difficulty = el('input', { type: 'range', id: 'difficulty', min: 1, max: 5, step: 1, oninput: (e) => { const v = +e.target.value; change((s) => { s.difficulty = v; }); } });
  const level = el('output', { for: 'difficulty' });
  syncs.push((n) => { setRadio(style, n.style); difficulty.value = n.difficulty; level.textContent = `${n.difficulty}, ${LEVEL[n.difficulty].toLowerCase()}`; difficulty.setAttribute('aria-valuetext', level.textContent); });

  // Length, metre, tempo
  const bars = radios('bars', LENGTHS.map((n) => [n, String(n)]), (v) => change((s) => { s.bars = +v; }), { label: 'Bars' });
  const metre = select('metre', Object.keys(METRES).map((m) => [m, m]), (v) => { touched.add('metre'); change((s) => { s.metre = v; }); });
  const tempoAuto = check('tempo-auto', 'As the style suggests', (v) => change((s) => { s.tempo = v ? 'auto' : autoTempo(norm()); }));
  const tempo = el('input', { type: 'number', id: 'tempo', min: 30, max: 200, inputmode: 'numeric', onchange: (e) => { const v = e.target.value.trim() === '' ? 'empty' : Number(e.target.value); change((s) => { s.tempo = v; }); } });
  const pace = select('pace', [['auto', 'Automatic'], ['flowing', 'Flowing'], ['broad', 'Broad']], (v) => change((s) => { s.pace = v; }));
  const closing = select('closing', closingOptions('baroque'), (v) => change((s) => { s.closing = v; }));
  syncs.push((n) => {
    setRadio(bars, n.bars);
    metre.value = n.metre; pace.value = n.pace; closing.value = n.closing;
    const auto = n.tempo === 'auto';
    tempoAuto.firstChild.checked = auto; tempo.disabled = auto; tempo.value = auto ? autoTempo(n) : n.tempo;
  });

  // Hands
  const voices = radios('voices', [[2, 'Two'], [3, 'Three'], [4, 'Four']], (v) => { touched.add('voices'); change((s) => { s.texture.voices = +v; }); }, { label: 'Voices' });
  const position = select('position', [['auto', 'Any'], [1, 'Octave on top'], [2, 'Third on top'], [3, 'Fifth on top']], (v) => change((s) => { s.texture.position = v === 'auto' ? v : +v; }));
  const span = select('hand-span', Object.keys(HAND_SPANS).map((h) => [h, h[0].toUpperCase() + h.slice(1)]), (v) => change((s) => { s.texture.handSpan = v; }));
  const dimBass = select('bass-diminution', [['style', 'As the style'], ['none', 'None'], ['light', 'Light'], ['full', 'Full']], (v) => change((s) => { s.bassDiminution = v; }));
  const dimUpper = select('upper-diminution', [['style', 'As the style'], ['none', 'None'], ['light', 'Light'], ['florid', 'Florid']], (v) => change((s) => { s.upperDiminution = v; }));
  syncs.push((n) => { setRadio(voices, n.texture.voices); position.value = n.texture.position; span.value = n.texture.handSpan; dimBass.value = n.bassDiminution; dimUpper.value = n.upperDiminution; });

  // Seed and file
  const seed = el('input', { type: 'number', id: 'seed', min: 0, max: 4294967295, step: 1, onchange: (e) => { const v = e.target.value.trim() === '' ? 'empty' : Number(e.target.value); change((s) => { s.seed = v; }, { keepPreset: true }); } });
  const file = el('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async (e) => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    try { const data = JSON.parse(await f.text()); change((s) => Object.assign(s, completeSettings(data.settings ?? data))); } catch { note = 'This file does not contain settings.'; sync(); }
  } });
  syncs.push((n) => { seed.value = n.seed; });

  // Messages. Each stands beside its control and once more in the bar at the bottom.
  const slots = new Map();
  const slot = (...ids) => { const p = el('p', { class: 'issue' }); for (const id of ids) slots.set(id, p); return p; };
  const field = (label, control, ids, hint) => el('div', { class: 'field' },
    control.matches('select, input') ? el('label', { for: control.id, text: label }) : el('span', { class: 'field-label', text: label }), control, hint && el('small', { text: hint }), slot(...ids));
  const part = (id, title, intro, ...content) => el('section', { class: 'part', 'aria-labelledby': `part-${id}` },
    el('header', {}, el('h3', { id: `part-${id}`, text: title }), intro && el('p', { text: intro })), el('div', { class: 'part-body' }, content));

  const summary = el('p', { class: 'summary', id: 'summary' }), notes = el('div', { class: 'summary-notes', id: 'issues', 'aria-live': 'polite' });
  const compose = el('button', { type: 'button', id: 'generate', class: 'primary', text: 'Compose', title: 'Ctrl+Enter', 'aria-keyshortcuts': 'Control+Enter', onclick: () => onCompose(false) });
  const fresh = el('button', { type: 'button', id: 'new-exercise', text: 'Compose with a new seed', onclick: () => onCompose(true) });
  tuneField = el('div', { class: 'field', id: 'motet-tune-field' }, el('label', { for: 'motet-tune', text: 'Tune' }), tune, tuneHint, slot('motet-tune'));
  motetBox = el('div', { class: 'stack', id: 'motet-choice', hidden: true }, el('div', { class: 'row' },
    el('div', { class: 'field' }, el('label', { for: 'church-mode', text: 'Church mode' }), churchMode, modeHint, slot('church-mode')),
    el('div', { class: 'field' }, el('label', { for: 'manner', text: 'Manner' }), manner, mannerHint, slot('manner')), tuneField),
  el('p', { class: 'help', id: 'motet-unused', text: 'A motet has no building blocks and stays in one mode: related keys, blocks, style, difficulty, pace, last cadence, hands and ornaments have no effect on it.' }));
  const sonataBox = el('p', { class: 'help', id: 'sonata-note', hidden: true, text: 'A slow sonata movement is composed as a whole and finds its own keys. Choose building blocks, related keys, a style or another metre, and you get a piece made of those instead.' });
  syncs.push((n) => { sonataBox.hidden = !isSonata(n); });
  const toMotet = el('button', { type: 'button', class: 'quiet', id: 'form-motet', text: 'Church mode, manner and tune of the motet', onclick: () => page.go('genre') });
  syncs.push((n) => { toMotet.hidden = !isMotet(n); });
  const playing = viewControls.find((x) => x.querySelector('#view-figuration')); // how it is played belongs to the ornaments, the rest to what is shown
  const page = sectionedPage([
    { id: 'start', title: 'Starting point', parts: [
      part('language', 'Harmonic language', 'Each language has its own clichés to train, its own styles and its own rules for the check.', language, slot('language')),
      part('genre', 'Dance or kind of piece', 'The quick way: one choice fills in everything below, in the usual manner of that piece.', genre, genreHint, slot('genre'), sonataBox, motetBox),
      part('ideas', 'Let the program choose', 'Combinations of blocks that work well together. One draw fills in the whole page, from the period to the last cadence.', periods, kinds,
        el('div', { class: 'row end' }, draw, field('Or choose one yourself', preset, ['preset']), el('button', { type: 'button', class: 'quiet', id: 'ideas-book', text: 'See all of them in the Library', onclick: () => onBook('combi') })), about)] },
    { id: 'piece', title: 'The piece', parts: [
      part('key', 'Key and modulation', 'Major keys outside, their relative minors inside. A dot marks the keys the exercise may visit.',
        el('div', { class: 'key-grid' }, circle.root, el('div', { class: 'stack' },
          el('div', { class: 'row' }, field('Tonic', tonic, ['tonic']), field('Mode', mode, ['mode'])), randomKey, el('hr'),
          modOn, targets, slot('mod-targets', 'mod-enabled'), el('div', { class: 'row end' }, field('How many of them', count, ['mod-count']), near)))),
      part('time', 'Length and metre', null, field('Bars', bars, ['bars']),
        el('div', { class: 'row' }, field('Metre', metre, ['metre']), field('Pace of the harmony', pace, ['pace']), field('Last cadence', closing, ['closing'])),
        el('div', { class: 'row end' }, field('Beats per minute', tempo, ['tempo']), tempoAuto)),
      part('form', 'Form', 'Which parts there are, where they close and what comes back. Equal letters are the same music.', form, slot('form'), el('div', {}, toMotet),
        el('div', { class: 'row' }, field('Your own form', scheme, ['form-scheme']), field('What comes back', returns, ['form-returns'])))] },
    { id: 'drill', title: 'What is drilled', parts: [
      part('blocks', 'Building blocks', 'What this exercise drills. The pictures show the bass with its degrees, and above it the figures; for a schema, the top voice in discs. Choose more than fit, and every exercise draws a few that go well together.',
        el('div', { class: 'row between' }, tally, el('span', { class: 'row' }, el('button', { type: 'button', class: 'quiet', id: 'blocks-all', text: 'Select all', onclick: () => change((s) => { const n = norm(); s.blocks = BLOCKS.filter((b) => inLanguage(b.id, n.language) && reachable(b, n)).map((b) => s.blocks.find((x) => x.id === b.id) ?? { id: b.id, weight: 2 }); }) }), el('button', { type: 'button', class: 'quiet', id: 'blocks-none', text: 'Clear all', onclick: () => change((s) => { s.blocks = []; }) }))), slot('blocks'), groups.map((g) => g.root)),
      part('ways', 'Ways of changing the key', 'Tick what you want to drill. With nothing ticked, the exercise takes what is usual in this language, up to your difficulty. Keys that only harder ways reach then wait for a higher one.', ways, slot('mod-means'))] },
    { id: 'playing', title: 'Style and playing', parts: [
      part('style', 'Style and difficulty', 'Styles are bundles of musical features, not claims about a period.', style, slot('style'),
        field('Difficulty', el('div', { class: 'slider' }, difficulty, level), ['difficulty'], 'Governs the joins between your blocks, the number of keys and how rich the dissonances are.')),
      part('hands', 'Voices and hands', 'Bass in the left hand, the realisation in the right.', field('Voices', voices, ['voices']),
        el('div', { class: 'row' }, field('First position', position, ['position']), field('Widest reach', span, ['hand-span']))),
      part('ornaments', 'Figurations and ornaments', null, playing, el('div', { class: 'row' }, field('Divided bass', dimBass, ['bass-diminution']), field('Ornamented top', dimUpper, ['upper-diminution'])))] },
    { id: 'sharing', title: 'Display and sharing', parts: [
      part('shown', 'What is shown and heard', 'You can change this while practising. "Top voice" gives the melody of the realisation as a hint; the inner voices are yours.', viewControls.filter((x) => x !== playing)),
      part('seed', 'Seed and sharing', 'The same settings and seed always give the same exercise.',
        el('div', { class: 'row end' }, field('Seed', seed, ['seed']), el('button', { type: 'button', id: 'new-seed', text: 'New seed', onclick: () => change((s) => { s.seed = draw32(); }, { keepPreset: true }) }),
          el('button', { type: 'button', id: 'settings-export', text: 'Save settings to a file', onclick: () => download('partimento-settings.json', JSON.stringify(raw(), null, 2), 'application/json') }),
          el('button', { type: 'button', id: 'settings-import', text: 'Open a settings file', onclick: () => file.click() }), file))] },
  ]), root = page.root, status = () => page.status(statusOf(norm(), raw(), state.view, idea));
  const bar = el('div', { class: 'compose-bar', role: 'region', 'aria-label': 'Your exercise' }, el('div', { class: 'compose-text' }, summary, notes), el('div', { class: 'compose-buttons' }, fresh, compose));

  /** Rather have all of the chosen blocks in one piece? Where a length has room for them, one press sets it. */
  function remedy(issue, s) {
    if (issue.id !== 'blocks_drawn') return null;
    const n = s.blocks.filter((x) => BLOCK_BY_ID[x.id]?.kind === 'pattern').length;
    const enough = LENGTHS.find((b) => b / METRES[norm().metre].barsPerFrame <= 32 && formFor(b / METRES[norm().metre].barsPerFrame).maxBlocks >= n);
    return enough && el('button', { type: 'button', class: 'quiet', text: `Use ${enough} bars for all of them`, onclick: () => change((x) => { x.bars = enough; }) });
  }
  function sync() {
    const s = raw(), { settings: n, issues } = normaliseSettings(s);
    for (const f of syncs) f(n, issues, s);
    const bySlot = new Map([...new Set(slots.values())].map((p) => [p, []]));
    for (const i of issues) { const p = slots.get(i.control); if (p) bySlot.get(p).push(i); }
    for (const [p, list] of bySlot) p.replaceChildren(...list.flatMap((i) => [`${i.message}. `, remedy(i, s)]).filter(Boolean));
    const home = keyFromSettings(n.key), names = n.blocks.map((b) => blockName(BLOCK_BY_ID[b.id]));
    status(); page.warn(issues, (control) => slots.get(control));
    summary.replaceChildren(el('b', { text: `${n.bars} bars of ${n.metre} in ${keyText(keyOfSettings(n))}` }), `, ${n.genre ? `${GENRE_BY_ID[n.genre].label.toLowerCase()}, ` : ''}${n.form && !isMotet(n) && !isSonata(n) && !['auto', 'free'].includes(n.form.id) ? `${(FORM_BY_ID[n.form.id]?.label ?? schemeOf(n.form)).replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase())}, ` : ''}${n.language === 'baroque' ? '' : `${LANGUAGES[n.language].label}, `}${isMotet(n) ? `in the manner of ${mannerName(n.motet.manner)}` : isSonata(n) ? '' : `${STYLES[n.style].label.toLowerCase()}, `}`,
      isSonata(n) ? 'a theme, its answer, a climax and the theme again' : isMotet(n) ? '' : n.modulation.enabled ? `may visit ${n.modulation.targets.map((t) => keyText(t in FAR_RELATIONS[home.mode] ? simplerKey(relatedKey(home, t)) : relatedKey(home, t))).join(', ')}` : 'without modulation', n.modulation.enabled && Array.isArray(n.modulation.means) ? ` by ${issues.some((i) => i.id === 'means_drawn') ? 'ways drawn from your choice' : listText(n.modulation.means.map((id) => MEANS_BY_ID[id].label.toLowerCase()))}` : '',
      isMotet(n) || isSonata(n) ? '.' : issues.some((i) => i.id === 'blocks_drawn') ? `. Draws a few of your ${s.blocks.filter((x) => BLOCK_BY_ID[x.id]?.kind === 'pattern').length} blocks that go well together.` : `. Drills ${listText(names)}.`);
    const important = issues.filter((i) => i.severity !== 'info').map((i) => `${i.message}.`);
    const text = [note, ...important].filter(Boolean).join(' ');
    if (notes.said !== text || !notes.textContent) { notes.textContent = text; notes.said = text; } // compared with what was written: the page may show it in another language
  }
  return {
    root, bar, sync, status, composed: page.composed,
    resetTouched() { touched.clear(); preset.value = 'custom'; idea = null; },
    /** The settings came from this combination: say so, with its hint for the next step. */
    from(id) { idea = id; filled = true; page.open('ideas'); if (!offered().some((c) => c.id === id)) period = category = ''; },
    busy(on, text) { compose.disabled = fresh.disabled = on; compose.textContent = on ? 'Composing' : 'Compose'; if (text !== undefined) { notes.textContent = text; notes.said = text; } },
  };
}
