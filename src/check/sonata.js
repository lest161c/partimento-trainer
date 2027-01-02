// Judges a slow movement (src/sonata) without knowing how it was made. Imports only src/shared and src/check.
import { METRES } from '../shared/constants.js';
import { div, frac, mod, toNumber } from '../shared/fraction.js';
import { degreePc, dia, midi, samePc } from '../shared/pitch.js';
import { PARTS, SONATA_BARS } from '../shared/sonata.js';
import { VOICE_NAME } from './context.js';
import { expectedFigures } from './rules/harmony.js';
import { structure } from './rules/structure.js';

const num = toNumber, EPS = 1e-6, RANGE = { S: [55, 88], A: [52, 88], T: [45, 72], B: [36, 65] };
/** Notes with their ties joined; prev and next only without a rest between. */
function linesOf(ex) {
  return Object.fromEntries(ex.voices.map(({ id: v }) => {
    const list = [];
    for (const n of ex.notes[v]) {
      if (!n.pitch) continue; const start = num(n.start), end = start + num(n.dur), last = list.at(-1);
      if (n.tieStop && last) { last.end = end; if (n.role === 'suspension') last.hangs ??= start; } else list.push({ v, id: n.id, p: n.pitch, start, end, role: n.role });
    }
    list.forEach((n, i) => { const a = list[i - 1], b = list[i + 1]; n.prev = a && a.end > n.start - EPS ? a : null; n.next = b && b.start < n.end + EPS ? b : null; n.i = i; n.line = list; });
    return [v, list];
  }));
}
const at = (line, t) => line.findLast((n) => n.start <= t + EPS && n.end > t + EPS) ?? null;
const perfect = (x, y) => { const [a, b] = midi(x) >= midi(y) ? [x, y] : [y, x], m = (midi(a) - midi(b)) % 12, d = (dia(a) - dia(b)) % 7; return m === 7 && d === 4 ? 5 : m === 0 && d === 0 ? 8 : 0; };
const pairs = (ids) => ids.flatMap((a, i) => ids.slice(i + 1).map((b) => [a, b]));

const RULES = {
  settings(c, say) {
    const s = c.ex.settings; if (!SONATA_BARS.includes(c.ex.bars) || c.ex.bars !== s.bars || c.ex.metre !== s.metre) say('error', 'Length or metre are not those of the settings', 0);
    if (c.ids.length !== s.texture.voices) say('error', 'The number of voices is not that of the settings', 0);
  },
  range(c, say) { for (const v of c.ids) for (const n of c.lines[v]) if (midi(n.p) < RANGE[v][0] || midi(n.p) > RANGE[v][1]) say('error', 'Out of the range of the voice', n.start, [v], [n]); },
  parallels(c, say) {
    for (const [v, w] of pairs(c.ids)) for (const t of c.attacks) {
      const a = at(c.lines[v], t), b = at(c.lines[w], t), x = t > 0 && at(c.lines[v], t - 0.01), y = t > 0 && at(c.lines[w], t - 0.01);
      if (!a || !b || !x || !y || midi(a.p) === midi(x.p) || midi(b.p) === midi(y.p) || (midi(a.p) >= midi(b.p)) !== (midi(x.p) >= midi(y.p))) continue;
      const k = perfect(a.p, b.p); if (k && k === perfect(x.p, y.p)) say('error', k === 5 ? 'Parallel fifths' : 'Parallel octaves', t, [v, w], [a, b]);
    }
  },
  under_bass(c, say) { for (const v of c.ids) if (v !== 'B') for (const t of c.attacks) { const a = at(c.lines[v], t), b = at(c.lines.B, t); if (a && b && midi(a.p) < midi(b.p)) say('error', 'A voice goes under the bass', t, [v], [a, b]); } },
  melodic_step(c, say) { for (const v of c.ids) for (const n of c.lines[v]) if (n.prev && Math.abs(dia(n.p) - dia(n.prev.p)) === 1 && Math.abs(midi(n.p) - midi(n.prev.p)) === 3) say('error', 'Augmented second', n.start, [v], [n.prev, n]); },
  suspension(c, say) {
    for (const v of c.ids) for (const n of c.lines[v]) {
      if (n.hangs === undefined) continue; const after = n.line.slice(n.i + 1).filter((x) => x.start < n.end + 1.5 + EPS), goal = dia(n.p) - 1;
      if (!after.some((x) => dia(x.p) === goal) && !(after[0] && Math.abs(dia(after[0].p) - dia(n.p)) <= 1)) say('warning', 'The suspended note does not fall by step', n.hangs, [v], [n]);
    }
  },
  harmony_match(c, say) {
    for (const h of c.ex.harmonies) {
      const t = num(h.start), low = at(c.lines.B, t), names = [h.bass, ...h.tones].map((d) => degreePc(h.key, d)), sound = c.ids.map((v) => at(c.lines[v], t)).filter(Boolean);
      if (low && low.role === 'chord' && low.start >= t - EPS && !names.some((q) => samePc(q, low.p))) say('error', 'The bass does not belong to its figures', t, ['B'], [low]);
      for (const n of sound) if (n.v !== 'B' && (n.role === 'chord' && n.start >= t - EPS) && !names.some((q) => samePc(q, n.p))) say('error', 'A note does not belong to the figures', t, [n.v], [n]);
    }
  },
  figures(c, say) {
    const key = (l) => l.map((f) => `${f.number}/${f.accidental}`).join(), H = c.ex.harmonies;
    H.forEach((h, i) => { if (key(expectedFigures(h, H[i - 1], H[i + 1], c.ex.key)) !== key(h.figures)) say('error', 'The figures do not name the harmony', num(h.start)); });
  },
  close(c, say) {
    const home = c.ex.key, last = c.length - 1, all = c.ids.map((v) => at(c.lines[v], last)).filter(Boolean), third = degreePc(home, '3'), low = at(c.lines.B, last);
    if (!low || !samePc(low.p, home.tonic)) say('error', 'The last bass note is not the tonic', last, ['B'], [low]);
    else if (!low.prev || !samePc(low.prev.p, degreePc(home, '5'))) say('warning', 'The bass does not reach the end from the fifth degree', low.start, ['B'], [low]);
    if (!all.some((n) => samePc(n.p, third))) say('warning', 'The last chord has no third', last);
  },
  /** The theme must come home so that one hears it. */
  return(c, say) {
    const facts = c.ex.sonata?.parts ?? [], first = facts[0], home = facts.at(-1);
    if (first?.part !== 'theme' || home?.part !== 'return' || facts.some((x) => !PARTS[x.part])) return say('error', 'Theme and return are not marked', 0);
    if (c.ex.sonata.detail === 'chords') return undefined;
    const head = (from) => ['S', 'A'].map((v) => c.lines[v].filter((n) => n.start >= from - EPS && n.start < from + 2.5).map((n) => `${n.p.step}${n.p.alter}`).join(' ')), a = head(num(first.start)), b = head(num(home.start));
    if (!a.some((x, i) => x && b[i] === x)) say('warning', 'The theme is hard to recognise when it comes back', num(home.start), ['S']);
    return undefined;
  },
};
export const SONATA_RULE_IDS = ['structure', ...Object.keys(RULES)];
const RANK = { error: 0, warning: 1, info: 2 };

