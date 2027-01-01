// A tolerant XML reader for files of other programs; src/xml/read.js stays the strict one for our own export.
// Every step moves forward in the text, so the time is linear whatever the file holds. Entities a file defines itself are never expanded.
import { ImportError } from './notices.js';

const NAMED = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" };
// Some programs escape twice; only names and titles are read with this list.
const LETTERS = { ...NAMED, nbsp: ' ', auml: 'ä', ouml: 'ö', uuml: 'ü', Auml: 'Ä', Ouml: 'Ö', Uuml: 'Ü', szlig: 'ß', agrave: 'à', aacute: 'á', acirc: 'â', atilde: 'ã', aring: 'å', aelig: 'æ', ccedil: 'ç', egrave: 'è', eacute: 'é', ecirc: 'ê', euml: 'ë', igrave: 'ì', iacute: 'í', icirc: 'î', iuml: 'ï', ntilde: 'ñ', ograve: 'ò', oacute: 'ó', ocirc: 'ô', oslash: 'ø', ugrave: 'ù', uacute: 'ú', ucirc: 'û', Agrave: 'À', Aacute: 'Á', Egrave: 'È', Eacute: 'É', Ccedil: 'Ç', Oslash: 'Ø', ndash: '–', mdash: '—', hellip: '…', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', laquo: '«', raquo: '»', copy: '©' };
const decode = (s, names) => (s.includes('&') ? s.replace(/&(?:#x([0-9a-f]{1,6})|#(\d{1,7})|([a-z]{2,8}));/gi, (all, hex, dec, name) => {
  if (name) return Object.hasOwn(names, name) ? names[name] : all;
  const c = hex ? parseInt(hex, 16) : Number(dec);
  return c > 0x10ffff || (c >= 0xd800 && c < 0xe000) || (c < 32 && c !== 9 && c !== 10 && c !== 13) ? '' : String.fromCodePoint(c);
}) : s);
export const decodeTwice = (s) => decode(s, LETTERS);

const NONE = Object.freeze(Object.create(null)), DEEPEST = 200, MOST = 2e6;
const space = (c) => c === 32 || c === 10 || c === 13 || c === 9;
const plain = (name) => { const i = name.indexOf(':'); return i < 0 ? name : name.slice(i + 1); };

/**
 * Elements as {name, attrs, children, text}, names without namespace prefix.
 * @param take name of an element that is handed to onTake(element, parent) when complete and is not kept in the tree: a long score never lies in memory as a whole
 * @param onRoot called with the name of the first element; may throw
 * @returns {{root, repaired: boolean, cut: boolean}} repaired: tags did not match; cut: the file ends too early
 */
export function readXml(text, { take = '', onTake = () => {}, onRoot = () => {} } = {}) {
  const top = { name: '', attrs: NONE, children: [], text: '' }, stack = [top], end = text.length;
  let at = 0, repaired = false, cut = false, alive = 0, root = null;
  const close = () => {
    const e = stack.pop(), parent = stack[stack.length - 1];
    if (e.name === take) { onTake(e, parent); alive = 0; } else parent.children.push(e);
  };
  const addText = (from, to, raw) => {
    let i = from;
    while (i < to && space(text.charCodeAt(i))) i++;
    const e = stack[stack.length - 1];
    if (i === to && !e.text) return;
    e.text += raw ? text.slice(from, to) : decode(text.slice(from, to), NAMED);
  };
  while (at < end) {
    const lt = text.indexOf('<', at);
    if (lt !== at) addText(at, lt < 0 ? end : lt);
    if (lt < 0) break;
    const c = text.charCodeAt(lt + 1);
    if (c === 33 || c === 63) { // <! and <?
      const cdata = text.startsWith('<![CDATA[', lt), mark = text.startsWith('<!--', lt) ? '-->' : cdata ? ']]>' : c === 63 ? '?>' : '>';
      let from = lt + 2;
      if (mark === '>') { // the search for a bracket ends at the next ">": through the whole file, many of these would take for ever
        const gt = text.indexOf('>', lt); if (gt < 0) { cut = true; break; }
        const open = text.slice(lt, gt).indexOf('['); if (open >= 0) { from = text.indexOf(']', lt + open); if (from < 0) { cut = true; break; } }
      }
      const stop = text.indexOf(mark, mark === '-->' ? lt + 4 : from);
      if (stop < 0) { cut = true; break; }
      if (cdata) addText(lt + 9, stop, true);
      at = stop + mark.length;
      continue;
    }
    if (c === 47) {
      const gt = text.indexOf('>', lt);
      if (gt < 0) { cut = true; break; }
      const name = plain(text.slice(lt + 2, gt).trim());
      at = gt + 1;
      let i = stack.length - 1;
      while (i > 0 && stack[i].name !== name) i--;
      if (i < stack.length - 1) repaired = true;
      if (i > 0) while (stack.length > i) close();
      continue;
    }
    if (!(c > 64 && c !== 91) && c !== 58) { // a bare "<" in a text
      if (lt + 1 >= end) { cut = true; break; }
      repaired = true; stack[stack.length - 1].text += '<'; at = lt + 1; continue;
    }
    let i = lt + 1, attrs = NONE, empty = false;
    const word = () => { const from = i; for (let k; i < end && !space(k = text.charCodeAt(i)) && k !== 62 && k !== 61 && k !== 47; i++); return text.slice(from, i); };
    const name = plain(word());
    for (;;) {
      while (i < end && space(text.charCodeAt(i))) i++;
      if (i >= end) break;
      const k = text.charCodeAt(i);
      if (k === 62) break;
      if (k === 47) { empty = true; i++; continue; }
      if (k === 61) { i++; repaired = true; continue; }
      const key = plain(word());
      while (i < end && space(text.charCodeAt(i))) i++;
      if (text.charCodeAt(i) !== 61) { repaired = true; continue; }
      i++;
      while (i < end && space(text.charCodeAt(i))) i++;
      const quote = text[i];
      let value;
      if (quote === '"' || quote === "'") { const stop = text.indexOf(quote, i + 1); if (stop < 0) { i = end; break; } value = text.slice(i + 1, stop); i = stop + 1; } else { value = word(); repaired = true; }
      if (attrs === NONE) attrs = Object.create(null);
      if (!(key in attrs)) attrs[key] = decode(value, NAMED);
    }
    if (i >= end) { cut = true; break; }
    at = i + 1;
    if (!root) { onRoot(name); } else if (stack.length === 1) break; // nothing counts after the root element
    if (stack.length > DEEPEST) throw new ImportError('damaged');
    if (++alive > MOST) throw new ImportError('too-big');
    const e = { name, attrs, children: [], text: '' };
    root ??= e;
    stack.push(e);
    if (empty) close();
  }
  if (stack.length > 1) { cut = true; while (stack.length > 1) { if (stack[stack.length - 1].name === take) stack.pop(); else close(); } }
  return { root, repaired, cut };
}
