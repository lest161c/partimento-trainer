// Development tool: reads EXAMPLES.md (part of the specification) and writes signatures.js.
// Run after EXAMPLES.md changed: node src/check/make-signatures.mjs   (tests/check.signatures.test.js compares both)
import fs from 'node:fs';
import { pcDegree, degreePc, STEPS, fifths, signatureAlter } from '../shared/pitch.js';
import { fileURLToPath } from 'node:url';

const alterOf = (s) => (s.match(/#/g) ?? []).length - (s.slice(1).match(/b/g) ?? []).length;
export function readExamples(text) {
  const out = {};
  let block = null, variant = null, d = null, t = null, alts = [], maxVoices = 4;
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    let m;
    if ((m = /^## Modulation (\S+)/.exec(l))) block = m[1];
    else if ((m = /^## (\w+):/.exec(l))) block = m[1];
    else if ((m = /^\*\*(\w+)\*\*\s+d: ([\d |]+?)\s+·\s+t: ([\d |]+?)(?:\s+·.*)?$/.exec(l))) {
      variant = m[1];
      const slots = (s) => s.split(/[ |]+/).filter(Boolean).map(Number);
      d = slots(m[2]); t = slots(m[3]);
      maxVoices = /at most 3 voices/.test(l) ? 3 : 4;
      const a = /other first events: (.*)$/.exec(l);
      alts = a ? a[1].split(', ').map((x) => { const y = /^([#b]?\d)\((.*)\)$/.exec(x); return { bass: y[1], tones: y[2].split(' ').map((z) => z.replace(/[*?^_]/g, '')), top: y[2].split(' ').find((z) => z.includes('*')).replace(/[*?^_]/g, '') }; }) : [];
    } else if ((m = /^- (major|minor): bass (.*); top (.*)$/.exec(l))) {
      const mode = m[1], bass = m[2].split(' '), top = m[3].split(' ');
      const key = { tonic: { step: 'C', alter: 0 }, mode };
      const chords = lines[i + 1].trim().split(' · ').map((c) => c.split(' ').pop().split('.').map((n) => pcDegree(key, { step: n[0], alter: alterOf(n) })));
      const events = bass.map((b, k) => ({ bass: b === '~' ? null : b, top: top[k], tones: [...new Set(chords[k])] }));
      events.forEach((e, k) => { e.held = e.bass === null; if (e.held) e.bass = events[k - 1].bass; });
      // tones that are written as figures although the four-voice example has no room for them
      lines[i + 1].trim().split(' · ').forEach((c, k) => {
        const root = degreePc(key, events[k].bass);
        for (const f of (/\[(.*)\]/.exec(c)?.[1] ?? '').split('/').filter(Boolean)) {
          const [, sign, n] = /^([#bn]?)(\d*)$/.exec(f), step = STEPS[(STEPS.indexOf(root.step) + (Number(n) || 3) - 1) % 7];
          const d = pcDegree(key, { step, alter: { '#': 1, b: -1, n: 0 }[sign] ?? signatureAlter(fifths(key), step) });
          if (sign && d !== events[k].bass && !events[k].tones.includes(d)) events[k].tones.push(d);
        }
      });
      (out[block] ??= []).push({ variant, mode, d, t, maxVoices, alts, events });
    }
  }
  return out;
}
export const render = (sig) => `// Degrees of every block variant, typed from EXAMPLES.md by make-signatures.mjs. Do not edit.
// event = [bass, top, held, upper degrees]
const e = (bass, top, held, ...tones) => ({ bass, top, held: Boolean(held), tones });
export const SIGNATURES = {
${Object.entries(sig).map(([id, vs]) => `  '${id}': [\n${vs.map((v) => `    { variant: '${v.variant}', mode: '${v.mode}', maxVoices: ${v.maxVoices}, d: [${v.d}], t: [${v.t}], alts: ${JSON.stringify(v.alts)},\n      events: [${v.events.map((x) => `e('${x.bass}', '${x.top}', ${x.held ? 1 : 0}, ${x.tones.map((y) => `'${y}'`).join(', ')})`).join(', ')}] },`).join('\n')}\n  ],`).join('\n')}
};
`;
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const sig = readExamples(fs.readFileSync(new URL('../../EXAMPLES.md', import.meta.url), 'utf8'));
  fs.writeFileSync(new URL('./signatures.js', import.meta.url), render(sig));
  console.log(`${Object.keys(sig).length} blocks, ${Object.values(sig).flat().length} variants`);
}
