// The reader's own shelf: saved pieces in the browser's storage, and as a file.
// A composed exercise is kept note by note, not only as settings: a later version of the composer cannot change it.
import { completeSettings, completeView } from './storage.js';
import { PIECE_BY_ID } from '../library/build.js';

const STORE = 'partimento-trainer/pieces/v1', FORMAT = 'partimento-trainer-pieces';
const base64 = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(s); };
const through = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
export async function pack(data) {
  const bytes = new TextEncoder().encode(JSON.stringify(data));
  return typeof CompressionStream === 'undefined' ? `j:${base64(bytes)}` : `g:${base64(await through(bytes, new CompressionStream('gzip')))}`;
}
export async function unpackData(text) {
  const bytes = Uint8Array.from(atob(text.slice(2)), (c) => c.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(text.startsWith('g:') ? await through(bytes, new DecompressionStream('gzip')) : bytes));
}
export const cleanTags = (text) => [...new Set((Array.isArray(text) ? text : String(text).split(/[,#]/)).map((t) => String(t).trim().toLowerCase().slice(0, 30)).filter(Boolean))].slice(0, 12);
const string = (x, d = '') => (typeof x === 'string' ? x.slice(0, 120) : d);
/** One entry from storage or from a file, or null if it cannot be used. */
export function cleanEntry(x) {
  if (!x || typeof x !== 'object' || typeof x.id !== 'string' || !/^[\w-]{1,40}$/.test(x.id)) return null;
  const piece = typeof x.piece === 'string' && PIECE_BY_ID[x.piece] ? x.piece : null, data = typeof x.data === 'string' && /^[gj]:[\w+/=]+$/.test(x.data) ? x.data : null;
  if (!piece && !data) return null;
  const about = x.about && typeof x.about === 'object' ? x.about : {}, view = completeView({ figuration: x.figuration });
  return { id: x.id, name: string(x.name).trim() || 'Untitled', tags: cleanTags(Array.isArray(x.tags) ? x.tags : []), saved: Number.isFinite(x.saved) ? x.saved : 0, piece, data, settings: completeSettings(x.settings),
    tonic: typeof x.tonic === 'string' ? x.tonic : null, voicing: Number.isInteger(x.voicing) && x.voicing > 0 ? x.voicing : 0, figuration: view.figuration,
    about: { key: string(about.key), metre: string(about.metre), bars: Number.isInteger(about.bars) ? about.bars : 0, tags: cleanTags(Array.isArray(about.tags) ? about.tags : []), incipit: Array.isArray(about.incipit) ? about.incipit.slice(0, 12).filter((n) => Array.isArray(n) && n.length === 2 && n.every(Number.isFinite)) : [] } };
}
/** The saved pieces, newest first. */
export function listSaved() {
  try { return (JSON.parse(localStorage.getItem(STORE)) ?? []).map(cleanEntry).filter(Boolean).sort((a, b) => b.saved - a.saved); } catch { return []; }
}
/** @returns {boolean} whether the browser has really kept it */
function write(list) {
  try { const text = JSON.stringify(list); localStorage.setItem(STORE, text); return localStorage.getItem(STORE) === text; } catch { return false; }
}
export function putSaved(entry) {
  globalThis.navigator?.storage?.persist?.().catch?.(() => {}); // asks the browser not to clear the shelf when space is short
  return write([cleanEntry(entry), ...listSaved().filter((x) => x.id !== entry.id)]);
}
export const removeSaved = (id) => write(listSaved().filter((x) => x.id !== id));
export const savedFile = () => JSON.stringify({ format: FORMAT, version: 1, pieces: listSaved() }, null, 1);
/** Adds the pieces of a file; a piece with the same id is replaced only by a newer one. @returns {number} how many were taken */
export function readSavedFile(text) {
  const data = JSON.parse(text);
  if (data?.format !== FORMAT || !Array.isArray(data.pieces)) throw new Error('not a file of saved pieces');
  const now = new Map(listSaved().map((x) => [x.id, x])); let n = 0;
  for (const x of data.pieces.map(cleanEntry)) if (x && !(now.get(x.id)?.saved >= x.saved)) { now.set(x.id, x); n++; }
  if (n && !write([...now.values()])) throw new Error('the browser has no room for them');
  return n;
}
export const newId = () => `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
