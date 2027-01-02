// Folders on the reader's shelf: the field that chooses one, and the order of the pieces in them.
import { el } from './dom.js';
import { cleanName, listFolders, listSaved } from './saved.js';

const LAST = 'partimento-trainer/folder';
/** The folder of the last import or move, as long as something lies in it. */
export function lastFolder() { try { const f = localStorage.getItem(LAST) ?? ''; return listFolders().some((x) => x.name === f) ? f : ''; } catch { return ''; } }
export function rememberFolder(name) { try { localStorage.setItem(LAST, name); } catch { /* next time it is asked again */ } }

/** A list of the folders there are, "No folder", and a field for a new one. */
export function folderField(id) {
  const name = el('input', { type: 'text', id: `${id}-new`, class: 'text', maxlength: 80, autocomplete: 'off', 'aria-label': 'Name of the new folder', placeholder: 'Name of the new folder', hidden: true, oninput: () => name.removeAttribute('aria-invalid') });
  const list = el('select', { id, onchange: () => { name.hidden = list.value !== 'new'; if (!name.hidden) name.focus(); } });
  return {
    root: el('div', { class: 'field folder-field' }, el('label', { for: id, text: 'Folder' }), el('div', { class: 'row' }, list, name)),
    sync(folder) {
      const all = listFolders().map((f) => f.name);
      list.replaceChildren(el('option', { value: '', text: 'No folder' }), ...all.map((f) => el('option', { value: `=${f}`, text: f, translate: 'no' })), el('option', { value: 'new', text: 'New folder …' }));
      list.value = all.includes(folder) ? `=${folder}` : ''; name.value = ''; name.hidden = true; name.removeAttribute('aria-invalid');
    },
    get value() { return list.value === 'new' ? cleanName(name.value) : list.value.slice(1); },
    /** A new folder without a name: the field asks for it. */
    unnamed() { if (list.value !== 'new' || cleanName(name.value)) return false; name.setAttribute('aria-invalid', 'true'); name.focus(); return true; },
  };
}

/** "Corelli: Sonata", as an imported piece is called on the practice page and in print. */
export const titleOf = (entry) => [entry.composer, entry.name].filter(Boolean).join(': ');

const order = (a, b) => `${a.composer}\n${a.name}`.localeCompare(`${b.composer}\n${b.name}`, undefined, { numeric: true });
/** The pieces of a folder by composer and name: No. 2 before No. 10. */
export const inFolder = (folder, list = listSaved()) => list.filter((x) => x.folder === folder).sort(order);
/** The piece after this one in its folder; an imported piece outside all folders goes on to the next imported one. null: there is no other. */
export function nextSaved(entry) {
  const list = inFolder(entry.folder).filter((x) => entry.folder || x.source), next = list[(list.findIndex((x) => x.id === entry.id) + 1) % list.length];
  return next && next.id !== entry.id ? next : null;
}
