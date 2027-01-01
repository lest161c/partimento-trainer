// Search over the Compose page. The first half is plain text work and runs without a page; the second half reads the page and filters it.
import { FORM_BY_ID } from '../shared/forms.js';
import { GENRE_BY_ID } from '../shared/genres.js';
import { MEANS_BY_ID } from '../shared/modulations.js';
import { LANGUAGES } from '../shared/languages.js';
import { BLOCK_BY_ID, inLanguage } from '../shared/catalogue.js';
import { STYLES } from '../shared/constants.js';

/** Case, accents and the two ways of writing an umlaut (ä, ae) do not matter. "7-6" and "6/5" stay one word. */
export const plain = (text) => text.replaceAll('\u00ad', '').replaceAll('♭', 'b').replaceAll('♯', '#').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  .replaceAll('ß', 'ss').replace(/([aou])e/g, '$1').replace(/(?<!\d)[-/]|[-/](?!\d)|[^\p{L}\p{N}#/-]+/gu, ' ').replace(/ +/g, ' ').trim();
/** Every word of the query must occur. One or two letters count at the beginning of a word only. @returns {(text: string) => boolean} */
export function finder(query) {
  const words = plain(query).split(' ').filter(Boolean);
  return (text) => { const t = ` ${plain(text)}`; return words.length > 0 && words.every((w) => t.includes(w.length > 2 ? w : ` ${w}`)); };
}
/** What fits by its own words; only if nothing does, what fits by its introduction. @param {{text: string, intro?: string}[]} entries */
export function search(query, entries) {
  const fits = finder(query), found = entries.filter((e) => fits(e.text));
  return found.length ? found : entries.filter((e) => e.intro && fits(e.intro));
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
/** The texts below a node as the program wrote them, whatever language the page shows. */
function textsOf(node, { source, label }) {
  const out = [], put = (n) => { for (const name of ['title', 'aria-label']) if (n.getAttribute(name)) out.push(label(n, name)); };
  const w = document.createTreeWalker(node, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, (n) => (n.nodeType === 1 && n.matches(APART) && !node.matches('.circle') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT)); put(node);
  for (let n; (n = w.nextNode());) n.nodeType === 3 ? out.push(source(n)) : put(n);
  return out.map((t) => t.trim()).filter(Boolean);
}
/** @param {{id: string, title: string, intro: string, body: HTMLElement}[]} sections @param {{source: Function, label: Function, all: (text: string) => string[]}} words texts in every language */
export function entriesOf(sections, words) {
  const join = (texts) => texts.flatMap(words.all).join(' | ');
  return sections.flatMap(({ id, title, intro, body }) => {
    const nameOf = (group) => (group ? [words.source(group.querySelector('h3').firstChild)] : []);
    const units = [...body.querySelectorAll(UNITS)].filter((n) => !n.parentElement.closest(UNITS) && !n.matches('.group > header button')).map((node) => ({ id, node, text: join([...nameOf(node.closest('.group')), ...textsOf(node, words)]) })); // "7-6 suspension": the card says 7-6, its group the rest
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
