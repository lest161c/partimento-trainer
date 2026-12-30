// Is the change of key what it is called? Every way of modulating (SPEC-MODULATIONS.md) has something that must be heard. Judges sounding notes.
import { BLOCK_BY_ID } from '../../shared/catalogue.js';
import { relationOf, MEANS_BY_ID, isLink, meansOf, relationsFor } from '../../shared/modulations.js';
import { cmp } from '../../shared/fraction.js';
import { degreePc, dia, midi, pcDegree } from '../../shared/pitch.js';
import { isKey, isPc, leadingOf } from '../context.js';

const pc12 = (p) => ((midi({ octave: 4, ...p }) % 12) + 12) % 12;
/** What the tests below need to know of a link: its chords with sounding pitch classes, bass and top as degrees of the new key. */
function hear(cx, b, old) {
  const H = cx.harmoniesOf(b), chords = H.map((h) => cx.chords.find((c) => c.h === h));
  const x = { cx, key: b.key, old, chords };
  x.pcs = chords.map((c) => new Set([c.bass, ...c.upper.map((u) => u.p)].map(pc12)));
  x.bass = chords.map((c) => pcDegree(b.key, c.bass)).filter((d, i) => !(i && H[i].held));
  x.low = chords.map((c) => c.bass); x.top = chords.map((c) => c.upper[0] && pcDegree(b.key, c.upper[0].p));
  x.pc = (d, key = b.key) => pc12(degreePc(key, d));
  x.lead = x.pc(leadingOf(b.key));
  x.ends = (...d) => d.every((q, i) => x.bass.at(i - d.length) === q);
  return x;
}
const over = (c, ...semis) => semis.every((s) => c.upper.some((u) => u.s === s));
const all = (set, ...pcs) => pcs.every((p) => set.has(p));
const shared = (a, b) => [...a].filter((p) => b.has(p)).length;
const evenly = (set, step, size) => set.size === size && [...set].every((p) => (12 / step === size ? set.has((p + step) % 12) : (p - [...set][0] + 12) % step === 0));
/** Root of a complete dominant seventh or of a major or minor triad, as a sounding pitch class, else null. */
const dominantRoot = (set) => [...set].find((r) => set.size === 4 && all(set, (r + 4) % 12, (r + 7) % 12, (r + 10) % 12)) ?? null;
const triadRoot = (set) => [...set].find((r) => set.size === 3 && set.has((r + 7) % 12) && (set.has((r + 3) % 12) || set.has((r + 4) % 12))) ?? null;
/** Every note of the first chord stays or has a neighbour a whole tone away at most, and one moves by semitone. */
const slides = (a, b) => [...a].every((p) => [0, 1, 2, 10, 11].some((d) => b.has((p + d) % 12))) && [...a].some((p) => !b.has(p) && [1, 11].some((d) => b.has((p + d) % 12)));
const noLead = (x) => x.pcs.slice(1).every((s) => !s.has(x.lead));

