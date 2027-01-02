// Completes and checks Settings. Used by the interface (messages) and by the engine (normalised input).
import { DEFAULT_SETTINGS, METRES, LENGTHS, TONICS, STYLES, HAND_SPANS, formFor, stylesOf } from './constants.js';
import { BLOCKS, BLOCK_BY_ID, inLanguage } from './catalogue.js';
import { LANGUAGES } from './languages.js';
import { degreePc } from './pitch.js';
import { FORM_BY_ID, RETURNS, SCHEME, lengthsOf, planOf } from './forms.js';
import { GENRE_BY_ID, isGenre } from './genres.js';
import { CHURCH_MODES, isMotet, modeOfTune, normaliseMotet } from './motet.js';
import { clearForSonata, isSonata, normaliseSonata } from './sonata.js';
import { COMBINATION_BY_ID, drawBlocks, drawMeans } from './combinations.js';
import { MEANS_BY_ID, relationLabel, relationOf, relationsFor, writable } from './modulations.js';

const clone = (x) => JSON.parse(JSON.stringify(x));
export const parseTonic = (name) => ({ step: name[0], alter: name.endsWith('#') ? 1 : name.length > 1 ? -1 : 0 });
/** Can the falling scale of the Cudworth cadence be sung in this key? */
const sings = (tonic, mode, voices) => !['Bb', 'B', 'A#', 'Cb'].includes(tonic) && (voices !== 3 || (mode === 'major' && !['C', 'Db', 'C#', 'D'].includes(tonic)));
export const frameBarsOf = (s) => s.bars / METRES[s.metre].barsPerFrame;

/** A form asks for a length it can fill, some for a second key; what stands in its way is changed and named. */
function normaliseForm(s, language, say) {
  const raw = typeof s.form === 'string' ? { id: s.form } : s.form ?? {}, known = ['free', 'auto', 'custom'].includes(raw.id) || FORM_BY_ID[raw.id];
  if (!known) say('invalid_value', 'warning', 'form', 'Unknown form, set to "Chosen by the program"');
  s.form = { id: known ? raw.id : 'auto', returns: RETURNS.some(([r]) => r === raw.returns) ? raw.returns : 'same' };
  if (s.form.id === 'custom') {
    const scheme = String(raw.scheme ?? 'ABA').toUpperCase().replace(/[^A-E]/g, '').slice(0, 8);
    s.form.scheme = SCHEME.test(scheme) ? scheme : 'ABA';
    if (s.form.scheme !== raw.scheme) say('form_scheme', 'warning', 'form-scheme', `A form of your own begins with A and has 2 to 8 letters from A to E; read as ${s.form.scheme}`);
  }
  if (['free', 'auto'].includes(s.form.id)) return;
  const f = FORM_BY_ID[s.form.id], name = f ? f.label : s.form.scheme;
  if (f?.own) {
    if (f.languages.includes(language)) return f.id === 'sonata' ? normaliseSonata(s, say) : normaliseMotet(s, say);
    say('form_language', 'warning', 'form', `"${name}" belongs to the ${LANGUAGES[f.languages[0]].label} language; the program chooses a form`); s.form = { id: 'auto', returns: s.form.returns }; return;
  }
  if (f && !f.languages.includes(language)) say('form_language', 'info', 'form', `"${name}" is unusual in the ${LANGUAGES[language].label} language`);
  if (!planOf(s.form, frameBarsOf(s))) {
    const fit = lengthsOf(s.form, s.metre);
    if (!fit.length) { say('form_length', 'warning', 'form', `"${name}" does not divide into even phrases at any length in ${s.metre}; the program chooses a form`); s.form = { id: 'auto', returns: s.form.returns }; return; }
    s.bars = [...fit].sort((a, b) => Math.abs(a - s.bars) - Math.abs(b - s.bars) || b - a)[0];
    say('form_bars', 'warning', 'bars', `"${name}" needs ${fit.join(', ').replace(/, (\d+)$/, ' or $1')} bars; set to ${s.bars}`);
  }
  if (f?.keys && !s.modulation.enabled) { s.modulation.enabled = true; if (!s.modulation.targets.length) s.modulation.targets = s.key.mode === 'major' ? ['V', 'vi'] : ['III', 'v']; say('form_keys', 'warning', 'mod-enabled', `"${name}" lives from a second key: related keys were switched on`); }
  if (f?.still) {
    if (s.modulation.enabled) { s.modulation.enabled = false; say('form_still', 'info', 'mod-enabled', 'The bass of a ground stays in one key: related keys were switched off'); }
  } else if (s.modulation.enabled && s.modulation.count !== 'auto') { s.modulation.count = 'auto'; say('form_count', 'info', 'mod-count', 'The form decides how many related keys there are'); }
  if (s.blocks.some((x) => x.id === 'imitation')) { s.blocks = s.blocks.filter((x) => x.id !== 'imitation'); if (!s.blocks.length) s.blocks = [{ id: 'cad_compound', weight: 2 }]; say('form_imitation', 'warning', 'block-imitation', 'An imitation opens with one voice alone and does not return; removed for this form'); }
}

