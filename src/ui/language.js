// The language of the interface. Every text is written in English; this file watches the page and shows each text in the chosen language,
// so no other part has to know about it. A further language is one more file like lang/de.js and one line in LANGUAGES.
import { translator } from './lang/translate.js';
import { de } from './lang/de.js';

const LANGUAGES = [{ id: 'en', name: 'English' }, de];
const STORE = 'partimento-trainer/language';
const SPOKEN = ['title', 'aria-label', 'placeholder', 'alt', 'label', 'aria-valuetext'];
/** Left alone: engraved music, code, and what the user has typed (translate="no"). */
const APART = 'script, style, .sheet, [translate="no"]';
/** Single note names are only read as such in pictures and on the keyboard; elsewhere "B" is the second part of a form. */
const NOTES = '.net-note, .circle, .piano, .pictures svg, .map .short, #tonic';
/** Here a letter is a note or a chord: "F♯m7". */
const CHORDS = '.picture-chord b, .now-degree b';

let current = LANGUAGES[0], say = null;
const texts = new WeakMap(), marks = new WeakMap(); // what the program wrote, and what is shown instead
const inOther = (source, node) => {
  if (!say) return source;
  const short = current.short?.[source]; if (short && node.closest?.('.map .short')) return short;
  const note = /^([A-Ga-g])(♭|♯|\u{1D12B}|\u{1D12A}|)(m|°|)$/u.exec(source);
  if (note && node.closest?.(NOTES)) { const name = current.note(note[1].toUpperCase(), note[2]); return note[3] || note[1] > 'Z' ? name.toLowerCase() + note[3].replace('m', '') : name; }
  const chord = node.closest?.(CHORDS) && /^([A-G])(♭|♯|\u{1D12B}|\u{1D12A}|)((?:m|maj|ø|°|\+|sus|7|$).*)$/u.exec(source);
  if (chord) return current.note(chord[1], chord[2]) + chord[3];
  if (note) return source;
  const [, before, text, after] = /^(\s*)([\s\S]*?)(\s*)$/.exec(source);
  return text ? before + say(text) + after : source;
};
function text(node) {
  const old = texts.get(node), source = old && old.shown === node.data ? old.source : node.data;
  if (!source.trim() || !node.parentElement || node.parentElement.closest(APART)) return; // without a parent: already taken off the page
  const shown = inOther(source, node.parentElement);
  texts.set(node, { source, shown });
  if (node.data !== shown) node.data = shown;
}
function attributes(node) {
  for (const name of SPOKEN) {
    const now = node.getAttribute(name);
    if (!now || (name === 'label' && node.tagName !== 'OPTGROUP')) continue;
    if (node.closest(APART)) return;
    const all = marks.get(node) ?? {}, old = all[name], source = old && old.shown === now ? old.source : now, shown = inOther(source, node);
    all[name] = { source, shown }; marks.set(node, all);
    if (now !== shown) node.setAttribute(name, shown);
  }
}
function walk(root) {
  if (root.nodeType === 3) return text(root);
  if (root.nodeType !== 1 || root.matches(APART)) return;
  attributes(root);
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, (n) => (n.nodeType === 1 && n.matches(APART) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT));
  for (let n; (n = w.nextNode());) n.nodeType === 3 ? text(n) : attributes(n);
}
const head = () => [document.querySelector('title')?.firstChild, ...document.querySelectorAll('meta[name=description]')].filter(Boolean);
const heads = new Map();
function choose(id) {
  current = LANGUAGES.find((l) => l.id === id) ?? LANGUAGES[0];
  say = current.words ? translator(current) : null;
  document.documentElement.lang = current.id;
  for (const n of head()) { const source = heads.get(n) ?? (n.data ?? n.content); heads.set(n, source); if (n.data === undefined) n.content = inOther(source, n); else n.data = inOther(source, n); }
  walk(document.body);
}
/** For words the user looks for: the same text in the chosen language. */
export const shownText = (source) => (say ? say(source) : source);

/** For a search over the page: what the program wrote, whatever is shown, and a text in every language. */
export const sourceText = (node) => { const old = texts.get(node); return old && old.shown === node.data ? old.source : node.data; };
export const sourceLabel = (node, name) => { const old = marks.get(node)?.[name], now = node.getAttribute(name); return old && old.shown === now ? old.source : now; };
const translators = LANGUAGES.filter((l) => l.words).map(translator);
export const allWords = (source) => [source, ...translators.map((t) => t(source.trim()))];

/** The switch in the header. Without a choice of one's own the language of the browser counts. */
export function languageSwitch(onChange) {
  let kept = null; try { kept = localStorage.getItem(STORE); } catch { /* storage switched off */ }
  const browser = (navigator.languages ?? [navigator.language]).map((l) => l.slice(0, 2)).find((l) => LANGUAGES.some((x) => x.id === l));
  const box = document.getElementById('ui-language');
  box.replaceChildren(...LANGUAGES.map((l) => { const o = document.createElement('option'); o.value = l.id; o.textContent = l.id.toUpperCase(); o.title = l.name; o.lang = l.id; return o; }));
  box.onchange = () => { try { localStorage.setItem(STORE, box.value); } catch { /* the choice then lasts for this visit */ } choose(box.value); onChange(); };
  const first = LANGUAGES.some((l) => l.id === kept) ? kept : browser ?? 'en';
  box.value = first;
  new MutationObserver((list) => {
    if (!say) return; // English needs no work; a later switch walks the whole page
    for (const m of list) {
      if (m.type === 'characterData') text(m.target);
      else if (m.type === 'attributes') attributes(m.target);
      else for (const n of m.addedNodes) if (n.isConnected) walk(n);
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: SPOKEN });
  choose(first);
}
