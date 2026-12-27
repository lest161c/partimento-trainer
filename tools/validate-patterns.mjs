import { PATTERNS, MODULATIONS } from '../src/engine/pattern-data.js';
import { LINKS } from '../src/engine/pattern-links.js';
import { MEANS_BY_ID, meansOf } from '../src/shared/modulations.js';
import { parseEvents, eventsText, parseSlots } from '../src/engine/pattern-parse.js';
import { degreePc, pitchName } from '../src/shared/pitch.js';
import { BLOCK_BY_ID } from '../src/shared/catalogue.js';
import { voice } from './voicer.mjs';
const verbose = process.argv.includes('-v');
let bad = 0, n = 0;
const all = [...Object.entries(PATTERNS), ...Object.entries(MODULATIONS).map(([k, x]) => [`mod ${k}`, x]), ...Object.entries(LINKS).map(([k, x]) => [`link ${k}`, x])];
for (const [block, vs] of all) for (const v of vs) for (const mode of ['major', 'minor']) {
  const text = eventsText(v, mode);
  if (!text) continue;
  const firsts = [null, ...(v.alt ?? [])];
  for (const alt of firsts) {
    n++;
    let ev = parseEvents(text);
    if (block.startsWith('link')) ev[0].plain = true;
    const name = `${block}/${v.id} ${mode}${alt ? ` alt ${alt}` : ''}`;
    if (alt) ev = [parseEvents(alt)[0], ...ev.slice(1)];
    for (const [k, bar] of [['d', 4], ['t', 3]]) {
      const s = parseSlots(v[k]);
      if (s.length !== ev.length || s.reduce((a, b) => a + b, 0) % bar) { console.log('RHYTHM', name, k, s.length, ev.length, s.reduce((a, b) => a + b, 0)); bad++; }
    }
    for (const e of ev) if (e.tones.filter((t) => t.guide).length !== 1) { console.log('GUIDE', name); bad++; }
    const key = { tonic: { step: 'C', alter: 0 }, mode };
    const info = block.startsWith('link') ? MEANS_BY_ID[meansOf(v.id)] : BLOCK_BY_ID[block];
    for (const nv of [v.maxVoices === 3 ? 2 : 3, 2].filter((x) => x + 1 >= (info?.minVoices ?? 2))) {
      let best = null, fail = 0;
      for (const bo of [2, 3]) for (const to of [4, 5]) for (const nudge of ['C', 'G']) {
        const r = voice(ev, key, nv, { ...degreePc(key, ev[0].bass), octave: bo }, { step: nudge, alter: 0, octave: to }, { idiom: info?.idiom });
        if (r?.sets && (!best || r.cost < best.cost)) best = r; else if (r?.failAt) fail = Math.max(fail, r.failAt);
      }
      if (!best) { console.log(`FAIL ${nv + 1}v`, name, 'at event', fail, ev[fail]?.bass); bad++; }
      else if (verbose && nv === (v.maxVoices === 3 ? 2 : 3)) {
        console.log(`${name} [${nv + 1}v cost ${best.cost}]`);
        console.log('   ' + best.sets.map((s, i) => pitchName(best.bass[i]) + ':' + s.map(pitchName).reverse().join('.')).join('  '));
      }
    }
  }
}
console.log(`${n} pattern realisations checked, ${bad} problems`);
process.exitCode = bad ? 1 : 0;