/** A motet has no building blocks, no related keys and no style to choose: what stands there is left aside without a word, because the page says
 *  so once for all (controls.js). The church mode decides the third over the final, before the final is spelled. */
function clearForMotet(src, { key, bars, seed, texture }, say) {
  const tune = modeOfTune({ ...src, bars: src.bars ?? bars, seed: src.seed ?? seed, texture: { ...texture, ...src.texture } }), mode = tune ?? src.motet?.churchMode, third = Object.hasOwn(CHURCH_MODES, mode ?? '') ? CHURCH_MODES[mode].key : null;
  Object.assign(src, { blocks: [], closing: 'auto', style: 'ren_motet', modulation: { enabled: false, targets: [], count: 'auto', means: 'auto' } });
  if (third && { ...key, ...src.key }.mode !== third) { src.key = { ...key, ...src.key, mode: third }; if (!tune) say('motet_mode', 'info', 'mode', `${CHURCH_MODES[mode].label} has a ${third} third over its final`); }
}

/** @returns {{settings: object, issues: {id:string, severity:'error'|'warning'|'info', control:string, message:string}[]}}
 *  `settings` is always valid; every change made to the input is reported as an issue.
 *  With `surplus: 'draw'` more blocks (or ways of changing the key) than the exercise can hold are no mistake but a pool: the seed
 *  draws some that go together. `draw` asks for another draw with the same seed (generate.js, if the first found no place). */
