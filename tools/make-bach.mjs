// Writes src/library/bach.js from the checked readings of task BACH-1. node tools/make-bach.mjs <folder with json files> [another folder ...]
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const ORDER = ['wachet-auf', 'o-haupt', 'bin-ich-gleich', 'jesu-meine-freude', 'nun-danket', 'wie-schoen-leuchtet', 'befiehl-du', 'herzliebster-jesu', 'ich-bins'];
const all = process.argv.slice(2).flatMap((d) => readdirSync(d).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(`${d}/${f}`, 'utf8'))));
const place = (h) => (ORDER.indexOf(h.id) + 100) % 100, q = (x) => JSON.stringify(x);
const group = (h) => (h.kind ? 3 : /^24[45]\//.test(h.bwv) ? 1 : 2);
const body = all.map((h) => ({ ...h, level: group(h) })).sort((a, b) => a.level - b.level || place(a) - place(b) || a.title.localeCompare(b.title, 'de')).map((h) =>
  `  { id: ${q(h.id)}, title: ${q(h.title)}, by: ${q(h.by)}, bwv: ${q(h.bwv)}, key: ${q(h.key)}, metre: '${h.metre}', up: ${h.up},${h.bpm ? ` bpm: ${h.bpm},` : ''} level: ${h.level}, phrases: [${h.phrases.join(', ')}],${h.about ? ` about: ${q(h.about)},` : ''}\n${['S', 'A', 'T', 'B', 'figures'].filter((v) => h[v]).map((v) => `    ${v}: ${q(h[v])}`).join(',\n')} },`).join('\n');
writeFileSync(new URL('../src/library/bach.js', import.meta.url), `// Melodies with Bach's own harmony. Made by tools/make-bach.mjs; sources, licences and checks: SPEC-LIBRARY.md, "Bach". Format as in hymns.js.
// The chorales with figured bass come from the Bach Chorales Figured Bass dataset by Ju, Margot, McKay, Dahn and Fujinaga (CC BY 4.0), changed:
// sung voices only, repeats once, two slips corrected. BWV 269: Mutopia Project, typeset by Laurent Ducos (CC0 1.0).
// Not under the MIT licence of this project: 'air' (Mutopia Project, typeset by Jeff Covey) and 'komm-suesser-tod' (Wikipedia, compared with the print of 1736), both CC BY-SA 4.0.
// by: origin of the tune. The harmony is Bach's. level: 1 Passions, 2 cantatas, oratorio, single chorales, 3 other pieces.
export const BACH = [\n${body}\n];\n`);
console.log(`${all.length} melodies`);
