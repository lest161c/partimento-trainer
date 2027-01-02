// Settings and view: in the browser's storage, in the address (#s=...) and in a file.
import { DEFAULT_SETTINGS, DEFAULT_VIEW } from '../shared/constants.js';
import { isPiece } from '../library/index.js';
import { SOUNDS } from './audio.js';
import { cleanChoice } from '../figuration/index.js';

/** Pictures beside the score; drawn by pictures.js. */
const PICTURE_IDS = ['none', 'tonnetz', 'fifths', 'clock', 'steps', 'lines'];

const STORE = 'partimento-trainer/v1';
/** Display choices of this interface on top of the shared defaults. */
export const VIEW_DEFAULTS = { ...DEFAULT_VIEW, keyboard: true, now: true, size: 1, sound: 'plucked', picture: 'none', figuration: cleanChoice() };
const object = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
/** Only known fields of the right type survive, so that an old or damaged link cannot break the page. */
function merge(base, input) {
  const out = structuredClone(base);
  for (const k of Object.keys(base)) {
    const v = object(input)[k];
    if (v === undefined) continue;
    if (base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) out[k] = merge(base[k], v);
    else if (typeof v === typeof base[k]) out[k] = v;
  }
  return out;
}
/** A romantic combination is piano music: it is heard on the piano and seen with all its voices, unless the reader has chosen something else. [usual, for the piano] */
const PIANO = { sound: ['plucked', 'piano'], realisation: ['guide', 'full'] };
/** The view for a combination of this language. `before` keeps what was lent, so that the next combination of another period has it back; while it is there, the reader's own changes stay. */
export function viewFor(view, language) {
  const { before, ...v } = view, fields = Object.entries(PIANO);
  if (language !== 'romantic') { for (const [k, [, piano]] of fields) if (before?.[k] && v[k] === piano) v[k] = before[k]; return v; }
  if (before) return view;
  const lent = fields.filter(([k, [usual]]) => v[k] === usual);
  for (const [k, [, piano]] of lent) v[k] = piano;
  return { ...v, before: Object.fromEntries(lent.map(([k, [usual]]) => [k, usual])) };
}
export function completeView(input) {
  const v = merge(VIEW_DEFAULTS, input);
  v.figuration = cleanChoice(object(input).figuration); // from the raw input: merge() would drop the older {kind, where}
  const oneOf = (o, k, list, d) => { if (!list.includes(o[k])) o[k] = d; };
  oneOf(v, 'realisation', ['none', 'guide', 'full'], 'guide'); oneOf(v, 'figures', ['none', 'sparse', 'full'], 'full');
  oneOf(v, 'sound', SOUNDS.map((s) => s.id), 'plucked'); oneOf(v.play, 'reveal', ['off', 'bar'], 'off');
  oneOf(v, 'picture', PICTURE_IDS, 'none');
  const b = object(object(input).before), before = Object.fromEntries(Object.entries(PIANO).filter(([k, [usual]]) => b[k] === usual).map(([k, [usual]]) => [k, usual]));
  if (object(input).before) v.before = before;
  v.play.speed = Math.min(1.5, Math.max(0.4, v.play.speed)); v.size = Math.min(1.6, Math.max(0.6, v.size));
  return v;
}
/** Keeps the user's raw choices; normaliseSettings judges them later. */
export function completeSettings(input) {
  const s = object(input), d = structuredClone(DEFAULT_SETTINGS);
  const nested = (k) => ({ ...d[k], ...object(s[k]) });
  const out = { ...d };
  for (const k of Object.keys(d)) if (s[k] !== undefined) out[k] = structuredClone(s[k]);
  for (const k of ['form', 'genre', 'idea', 'surplus', 'motet']) if (s[k] !== undefined && s[k] !== null) out[k] = structuredClone(s[k]); // absent in settings from before there were forms
  out.key = nested('key'); out.modulation = nested('modulation'); out.texture = nested('texture');
  out.blocks = Array.isArray(s.blocks) ? s.blocks.filter((b) => b && typeof b.id === 'string') : d.blocks;
  if (!Array.isArray(out.modulation.targets)) out.modulation.targets = d.modulation.targets;
  return out;
}
export const encode = (data) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(data)))).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
export const decode = (text) => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0))));

/** `shown` describes the exercise on the practice page: its own settings (they may differ from the ones on the settings page), the key it was moved to, the chosen upper voices.
 *  @returns {{settings: object, view: object, shown: {settings: object, tonic: string|null, voicing: number} | null, open: boolean} | null} */
export function readHash(hash) {
  if (!hash.startsWith('#s=')) return null;
  const data = decode(hash.slice(3)); // throws on damaged input
  if (!data || typeof data !== 'object') throw new Error('no settings in the link');
  const { learned, ...state } = unpack(data); // what somebody has learned is not part of a link
  return state;
}
function unpack(data) {
  const d = object(data), settings = completeSettings(d.settings), old = d.open === true ? { settings: d.settings, tonic: d.tonic } : null; // links made before `shown` existed
  const s = d.shown && typeof d.shown === 'object' ? d.shown : old;
  const piece = s && isPiece(s.piece) ? { piece: s.piece } : {};
  const saved = s && typeof s.saved === 'string' ? { saved: s.saved, ...(s.imported === true && { imported: true }) } : {}; // an imported piece is found on the shelf and nowhere else
  const shown = s && { ...piece, ...saved, settings: completeSettings(s.settings), tonic: typeof s.tonic === 'string' ? s.tonic : null, voicing: Number.isInteger(s.voicing) && s.voicing > 0 ? s.voicing : 0 };
  const learned = Array.isArray(d.learned) ? d.learned.filter(isPiece) : [];
  return { settings, view: completeView(d.view), shown, open: d.open === true, learned };
}
/** Learned marks and the place on the reader's own shelf stay here; they are not part of a link. Of an imported piece the link knows nothing. */
export function makeHash({ learned, ...state }) {
  if (state.shown?.imported) Object.assign(state, { shown: null, open: false });
  if (state.shown?.saved) { const { saved, ...shown } = state.shown; state.shown = shown; }
  return `#s=${encode(state)}`;
}
export function load() {
  try { const text = localStorage.getItem(STORE); return text ? unpack(JSON.parse(text)) : null; } catch { return null; }
}
export function save(state) {
  try { localStorage.setItem(STORE, JSON.stringify(state)); } catch { /* private window or full storage: the page works without */ }
}
