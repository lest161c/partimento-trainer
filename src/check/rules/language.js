// Rules of the harmonic languages, SPEC-LANGUAGES.md. What a language allows elsewhere is asked for here:
// chords that shift must keep their shape in all voices; blocks belong to the language.
import { BLOCK_BY_ID, inLanguage } from '../../shared/catalogue.js';
import { cmp } from '../../shared/fraction.js';
import { dia } from '../../shared/pitch.js';
import { endOf } from '../context.js';

export function language(cx) {
  const { ex } = cx, name = ex.settings.language ?? 'baroque';
  for (const b of ex.blocks) {
    if (/^mod_/.test(b.id)) continue;
    if (!BLOCK_BY_ID[b.id] || !inLanguage(b.id, name)) cx.report('language', 'error', `${b.label ?? b.id} does not belong to the ${cx.language.label} language`, b.start, b.end, [], [], b.index);
    const least = BLOCK_BY_ID[b.id]?.minVoices ?? 2;
    if (cx.voices.length < least) cx.report('language', 'error', `${b.label ?? b.id} needs ${least} voices`, b.start, b.end, [], [], b.index);
  }
  for (let i = 1; i < cx.chords.length; i++) {
    const { h } = cx.chords[i];
    if (!cx.isShift(h.start)) continue;
    const moves = cx.voices.map((v) => {
      const list = ex.notes[v].filter((n) => cmp(n.start, h.start) <= 0), a = cx.before(v, h.start), b = list.at(-1);
      return { v, a, b, d: a?.pitch && b?.pitch ? dia(b.pitch) - dia(a.pitch) : null };
    });
    const top = moves[0].d;
    for (const m of moves.slice(1)) {
      const fits = m.v === 'B' ? m.d === 0 || (m.d !== null && (m.d - top) % 7 === 0) : m.d === top;
      if (!top || !fits) cx.report('language', 'error', 'The chord does not move as one shape', h.start, endOf(h), ['S', m.v], [moves[0].b, m.b]);
    }
  }
}
