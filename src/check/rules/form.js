// Blocks, joins, cadences, keys and the wishes of the user: SPEC 4, 5, 6, 8, 9.
import { formFor } from '../../shared/constants.js';
import { meansOf, relationOf } from '../../shared/modulations.js';
import { needsLeading } from './modulation.js';
import { BLOCK_BY_ID, isKeyCadence } from '../../shared/catalogue.js';
import { add, sub, cmp, div, mul, toNumber } from '../../shared/fraction.js';
import { degreePc, dia, pcDegree } from '../../shared/pitch.js';
import { parseTonic } from '../../shared/settings.js';
import { endOf, farLink, idiomOf, numberOver, isPc, isKey, leadingOf, isCadence } from '../context.js';

const isMod = (b) => /^mod_/.test(b.id);
const keyText = (k) => `${k.tonic.step}${k.tonic.alter > 0 ? '#' : k.tonic.alter < 0 ? 'b' : ''} ${k.mode}`;
const frames = (cx, d) => toNumber(div(d, cx.frameBar));

/** The event a block has at place i: its pattern, or another first event the pattern allows. */
function expectedAt(cx, sig, i, h, key) {
  const e = sig.events[i];
  if (i === 0) {
    const actual = pcDegree(key, degreePc(h.key, h.bass));
    if (actual !== e.bass) { const alt = sig.alts.find((a) => a.bass === actual); if (alt) return { ...alt, held: false }; }
  }
  return e;
}

