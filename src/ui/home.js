// The first page: what would you like to practise? Every choice leads straight to music or to the page where it is found.
import { FIGURATIONS, FIGURATION_GROUPS } from '../figuration/index.js';
import { BACH } from '../library/bach.js';
import { HYMNS } from '../library/hymns.js';
import { ROMANTIC } from '../library/romantic-melodies.js';
import { PIECES, parsePiece } from '../library/build.js';
import { OCTAVES } from '../library/octaves.js';
import { octaveId, buildOctave } from '../library/octave.js';
import { openById, isPiece } from '../library/index.js';
import { lineOf } from '../library/melody.js';
import { DEFAULT_SETTINGS, STYLES, stylesOf } from '../shared/constants.js';
import { LANGUAGES } from '../shared/languages.js';
import { GENRE_BY_ID, genreFiguration, genreSettings, genresFor } from '../shared/genres.js';
import { COMBINATIONS, combinationsFor, drawCombination } from '../shared/combinations.js';
import { MEANS_BY_ID, meansFor, relationLabel, relationsFor, writable } from '../shared/modulations.js';
import { dia } from '../shared/pitch.js';
import { el, radios, setRadio } from './dom.js';
import { drillChoice } from './figure-menu.js';
import { incipit, incipitOf } from './pieces.js';
import { listSaved } from './saved.js';
import { keyFromSettings, keyOfSettings, keyText } from './text.js';

const EASY = { major: ['C', 'G', 'F', 'D', 'Bb', 'A', 'Eb'], minor: ['A', 'D', 'E', 'G', 'C', 'B'] };
/** What is composed without being asked for: the most convincing piece a language has to offer. Otherwise a surprise. */
const WHOLE = { baroque: 'adagio' };
const draw32 = () => crypto.getRandomValues(new Uint32Array(1))[0], any = (list) => list[draw32() % list.length];
const base = (language) => { const style = stylesOf(language)[0]; return { ...structuredClone(DEFAULT_SETTINGS), language, style, metre: STYLES[style].metres[0], texture: { ...DEFAULT_SETTINGS.texture, voices: 4 } }; };
const blocks = (...ids) => [...new Set(ids)].map((id) => ({ id, weight: 2 }));

/** An exercise around ways of changing the key: two blocks to live in the keys, the rest of the attention goes to the changes. */
export function modulationDrill(language, ids) {
  const L = LANGUAGES[language], ways = ids.map((id) => MEANS_BY_ID[id]);
  const modes = ['major', 'minor'].filter((m) => ways.every((x) => x.reach[m].length)), mode = modes.length ? any(modes) : 'major';
  const reach = (home) => relationsFor(language, mode).filter((r) => writable(home, r) && (!ids.length || ways.some((x) => x.reach[mode].includes(r))));
  const tonic = any(EASY[mode].filter((t) => { const home = keyFromSettings({ tonic: t, mode }); return ways.every((x) => x.reach[mode].some((r) => writable(home, r))); }));
  return { ...base(language), key: { tonic, mode }, bars: ids.length === 1 ? 16 : 24, difficulty: Math.max(2, ...ways.map((x) => x.difficulty)), blocks: blocks(L.defaultBlocks[0], L.closings[0]),
    modulation: { enabled: true, targets: reach(keyFromSettings({ tonic, mode })), count: 'auto', means: ids.length ? ids : 'auto' } };
}

