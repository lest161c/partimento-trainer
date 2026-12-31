// Judges a motet without knowing how it was made. Imports only src/shared and src/check. Contract and rules: SPEC-MOTET.md.
import { METRES } from '../shared/constants.js';
import { div, frac, mod, toNumber } from '../shared/fraction.js';
import { VOICE_NAME } from './context.js';
import { linesOf, makeView, num } from './motet/lines.js';
import { COUNTERPOINT, dissonances, ficta, suspension } from './motet/counterpoint.js';
import { LIBERTIES, SHAPE, shape } from './motet/shape.js';
import { CLAIMS } from './motet/claims.js';
import { STYLE } from './motet/style.js';
import { TUNE } from './motet/tune.js';
import { FINISH } from './motet/finish.js';

/** Accidentals are at home near a cadence and in the last chord. */
const accidentals = ({ ex, view }, say) => ficta(view, say, (t) => t >= view.length - 8 || ex.motet.cadences.some((c) => Math.abs(num(c.start) - t) <= 4));
/** A note marked as a suspension must be one; if not, say what is wrong with it. */
const WRONG = {
  unprepared: 'The suspended note is already a dissonance when it begins', late: 'The suspended note is prepared too shortly', weak: 'The suspension falls on a weak beat',
  unresolved: 'The suspended note does not fall by step', 'late resolution': 'The suspended note resolves too late', restruck: 'The suspended note is struck again instead of held',
};
function roles({ view }, say) {
  const all = dissonances(view), real = new Set(all.filter((d) => d.kind === 'suspension' || (!view.old && d.fault === 'restruck')).map((d) => d.note));
  for (const v of view.voices) for (const n of view.lines[v]) {
    if (!n.roles.includes('suspension') || real.has(n)) continue;
    const mine = all.filter((d) => d.x === n || d.y === n), held = mine.find((d) => d.t > n.start), fault = mine.find((d) => d.note === n && WRONG[d.fault])?.fault ?? (mine.some((d) => d.t === n.start) ? 'unprepared' : held && suspension(view, n, held.t).fault);
    say('role', 'warning', WRONG[fault] ?? 'Marked as a suspension, but it is not dissonant with any voice', n.start, [v], [n]);
  }
}
const RULES = [...SHAPE, ...COUNTERPOINT.map(([ids, test]) => [ids, ({ view }, say) => test(view, say)]), [['ficta'], accidentals], [['role'], roles], ...CLAIMS, ...STYLE, ...FINISH, ...TUNE];
export const MOTET_RULE_IDS = ['structure', ...RULES.flatMap(([ids]) => ids), 'liberty'];
const RANK = { error: 0, warning: 1, info: 2 };

/** @param {import('../shared/types').Exercise} ex @returns {import('../shared/types').CheckReport} */
export function checkMotet(ex) {
  let findings; const rulesRun = ['structure'];
  const broken = (rule, e) => ({ rule, severity: 'error', message: `The rule could not be evaluated: ${e.message}`, start: [0, 1], end: [0, 1], voices: [], notes: [], block: null });
  try { findings = shape(ex); } catch (e) { findings = [broken('structure', e)]; }
  if (!findings.length) {
    try { findings = rules(ex, rulesRun, broken); } catch (e) { findings = [broken('structure', e)]; }
  }
  findings.sort((a, b) => RANK[a.severity] - RANK[b.severity] || num(a.start) - num(b.start));
  const errors = findings.filter((f) => f.severity === 'error').length;
  return { ok: errors === 0, errors, warnings: findings.filter((f) => f.severity === 'warning').length, findings, rulesRun };
}

function rules(ex, rulesRun, broken) {
  const findings = [], seen = new Set(), M = METRES[ex.metre], manner = ex.settings.motet?.manner ?? ex.motet.manner;
  const view = makeView({ voices: ex.voices.map((v) => v.id), lines: linesOf(ex), length: num(ex.length), bar: num(M.bar), manner, sig: ex.fifths }), liberties = [];
  const where = (t) => { const beat = toNumber(div(mod(t, M.bar), M.beat)) + 1; return `bar ${Math.floor(num(t) / view.bar) + 1}, beat ${Number.isInteger(beat) ? beat : beat.toFixed(2).replace(/0$/, '')}`; };
  const say = (rule, severity, text, time, voices = [], notes = [], { liberty = false } = {}) => {
    const t = frac(Math.round(time * 16), 16), id = [rule, time, voices.join('')].join('|') + (voices.length ? '' : text), list = notes.filter(Boolean);
    if (seen.has(id)) return;
    seen.add(id);
    const names = voices.map((v) => VOICE_NAME[v] ?? v), who = names.length === 2 ? ` between ${names.join(' and ')}` : names.length ? ` in the ${names.join(', ')}` : '';
    const end = list.length ? Math.max(time, ...list.map((n) => n.end ?? num(n.start) + num(n.dur))) : time, block = ex.blocks.findLast((b) => num(b.start) <= time && num(b.end) > time)?.index ?? null;
    const f = { rule, severity, message: `${text}${who}, ${where(t)}`, start: t, end: frac(Math.round(end * 16), 16), voices, notes: list.map((n) => n.id), block };
    findings.push(f);
    if (liberty && manner === 'schuetz') liberties.push(f);
  };
  for (const [ids, test] of RULES) {
    try { test({ ex, view }, say); } catch (e) { findings.push(broken(ids[0], e)); }
    rulesRun.push(...ids);
  }
  // what is marked must be there, and what is there must be marked
  const marked = ex.motet.liberties ?? [], of = (l) => liberties.find((f) => f.rule === LIBERTIES[l.kind] && f.notes.includes(l.note));
  if (marked.length && manner !== 'schuetz') say('liberty', 'error', 'Liberties belong to the manner of Schütz only', 0);
  else for (const l of marked) if (!of(l)) say('liberty', 'error', `A liberty is marked on ${l.note}, but the notes do not show it`, 0);
  for (const f of liberties) if (!marked.some((l) => of(l) === f)) say('liberty', 'error', 'A liberty that is not marked', num(f.start), f.voices, []);
  rulesRun.push('liberty');
  // Schütz may take up to three liberties: a falling diminished fourth, a chromatic step, a suspension struck again
  liberties.sort((a, b) => num(a.start) - num(b.start)).forEach((f, i) => { f.severity = i < 3 ? 'info' : 'error'; });
  return findings;
}