export function block_signature(cx) {
  for (const b of cx.ex.blocks) {
    const sig = cx.sig(b), end = b.end;
    const say = (text, start = b.start, voices = [], notes = []) => cx.report('block_signature', 'error', `${b.label ?? b.id}: ${text}`, start, end, voices, notes, b.index);
    if (!sig) { say(`unknown pattern "${b.id} ${b.variant}" in ${b.key.mode}`); continue; }
    const H = cx.harmoniesOf(b);
    if (H.length !== sig.events.length) { say(`${H.length} harmonies instead of ${sig.events.length}`); continue; }
    const fixed = BLOCK_BY_ID[b.id]?.fixedGuide;
    H.forEach((h, i) => {
      const e = expectedAt(cx, sig, i, h, b.key), bass = cx.at('B', h.start);
      if (!isPc(bass?.pitch, degreePc(b.key, e.bass))) { say(`the bass should be degree ${e.bass}`, h.start, ['B'], [bass]); return; }
      const chord = cx.chords.find((x) => x.h === h), room = chord.upper.length === 2 && chord.N.has(7) ? 1 : chord.upper.length; // 7 without 3 in three voices
      if (room > 1 && !chord.resting) for (const d of e.tones) if ((room > 2 ? /^[#b]/ : /^#[47]/).test(d) && !(idiomOf(b) && [1, 5].includes(numberOver(degreePc(b.key, e.bass), degreePc(b.key, d)))) && !h.tones.some((x) => isPc(degreePc(h.key, x), degreePc(b.key, d)))) say(`degree ${d} is missing over ${e.bass}`, h.start);
      if (!fixed) return;
      if (!i && cx.ex.upbeat && !cx.at('S', h.start)?.pitch) return; // the tune enters later, with an upbeat: no note of it stands over this chord
      const c = cx.chords.find((x) => x.h === h);
      const tops = [...c.upper.filter((u) => u.v === 'S').map((u) => u.p), ...cx.ex.notes.S.filter((n) => n.pitch && cmp(n.start, h.start) >= 0 && cmp(n.start, endOf(h)) < 0 && ['chord', 'suspension'].includes(n.role)).map((n) => n.pitch)];
      // inside the block the degree stands at the beginning; only a shared event may split the top voice
      const shared = i === 0 || i === H.length - 1;
      const list = shared ? tops : tops.slice(0, 1);
      if (e.top && !list.some((p) => isPc(p, degreePc(b.key, e.top)))) say(`the top voice should be degree ${e.top}`, h.start, ['S'], [cx.at('S', h.start)]);
    });
  }
}

/** Class of an event, SPEC 5. `e` = {bass, tones}, `prev` = bass before it. */
export function classOf(e, prev, mode) {
  const has = (d) => e.tones.includes(d), L = mode === 'major' ? '7' : '#7';
  if (e.bass[0] === '#') return mode === 'minor' && e.bass === '#7' ? 'L7' : 'A';
  if (e.bass === '2' && has('#4')) return 'A'; // the dominant of the dominant
  if (e.bass === '1') return has(mode === 'major' ? 'b7' : '7') || has('#3') ? 'Q' : 'T';
  if (e.bass === '3') return has('b7') ? 'A' : has('7') ? 'T3r' : 'T3';
  if (e.bass === '4') return has(L) ? 'D42' : has('2') ? 'S65' : 'S4';
  if (e.bass === '5') return 'D';
  if (e.bass === '6') return prev === '#5' ? 'C6' : 'S6';
  if (e.bass === '7') return 'L7';
  return 'other';
}
const FOLLOW = {
  T: ['T', 'T3', 'S4', 'S65', 'D', 'L7', 'A'], T3: ['T3', 'T', 'S4', 'S65', 'D', 'D42', 'L7', 'A'], T3r: ['S4', 'S65', 'D', 'T'],
  D: ['D', 'T', 'T3', 'D42', 'L7'], S6: ['S4', 'S65', 'D', 'A'], C6: ['S4', 'S65', 'D', 'A'],
};

export function block_join(cx) {
  const B = cx.ex.blocks;
  for (let i = 1; i < B.length; i++) {
    const x = B[i - 1], y = B[i], sx = cx.sig(x), sy = cx.sig(y);
    if (!sx || !sy) continue;
    const say = (text) => cx.report('block_join', 'error', `${x.label ?? x.id} to ${y.label ?? y.id}: ${text}`, y.start, y.start, [], [], y.index);
    const elided = cmp(y.start, x.end) < 0;
    const Hx = cx.harmoniesOf(x), first = cx.ex.harmonies.find((h) => cmp(h.start, y.start) === 0);
    if (!first) { say('no harmony begins here'); continue; }
    const last = sx.events[sx.events.length - 1], prev = sx.events[sx.events.length - 2]?.bass;
    const from = classOf(last, prev, x.key.mode), start = expectedAt(cx, sy, 0, first, y.key), to = classOf(start, null, y.key.mode);
    if (isMod(y)) {
      if (!elided) say('a change of key must begin on the last tonic');
      else if (from !== 'T') say('a change of key needs a tonic triad before it');
      continue;
    }
    if (!isKey(x.key, y.key)) { say(`the key changes from ${keyText(x.key)} to ${keyText(y.key)} without a link`); continue; }
    if (elided) {
      if (from !== to) say(`shared chord is ${from} for one and ${to} for the other`);
      const h = Hx[Hx.length - 1];
      if (h && cx.slotAt(h.start) !== 0) say('a shared chord must stand on the first beat');
    } else {
      if (cmp(y.start, x.end) !== 0) say('the blocks do not touch');
      const fine = to === 'Q' ? from === 'T' && isCadence(x) : FOLLOW[from]?.includes(to);
      if (!fine) say(`${from} may not be followed by ${to}`);
    }
  }
}

export function cadence_position(cx) {
  for (const b of cx.ex.blocks) {
    if (!isCadence(b)) continue;
    const H = cx.harmoniesOf(b), goal = H[H.length - 1];
    if (goal && cx.slotAt(goal.start) !== 0) cx.report('cadence_position', 'error', 'The goal of the cadence is not on the first beat', goal.start, endOf(goal), [], [], b.index);
  }
}

export function final_cadence(cx) {
  const { ex } = cx, B = ex.blocks;
  const say = (text, start = [0, 1], voices = [], notes = []) => cx.report('final_cadence', 'error', text, start, ex.length, voices, notes);
  const coda = B[B.length - 1].role === 'coda' ? B[B.length - 1] : null;
  const close = [...B].reverse().find((b) => b.role !== 'coda');
  const H = cx.harmoniesOf(close), goal = H[H.length - 1];
  if (!goal || H.length < 2) { say('No closing cadence'); return; }
  let before = [...cx.ex.harmonies].filter((h) => cmp(h.start, goal.start) < 0).pop();
  // A romantic close may linger over its 1 (7 and 2 above it, or subdominant chords): the dominant is what stands before that bass.
  if (idiomOf(close) === 'chromatic' && goal.held) before = ex.harmonies.filter((h) => cmp(h.start, goal.start) < 0 && h.bass !== '1').pop() ?? before;
  const L = leadingOf(ex.key), one = degreePc(ex.key, '1');
  if (!isKey(close.key, ex.key)) say(`The piece closes in ${keyText(close.key)}`, close.start);
  const c0 = cx.chords.find((c) => c.h === before), c1 = cx.chords.find((c) => c.h === goal);
  if (!isPc(c0.bass, degreePc(ex.key, '5')) || !isPc(c1.bass, one)) say('The last cadence does not go from 5 to 1 in the bass', before.start, ['B'], [cx.at('B', before.start), cx.at('B', goal.start)]);
  else if (cx.language.closingLeadingNote && cx.uppers.length > 1 && !c0.upper.some((u) => isPc(u.p, degreePc(ex.key, L)))) say('The last dominant has no leading note', before.start);
  const top = c1.upper.find((u) => u.v === 'S');
  if (!top || !isPc(top.p, one)) say('The top voice does not close on 1', goal.start, ['S'], [cx.at('S', goal.start)]);
  const last = ex.harmonies[ex.harmonies.length - 1];
  const lastBar = sub(ex.length, cx.frameBar);
  if (!coda) {
    if (goal !== last) say('Music follows the closing cadence', goal.start);
    if (cmp(goal.start, lastBar) !== 0) say('The last chord does not fill the last bar', goal.start);
    for (const v of cx.voices) if (ex.notes[v].some((n) => cmp(n.start, goal.start) > 0 && !(n.tieStop))) say('The last chord is not at rest', goal.start, [v]);
  } else if (!isPc(cx.pitchAt('B', last.start), one) || !cx.chords[cx.chords.length - 1].N.has(3)) say('The coda does not end on the tonic', last.start);
}

export function opening_key(cx) {
  const { ex } = cx, first = ex.harmonies[0], one = degreePc(ex.key, '1');
  const limit = mul(cx.frameBar, [2, 1]);
  if (cmp(first.start, [0, 1]) > 0) {
    const n = ex.notes.S?.[0];
    if (!isPc(n?.pitch, one)) cx.report('opening_key', 'error', 'The solo does not begin on 1', [0, 1], first.start, ['S'], [n]);
  } else if (BLOCK_BY_ID[ex.blocks[0].id]?.offTonic && isKey(first.key, ex.key)) { // made to begin elsewhere: then the tonic must be there soon
    if (!cx.chords.some((c) => cmp(c.h.start, limit) < 0 && isPc(c.bass, one) && c.N.has(3))) cx.report('opening_key', 'error', 'The tonic does not come within two bars', [0, 1], limit);
  } else if (!isKey(first.key, ex.key) || !isPc(cx.chords[0].bass, one) || cx.chords[0].N.has(6) || cx.chords[0].N.has(4)) {
    if (!isPc(cx.chords[0].bass, one) || !isKey(first.key, ex.key)) cx.report('opening_key', 'error', 'The piece does not begin with the tonic', [0, 1], endOf(first), ['B'], [ex.notes.B[0]]);
  }
  const L = degreePc(ex.key, leadingOf(ex.key));
  const heard = cx.voices.some((v) => ex.notes[v].some((n) => cmp(n.start, limit) < 0 && isPc(n.pitch, L)));
  // several minor openings of the pattern list keep the lowered 7 for more than two bars; two parts cannot show every tone
  if (!heard && cx.language.openingLeadingNote) cx.report('opening_key', ex.key.mode === 'major' && cx.uppers.length > 1 ? 'error' : 'warning', 'No leading note in the first two bars', [0, 1], limit);
}

const naturalScale = (key) => ['1', '2', '3', '4', '5', '6', '7'].map((d) => degreePc(key, d));
export function modulation_pivot(cx) {
  const K = cx.ex.keys;
  if (!isKey(K[0].key, cx.ex.key) || K[0].pivot) cx.report('modulation_pivot', 'error', 'The first key is not the home key', [0, 1], K[0].end);
  for (let i = 1; i < K.length; i++) {
    const k = K[i], old = K[i - 1].key, say = (text) => cx.report('modulation_pivot', 'error', `To ${keyText(k.key)}: ${text}`, k.start, k.end);
    if (isKey(old, k.key)) { say('the key does not change'); continue; }
    const c = cx.chords.find((x) => cmp(x.h.start, k.start) === 0);
    if (!c || (k.pivot && k.pivot.harmony !== c.h.id) || !k.pivot) { say('no pivot harmony at the change'); continue; }
    const link = cx.ex.blocks.find((b) => isMod(b) && cmp(b.start, k.start) === 0), far = farLink(link); // other ways have their own evidence: rules/modulation.js
    const pcs = [c.bass, ...c.upper.map((u) => u.p)];
    if (!far && pcs.some((p) => !naturalScale(old).some((q) => isPc(p, q)) || !naturalScale(k.key).some((q) => isPc(p, q)))) say('the pivot chord does not belong to both keys');
    if (!isPc(c.bass, degreePc(old, k.pivot.oldDegree)) || !isPc(c.bass, degreePc(k.key, k.pivot.newDegree))) say('the degrees of the pivot are wrong');
    if (!link) { say('no link begins at the pivot'); continue; }
    // two parts may show the new key by another foreign note
    const L = degreePc(k.key, leadingOf(k.key)), isSign = (p) => isPc(p, L) || (cx.uppers.length < 2 && p && !naturalScale(old).some((q) => isPc(p, q)));
    const H = cx.harmoniesOf(link), stop = endOf(H[H.length - 1]);
    if (needsLeading(meansOf(link.variant)) && !cx.voices.some((v) => cx.ex.notes[v].some((n) => cmp(n.start, k.start) >= 0 && cmp(n.start, stop) < 0 && isSign(n.pitch)))) say('the new leading note is not heard in the link');
  }
}

export function modulation_confirmed(cx) {
  // A quick romantic piece in three moves one chord a bar in phrases of eight: there the cadence at the end of the phrase is near enough.
  const wide = cx.ex.settings.language === 'romantic' && cx.ex.form && cx.M.frame === 't', limit = mul(cx.frameBar, [wide ? 8 : 6, 1]);
  cx.ex.keys.forEach((k, i) => {
    if (i === 0 || isKey(k.key, cx.ex.key)) return;
    const link = cx.ex.blocks.find((b) => isMod(b) && cmp(b.start, k.start) === 0), from = link ? sub(link.end, cx.frameBar) : k.start;
    const good = cx.ex.blocks.filter((b) => isKeyCadence(b.id, b.variant))
      .filter((b) => isKey(b.key, k.key) && cmp(b.start, k.start) >= 0 && cmp(b.start, k.end) < 0);
    const goalOf = (b) => { const H = cx.harmoniesOf(b); return H[H.length - 1]?.start ?? b.end; };
    const near = good.find((b) => cmp(sub(goalOf(b), from), limit) <= 0);
    if (!near) cx.report('modulation_confirmed', 'error', good.length ? `The cadence in ${keyText(k.key)} comes later than ${wide ? 'eight' : 'six'} bars after the link` : `${keyText(k.key)} is never confirmed by a cadence`, k.start, k.end);
    else if (k.confirmedBy !== null && !good.some((b) => b.index === k.confirmedBy)) cx.report('modulation_confirmed', 'error', `The cadence named for ${keyText(k.key)} is not one in that key`, k.start, k.end);
  });
}

export function modulation_return(cx) {
  const K = cx.ex.keys, last = K[K.length - 1], quarter = cx.ex.form ? sub(cx.ex.length, mul(cx.frameBar, [3, 1])) : mul(cx.ex.length, [3, 4]); // in a form its last phrase is enough
  if (!isKey(last.key, cx.ex.key)) cx.report('modulation_return', 'error', 'The piece does not return to the home key', last.start, last.end);
  else if (cmp(last.start, quarter) > 0) cx.report('modulation_return', 'error', `The home key returns only ${cx.ex.form ? 'in the last two bars' : 'after three quarters of the piece'}`, last.start, last.end);
}

/** A related key is a place to be in, not a cadence in passing. */
export function key_span(cx) {
  const long = frames(cx, cx.ex.length) >= 12, least = long ? 4 : 2, K = cx.ex.keys;
  K.forEach((k, i) => {
    const n = frames(cx, sub(k.end, k.start)), home = isKey(k.key, cx.ex.key);
    if (!home && n < least) cx.report('key_span', 'warning', `Only ${n} bars in ${keyText(k.key)}`, k.start, k.end);
    else if (!home && long && !cx.ex.blocks.some((b) => b.drilled && b.role !== 'confirm' && !isMod(b) && isKey(b.key, k.key) && cmp(b.start, k.start) >= 0 && cmp(b.start, k.end) < 0)) cx.report('key_span', 'info', `Nothing is drilled in ${keyText(k.key)}`, k.start, k.end);
    else if (i === 0 && K.length > 1 && long && n < 4 && !cx.ex.form) cx.report('key_span', 'warning', `The home key lasts only ${n} bars before the first change`, k.start, k.end);
  });
}

/** What opens the piece, what answers it, and what must be there to call the drill whole. */
export function drill_form(cx) {
  const { ex } = cx, B = ex.blocks, chosen = (id) => ex.settings.blocks.some((b) => b.id === id);
  const say = (text, b = null, severity = 'warning') => cx.report('drill_form', severity, text, b?.start ?? [0, 1], b?.end ?? ex.length, [], [], b?.index ?? null);
  if (['cad_evaded', 'cad_deceptive', 'seq_chromatic'].includes(B[0].id)) say(`${B[0].label ?? B[0].id} is no opening`, B[0]);
  if (ex.form) return; // phrases of two and four bars have their own measure
  for (const id of ['ro_up', 'ro_down']) if (chosen(id) && B.some((b) => b.id === id) && !B.some((b) => b.id === id && /^(full|broad)$/.test(b.variant))) say(`${BLOCK_BY_ID[id].label} is never heard whole`);
  if (frames(cx, ex.length) >= 12 && ['ped_tonic', 'sch_quiescenza'].some(chosen) && B.at(-1).role !== 'coda') say('No closing passage over the tonic after the last cadence', null, 'info');
}

/** A sequence repeats its model: the top voice stands at the same intervals over the bass in every member. */
export function sequence_model(cx) {
  for (const b of cx.ex.blocks) {
    if (!['seq_fifths/triads', 'seq_fifths/sevenths', 'seq_romanesca/triads'].includes(`${b.id}/${b.variant}`)) continue;
    const H = cx.harmoniesOf(b).slice(1, -1); // first and last chord belong to the neighbours as well
    const over = H.map((h) => { const s = cx.pitchAt('S', h.start), low = cx.pitchAt('B', h.start); return s && low ? (dia(s) - dia(low)) % 7 : null; });
    if (!over.every((n, i) => i < 2 || n === over[i - 2])) cx.report('sequence_model', 'warning', `${b.label ?? b.id}: the top voice does not keep the model`, b.start, b.end, ['S'], [], b.index);
  }
}

export function coverage(cx) {
  const { ex } = cx;
  for (const { id } of ex.settings.blocks) {
    if (BLOCK_BY_ID[id]?.kind === 'overlay' || ex.blocks.some((b) => b.id === id)) continue;
    const dropped = ex.plan.dropped.includes(id);
    cx.report('coverage', dropped ? 'warning' : 'error', `"${BLOCK_BY_ID[id]?.label ?? id}" was chosen but ${dropped ? 'did not fit' : 'is missing'}`, [0, 1], ex.length, [], [], null);
  }
}

const drilledOf = (cx) => cx.ex.blocks.filter((b) => cx.ex.settings.blocks.some((s) => s.id === b.id));
export function drill_count(cx) {
  const want = formFor(frames(cx, cx.ex.length)).statements, have = drilledOf(cx).length;
  if (have < want && !cx.ex.form) cx.report('drill_count', 'warning', `${have} drilled statements, ${want} are intended for this length`, [0, 1], cx.ex.length, [], [], null);
}

export function drill_variety(cx) {
  const seen = new Map();
  for (const b of drilledOf(cx)) {
    if (b.copyOf !== undefined) continue; // a return is meant: form_sections
    const H = cx.harmoniesOf(b), top = H[0] && cx.pitchAt('S', H[0].start);
    const id = [b.id, b.variant, keyText(b.key), top ? pcDegree(b.key, top) : '-', H[0]?.bass].join('|');
    if (seen.has(id)) cx.report('drill_variety', 'warning', `${b.label ?? b.id} returns without any change`, b.start, b.end, [], [], b.index);
    seen.set(id, b);
  }
}

export function settings_match(cx) {
  const { ex } = cx, s = ex.settings;
  const say = (text) => cx.report('settings_match', 'error', text, [0, 1], ex.length, [], [], null);
  if (!isKey(ex.key, { tonic: parseTonic(s.key.tonic), mode: s.key.mode })) say(`The key is ${keyText(ex.key)}, not ${s.key.tonic} ${s.key.mode}`);
  if (ex.metre !== s.metre) say(`The metre is ${ex.metre}, not ${s.metre}`);
  if (ex.bars !== s.bars) say(`${ex.bars} bars instead of ${s.bars}`);
  if (ex.voices.length !== s.texture.voices) say(`${ex.voices.length} voices instead of ${s.texture.voices}`);
  const foreign = ex.keys.filter((k) => !isKey(k.key, ex.key));
  if (foreign.length && !s.modulation.enabled) say('The piece modulates although modulation is off');
  const allowed = s.modulation.targets.map((t) => relationOf(s.key.mode, t)).filter(Boolean).map((r) => ({ tonic: degreePc(ex.key, r.degree), mode: r.mode }));
  if (s.modulation.enabled) for (const k of foreign) if (!allowed.some((a) => isKey(a, k.key))) say(`${keyText(k.key)} was not chosen as a related key`);
  const relaxed = ex.plan.dropped.some((d) => /^relaxed:[23]/.test(d));
  if (s.modulation.enabled && s.modulation.count !== 'auto' && foreign.length !== s.modulation.count && !relaxed) say(`${foreign.length} related keys instead of ${s.modulation.count}`);
  const close = [...ex.blocks].reverse().find((b) => b.role === 'closing');
  if (s.closing !== 'auto' && close && close.id !== s.closing) say(`The piece closes with ${close.id}, not ${s.closing}`);
}

export function imitation(cx) {
  const { ex } = cx, first = ex.harmonies[0], at = ex.blocks.findIndex((b) => b.id === 'imitation');
  if (at < 0) return;
  const say = (text, notes = []) => cx.report('imitation', 'error', text, [0, 1], add(first.start, first.start), ['S', 'B'], notes, at);
  if (at !== 0 || cmp(first.start, [0, 1]) === 0) { say('An imitation must open the piece with one voice alone'); return; }
  const merge = (list) => { const out = []; for (const n of list) { const l = out[out.length - 1]; if (n.tieStop && l) l.dur = add(l.dur, n.dur); else out.push({ start: n.start, dur: n.dur, pitch: n.pitch, id: n.id }); } return out; };
  const solo = merge(ex.notes.S.filter((n) => cmp(n.start, first.start) < 0));
  const answer = merge(ex.notes.B.filter((n) => cmp(n.start, first.start) >= 0));
  if (ex.voices.some((v) => v.id !== 'S' && ex.notes[v.id].some((n) => n.pitch && cmp(n.start, first.start) < 0))) say('Another voice sounds during the solo');
  solo.forEach((n, i) => {
    const a = answer[i];
    if (!n.pitch || !a?.pitch) { say('The solo has rests or no answer', [n.id]); return; }
    if (cmp(add(n.start, first.start), a.start) !== 0 || (i < solo.length - 1 && cmp(n.dur, a.dur) !== 0)) say('The bass answers in another rhythm', [n.id, a.id]);
    else if (dia(n.pitch) - dia(solo[0].pitch) !== dia(a.pitch) - dia(answer[0].pitch)) say('The bass answers with other steps', [n.id, a.id]);
  });
}

export function diminution_present(cx) {
  if (!cx.ex.settings.blocks.some((b) => b.id === 'dim_bass')) return;
  const list = drilledOf(cx).filter((b) => b.id !== 'imitation');
  const divided = (b) => cx.ex.harmonies.filter((h) => h.block === b.index).some((h) => cx.ex.notes.B.some((n) => n.pitch && !n.tieStop && cmp(n.start, h.start) > 0 && cmp(n.start, endOf(h)) < 0));
  const n = list.filter(divided).length;
  if (n * 2 < list.length) cx.report('diminution_present', 'warning', `Only ${n} of ${list.length} drilled blocks have a divided bass`, [0, 1], cx.ex.length, [], [], null);
}
