// Small helpers to build elements.
const SVG = 'http://www.w3.org/2000/svg';
function fill(node, props, children) {
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (k === 'text') node.textContent = v;
    else if (k === 'value' || k === 'checked') node[k] = v;
    else node.setAttribute(k, v === true ? '' : v);
  }
  node.append(...children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false));
  return node;
}
export const el = (tag, props, ...children) => fill(document.createElement(tag), props, children);
export const svg = (tag, props, ...children) => fill(document.createElementNS(SVG, tag), props, children);
export const byId = (id) => document.getElementById(id);
export const select = (id, options, onchange, extra = {}) =>
  el('select', { id, onchange: (e) => onchange(e.target.value), ...extra }, options.map(([value, text]) => el('option', { value, text })));
/** Segmented choice made of real radio buttons. */
export const radios = (name, options, onchange, { label, className = 'segments' } = {}) =>
  el('div', { class: className, role: 'radiogroup', 'aria-label': label, id: name },
    options.map(([value, text, note]) => el('label', { class: 'segment' },
      el('input', { type: 'radio', name, value, id: `${name}-${value}`, onchange: () => onchange(value) }),
      el('span', {}, el('span', { class: 'segment-text', text }), note && el('small', { text: note })))));
export const setRadio = (root, value) => { for (const i of root.querySelectorAll('input')) i.checked = i.value === String(value); };
export const check = (id, text, onchange) => el('label', { class: 'check' }, el('input', { type: 'checkbox', id, onchange: (e) => onchange(e.target.checked) }), el('span', { text }));
export function download(name, data, type) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  el('a', { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