/** means -> [test, what is missing when it fails] */
export const EVIDENCE = {
  tenorclausula: [(x) => x.ends('2', '1') && x.chords.some((c) => c.N.has(7)), 'no 7-6 suspension over 2 falling to 1'],
  bassclausula: [(x) => x.ends('5', '1') && x.chords.some((c) => c.N.has(4) && !c.N.has(3) && !c.N.has(6)), 'no 4-3 suspension over 5 leaping to 1'],
  cantizans: [(x) => x.ends('7', '1') && x.chords.at(-2).N.has(6), 'the bass does not rise from 7 to 1 with a sixth'],
  phrygianclausula: [(x) => x.ends('b2', '1') && noLead(x) && x.pcs.at(-2).has(x.pc('7')), 'the bass does not fall a semitone into the new tonic under a whole tone'],
  mutation: [(x) => x.pcs.slice(1, -1).some((s) => s.has(x.pc('4')) && !s.has(x.lead)), 'the new 4 is not heard'],
  direct: [(x) => x.chords.length === 2 && shared(...x.pcs) > 0, 'the two keys do not simply meet'],
  prinner: [(x) => x.bass.join('') === '4321' && x.top.join('') === '6543', 'bass and top are not those of a Prinner'],
  fonte: [(x) => x.ends('7', '1') && x.top.slice(-2).join('') === '43', 'no 7-1 in the bass under 4-3'],
  monte: [(x) => midi(x.low[1]) - midi(x.low[0]) === 1 && midi(x.low[2]) - midi(x.low[1]) === 1 && x.top.slice(-2).join('') === '43', 'the bass does not climb by two semitones under 4-3'],
  risingfour: [(x) => x.ends('#4', '5', '1') && x.pcs.at(-3).has(x.pc('1')), 'the bass does not go through the raised 4 under a dominant of the dominant'],
  fifths: [(x) => x.low.slice(1).filter((p, i) => [3, 4].includes(Math.abs(dia(p) - dia(x.low[i]))) && [5, 6, 7].includes(Math.abs(midi(p) - midi(x.low[i])))).length >= 3, 'the bass has no chain of fifths'],
  phrygianhalf: [(x) => x.ends('6', '5', '1') && x.chords.at(-3).N.has(6), 'no lowered 6 with a sixth falling to 5'],
  leadingseventh: [(x) => x.pcs.slice(1, -1).some((s) => all(s, x.lead, x.pc('6')) && !s.has(x.pc('5'))), 'no diminished seventh between the new leading note and 6'],
  parallel: [(x) => isPc(x.old.tonic, x.key.tonic) && x.old.mode !== x.key.mode && x.pcs[1].has(x.lead), 'the tonic does not change its mode over a common dominant'],
  mediant: [(x) => (x.chords.length === 2 || (x.chords.length === 3 && x.pcs[1].size === 1 && all(x.pcs[0], ...x.pcs[1]) && all(x.pcs[2], ...x.pcs[1]))) && [1, 2].includes(shared(x.pcs[0], x.pcs.at(-1))) && [2, 5].includes(Math.abs(dia({ ...x.old.tonic, octave: 4 }) - dia({ ...x.key.tonic, octave: 4 }))), 'no common note between two chords a third apart'],
  aug6: [(x) => x.ends('1') && x.chords.slice(1).some((c) => over(c, 4, 10) && (c.upper.some((u) => u.n === 6 && u.s === 10) || pc12(c.bass) === (x.pc('1', x.old) + 8) % 12)), 'no chord that sounds like a dominant seventh and a German sixth'],
  dim7: [(x) => x.ends('1') && x.pcs.some((s) => evenly(s, 3, 4)), 'no complete diminished seventh'],
  neapolitan: [(x) => x.ends('5', '1') && x.pcs.slice(0, -1).some((s, i) => pcDegree(x.key, x.low[i + 1]) === '5' && s.size === 3 && all(s, x.pc('b2'), x.pc('4'), (x.pc('b2') + 7) % 12)), 'no major chord on the lowered 2'],
  mixture: [(x) => x.pcs.slice(1, -1).some((s) => (s.has(x.pc('b3', x.old)) || s.has(x.pc('b6', x.old)) || all(s, x.pc('b6'), x.pc('4'))) && !s.has(x.lead)), 'no chord borrowed from the minor'],
  augmented: [(x) => x.pcs.some((s) => evenly(s, 4, 3)), 'no augmented triad'],
  deceptive: [(x) => midi(x.low.at(-1)) - midi(x.low.at(-2)) === 1 && x.pcs.at(-2).has(x.pc('5', x.old)) && x.pcs.at(-2).has(x.pc(leadingOf(x.old), x.old)) && over(x.chords.at(-2), 4), 'the dominant of the old key does not step up a semitone into the new tonic'],
  slide: [(x) => x.pcs.some((s, i) => i && dominantRoot(s) !== null && dominantRoot(x.pcs[i - 1]) !== null && dominantRoot(s) !== dominantRoot(x.pcs[i - 1]) && ![5, 7].includes((dominantRoot(s) - dominantRoot(x.pcs[i - 1]) + 12) % 12) && slides(x.pcs[i - 1], s)), 'no dominant seventh slides into another'],
  thirds: [(x) => { const r = x.pcs.map(triadRoot).filter((p) => p !== null); return r.length >= 3 && r.every((p, i) => !i || [3, 4, 8, 9].includes((p - r[i - 1] + 12) % 12)); }, 'no three triads a third apart'],
  retransition: [(x) => x.bass.at(-1) === '5' && x.chords.slice(-3).every((c, i) => pcDegree(x.key, c.bass) === '5' && (!i || c.h.held)) && all(x.pcs.at(-1), x.lead, x.pc('4')), 'the bass does not stand on 5 until the dominant seventh'],
  planing: [(x) => x.chords.slice(1).every((c) => x.cx.isShift(c.h.start)) && noLeadExcept(x), 'the chords do not glide as one shape'],
  modal: [(x) => ['b7', '7'].includes(x.bass.at(-2)) && x.bass.at(-1) === '1' && midi(x.low.at(-1)) - midi(x.low.at(-2)) === 2 && noLead(x), 'the bass does not rise a whole tone to 1, or a leading note is heard'],
  eleventh: [(x) => x.ends('5', '1') && x.chords.at(-2).N.has(4) && !x.chords.at(-2).N.has(3), 'no subdominant chord over 5'],
  wholetone: [(x) => x.ends('5', '1') && x.pcs.at(-2).size === 3 && evenly(x.pcs.at(-2), 4, 3), 'the dominant has a note outside the whole-tone scale'],
};
function noLeadExcept(x) { return x.chords.length < 3 || !x.pcs.at(-2).has(x.lead); }