/** @param {import('../shared/types').Exercise} ex @returns {import('../shared/types').CheckReport} */
export function checkSonata(ex) {
  const broken = (rule, e) => ({ rule, severity: 'error', message: `The rule could not be evaluated: ${e.message}`, start: [0, 1], end: [0, 1], voices: [], notes: [], block: null });
  let findings; const rulesRun = ['structure'];
  try { findings = structure(ex); } catch (e) { findings = [broken('structure', e)]; }
  if (!findings.length) {
    const M = METRES[ex.metre], lines = linesOf(ex), ids = ex.voices.map((v) => v.id), length = num(ex.length), attacks = [...new Set(ids.flatMap((v) => lines[v].map((n) => n.start)))].sort((a, b) => a - b), seen = new Set();
    for (const [rule, test] of Object.entries(RULES)) {
      const say = (severity, text, t, voices = [], notes = []) => {
        const start = frac(Math.round(t * 16), 16), sign = [rule, t, voices.join('')].join('|'); if (seen.has(sign)) return; seen.add(sign);
        const beat = num(div(mod(start, M.bar), M.beat)) + 1, where = `bar ${Math.floor(t / num(M.bar)) + 1}, beat ${Number.isInteger(beat) ? beat : beat.toFixed(2).replace(/0$/, '')}`, names = voices.map((v) => VOICE_NAME[v] ?? v), who = names.length === 2 ? ` between ${names.join(' and ')}` : names.length ? ` in the ${names[0]}` : '', list = notes.filter(Boolean);
        findings.push({ rule, severity, message: `${text}${who}, ${where}`, start, end: frac(Math.round(Math.max(t, ...list.map((n) => n.end)) * 16), 16), voices, notes: list.map((n) => n.id), block: ex.blocks.findLast((b) => num(b.start) <= t + EPS)?.index ?? null });
      };
      try { RULES[rule]({ ex, lines, ids, length, attacks }, say); } catch (e) { findings.push(broken(rule, e)); }
      rulesRun.push(rule);
    }
  }
  findings.sort((a, b) => RANK[a.severity] - RANK[b.severity] || num(a.start) - num(b.start));
  const count = (s) => findings.filter((f) => f.severity === s).length;
  return { ok: count('error') === 0, errors: count('error'), warnings: count('warning'), findings, rulesRun };
}
