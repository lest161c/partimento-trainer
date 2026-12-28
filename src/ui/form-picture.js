// A musical form as a row of lettered bars, each as long as its section.
import { el } from './dom.js';

const plain = (letter) => letter.replaceAll("'", '');
/** Colour number of each section: the same letter, the same colour. */
export function huesOf(letters) {
  const seen = [...new Set(letters.map(plain))];
  return letters.map((l) => seen.indexOf(plain(l)) % 5);
}
/** @param {[string, string][]} sections as in shared/forms.js: letter and phrases */
export function formPicture(sections) {
  const hues = huesOf(sections.map(([l]) => l)), bars = (text) => text.split(' ').reduce((n, p) => n + Number(/\d+/.exec(p)[0]), 0);
  return el('span', { class: 'form-picture', 'aria-hidden': 'true' }, sections.map(([l, text], i) => el('span', { class: `letter-${hues[i]}`, style: `flex:${bars(text)}`, text: l })));
}
