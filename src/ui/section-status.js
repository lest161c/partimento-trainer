// What is set in a section of the Compose page at present, in one line. It stands beside the heading while the section is folded.
import { HAND_SPANS, STYLES } from '../shared/constants.js';
import { BLOCK_BY_ID } from '../shared/catalogue.js';
import { COMBINATIONS, COMBINATION_BY_ID } from '../shared/combinations.js';
import { FORM_BY_ID } from '../shared/forms.js';
import { GENRE_BY_ID } from '../shared/genres.js';
import { LANGUAGES } from '../shared/languages.js';
import { MEANS_BY_ID } from '../shared/modulations.js';
import { isMotet } from '../shared/motet.js';
import { isSonata } from '../shared/sonata.js';
import { SOUNDS } from './audio.js';
import { figurationName } from './figure-menu.js';
import { blockName, keyFromSettings, keyOfSettings, keyText, listText, relatedKey } from './text.js';

const few = (names) => (names.length > 4 ? `${names.slice(0, 3).join(', ')} and ${names.length - 3} more` : listText(names));
const big = (text) => text.replace(/^[a-z]/, (c) => c.toUpperCase());
const REACH = { octave: 'reach of an octave', ninth: 'reach of a ninth', tenth: 'reach of a tenth' };
const TOP = { 1: 'octave on top', 2: 'third on top', 3: 'fifth on top' };
const BASS = { none: 'bass undivided', light: 'bass lightly divided', full: 'bass fully divided' };
const UPPER = { none: 'top voice plain', light: 'top voice lightly ornamented', florid: 'top voice richly ornamented' };
const SEEN = { none: 'hidden', guide: 'top voice', full: 'shown' };

/** @param {object} n normalised settings @param {object} s the raw ones @param {object} view @param {string|null} idea the combination that filled in the page @returns {Object<string,string>} by section */
export function statusOf(n, s, view, idea) {
  const form = n.form?.id ?? 'free', home = keyFromSettings(n.key), whole = isSonata(n) || isMotet(n);
  const unused = isMotet(n) ? 'Not used in a motet' : 'Not used in a slow sonata movement';
  const all = s.blocks.filter((b) => BLOCK_BY_ID[b.id]), chosen = all.length > 4 ? all.filter((b) => BLOCK_BY_ID[b.id].kind === 'pattern') : all; // a longer list is counted as the line above the cards counts it
  const { means, enabled, targets } = n.modulation;
  return {
    language: LANGUAGES[n.language].label,
    genre: GENRE_BY_ID[n.genre]?.label ?? 'No particular one',
    ideas: COMBINATION_BY_ID[idea] ? `Chosen last: ${COMBINATION_BY_ID[idea].label}` : `${COMBINATIONS.length} combinations to draw from`,
    form: form === 'custom' ? `A form of your own: ${n.form.scheme}` : form === 'free' ? 'No form' : form === 'auto' ? 'Chosen by the program' : FORM_BY_ID[form].label,
    key: `${keyText(keyOfSettings(n))}${isMotet(n) ? '' : isSonata(n) ? ', finds its own keys' : enabled ? `, may visit ${targets.map((t) => keyText(relatedKey(home, t))).join(', ')}` : ', without modulation'}`,
    time: `${n.bars} bars of ${n.metre}, ${n.tempo === 'auto' ? 'tempo as the style suggests' : `${n.tempo} beats per minute`}`,
    blocks: whole ? unused : chosen.length ? big(few(chosen.map((b) => blockName(BLOCK_BY_ID[b.id])))) : 'None chosen',
    ways: whole ? unused : !enabled ? 'Related keys are switched off' : Array.isArray(means) ? few(means.map((id) => MEANS_BY_ID[id].label)) : 'As usual in this language',
    style: whole ? unused : `${STYLES[n.style].label}, difficulty ${n.difficulty} of 5`,
    hands: `${n.texture.voices} voices${isMotet(n) ? '' : `${TOP[n.texture.position] ? `, ${TOP[n.texture.position]}` : ''}, ${REACH[n.texture.handSpan] ?? REACH[Object.keys(HAND_SPANS)[0]]}`}`,
    ornaments: [view.figuration.patterns.length ? figurationName(view.figuration) : 'Plain chords', BASS[n.bassDiminution], UPPER[n.upperDiminution]].filter(Boolean).join(', '),
    shown: `Realisation: ${SEEN[view.realisation]}. Sound: ${SOUNDS.find((x) => x.id === view.sound)?.label ?? SOUNDS[0].label}`,
    seed: `Seed ${n.seed}`,
  };
}