/** @param {{state: object, onCompose: (settings: object, figuration?: object) => void, onPage: (page: string) => void, onBook: (book: string) => void, onContinue: () => void}} o */
export function homePage({ state, onCompose, onTry, onPage, onBook, onContinue, puzzles }) {
  let language = 'baroque', genre = WHOLE.baroque, open = null, last = null; // last = the combination drawn before
  const notes = (list) => list.filter((n) => n.pitch).slice(0, 9).map((n) => [dia(n.pitch), n.dur / 8]);
  const first = PIECES[0], fenaroli = parsePiece(first).notes.filter((n) => n.pitch).slice(0, 9).map((n) => [dia(n.pitch), n.dur / 64]);
  const scale = incipitOf(buildOctave(octaveId('bach', 'major')).exercise), tune = notes(lineOf(HYMNS[0], 'S'));
  const periods = (id) => radios(id, Object.entries(LANGUAGES).map(([k, x]) => [k, x.label]), (v) => { if (language !== v) genre = WHOLE[v] ?? null; language = v; draw(); }, { label: 'Harmonic language' });

  const goOn = el('button', { type: 'button', id: 'home-continue', class: 'home-continue', hidden: true, onclick: onContinue });
  const pick = periods('home-language'), hint = el('p', { class: 'help', id: 'home-language-hint' });
  const kinds = el('div', { class: 'chips', id: 'home-genre', role: 'radiogroup', 'aria-label': 'Dance or kind of piece' });
  const lead = el('section', { class: 'home-lead', 'aria-labelledby': 'home-compose' },
    el('h2', { id: 'home-compose', text: 'A new partimento' }),
    el('p', { text: 'The program writes a bass with figures. You play the rest, then compare.' }), pick, kinds, hint,
    el('div', { class: 'row' }, el('button', { type: 'button', class: 'primary', id: 'home-new', text: 'Compose one for me', onclick: () => (genre ? onCompose(ofGenre(), genreFiguration(genre, state.view.figuration)) : onTry(last = drawCombination({ language, seed: draw32(), not: last }))) }),
      el('button', { type: 'button', id: 'home-settings', text: 'Choose what it drills', onclick: () => onPage('settings') })));
  function ofGenre() {
    const x = GENRE_BY_ID[genre], mode = x.mode ?? any(x.finals ? ['major', 'minor'] : ['major', 'major', 'minor']);
    return genreSettings(genre, { key: { tonic: any((x.finals ?? EASY)[mode]), mode } });
  }
  const tile = (id, title, text, picture, onclick, panel = false) => el('li', {}, el('button', { type: 'button', class: 'home-tile', id: `home-${id}`, onclick, 'aria-expanded': panel ? 'false' : null, 'aria-controls': panel ? 'home-panel' : null },
    el('span', { class: 'home-words' }, el('b', { text: title }), el('span', { text })), picture));
  const toggle = (id) => () => { open = open === id ? null : id; draw(); if (open) panel.scrollIntoView({ block: 'start', behavior: 'smooth' }); };
  const shelf = el('span', {}), puzzleText = el('span', {});
  const tiles = el('ul', { class: 'home-tiles' },
    tile('keys', 'Changes of key', 'Common chords, Fonte and Monte, German sixths, gliding chords: each way by itself', incipit([[24, 1], [25, 1], [26, 2]].map(([d, l]) => [d - 4, l])), toggle('keys'), true),
    tile('octave', 'Rule of the octave', `One scale, ${OCTAVES.length} composers, from Palestrina to Debussy`, incipit(scale), () => onBook('octave')),
    el('li', {}, el('button', { type: 'button', class: 'home-tile', id: 'home-puzzle', onclick: () => onPage('puzzle') }, el('span', { class: 'home-words' }, el('b', { text: 'Schema puzzle' }), puzzleText), incipit([[25, 2], [24, 2], [23, 2], [22, 2]]))),
    tile('melody', 'Harmonise a melody', 'The tune is given. Find the bass and the chords', incipit(tune, true), () => onBook('melody')),
    tile('bach', 'Bach\'s melodies', `${BACH.length} famous tunes. The solution is what Bach wrote`, incipit(notes(lineOf(BACH[0], 'S')), true), () => onBook('bach')),
    tile('romantic', 'Romantic melodies', `${ROMANTIC.length} famous tunes by Chopin, Mendelssohn and Schumann. Find the harmony, then compare it with theirs`, incipit(notes(lineOf(ROMANTIC[0], 'S')), true), () => onBook('romantic')),
    tile('pieces', 'Historical basses', 'Fenaroli\'s partimenti and Handel\'s exercises, 91 pieces', incipit(fenaroli), () => onBook('fenaroli-1')),
    tile('combi', 'Combinations to try', `${COMBINATIONS.length} sets of blocks that work well together, with hints for making your own`, incipit([18, 20, 22, 21, 19, 22, 18].map((d) => [d, 1])), () => onBook('combi')),
    tile('figures', 'Figurations and ornaments', 'Alberti bass, arpeggios, trills and turns over easy chords', incipit([18, 22, 20, 22, 18, 22, 20, 22].map((d) => [d, 1])), toggle('figures'), true),
    el('li', {}, el('button', { type: 'button', class: 'home-tile', id: 'home-shelf', onclick: () => onBook('own') }, el('span', { class: 'home-words' }, el('b', { text: 'My shelf' }), shelf))));
  const panel = el('section', { class: 'home-panel', id: 'home-panel', hidden: true });
  const root = el('main', { class: 'home', id: 'home-page', hidden: true }, el('header', { class: 'title-page' }, el('span', { class: 'initial', 'aria-hidden': 'true' }), el('div', {}, el('h1', { class: 'title', 'aria-label': 'Practica Partimenti' }, el('span', { 'aria-hidden': 'true' }, 'ractica', el('br'), 'Partimenti')), el('p', { text: 'The art of the figured bass, from Palestrina to Debussy' }))),
    el('h2', { class: 'home-question', text: 'What would you like to practise?' }), goOn, lead, tiles, panel,
    el('p', { class: 'help' }, 'New here? The ', el('a', { href: 'https://lest161c.github.io/partimento-trainer/guide/', target: '_blank', rel: 'noopener', text: 'guide with pictures' }), ' (online) explains figures, degrees and every page.'));

  const second = periods('home-keys-language');
  function keysPanel() {
    const ways = meansFor(language), where = (x) => ['major', 'minor'].filter((m) => x.reach[m].length).map((m) => `${m}: ${x.reach[m].filter((r) => relationsFor(language, m).includes(r)).map(relationLabel).join(' ')}`).join('; ');
    return [el('header', {}, el('h2', { text: 'Changes of key' }), el('p', { text: 'Each period has its own ways into another key. Choose one: a short piece leaves the home key and comes back by it, wherever the language allows. Capital numbers are major keys, small ones minor.' })), second,
      el('div', { class: 'row' }, el('button', { type: 'button', class: 'primary', id: 'home-keys-mixed', text: 'A mixture of all', onclick: () => onCompose({ ...modulationDrill(language, []), difficulty: 4 }) })),
      el('ul', { class: 'ways' }, ways.map((x) => el('li', {}, el('button', { type: 'button', id: `way-${x.id}`, onclick: () => onCompose(modulationDrill(language, [x.id])) },
        el('b', { text: x.label }), el('span', { text: x.hint }), el('small', { text: `Level ${x.difficulty}. From ${where(x)}` })))))];
  }
  const figuresPanel = () => [el('header', {}, el('h2', { text: 'Figurations and ornaments' }), el('p', { text: 'An easy piece in plain harmony, with one figure wherever it fits: a drill. On the practice page you can mix several, or take the manner of a composer.' })),
    FIGURATION_GROUPS.filter(([id]) => id !== 'plain').map(([id, label]) => [el('h3', { text: label }), el('ul', { class: 'ways' }, FIGURATIONS.filter((f) => f.group === id).map((f) => el('li', {},
      el('button', { type: 'button', id: `figure-${f.id}`, onclick: () => onCompose({ ...base('baroque'), key: { tonic: any(EASY.major), mode: 'major' }, difficulty: 1, blocks: blocks('ro_up', 'cad_compound'), modulation: { enabled: true, targets: ['V'], count: 'auto', means: ['pivot'] } }, drillChoice(f.id, state.view.figuration)) },
        el('b', { text: f.label }), el('span', { text: f.hint })))))])];
  function draw() {
    setRadio(pick, language); setRadio(second, language);
    kinds.replaceChildren(...[{ id: '', label: 'Surprise me' }, ...genresFor(language)].map((x) => el('label', { class: 'chip', title: x.hint }, el('input', { type: 'radio', name: 'home-genre', id: `home-genre-${x.id || 'any'}`, checked: (genre ?? '') === x.id,
      onchange: () => { genre = x.id || null; draw(); document.getElementById(`home-genre-${x.id || 'any'}`)?.focus(); } }), el('span', { text: x.label }))));
    hint.textContent = genre ? `${GENRE_BY_ID[genre].hint}. ${GENRE_BY_ID[genre].bars} bars of ${GENRE_BY_ID[genre].metre}.` : `${LANGUAGES[language].period.replace(/^a/, 'A')}. ${LANGUAGES[language].hint}. The surprise is one of ${combinationsFor(language).length} combinations that work well together.`;
    const n = listSaved().length; shelf.textContent = n ? `${n} saved ${n === 1 ? 'piece' : 'pieces'}` : 'Empty so far. Save an exercise here, or import a score';
    const [done, all] = puzzles(); puzzleText.textContent = `Drag the patterns onto real basses and melodies. ${done ? `${done} of ${all} solved` : `${all} puzzles`}`;
    const past = state.shown, imported = past?.imported && listSaved().find((x) => x.id === past.saved);
    goOn.hidden = !past || (past.imported && !imported);
    if (past) {
      let what = 'your last exercise';
      try { what = isPiece(past.piece) ? openById(past.piece).exercise.title : `${past.settings.genre && GENRE_BY_ID[past.settings.genre] ? GENRE_BY_ID[past.settings.genre].label : 'an exercise'} in ${keyText({ ...keyOfSettings(past.settings), tonic: keyFromSettings({ tonic: past.tonic ?? past.settings.key.tonic }).tonic })}`; } catch { /* only the name is missing */ }
      goOn.replaceChildren(el('b', { text: 'Go on where you stopped' }), el('span', { text: imported ? [imported.composer, imported.name].filter(Boolean).join(': ') : what, translate: imported ? 'no' : null }));
    }
    for (const id of ['keys', 'figures']) document.getElementById(`home-${id}`)?.setAttribute('aria-expanded', String(open === id));
    const focus = document.activeElement?.id;
    panel.hidden = !open; panel.setAttribute('aria-label', open === 'figures' ? 'Figurations and ornaments' : 'Changes of key');
    panel.replaceChildren(...(open === 'keys' ? keysPanel() : open === 'figures' ? figuresPanel() : []).flat(3).filter(Boolean));
    if (focus && panel.querySelector(`#${CSS.escape(focus)}`)) document.getElementById(focus).focus();
  }
  return { root, sync: draw };
}
