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
/** The course of a slow sonata movement, the highest place in the middle. */
export const sonataPicture = () => formPicture([['A', 'a3'], ['A', 'a4'], ['B', 'b2'], ['C', 'c4'], ['A', 'a3']]);
/** Points of imitation: the voices enter one after another, and the second motif begins while the first is still sung. */
export function pointsPicture() {
  const bars = [[0, 40], [9, 40], [18, 40], [27, 31]], next = [[55, 45], [64, 36], [46, 54], [73, 27]];
  return el('span', { class: 'form-picture points-picture', 'aria-hidden': 'true' }, bars.map(([a, w], i) => el('span', { class: 'points-voice' },
    el('i', { class: 'letter-0', style: `left:${a}%;width:${Math.min(w, next[i][0] - a - 3)}%` }), el('i', { class: 'letter-1', style: `left:${next[i][0]}%;width:${next[i][1]}%` }))));
}