/** Which of the strict conditions of a common chord hold for a link? Only `pivot` and the ways that work with one must meet all of them. */
export const needsLeading = (means) => !MEANS_BY_ID[means].noLeading && !['direct', 'mediant', 'phrygianclausula', 'augmented', 'thirds'].includes(means);

export function modulation_means(cx) {
  const { ex } = cx, name = ex.settings.language ?? 'baroque', asked = ex.settings.modulation.means, used = new Set();
  ex.blocks.filter((b) => isLink(b.id)).forEach((b) => {
    const say = (text) => cx.report('modulation_means', 'error', `${MEANS_BY_ID[means].label}: ${text}`, b.start, b.end, [], [], b.index);
    const means = meansOf(b.variant), M = MEANS_BY_ID[means], k = ex.keys.findIndex((x) => cmp(x.start, b.start) === 0);
    used.add(means);
    if (!M.languages.includes(name)) say(`not usual in the ${cx.language.label} language`);
    if (k < 1) return;
    const old = ex.keys[k - 1].key, x = hear(cx, b, old), test = EVIDENCE[means];
    if (test && !(x.chords.length > 1 && test[0](x))) say(test[1]);
    if (M.when && M.when !== b.id) say(`it belongs to the way ${M.when === 'mod_back' ? 'back to' : 'out of'} the home key`);
    if (M.after === 'cadence' && !cx.ex.plan.dropped.includes('relaxed:form2')) {
      const before = ex.blocks[b.index - 1];
      if (before && !/^cad_(simple|compound|double)|cudworth|_basis|_tenor|_landini|imp_(eleventh|modal)|prinner/.test(before.id) && !BLOCK_BY_ID[before.id]?.closes) cx.report('modulation_means', 'warning', `${M.label}: no cadence closes the phrase before it`, b.start, b.end, [], [], b.index);
    }
  });
  if (Array.isArray(asked) && ex.settings.modulation.enabled) for (const id of asked) if (!used.has(id)) {
    const dropped = ex.plan.dropped.includes(`means:${id}`);
    cx.report('modulation_means', dropped ? 'warning' : 'error', `"${MEANS_BY_ID[id]?.label ?? id}" was chosen but ${dropped ? 'did not fit' : 'is missing'}`, [0, 1], ex.length, [], [], null);
  }
  for (const k of ex.keys) if (!isKey(k.key, ex.key) && !relationsFor(name, ex.key.mode).some((id) => { const r = relationOf(ex.key.mode, id); return isKey(k.key, { tonic: degreePc(ex.key, r.degree), mode: r.mode }); })) cx.report('modulation_means', 'error', `The ${cx.language.label} language does not visit this key`, k.start, k.end);
}
