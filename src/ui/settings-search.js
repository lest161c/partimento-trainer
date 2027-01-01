// Search over the Compose page. The first half is plain text work and runs without a page; the second half reads the page and filters it.
import { FORM_BY_ID } from '../shared/forms.js';
import { GENRE_BY_ID } from '../shared/genres.js';
import { MEANS_BY_ID } from '../shared/modulations.js';
import { LANGUAGES } from '../shared/languages.js';
import { BLOCK_BY_ID, inLanguage } from '../shared/catalogue.js';
import { STYLES } from '../shared/constants.js';

/** Case and accents do not matter. "7-6" and "6/5" stay one word, B♭, Bb and B-flat are the same note. @param {boolean} [long] ä as ae, otherwise as a */
export const plain = (text, long = false) => (long ? text.normalize('NFC').replace(/[äöü]/gi, (c) => `${{ ä: 'a', ö: 'o', ü: 'u' }[c.toLowerCase()]}e`) : text).replaceAll('\u00ad', '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  .replaceAll('ß', 'ss').replaceAll('♭', 'b').replaceAll('♯', '#').replace(/\b([a-h])[- ](flat|sharp)\b/g, (_, note, sign) => note + (sign === 'flat' ? 'b' : '#'))
  .replace(/(?<!\d)[-/]|[-/](?!\d)|[^\p{L}\p{N}#/-]+/gu, ' ').replace(/ +/g, ' ').trim();
/** "b dur", "f# minor", "g dorisch": the name of a key is one word, and only all of it counts. */
const KEY = /(?<![^ ])([a-h](?:is|es|s|b|#)?) (dur|moll|major|minor|(?:dor|phryg|lyd|mixolyd|aol|aeol|ion)(?:ian|isch))(?![^ ])/g;
/** How well a text fits the query: 0 = not at all, 1 = a part of a word, 2 = whole words. Umlauts fit in both spellings, and nothing is shortened, so "ue" in minuet stays. @returns {(text: string) => number} */
export function finder(query) {
  const wordsOf = (long) => { const keys = [], rest = plain(query, long).replace(KEY, (k) => { keys.push(k); return ' '; }); return [...keys.map((text) => ({ text, key: true })), ...rest.split(' ').filter(Boolean).map((text) => ({ text }))]; };
  const short = wordsOf(false), words = short.map((w, i) => [w, wordsOf(true)[i] ?? w]);
  return (source) => {
    const texts = [` ${plain(source)} `, ` ${plain(source, true)} `];
    const fit = ({ text, key }) => Math.max(...texts.map((t) => (t.includes(` ${text} `) ? 2 : !key && t.includes(text.length > 2 ? text : ` ${text}`) ? 1 : 0)));
    return words.length ? Math.min(...words.map((both) => Math.max(...both.map(fit)))) : 0;
  };
}
/** Names come before descriptions and whole words before parts of words. What fits only by its introduction counts if nothing else does.
 *  A short word such as "dur" is not looked for inside the words of a description ("durch") when it stands somewhere by itself.
 *  @param {{text: string, hint?: string, intro?: string}[]} entries `text` holds the names @returns {object[]} the entries with their `rank`, best first; 3 and 4 are names */
export function search(query, entries) {
  const fits = finder(query), rank = (e) => { const name = fits(e.text); if (name) return 2 + name; return e.hint ? fits(`${e.text} | ${e.hint}`) : 0; };
  let found = entries.map((e) => ({ ...e, rank: rank(e) })).filter((e) => e.rank);
  if (plain(query).length < 4 && found.some((e) => e.rank % 2 === 0)) found = found.filter((e) => e.rank > 1);
  return found.length ? found.sort((a, b) => b.rank - a.rank) : entries.filter((e) => e.intro && fits(e.intro)).map((e) => ({ ...e, rank: 4 }));
}
/** Other words people use for a section, in both languages. They are never shown. */
export const WORDS = {
  language: 'period epoch century Epoche Jahrhundert', genre: 'genre Gattung Tanz', ideas: 'random surprise recipe Zufall Überraschung Rezept', form: 'structure Aufbau',
  key: 'circle of fifths accidentals Quintenzirkel Vorzeichen', time: 'tempo speed duration Dauer Geschwindigkeit Takt', blocks: 'patterns Muster', ways: 'modulation modulieren',
  style: 'level easy hard Niveau leicht schwer', hands: 'grip fingering range Griff Umfang Stimmenzahl', ornaments: 'diminution embellishment figures Verzierung Diminution Spielfiguren',
  shown: 'display playback view Ansicht Wiedergabe Klang', seed: 'link save export import Datei speichern',
};
/** The harmonic languages that have the option with this id, or null if all of them do. */
export function languagesOf(id) {
  const [, kind, x] = /^(block|form|genre|style|mod-means)-(.+)$/.exec(id) ?? [];
  if (kind === 'block') return BLOCK_BY_ID[x] ? Object.keys(LANGUAGES).filter((l) => inLanguage(x, l)) : null;
  if (kind === 'style') return STYLES[x] ? [STYLES[x].language ?? 'baroque'] : null;
  if (kind === 'genre') return GENRE_BY_ID[x] ? [GENRE_BY_ID[x].language] : null;
  return { form: FORM_BY_ID, 'mod-means': MEANS_BY_ID }[kind]?.[x]?.languages ?? null;
}

/** What is found as one thing. The outermost counts: a field with its label, its hint and all of its options. */
const UNITS = '.field, .chip, .style, .card, .way, .check, .circle, .part-body > .segments, button';
/** Left out: pictures, and what every card has (its level, how often it comes, why it is not possible now). */
const APART = 'svg, .card-level, .card-state, .weight, .issue';
const HINT = 'small, .card-hint, .help';
/** The texts below a node as the program wrote them, whatever language the page shows: names and descriptions. */
function textsOf(node, { source, label }) {
  const names = [], hints = [], put = (n) => { if (n.getAttribute('aria-label')) names.push(label(n, 'aria-label')); if (n.getAttribute('title')) hints.push(label(n, 'title')); };
  const w = document.createTreeWalker(node, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, (n) => (n.nodeType === 1 && n.matches(APART) && !node.matches('.circle') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT)); put(node);
  for (let n; (n = w.nextNode());) n.nodeType === 3 ? (n.parentElement.closest(HINT) ? hints : names).push(source(n)) : put(n);
  return [names, hints].map((list) => list.map((t) => t.trim()).filter(Boolean));
}
/** @param {{id: string, title: string, intro: string, body: HTMLElement}[]} sections @param {{source: Function, label: Function, all: (text: string) => string[]}} words texts in every language */
export function entriesOf(sections, words) {
  const join = (texts) => texts.flatMap(words.all).join(' | ');
  return sections.flatMap(({ id, title, intro, body }) => {
    const nameOf = (group) => (group ? [words.source(group.querySelector('h3').firstChild)] : []);
    const units = [...body.querySelectorAll(UNITS)].filter((n) => !n.parentElement.closest(UNITS) && !n.matches('.group > header button')).map((node) => { const [names, hints] = textsOf(node, words); return { id, node, text: join([...nameOf(node.closest('.group')), ...names]), hint: join(hints) }; }); // "7-6 suspension": the card says 7-6, its group the rest
    const groups = [...body.querySelectorAll('.group')].map((node) => ({ id, node, group: true, text: join(nameOf(node)) }));
    return [{ id, node: body, whole: true, text: join([title, WORDS[id] ?? '']), intro: join([intro]) }, ...groups, ...units];
  });
}
/** Where an option is that the present choices hide: the button to press for it. */
export function elsewhere(node) {
  if (node.closest('#motet-choice')) return [{ label: 'Motet', press: 'genre-motet' }];
  return (languagesOf(node.querySelector('input')?.id ?? '') ?? []).map((l) => ({ label: LANGUAGES[l].label, press: `language-${l}` }));
}
/** Leaves only what was found, with everything inside it and around it. */
export function sift(box, hits) {
  for (const n of box.children) { if (hits.has(n)) continue; if ([...hits].some((h) => n.contains(h))) sift(n, hits); else n.classList.add('sifted'); }
}
