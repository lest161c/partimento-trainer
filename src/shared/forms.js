// Musical forms (SPEC-FORMS.md): which phrases follow each other, where they close, in which key, and what comes back.
// A phrase is written motif + bars + close + key, e.g. "b4f@n!":
//   close  h = open on 5, o = open in some way, f = full cadence, x = any rest on the tonic, c = coda after the last cadence
//   key    none = home, @n = the nearest key (5, or 3 in minor), @o = another key, @p = a third one
//   !      the phrase begins in the old key and turns; without it the last bar of the phrase before leads over
//   ~m     closes with the cadence of motif m
// A motif that was heard before returns: whole if length and close are the same, otherwise its first half.
import { LENGTHS, METRES } from './constants.js';

const ALL = ['baroque', 'renaissance', 'romantic', 'impressionist'], REP = (n, s) => Array.from({ length: n }, (_, i) => [String(i + 1), s]);
export const FORMS = [
  { id: 'period', label: 'Period', scheme: "a a'", languages: ALL, hint: 'Question and answer: the first half stays open, the second begins alike and closes',
    plans: { 6: [['a', 'a3h'], ["a'", 'a3f']], 8: [['a', 'a4h'], ["a'", 'a4f']], 12: [['a', 'a6h'], ["a'", 'a6f']], 16: [['a', 'a4o b4h'], ["a'", 'a4o b4f']], 24: [['a', 'a4o b4o c4h'], ["a'", 'a4o b4o c4f']] } },
  { id: 'sentence', label: 'Sentence', scheme: 'i i – c', languages: ['baroque', 'romantic', 'impressionist'], hint: 'An idea, the idea again, then a continuation of double length that drives to the cadence',
    plans: { 8: [['i', 'i2x'], ['i', 'i2x'], ['c', 'c4f']], 12: [['i', 'i3x'], ['i', 'i3x'], ['c', 'c6f']], 16: [['i', 'i4x'], ['i', 'i4x'], ['c', 'c4o d4f']], 24: [['i', 'i6x'], ['i', 'i6x'], ['c', 'c6o d6f']] } },
  { id: 'binary', label: 'Two-part form', scheme: 'A B', languages: ['baroque', 'romantic'], keys: true, hint: 'The first part travels to a new key, the second finds the way home; both close alike',
    plans: { 8: [['A', 'a4f@n!'], ['B', 'b4f!']], 12: [['A', 'a4f@n!'], ['B', 'b4h! c4f']], 16: [['A', 'a4h b4f@n!'], ['B', 'c4h! d4f~b']], 24: [['A', 'a4h b4f@n!'], ['B', 'c4f@o! d4h! e4h f4f~b']], 32: [['A', 'a4h b4h a4h c4f@n!'], ['B', 'd4f@o! e4h! g4h f4f~c']] } },
  { id: 'rounded', label: 'Rounded two-part form', scheme: 'A B A\'', languages: ['baroque', 'romantic'], keys: true, hint: 'Like the two-part form, but the beginning comes back in the second part',
    plans: { 12: [['A', 'a4f@n!'], ['B', 'b4h!'], ["A'", 'a4f']], 16: [['A', 'a4h b4f@n!'], ['B', 'c4h!'], ["A'", 'a4f~b']], 24: [['A', 'a4h b4f@n!'], ['B', 'c4f@o! d4h!'], ["A'", 'a4h b4f~b']], 32: [['A', 'a4h b4f@n!'], ['B', 'c4f@o! d4f@p! e4h!'], ["A'", 'a4h f4h b4f~b']] } },
  { id: 'ternary', label: 'Three-part form (da capo)', scheme: 'A B A', languages: ['baroque', 'romantic', 'impressionist'], hint: 'A closed first part, a middle part in another key, and the first part again',
    plans: { 12: [['A', 'a4f'], ['B', 'b4f@o'], ['A', 'a4f']], 16: [['A', 'a4f'], ['B', 'b4f@o c4h!'], ['A', 'a4f']], 24: [['A', 'a4h a4f'], ['B', 'b4f@o c4f@o'], ['A', 'a4h a4f']], 32: [['A', 'a4h b4h a4f'], ['B', 'c4f@o d4h!'], ['A', 'a4h b4h a4f']] } },
  { id: 'song', label: 'Song form', scheme: 'A A B A', languages: ['romantic', 'impressionist'], hint: 'The tune twice, a bridge, the tune once more',
    plans: { 16: [['A', 'a4f'], ['A', 'a4f'], ['B', 'b4f@o'], ['A', 'a4f']], 32: [['A', 'a4h a4f'], ['A', 'a4h a4f'], ['B', 'b4f@o c4h!'], ['A', 'a4h a4f']] } },
  { id: 'rondo', label: 'Rondo', scheme: 'A B A C A', languages: ['baroque', 'romantic'], hint: 'A refrain that always returns at home, with couplets in other keys between',
    plans: { 24: [['A', 'a4f'], ['B', 'b4f@n'], ['A', 'a4f'], ['C', 'c4f@o d4h!'], ['A', 'a4f']], 32: [['A', 'a4h a4f'], ['B', 'b4f@n'], ['A', 'a4h a4f'], ['C', 'c4f@o'], ['A', 'a4h a4f']] } },
  { id: 'ritornello', label: 'Ritornello form', scheme: 'R E R E R', languages: ['baroque'], keys: true, hint: 'The opening returns in other keys, as in a concerto; the episodes travel between',
    plans: { 16: [['R', 'a4f'], ['E', 'b4f@n!'], ['R', 'a4f@n'], ['R', 'a4f']], 24: [['R', 'a4f'], ['E', 'b4f@n!'], ['R', 'a4f@n'], ['E', 'c4f@o! d4h!'], ['R', 'a4f']], 32: [['R', 'a4h r4f'], ['E', 'b4f@n!'], ['R', 'a4f@n'], ['E', 'c4f@o! d4h!'], ['R', 'a4h r4f']] } },
  { id: 'bar', label: 'Bar form', scheme: 'A A B', languages: ['renaissance', 'baroque'], hint: 'Two equal verses and a longer answer, as in many chorales',
    plans: { 12: [['A', 'a4f'], ['A', 'a4f'], ['B', 'b4f~a']], 16: [['A', 'a4f'], ['A', 'a4f'], ['B', 'b4f@o c4f!~a']], 24: [['A', 'a4h b4f'], ['A', 'a4h b4f'], ['B', 'c4f@o d4f!~b']], 32: [['A', 'a4h b4f'], ['A', 'a4h b4f'], ['B', 'c4f@o d4h! e4h f4f~b']] } },
  { id: 'strains', label: 'Dance in strains', scheme: 'A A B B (C C)', languages: ['renaissance', 'baroque'], hint: 'Two or three closed strains, each played twice',
    plans: { 16: [['A', 'a4f'], ['A', 'a4f'], ['B', 'b4f'], ['B', 'b4f']], 24: [['A', 'a4f'], ['A', 'a4f'], ['B', 'b4f@n'], ['B', 'b4f@n'], ['C', 'c4f'], ['C', 'c4f']], 32: [['A', 'a4h b4f'], ['A', 'a4h b4f'], ['B', 'c4f@n d4f!'], ['B', 'c4f@n d4f!']] } },
  { id: 'ground', label: 'Variations on a ground', scheme: '1 2 3 …', languages: ['renaissance', 'baroque', 'romantic'], still: true, hint: 'The same bass again and again, the upper voices more lively each time',
    plans: { 8: REP(2, 'g4f'), 12: REP(3, 'g4f'), 16: REP(4, 'g4f'), 24: REP(6, 'g4f'), 32: REP(4, 'g8f') } },
  // Not made of phrases: composed by src/motet, judged by src/check/motet.js. `auto` never takes it, because it has no plan.
  { id: 'points', label: 'Points of imitation', scheme: '1 2 3 …', languages: ['renaissance'], own: true, lengths: [12, 16, 24, 32], hint: 'A motet: each phrase has a motif of its own that passes through all voices, and the next phrase begins before the last has ended', plans: {} },
  // Composed by src/sonata, judged by src/check/sonata.js.
  { id: 'sonata', label: 'Slow sonata movement', scheme: 'A A B C A', languages: ['baroque'], own: true, lengths: [12, 16, 24], hint: 'After Corelli: a theme, its answer in a near key, a climb to the highest note, the cadence, and the theme at home again', plans: {} },
];
export const FORM_BY_ID = Object.fromEntries(FORMS.map((f) => [f.id, f]));
export const RETURNS = [['same', 'As before'], ['varied', 'With ornaments']];

