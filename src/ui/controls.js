// The settings page. Keeps the user's raw choices; `normaliseSettings` says what the engine will really use and why.
import { METRES, LENGTHS, TONICS, STYLES, HAND_SPANS, PRESETS, DEFAULT_SETTINGS, formFor, stylesOf } from '../shared/constants.js';
import { GROUPS, BLOCKS, BLOCK_BY_ID, inLanguage } from '../shared/catalogue.js';
import { FORMS, FORM_BY_ID, RETURNS, lengthsOf, planOf, schemeOf } from '../shared/forms.js';
import { GENRES, GENRE_BY_ID, genreSettings } from '../shared/genres.js';
import { FIGURATION_BY_ID } from '../figuration/index.js';
import { formPicture } from './form-picture.js';
import { LANGUAGES } from '../shared/languages.js';
import { MEANS, MEANS_BY_ID, relationLabel, relationsFor, writable } from '../shared/modulations.js';
import { normaliseSettings, frameBarsOf } from '../shared/settings.js';
import { el, select, radios, setRadio, check, download } from './dom.js';
import { circlePicker } from './circle.js';
import { blockPicture } from './block-picture.js';
import { allKeys, blockName, keyFromSettings, keyText, listText, relatedKey, tonicText } from './text.js';
import { completeSettings } from './storage.js';

const STYLE_NOTE = {
  strict: 'Even motion, scales and plain cadences',
  galant: 'Fixed schemata, three voices, an ornamented top line',
  learned: 'Imitative entry and chains of suspensions',
  siciliana: 'Dotted compound metre, Phrygian cadences',
  toccata: 'Pedal points, a running bass, broken chords',
  chorale: 'Slow chords, many suspensions, no division',
  ren_motet: 'Broad, four voices, clausulae and suspensions',
  ren_dance: 'Folia or passamezzo as a frame, an ornamented top line',
  rom_song: 'Common-tone chords, falling thirds in the cadence',
  rom_nocturne: 'Slow compound metre, omnibus, mediants, German sixth',
  imp_prelude: 'Whole chords gliding, whole-tone colour',
  imp_barcarolle: 'Compound metre, held bass, added sixths',
};
const closingLabel = (id) => (id.startsWith('cad_') ? `${BLOCK_BY_ID[id].label} cadence` : id === 'sch_cudworth' ? 'Cudworth cadence' : BLOCK_BY_ID[id].label);
const closingOptions = (language) => [['auto', 'Automatic'], ...LANGUAGES[language].closings.map((id) => [id, closingLabel(id)])];
const LEVEL = ['', 'First steps', 'Easy', 'Moderate', 'Demanding', 'Hard'];
const WEIGHTS = [[1, 'little'], [2, 'normal'], [3, 'much']];
const draw32 = () => crypto.getRandomValues(new Uint32Array(1))[0];

