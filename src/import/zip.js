// Finds the score in an .mxl archive. Trusts nothing the archive says about itself: what is unpacked is counted while it arrives.
import { ImportError } from './notices.js';

const LATIN = new TextDecoder('latin1'), UTF8 = new TextDecoder();
const SCORE_FILE = /\.(musicxml|xml)$/i, MOST_ENTRIES = 5000;
export const isZip = (b) => b[0] === 0x50 && b[1] === 0x4b && (b[2] === 3 || b[2] === 5) && (b[3] === 4 || b[3] === 6);

let table = null;
function crc32(chunks) {
  table ??= Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  let c = 0xffffffff;
  for (const b of chunks) for (let i = 0; i < b.length; i++) c = table[(c ^ b[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
/** The list at the end of the archive: name -> {at, packed, method, flags, crc}. */
function directory(bytes, view) {
  let end = bytes.length - 22;
  for (const stop = Math.max(0, end - 65535); end >= stop && view.getUint32(end, true) !== 0x06054b50;) end--;
  if (end < 0 || view.getUint32(end, true) !== 0x06054b50) throw new ImportError('damaged');
  const count = Math.min(view.getUint16(end + 10, true), MOST_ENTRIES), entries = new Map();
  let found = 0;
  let at = view.getUint32(end + 16, true);
  for (let i = 0; i < count && at + 46 <= bytes.length && view.getUint32(at, true) === 0x02014b50; i++, found++) {
    const flags = view.getUint16(at + 8, true), nameLength = view.getUint16(at + 28, true), raw = bytes.subarray(at + 46, at + 46 + nameLength);
    const name = (flags & 0x800 ? UTF8 : LATIN).decode(raw).replace(/\\/g, '/');
    entries.set(name, { at: view.getUint32(at + 42, true), packed: view.getUint32(at + 20, true), method: view.getUint16(at + 10, true), flags, crc: view.getUint32(at + 16, true) });
    at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
  }
  if (found < count) throw new ImportError('damaged');
  return entries;
}
async function unpack(bytes, view, entry, limit) {
  const { at, packed, method, flags, crc } = entry;
  if (flags & 1 || at + 30 > bytes.length || view.getUint32(at, true) !== 0x04034b50) throw new ImportError('damaged');
  const start = at + 30 + view.getUint16(at + 26, true) + view.getUint16(at + 28, true), data = bytes.subarray(start, start + packed);
  if (data.length < packed || (method !== 0 && method !== 8)) throw new ImportError('damaged');
  const chunks = [];
  let size = 0;
  if (method === 0) { chunks.push(data); size = data.length; if (size > limit) throw new ImportError('too-big'); }
  else {
    const reader = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    for (;;) {
      let step;
      try { step = await reader.read(); } catch { throw new ImportError('damaged'); }
      if (step.done) break;
      size += step.value.length;
      if (size > limit) { reader.cancel().catch(() => {}); throw new ImportError('too-big'); }
      chunks.push(step.value);
    }
  }
  if (crc32(chunks) !== crc) throw new ImportError('damaged');
  if (chunks.length === 1) return chunks[0];
  const out = new Uint8Array(size);
  let to = 0;
  for (const c of chunks) { out.set(c, to); to += c.length; }
  return out;
}

/** @returns {Promise<Uint8Array>} the MusicXML file in the archive */
export async function scoreInZip(bytes, limit) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), entries = directory(bytes, view);
  const names = [...entries.keys()], own = names.filter((n) => !/^(META-INF|__MACOSX)\/|(^|\/)\./i.test(n) && !n.endsWith('/'));
  if (own.some((n) => /\.mscx$/i.test(n))) throw new ImportError('museScore-file');
  if (own.some((n) => /(^|\/)score\.dat$/i.test(n))) throw new ImportError('finale-file');
  let name = null;
  const list = names.find((n) => n.toLowerCase() === 'meta-inf/container.xml');
  if (list) {
    const text = UTF8.decode(await unpack(bytes, view, entries.get(list), 1 << 20));
    for (const [, path] of text.matchAll(/<(?:[\w.-]+:)?rootfile\s[^>]{0,2000}?full-path\s*=\s*["']([^"']{1,1000})["']/g)) {
      const plain = path.replace(/&amp;/g, '&').replace(/&apos;/g, "'").replace(/\\/g, '/').replace(/^\.?\//, '');
      if (entries.has(plain) && SCORE_FILE.test(plain)) { name = plain; break; }
    }
  }
  name ??= own.find((n) => SCORE_FILE.test(n));
  if (!name) throw new ImportError(own.some((n) => /\.mxl$/i.test(n)) ? 'archive-of-scores' : 'not-a-score');
  return unpack(bytes, view, entries.get(name), limit);
}