const HOME = { 3: 'a3f', 4: 'a4f', 6: 'a6f', 8: 'a4h a4f', 12: 'a4h b4h a4f', 16: 'a4h b4h a4h c4f' };
/** Bars of each part: all the same where that divides; otherwise four each, and what is left goes to the parts that are heard least. */
function sizes(L, F) {
  const even = F / L.length;
  if (HOME[even]) return Object.fromEntries(L.map((c) => [c, even]));
  const times = (c) => L.filter((x) => x === c).length, own = Object.fromEntries(L.map((c) => [c, 4])), order = [...new Set(L)].reverse().sort((a, b) => times(a) - times(b));
  let left = F - 4 * L.length;
  for (let moved = true; left > 0 && moved;) { moved = false; for (const c of order) if (4 * times(c) <= left && own[c] < 16) { own[c] += 4; left -= 4 * times(c); moved = true; } }
  return left === 0 ? own : null;
}
/** Plan for a scheme of the user's own, such as ABACA: A at home, the others elsewhere. */
export function schemePlan(scheme, F) {
  const L = [...scheme], length = sizes(L, F), roles = {};
  if (!length || L[0] !== 'A') return null;
  return L.map((c, i) => {
    const n = length[c];
    const own = (s) => s.replace(/[a-z](?=\d)/g, (m) => c.toLowerCase() + m);
    if (c === 'A') return [c, own(HOME[n])];
    const role = (roles[c] ??= ['@n', '@o', '@p'][Object.keys(roles).length % 3]), last = i === L.length - 1, next = L[i + 1];
    // a part that is also the last one stays at home
    if (L.at(-1) === c || n < 4) return [c, own(HOME[n])];
    if (n === 4 || n === 6) return [c, own(`a${n}f${role}`)];
    if (n === 8) return [c, own(`a4f${role} ${next === 'A' ? 'b4h!' : 'b4f!'}`)];
    return [c, own(`a4f${role} b4f${role}${n === 16 ? ' c4h! ' : ' '}${next === 'A' ? 'd4h!' : 'd4f!'}`)];
  });
}
export const SCHEME = /^A[A-E]{1,7}$/;
/** Sections of a form at a number of frame bars, or null. */
export const planOf = (form, F) => (form.id === 'custom' ? schemePlan(form.scheme ?? '', F) : FORM_BY_ID[form.id]?.plans[F] ?? null);
/** The same form as a romantic piece tells it, richest first; every plan keeps its parts and its length. Before the last return the middle part opens
 *  onto the dominant (`pedal`) or closes abroad, so that a link leads straight home. With `coda` the last part gives up a phrase for afterthoughts over
 *  the tonic ("z4c"); if it has only one, the middle part gives up its last. */