/** @param {{state: {settings: object, view: object}, onChange: () => void, onCompose: (fresh: boolean) => void, onFigure: (kind: string) => void, viewControls: HTMLElement[]}} o */
export function settingsPage({ state, onChange, onCompose, onFigure, viewControls }) {
  const syncs = [];            // functions run after every change with (normalised, issues, raw)
  const touched = new Set();   // metre and voices follow the style until the user sets them
  let forced = null;           // mode before a preset changed it
  let note = '';               // explains a change that followed from another choice
  const raw = () => state.settings;
  const change = (fn, { keepPreset = false } = {}) => { note = ''; fn(raw()); if (!keepPreset) preset.value = 'custom'; onChange(); };
  const norm = () => normaliseSettings(raw()).settings;

  // Presets
  const preset = select('preset', [['custom', `Your own choice (or one of ${PRESETS.length} presets)`], ...PRESETS.map((p) => [p.id, p.label])], (id) => {
    const p = PRESETS.find((x) => x.id === id);
    if (!p) return;
    change((s) => {
      const { key, seed, tempo } = s;
      Object.assign(s, structuredClone(DEFAULT_SETTINGS), structuredClone(p.set), { key: { ...key }, seed, tempo, form: { id: 'auto', returns: 'same' } });
      delete s.genre;
      s.texture = { ...DEFAULT_SETTINGS.texture, ...p.set.texture };
      const was = s.key.mode, back = forced?.preset === s.key.mode ? forced.own : null;
      forced = null;
      s.modulation.means = p.set.modulation?.means ?? 'auto';
      if (p.mode && p.mode !== was) { setMode(s, p.mode); forced = { preset: p.mode, own: was }; note = `"${p.label}" needs a ${p.mode} key: the key is now ${keyText(keyFromSettings(s.key))}.`; }
      else if (!p.mode && back) { setMode(s, back); note = `The key is ${keyText(keyFromSettings(s.key))} again.`; }
    }, { keepPreset: true });
    touched.clear();
  });

  // Dance or kind of piece: one coarse choice that fills in all the finer ones below
  const genre = el('div', { class: 'chips', id: 'genre', role: 'radiogroup', 'aria-label': 'Dance or kind of piece' }, [{ id: 'none', label: 'No particular one' }, ...GENRES].map((x) => el('label', { class: 'chip', title: x.hint },
    el('input', { type: 'radio', name: 'genre', value: x.id, id: `genre-${x.id}`, onchange: () => {
      if (x.id === 'none') { change((s) => { delete s.genre; }); return onFigure('none'); }
      change((s) => {
        const was = s.key.mode;
        if (x.mode) setMode(s, x.mode);
        Object.assign(s, genreSettings(x.id, { key: s.key, seed: s.seed }));
        note = `${x.label}: metre, tempo, form, style and building blocks are set${s.key.mode !== was ? `, and the key is now ${keyText(keyFromSettings(s.key))}` : ''}. You can change all of them.`;
      });
      forced = null; touched.clear();
      return onFigure(x.figuration ?? 'none');
    } }), el('span', { text: x.label }))));
  const genreHint = el('p', { class: 'help', id: 'genre-hint' });
  syncs.push((n) => {
    for (const l of genre.children) { const id = l.firstElementChild.value; l.hidden = id !== 'none' && GENRE_BY_ID[id].language !== n.language; }
    setRadio(genre, n.genre ?? 'none');
    const x = GENRE_BY_ID[n.genre];
    genreHint.textContent = x ? `${x.hint}.${x.figuration ? ` Played as: ${FIGURATION_BY_ID[x.figuration].label.toLowerCase()}.` : ''}` : 'A choice here sets metre, tempo, form, style, building blocks and the way of playing. Refine them below.';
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
  syncs.push((n) => {
    const id = n.form?.id ?? 'free', F = frameBarsOf(n);
    setRadio(form, id); setRadio(returns, n.form?.returns ?? 'same');
    for (const i of returns.querySelectorAll('input')) i.disabled = ['free', 'ground'].includes(id);
    for (const l of form.children) { const f = FORM_BY_ID[l.firstElementChild.value]; l.hidden = Boolean(f) && !f.languages.includes(n.language) && f.id !== id; }
    for (const [k, place] of pictures) {
      const own = k === 'custom' ? { id: k, scheme: n.form?.scheme ?? 'ABACA' } : { id: k }, fit = ['auto', 'free'].includes(k) ? null : planOf(own, F) ?? planOf(own, (lengthsOf(own, n.metre).at(-1) ?? 0) / METRES[n.metre].barsPerFrame);
      const text = JSON.stringify(fit); if (place.dataset.plan !== text) { place.dataset.plan = text; place.replaceChildren(...(fit ? [formPicture(fit)] : [])); }
    }
    scheme.value = n.form?.scheme ?? 'ABACA'; scheme.disabled = id !== 'custom';
    const fits = ['auto', 'free'].includes(id) ? null : lengthsOf(n.form, n.metre);
    for (const i of bars.querySelectorAll('input')) { i.disabled = (n.metre === '6/8' && i.value === '8') || Boolean(fits && !fits.includes(+i.value)); i.parentElement.title = fits && i.disabled ? 'This form needs another length' : ''; }
    if (fits && !FORM_BY_ID[id]?.still) count.disabled = true; // the form decides
  });

  // Key
  function setMode(s, mode) {
    if (s.key.mode === mode) return;
    const before = keyText(keyFromSettings({ tonic: s.key.tonic, mode }));
    s.key = { ...normaliseSettings({ key: { tonic: s.key.tonic, mode } }).settings.key };
    if (keyText(keyFromSettings(s.key)) !== before) note = `${before} is written as ${keyText(keyFromSettings(s.key))}.`;
  }
  const circle = circlePicker((tonic, mode) => { forced = null; change((s) => { s.key = { tonic, mode }; }); });
  const tonic = select('tonic', [], (v) => change((s) => { s.key.tonic = v; }));
  const mode = radios('mode', [['major', 'Major'], ['minor', 'Minor']], (v) => { forced = null; change((s) => setMode(s, v)); }, { label: 'Mode' });
  const randomKey = el('button', { type: 'button', id: 'random-key', text: 'Draw a random key', onclick: () => change((s) => {
    const others = allKeys().filter((k) => k.tonic !== s.key.tonic || k.mode !== s.key.mode);
    s.key = others[draw32() % others.length];
  }) });
  let tonicMode = '';
  syncs.push((n) => {
    if (tonicMode !== n.key.mode) { tonicMode = n.key.mode; tonic.replaceChildren(...TONICS[n.key.mode].map((t) => el('option', { value: t, text: tonicText(t) }))); }
    tonic.value = n.key.tonic; setRadio(mode, n.key.mode);
    const home = keyFromSettings(n.key);
    circle.set(n.key, n.modulation.enabled ? n.modulation.targets.map((t) => relatedKey(home, t)) : []);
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
      el('span', {}, el('b', { text: relationLabel(r) }), ` ${keyText(relatedKey(home, r))}`))));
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
      own[from] = structuredClone({ genre: s.genre, form: s.form, tempo: s.tempo, bars: s.bars, modulation: s.modulation, mode: s.key.mode, blocks: s.blocks, style: s.style, closing: s.closing, metre: s.metre, voices: s.texture.voices });
      const st = STYLES[stylesOf(id)[0]], back = own[id] ?? { blocks: x.defaultBlocks.map((b) => ({ id: b, weight: 2 })), style: stylesOf(id)[0], closing: 'auto', metre: st.metres[0], voices: st.voices };
      s.modulation = back.modulation && back.mode === s.key.mode ? structuredClone(back.modulation) : { ...s.modulation, targets: [...x.targets[s.key.mode]], means: 'auto' };
      for (const k of ['genre', 'form', 'tempo', 'bars']) if (back[k] !== undefined) s[k] = structuredClone(back[k]); else if (k === 'genre') delete s.genre; else if (k === 'form' && s.form && FORM_BY_ID[s.form.id] && !FORM_BY_ID[s.form.id].languages.includes(id)) s.form = { ...s.form, id: 'auto' }; else if (k === 'tempo') s.tempo = 'auto';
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
    for (const c of cards.values()) {
      const mine = s.blocks.find((x) => x.id === c.b.id), used = n.blocks.some((x) => x.id === c.b.id), ok = reachable(c.b, n);
      if (c.mode !== n.key.mode) { c.mode = n.key.mode; c.picture.replaceChildren(blockPicture(c.b, n.key.mode)); }
      c.box.checked = !!mine; c.box.disabled = !ok && !mine;
      c.root.classList.toggle('on', !!mine); c.root.classList.toggle('out', !!mine && !used); c.root.classList.toggle('off', !ok);
      if (c.weight) setRadio(c.weight, mine?.weight ?? 2);
      c.state.textContent = !ok ? `Exists only in ${c.b.modes[0]}. Choose a ${c.b.modes[0]} key or allow related keys.`
        : mine && !used ? 'Left out: the exercise is too short.'
          : mine && !c.b.modes.includes(n.key.mode) ? `Will appear in a related ${c.b.modes[0]} key.` : '';
    }
    const max = formFor(frameBarsOf(n)).maxBlocks, chosen = s.blocks.filter((x) => BLOCK_BY_ID[x.id]?.kind === 'pattern').length;
    tally.textContent = `${chosen} of at most ${max} for ${n.bars} bars of ${n.metre}`;
    tally.classList.toggle('over', chosen > max);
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
  const tempoAuto = check('tempo-auto', 'As the style suggests', (v) => change((s) => { s.tempo = v ? 'auto' : STYLES[s.style].tempo[s.metre] ?? 72; }));
  const tempo = el('input', { type: 'number', id: 'tempo', min: 30, max: 200, inputmode: 'numeric', onchange: (e) => { const v = e.target.value.trim() === '' ? 'empty' : Number(e.target.value); change((s) => { s.tempo = v; }); } });
  const pace = select('pace', [['auto', 'Automatic'], ['flowing', 'Flowing'], ['broad', 'Broad']], (v) => change((s) => { s.pace = v; }));
  const closing = select('closing', closingOptions('baroque'), (v) => change((s) => { s.closing = v; }));
  syncs.push((n) => {
    setRadio(bars, n.bars);
    metre.value = n.metre; pace.value = n.pace; closing.value = n.closing;
    const auto = n.tempo === 'auto';
    tempoAuto.firstChild.checked = auto; tempo.disabled = auto; tempo.value = auto ? STYLES[n.style].tempo[n.metre] ?? 72 : n.tempo;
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
    el('header', {}, el('h2', { id: `part-${id}`, text: title }), intro && el('p', { text: intro })), el('div', { class: 'part-body' }, content));

  const summary = el('p', { class: 'summary', id: 'summary' }), notes = el('div', { class: 'summary-notes', id: 'issues', 'aria-live': 'polite' });
  const compose = el('button', { type: 'button', id: 'generate', class: 'primary', text: 'Compose', title: 'Ctrl+Enter', 'aria-keyshortcuts': 'Control+Enter', onclick: () => onCompose(false) });
  const fresh = el('button', { type: 'button', id: 'new-exercise', text: 'Compose with a new seed', onclick: () => onCompose(true) });
  const root = el('main', { class: 'settings', id: 'settings-page' },
    part('language', 'Harmonic language', 'Each language has its own clichés to train, its own styles and its own rules for the check.', language, slot('language')),
    part('genre', 'Dance or kind of piece', 'The quick way: one choice fills in everything below, in the usual manner of that piece.', genre, genreHint, slot('genre'), field('Or start from a preset for one kind of pattern', preset, ['preset'])),
    part('form', 'Form', 'Which parts there are, where they close and what comes back. Equal letters are the same music.', form, slot('form'),
      el('div', { class: 'row' }, field('Your own form', scheme, ['form-scheme']), field('What comes back', returns, ['form-returns']))),
    part('key', 'Key and modulation', 'Major keys outside, their relative minors inside. A dot marks the keys the exercise may visit.',
      el('div', { class: 'key-grid' }, circle.root, el('div', { class: 'stack' },
        el('div', { class: 'row' }, field('Tonic', tonic, ['tonic']), field('Mode', mode, ['mode'])), randomKey, el('hr'),
        modOn, targets, slot('mod-targets', 'mod-enabled', 'mod-means'), el('div', { class: 'row end' }, field('How many of them', count, ['mod-count']), near))),
      el('div', { class: 'stack' }, el('h3', { text: 'Ways of changing the key' }), el('p', { class: 'help', text: 'Tick what you want to drill. With nothing ticked, the exercise takes what is usual in this language, up to your difficulty. Keys that only harder ways reach then wait for a higher one.' }), ways)),
    part('blocks', 'Building blocks', 'What this exercise drills. The pictures show the bass with its degrees, and above it the figures; for a schema, the top voice in discs.',
      el('div', { class: 'row between' }, tally, el('button', { type: 'button', class: 'quiet', id: 'blocks-none', text: 'Clear all', onclick: () => change((s) => { s.blocks = []; }) })), slot('blocks'), groups.map((g) => g.root)),
    part('style', 'Style and difficulty', 'Styles are bundles of musical features, not claims about a period.', style, slot('style'),
      field('Difficulty', el('div', { class: 'slider' }, difficulty, level), ['difficulty'], 'Governs the joins between your blocks, the number of keys and how rich the dissonances are.')),
    part('time', 'Length and metre', null, field('Bars', bars, ['bars']),
      el('div', { class: 'row' }, field('Metre', metre, ['metre']), field('Pace of the harmony', pace, ['pace']), field('Last cadence', closing, ['closing'])),
      el('div', { class: 'row end' }, field('Beats per minute', tempo, ['tempo']), tempoAuto)),
    part('hands', 'Voices and hands', 'Bass in the left hand, the realisation in the right.', field('Voices', voices, ['voices']),
      el('div', { class: 'row' }, field('First position', position, ['position']), field('Widest reach', span, ['hand-span']), field('Divided bass', dimBass, ['bass-diminution']), field('Ornamented top', dimUpper, ['upper-diminution']))),
    part('shown', 'What is shown', 'You can change this while practising. "Top voice" gives the melody of the realisation as a hint; the inner voices are yours.', viewControls),
    part('seed', 'Seed and sharing', 'The same settings and seed always give the same exercise.',
      el('div', { class: 'row end' }, field('Seed', seed, ['seed']), el('button', { type: 'button', id: 'new-seed', text: 'New seed', onclick: () => change((s) => { s.seed = draw32(); }, { keepPreset: true }) }),
        el('button', { type: 'button', id: 'settings-export', text: 'Save settings to a file', onclick: () => download('partimento-settings.json', JSON.stringify(raw(), null, 2), 'application/json') }),
        el('button', { type: 'button', id: 'settings-import', text: 'Open a settings file', onclick: () => file.click() }), file)));
  const bar = el('div', { class: 'compose-bar', role: 'region', 'aria-label': 'Your exercise' }, el('div', { class: 'compose-text' }, summary, notes), el('div', { class: 'compose-buttons' }, fresh, compose));

  /** A remedy the user can take with one press, where there is an obvious one. */
  function remedy(issue, s) {
    if (issue.id !== 'too_many_blocks') return null;
    const n = s.blocks.filter((x) => BLOCK_BY_ID[x.id]?.kind === 'pattern').length;
    const enough = LENGTHS.find((b) => b / METRES[norm().metre].barsPerFrame <= 32 && formFor(b / METRES[norm().metre].barsPerFrame).maxBlocks >= n);
    return enough && el('button', { type: 'button', class: 'quiet', text: `Use ${enough} bars`, onclick: () => change((x) => { x.bars = enough; }) });
  }
  function sync() {
    const s = raw(), { settings: n, issues } = normaliseSettings(s);
    for (const f of syncs) f(n, issues, s);
    const bySlot = new Map([...new Set(slots.values())].map((p) => [p, []]));
    for (const i of issues) { const p = slots.get(i.control); if (p) bySlot.get(p).push(i); }
    for (const [p, list] of bySlot) p.replaceChildren(...list.flatMap((i) => [`${i.message}. `, remedy(i, s)]).filter(Boolean));
    const home = keyFromSettings(n.key), names = n.blocks.map((b) => blockName(BLOCK_BY_ID[b.id]));
    summary.replaceChildren(el('b', { text: `${n.bars} bars of ${n.metre} in ${keyText(home)}` }), `, ${n.genre ? `${GENRE_BY_ID[n.genre].label.toLowerCase()}, ` : ''}${n.form && !['auto', 'free'].includes(n.form.id) ? `${(FORM_BY_ID[n.form.id]?.label ?? schemeOf(n.form)).replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase())}, ` : ''}${n.language === 'baroque' ? '' : `${LANGUAGES[n.language].label}, `}${STYLES[n.style].label.toLowerCase()}, `,
      n.modulation.enabled ? `may visit ${n.modulation.targets.map((t) => keyText(relatedKey(home, t))).join(', ')}` : 'without modulation', n.modulation.enabled && Array.isArray(n.modulation.means) ? ` by ${listText(n.modulation.means.map((id) => MEANS_BY_ID[id].label.toLowerCase()))}` : '', `. Drills ${listText(names)}.`);
    const important = issues.filter((i) => i.severity !== 'info').map((i) => `${i.message}.`);
    const text = [note, ...important].filter(Boolean).join(' ');
    if (notes.textContent !== text) notes.textContent = text;
  }
  return {
    root, bar, sync,
    resetTouched() { touched.clear(); preset.value = 'custom'; },
    busy(on, text) { compose.disabled = fresh.disabled = on; compose.textContent = on ? 'Composing' : 'Compose'; if (text !== undefined) notes.textContent = text; },
  };
}
