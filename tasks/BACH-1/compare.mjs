// BACH-1d: two independent encodings of the same chorales, note by note. node tasks/BACH-1/compare.mjs [id ...]
import { existsSync, readFileSync, readdirSync } from 'node:fs';
const dir = new URL('./data/', import.meta.url), load = (x, id) => { const f = new URL(`${x}/${id}.json`, dir); return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null; };
const only = process.argv.slice(2), ids = [...new Set(['a', 'c'].flatMap((x) => readdirSync(new URL(x, dir)).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5))))].filter((id) => !only.length || only.includes(id)).sort();
/** Sounding notes as [start, name, length]; ties joined, rests kept. */
export function sounding(text) {
  const out = []; let at = 0, tied = false;
  for (const w of text.trim().split(/\s+/)) {
    const m = /^(r|[A-G](?:#*|b*)\d):([\d.]+)(~?)$/.exec(w); if (!m) throw new Error(`cannot read ${w}`);
    const len = Number(m[2]); if (len <= 0 || len * 8 % 1) throw new Error(`length ${w}`);
    if ((tied || m[1] === 'r') && out.at(-1)?.[1] === m[1]) out.at(-1)[2] += len; else out.push([at, m[1], len]);
    at += len; tied = Boolean(m[3]);
  }
  return out;
}
let same = 0;
for (const id of ids) {
  const a = load('a', id), c = load('c', id), lines = [];
  if (!a || !c) { console.log(`${id}: only in ${a ? 'a' : 'c'}`); continue; }
  for (const k of ['key', 'metre', 'up', 'bwv']) if (String(a[k]) !== String(c[k])) lines.push(`${k}: ${a[k]} | ${c[k]}`);
  if (a.phrases.join() !== c.phrases.join()) lines.push(`phrases: ${a.phrases.join(' ')} | ${c.phrases.join(' ')}`);
  for (const v of 'SATB') {
    const [x, y] = [a, c].map((h) => new Map(sounding(h[v]).map(([t, n, d]) => [t, `${n}:${d}`])));
    const off = [...new Set([...x.keys(), ...y.keys()])].sort((p, q) => p - q).filter((t) => x.get(t) !== y.get(t));
    if (off.length) lines.push(`${v}: ${off.length} differ; ${off.slice(0, 10).map((t) => `@${t} ${x.get(t) ?? '-'} | ${y.get(t) ?? '-'}`).join('; ')}`);
  }
  if (lines.length) console.log(`${id}\n  ${lines.join('\n  ')}`); else { same++; console.log(`${id}: identical`); }
}
console.log(`${same} of ${ids.length} identical`);
