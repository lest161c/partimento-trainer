// BACH-1d: the shipped reading (S) against the two check readings a and c. Pitch at every eighth; ties and repeated notes do not matter here.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
const dir = new URL('./data/', import.meta.url), load = (x, id) => { const f = new URL(`${x}/${id}.json`, dir); return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null; };
const grid = (t, k = 1) => t.trim().split(/\s+/).flatMap((w) => { const [n, l] = w.replace('~', '').split(':'); return Array(Math.round(Number(l) * 8 * k)).fill(n); });
for (const f of readdirSync(new URL('ship/', dir))) {
  const id = f.slice(0, -5), s = load('ship', id), out = [];
  for (const x of ['a', 'c']) {
    const o = load(x, id); if (!o) continue;
    if (o.bwv.replace(/\s|BWV/g, '') !== s.bwv) { out.push(`${x}: other setting (${o.bwv})`); continue; }
    const k = s.metre === '2/2' && o.metre === '4/4' ? 2 : 1;
    for (const v of 'SATB') {
      const p = grid(s[v]), q = grid(o[v], k), bad = [];
      if (p.length !== q.length) { out.push(`${x} ${v}: length ${p.length / 8} | ${q.length / 8}`); continue; }
      for (let i = 0; i < p.length; i++) if (p[i] !== q[i] && (!bad.length || bad.at(-1)[1] !== p[i] || bad.at(-1)[2] !== q[i])) bad.push([i / 8, p[i], q[i]]);
      if (bad.length) out.push(`${x} ${v}: ${bad.map(([t, a, b]) => `@${t} ${a}|${b}`).join(' ')}`);
    }
  }
  console.log(`${id}${out.length ? `\n  ${out.join('\n  ')}` : load('a', id) || load('c', id) ? ': agrees' : ': no check reading'}`);
}