export function dramaticPlans(form, F, { coda = F >= 24, pedal = true, must = false } = {}) {
  const plan = planOf(form, F);
  if (!plan || FORM_BY_ID[form.id]?.still) return plan ? [plan] : [];
  const last = plan.length - 1, back = plan[last][1][0] === plan[0][1][0], [head, ...more] = plan[last - 1]?.[1].split(' ') ?? [];
  const way = plan.map(([l, t], i) => [l, i !== last - 1 || !back || !more.length ? t : pedal ? t.replace(/(\d)f@[nop]$/, '$1h!') : t.replace(/(\d)h!$/, `$1${/f@[nop]$/.exec(more.at(-2) ?? head)?.[0] ?? 'h!'}`)]);
  const end = plan[last][1].split(' '), gone = parsePhrase(end.at(-2) ?? 'a4f');
  const rest = end.length < 2 || gone.bars !== 4 || gone.close === 'f' || gone.key !== 'home' || gone.turn || !/^[a-z]+4f/.test(end.at(-1)) ? null
    // the tune that opened the piece must come back, even if it is the phrase before the close
    : gone.motif === parsePhrase(plan[0][1].split(' ')[0]).motif && end.length === 2 ? [`${gone.motif}4f${/~.*/.exec(end.at(-1))?.[0] ?? ''}`] : [...end.slice(0, -2), end.at(-1)];
  const short = end.length === 1 && back && more.length && /4f/.test(end[0]) && /^[a-z]+4f@[nop]!?$/.test(more.at(-2) ?? head) && /^[a-z]+4/.test(more.at(-1));
  // a two-part form of 16 bars has no phrase to spare: where a coda is promised the second part is one phrase that turns home and closes
  const two = must && !rest && !short && end.length === 2 && gone.turn && !gone.motif.startsWith('a') ? [`${end.at(-1).replace(/^([a-z]+\d+f)/, '$1!')}`] : null;
  const late = !coda ? null : rest ? way.map(([l, t], i) => [l, i === last ? [...rest, 'z4c'].join(' ') : t]) : short ? plan.map(([l, t], i) => [l, i === last ? `${t} z4c` : i === last - 1 ? t.split(' ').slice(0, -1).join(' ') : t]) : two ? plan.map(([l, t], i) => [l, i === last ? [...two, 'z4c'].join(' ') : t]) : null;
  return [...(late ? [late] : []), way, plan].filter((p, i, all) => all.findIndex((q) => String(q) === String(p)) === i);
}
/** Written lengths that a form can have in a metre. */
export const lengthsOf = (form, metre) => FORM_BY_ID[form.id]?.lengths ?? LENGTHS.filter((n) => planOf(form, n / METRES[metre].barsPerFrame));
export const formsFor = (language) => FORMS.filter((f) => f.languages.includes(language));
export const schemeOf = (form) => (form.id === 'custom' ? form.scheme : FORM_BY_ID[form.id]?.scheme ?? '');

export const parsePhrase = (t) => {
  const m = /^([a-z]+)(\d+)([hofxc])(?:@([nop]))?(!)?(?:~([a-z]+))?$/.exec(t);
  return { motif: m[1], bars: +m[2], close: m[3], key: m[4] ?? 'home', turn: Boolean(m[5]), like: m[6] ?? null };
};