export function normaliseSettings(input = {}, { draw = 0 } = {}) {
  const issues = [];
  const say = (id, severity, control, message) => issues.push({ id, severity, control, message });
  const d = clone(DEFAULT_SETTINGS);
  const src = clone(input);
  // Settings that name only a style belong to the language of that style; older settings have none and are baroque.
  const known = src.language === undefined || src.language in LANGUAGES, language = known && src.language ? src.language : STYLES[src.style]?.language ?? 'baroque', L = LANGUAGES[language];
  if (!known) say('invalid_value', 'warning', 'language', `Unknown value, set to ${language}`);
  src.language = language;
  const motet = isMotet({ language, form: typeof src.form === 'string' ? { id: src.form } : src.form });
  if (motet) clearForMotet(src, d, say);
  const sonata = isSonata({ language, form: typeof src.form === 'string' ? { id: src.form } : src.form });
  if (sonata) clearForSonata(src);
  d.style = stylesOf(language)[0];
  if (language !== 'baroque') { d.metre = STYLES[d.style].metres[0]; d.blocks = L.defaultBlocks.map((id) => ({ id, weight: 2 })); }
  const s = { ...d, ...src, key: { ...d.key, ...src.key }, modulation: { ...d.modulation, ...src.modulation }, texture: { ...d.texture, ...src.texture } };
  const choose = (ok, control, fallback, set, text = `Unknown value, set to ${fallback}`) => { if (!ok) { set(fallback); say('invalid_value', 'warning', control, text); } };
  choose(s.key.mode in TONICS, 'mode', 'major', (x) => { s.key.mode = x; });
  if (!TONICS[s.key.mode].includes(s.key.tonic)) {
    const enh = { Db: 'C#', 'C#': 'Db', Ab: 'G#', 'G#': 'Ab', 'D#': 'Eb', 'A#': 'Bb', Gb: 'F#' }[s.key.tonic];
    const to = TONICS[s.key.mode].includes(enh) ? enh : s.key.mode === 'major' ? 'C' : 'A';
    say('tonic_respelled', 'info', 'tonic', `${s.key.tonic} ${s.key.mode} is written as ${to} ${s.key.mode}`);
    s.key.tonic = to;
  }
  if (s.style in STYLES && !stylesOf(language).includes(s.style)) {
    say('style_language', 'warning', 'style', `"${STYLES[s.style].label}" is no ${L.label} style; set to "${STYLES[d.style].label}"`);
    s.style = d.style;
  }
  choose(s.style in STYLES, 'style', d.style, (x) => { s.style = x; });
  choose(Object.hasOwn(METRES, s.metre), 'metre', STYLES[s.style].metres[0], (x) => { s.metre = x; });
  if (!STYLES[s.style].metres.includes(s.metre)) say('metre_unusual', 'info', 'metre', `${s.metre} is unusual for "${STYLES[s.style].label}"`);
  choose(LENGTHS.includes(s.bars), 'bars', 16, (x) => { s.bars = x; });
  if (s.metre === '6/8' && s.bars < 12) { s.bars = 12; say('length_6_8', 'warning', 'bars', '6/8 needs at least 12 bars'); }
  choose(Number.isInteger(s.difficulty) && s.difficulty >= 1 && s.difficulty <= 5, 'difficulty', 2, (x) => { s.difficulty = x; });
  choose([2, 3, 4].includes(s.texture.voices), 'voices', 3, (x) => { s.texture.voices = x; });
  choose(['auto', 1, 2, 3].includes(s.texture.position), 'position', 'auto', (x) => { s.texture.position = x; });
  choose(s.texture.handSpan in HAND_SPANS, 'hand-span', 'ninth', (x) => { s.texture.handSpan = x; });
  for (const [k, id, list, f] of [['bassDiminution', 'bass-diminution', ['style', 'none', 'light', 'full'], 'style'],
    ['upperDiminution', 'upper-diminution', ['style', 'none', 'light', 'florid'], 'style'], ['pace', 'pace', ['auto', 'flowing', 'broad'], 'auto'],
    ['closing', 'closing', ['auto', ...L.closings], 'auto']]) choose(list.includes(s[k]), id, f, (x) => { s[k] = x; });
  if (s.tempo !== 'auto') { const t = Number(s.tempo); choose(t >= 30 && t <= 200, 'tempo', 'auto', (x) => { s.tempo = x; }, 'The tempo must be a number from 30 to 200; the tempo of the style is used'); if (s.tempo !== 'auto') s.tempo = Math.round(t); }
  choose(Number.isInteger(s.seed) && s.seed >= 0 && s.seed <= 4294967295, 'seed', 1, (x) => { s.seed = x; }, 'The seed must be a whole number from 0 to 4294967295; set to 1');

  // The Cudworth cadence sings a whole falling scale from 1 to 1. On B flat and B it leaves the range of the top voice.
  if (s.closing === 'sch_cudworth' && ['Bb', 'B'].includes(s.key.tonic)) {
    s.closing = 'auto';
    say('closing_out_of_range', 'warning', 'closing', `The scale of the Cudworth cadence is too high or too low for the top voice in ${s.key.tonic.replace('b', '-flat')} ${s.key.mode}; another closing cadence is chosen`);
  }

  // Blocks
  const seen = new Set();
  s.blocks = (Array.isArray(s.blocks) ? s.blocks : []).filter((x) => BLOCK_BY_ID[x?.id] && !seen.has(x.id) && seen.add(x.id))
    .map((x) => ({ id: x.id, weight: [1, 2, 3].includes(x.weight) ? x.weight : 2 }));
  const strange = s.blocks.filter((x) => !inLanguage(x.id, language));
  if (strange.length) {
    s.blocks = s.blocks.filter((x) => !strange.includes(x));
    say('block_language', 'warning', 'blocks', `Not part of the ${L.label} language, removed: ${strange.map((x) => BLOCK_BY_ID[x.id].label).join(', ')}`);
  }
  if (s.surplus !== 'draw') delete s.surplus;
  const room = formFor(frameBarsOf(s)).maxBlocks, chosen = s.blocks.filter((x) => BLOCK_BY_ID[x.id].kind === 'pattern');
  if (s.surplus && chosen.length > room) {
    const drawSeed = (s.seed + draw * 7919) >>> 0, technique = s.blocks.filter((x) => x.id === 'dim_bass' && (x.weight === 3 || drawSeed % 3 === 0)); // everything ticked does not mean a running bass every time
    s.blocks = [...drawBlocks({ blocks: chosen, language, mode: s.key.mode, voices: s.texture.voices, seed: drawSeed, room, formId: s.form?.id ?? s.form, usable: (id) => id !== 'sch_cudworth' || sings(s.key.tonic, s.key.mode, s.texture.voices) }), ...technique];
    say('blocks_drawn', 'info', 'blocks', `${s.bars} bars have room for ${room === 1 ? 'one block' : `up to ${room} blocks`}. Each exercise draws a few of your ${chosen.length} that go well together`);
  }
  // Phrygian cadence and other minor-only blocks may still be heard in a related minor key.
  const homeKey = { tonic: parseTonic(s.key.tonic), mode: s.key.mode }, offered = relationsFor(language, s.key.mode);
  const rel = Object.fromEntries(offered.map((id) => [id, relationOf(s.key.mode, id)]));
  const minorReach = s.modulation.enabled && Object.values(rel).some((r) => r.mode === 'minor');
  const majorReach = s.modulation.enabled && Object.values(rel).some((r) => r.mode === 'major');
  s.blocks = s.blocks.filter((x) => {
    const m = BLOCK_BY_ID[x.id].modes;
    if (m.includes(s.key.mode)) return true;
    const reach = m.includes('minor') ? minorReach : majorReach;
    say(reach ? 'block_in_related_key' : 'block_mode', reach ? 'info' : 'warning', `block-${x.id}`,
      reach ? `"${BLOCK_BY_ID[x.id].label}" will appear in a related ${m[0]} key` : `"${BLOCK_BY_ID[x.id].label}" needs a ${m[0]} key; removed`);
    return reach;
  });
  // A block that lives only in a related key needs room for the way there, a cadence and the way back.
  s.blocks = s.blocks.filter((x) => {
    const b = BLOCK_BY_ID[x.id], need = b.minFrameBars + 6;
    if (b.modes.includes(s.key.mode) || frameBarsOf(s) >= need) return true;
    const bars = LENGTHS.find((n) => n / METRES[s.metre].barsPerFrame >= need);
    say('block_needs_length', 'warning', `block-${x.id}`, `"${b.label}" needs a related ${b.modes[0]} key and at least ${bars} bars; removed`);
    return false;
  });
  if (!motet && !sonata && !s.blocks.some((x) => BLOCK_BY_ID[x.id].kind === 'pattern')) {
    const id = language === 'baroque' ? 'cad_compound' : L.closings[0];
    s.blocks.push({ id, weight: 2 });
    say('no_blocks', 'warning', 'blocks', `No building block selected; ${id === 'cad_compound' ? 'the compound cadence' : `"${BLOCK_BY_ID[id].label}"`} was added`);
  }
  if (s.blocks.some((x) => x.id === 'dim_bass') && (s.bassDiminution === 'none' || (s.bassDiminution === 'style' && STYLES[s.style].bassDiminution === 'none'))) {
    s.bassDiminution = 'light';
    say('dim_needs_bass', 'info', 'bass-diminution', 'Diminution of the bass was switched on');
  }

  // Modulation
  const before = Array.isArray(s.modulation.targets) ? s.modulation.targets : [];
  s.modulation.targets = [...new Set(before)].filter((t) => t in rel);
  const awkward = s.modulation.targets.filter((t) => !writable(homeKey, t));
  if (awkward.length) {
    s.modulation.targets = s.modulation.targets.filter((t) => !awkward.includes(t));
    say('target_unwritable', 'info', 'mod-targets', `${awkward.map(relationLabel).join(', ')} left out: from ${s.key.tonic.replace('b', '-flat').replace('#', '-sharp')} ${s.key.mode} it would need more than seven sharps or flats`);
  }
  // Ways of changing the key. Settings without the field know only the common chord, as all settings once did.
  if (Array.isArray(s.modulation.means)) {
    const asked = [...new Set(s.modulation.means)].filter((id) => MEANS_BY_ID[id]), fits = (id) => MEANS_BY_ID[id].languages.includes(language), reach = (id) => MEANS_BY_ID[id].reach[s.key.mode].filter((t) => t in rel && writable(homeKey, t));
    const names = (list) => list.map((id) => `"${MEANS_BY_ID[id].label}"`).join(', ');
    const foreign = asked.filter((id) => !fits(id)), lost = asked.filter((id) => fits(id) && !reach(id).length);
    if (foreign.length) say('means_language', 'warning', 'mod-means', `Not usual in the ${L.label} language, removed: ${names(foreign)}`);
    if (lost.length) say('means_mode', 'warning', 'mod-means', `Leads nowhere from ${s.key.tonic.replace('b', '-flat').replace('#', '-sharp')} ${s.key.mode}, removed: ${names(lost)}`);
    s.modulation.means = asked.filter((id) => !foreign.includes(id) && !lost.includes(id));
    const ways = Math.max(1, formFor(frameBarsOf(s)).foreignKeys[0]);
    if (s.surplus && s.modulation.enabled && s.modulation.means.length > ways + 1) {
      say('means_drawn', 'info', 'mod-means', `Each exercise draws ${ways === 1 ? 'one' : ways} of your ${s.modulation.means.length} ways`);
      s.modulation.means = drawMeans({ means: s.modulation.means, mode: s.key.mode, targets: s.modulation.targets, voices: s.texture.voices, seed: (s.seed + draw * 7919) >>> 0, room: ways });
    }
    if (!s.modulation.means.length) s.modulation.means = 'auto';
    else if (s.modulation.enabled) for (const id of s.modulation.means) if (!reach(id).some((t) => s.modulation.targets.includes(t))) {
      const t = reach(id)[0]; s.modulation.targets.push(t);
      say('target_added', 'info', 'mod-targets', `${relationLabel(t)} added, needed for "${MEANS_BY_ID[id].label}"`);
    }
  } else if (s.modulation.means !== undefined) choose(s.modulation.means === 'auto', 'mod-means', 'auto', (x) => { s.modulation.means = x; });
  if (s.modulation.enabled && !s.modulation.targets.length) {
    s.modulation.targets = s.language === 'romantic' ? LANGUAGES.romantic.targets[s.key.mode].filter((t) => writable(homeKey, t)) : s.key.mode === 'major' ? ['V', 'vi'] : ['III', 'v'];
    say('targets_reset', 'info', 'mod-targets', `Related keys set to ${s.modulation.targets.join(', ')}`);
  }
  for (const x of s.blocks) { // a required foreign mode must be reachable
    const m = BLOCK_BY_ID[x.id].modes;
    if (!m.includes(s.key.mode) && !s.modulation.targets.some((t) => m.includes(rel[t].mode))) {
      const t = s.key.mode === 'major' ? 'vi' : 'III';
      s.modulation.targets.push(t);
      say('target_added', 'info', 'mod-targets', `${t} added, needed for "${BLOCK_BY_ID[x.id].label}"`);
    }
  }
  s.modulation.enabled = Boolean(s.modulation.enabled);
  choose(s.modulation.count === 'auto' || [1, 2, 3, 4, 5].includes(s.modulation.count), 'mod-count', 'auto', (x) => { s.modulation.count = x; });
  const form = formFor(frameBarsOf(s));
  if (s.modulation.enabled && s.modulation.count !== 'auto' && s.modulation.count > form.foreignKeys[1]) {
    s.modulation.count = Math.max(1, form.foreignKeys[1]);
    say('too_many_keys', 'warning', 'mod-count', `${s.bars} bars allow ${s.modulation.count} related key(s)`);
  }
  // The Cudworth cadence as a building block: where can it stand? (SPEC-NOTES-composer.md, "Limits")
  if (s.blocks.some((x) => x.id === 'sch_cudworth')) {
    const outside = (tonic) => ['Bb', 'B', 'A#', 'Cb'].includes(tonic), inside = (tonic, mode) => sings(tonic, mode, s.texture.voices), name = (pc) => pc.step + (pc.alter > 0 ? '#' : pc.alter < 0 ? 'b' : '');
    const home = { tonic: parseTonic(s.key.tonic), mode: s.key.mode };
    const somewhere = inside(s.key.tonic, s.key.mode) || (s.modulation.enabled && s.modulation.targets.some((t) => inside(name(degreePc(home, rel[t].degree)), rel[t].mode)));
    if (!somewhere && outside(s.key.tonic)) {
      s.blocks = s.blocks.filter((x) => x.id !== 'sch_cudworth');
      say('block_out_of_range', 'warning', 'block-sch_cudworth', 'The scale of the Cudworth cadence does not fit the top voice in the chosen keys; removed');
      if (!s.blocks.some((x) => BLOCK_BY_ID[x.id].kind === 'pattern')) s.blocks.push({ id: 'cad_compound', weight: 2 });
    } else if (!somewhere && !['auto', 'sch_cudworth'].includes(s.closing)) {
      s.closing = 'sch_cudworth';
      say('closing_for_block', 'warning', 'closing', 'In three voices and these keys the Cudworth cadence only works as the last cadence, so it closes the piece');
    }
  }
  // Length
  const pats = s.blocks.filter((x) => BLOCK_BY_ID[x.id].kind === 'pattern');
  if (pats.length > form.maxBlocks) {
    const keep = [...pats].sort((a, z) => z.weight - a.weight || BLOCKS.indexOf(BLOCK_BY_ID[a.id]) - BLOCKS.indexOf(BLOCK_BY_ID[z.id])).slice(0, form.maxBlocks);
    const drop = pats.filter((x) => !keep.includes(x));
    say('too_many_blocks', 'warning', 'bars', `${s.bars} bars hold ${form.maxBlocks} building block(s); left out: ${drop.slice(0, 4).map((x) => BLOCK_BY_ID[x.id].label).join(', ')}${drop.length > 4 ? ` and ${drop.length - 4} more (dashed cards)` : ''}`);
    s.blocks = s.blocks.filter((x) => !drop.includes(x));
  }
  // Some chords need more voices than were chosen. The block that needs them was chosen too, so the hand gets them.
  const ways = s.modulation.enabled && Array.isArray(s.modulation.means) ? s.modulation.means.map((id) => MEANS_BY_ID[id]).filter((x) => x.minVoices > s.texture.voices) : [];
  if (ways.length) {
    s.texture.voices = Math.max(...ways.map((x) => x.minVoices));
    say('voices_for_means', 'warning', 'voices', `"${ways[0].label}" needs ${s.texture.voices} voices`);
  }
  const full = [...s.blocks.map((x) => x.id), s.closing].filter((id) => (BLOCK_BY_ID[id]?.minVoices ?? 2) > s.texture.voices);
  if (full.length) {
    s.texture.voices = Math.max(...full.map((id) => BLOCK_BY_ID[id].minVoices));
    say('voices_for_block', 'warning', 'voices', `"${BLOCK_BY_ID[full[0]].label}" needs ${s.texture.voices} voices`);
  } else if (language === 'impressionist' && s.texture.voices < 3) {
    s.texture.voices = 3;
    say('voices_for_language', 'warning', 'voices', 'The chords of this language need at least three voices');
  }
  // Form. Settings without the field have none, as all settings once did.
  if (s.form !== undefined) normaliseForm(s, language, say);
  if (!isMotet(s)) delete s.motet;
  if (s.genre !== undefined && !isGenre(s.genre, s)) { // it stays what it is, but under no name
    if (GENRE_BY_ID[s.genre]) say('genre_left', 'info', 'genre', `In this language or metre the piece is no ${GENRE_BY_ID[s.genre].label.toLowerCase()} any more`);
    delete s.genre;
  }
  if (s.idea !== undefined && COMBINATION_BY_ID[s.idea]?.language !== language) delete s.idea; // the combination it was drawn from; only the way of playing asks for it
  s.version = d.version;
  return { settings: s, issues };
}
