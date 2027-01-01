// SPEC 10.3, 10.4: shape of the data. Runs first and alone; the musical rules need a well-formed exercise.
import { METRES, VOICE_IDS } from '../../shared/constants.js';
import { add, cmp, mod, mul, frac } from '../../shared/fraction.js';
import { parseDegree, fifths } from '../../shared/pitch.js';

const VALUES = ['6/1', '4/1', '3/1', '2/1', '3/2', '1/1', '3/4', '1/2', '1/4'];
const isFrac = (x) => Array.isArray(x) && x.length === 2 && x.every(Number.isInteger) && x[1] > 0;
const isTime = (x) => isFrac(x) && x[0] >= 0 && String(frac(...x)) === String(x);
const isPitch = (p) => p && 'CDEFGAB'.includes(p.step) && p.step.length === 1 && Number.isInteger(p.alter) && Math.abs(p.alter) <= 2 && Number.isInteger(p.octave);
const isKey = (k) => k?.tonic && 'CDEFGAB'.includes(k.tonic.step) && Number.isInteger(k.tonic.alter) && ['major', 'minor'].includes(k.mode);
const okDegree = (d) => { try { parseDegree(d); return true; } catch { return false; } };

/** Does a note of this length stand legally at this place of the bar? */
export function legalPlace(metre, at, dur) {
  const M = METRES[metre], end = add(at, dur);
  if (cmp(end, M.bar) > 0) return false;
  if (M.as) { const half = METRES[M.as].bar, into = mod(at, half); return cmp(add(into, dur), half) > 0 ? at[0] === 0 && mod(dur, M.beat)[0] === 0 : legalPlace(M.as, into, dur); }
  if (metre === '6/8' || metre === '12/8' || metre === '9/8') {
    if (metre === '12/8' && at[0] !== 0 && cmp(at, [3, 1]) < 0 && cmp(end, [3, 1]) > 0) return false;
    const intoBeat = mod(at, [3, 2]);
    return cmp(add(intoBeat, dur), [3, 2]) <= 0 || mod(dur, [3, 2])[0] === 0;
  }
  if (M.frame === 'd' && at[0] !== 0 && cmp(at, [2, 1]) !== 0 && cmp(at, [2, 1]) < 0 && cmp(end, [2, 1]) > 0) return false;
  return true;
}

export function structure(ex) {
  const out = [];
  const bad = (text, start = [0, 1], voices = [], notes = []) => {
    const t = isTime(start) ? start : [0, 1];
    if (out.length < 60) out.push({ rule: 'structure', severity: 'error', message: text, start: t, end: t, voices, notes, block: null });
  };
  if (!ex || typeof ex !== 'object') { bad('This is not an exercise'); return out; }
  const M = METRES[ex.metre];
  if (ex.version !== 1) bad(`Unknown version ${ex.version}`);
  if (!M) bad(`Unknown metre ${ex.metre}`);
  if (!Number.isInteger(ex.bars) || ex.bars < 1) bad('Number of bars is missing');
  if (!isTime(ex.length)) bad('Length is missing');
  if (!isKey(ex.key)) bad('Home key is missing');
  if (!ex.settings?.texture || !ex.settings?.key || !ex.settings?.modulation || !Array.isArray(ex.settings?.blocks)) bad('Settings are missing');
  for (const k of ['harmonies', 'blocks', 'keys', 'voices']) if (!Array.isArray(ex[k]) || !ex[k].length) bad(`List "${k}" is missing or empty`);
  if (!ex.notes || typeof ex.notes !== 'object') bad('Notes are missing');
  if (!ex.plan || !Array.isArray(ex.plan.dropped)) bad('Plan is missing');
  if (out.length) return out;

  if (cmp(ex.length, mul(M.bar, frac(ex.bars))) !== 0) bad(`Length is not ${ex.bars} bars`);
  if (ex.fifths !== fifths(ex.key)) bad('Key signature does not belong to the home key');
  const ids = ex.voices.map((v) => v.id), wanted = VOICE_IDS[ids.length];
  if (!wanted || String(ids) !== String(wanted)) bad(`Voices ${ids} are not a known set`);
  const seen = new Set(), hIds = new Map(ex.harmonies.map((h) => [h.id, h]));
  if (hIds.size !== ex.harmonies.length) bad('Harmony ids are not unique');
  for (const v of ids) {
    const list = ex.notes[v];
    if (!Array.isArray(list) || !list.length) { bad(`Voice ${v} has no notes`, [0, 1], [v]); continue; }
    let t = [0, 1], prev = null;
    list.forEach((n, i) => {
      if (!n || !isTime(n.start) || !isTime(n.dur) || n.dur[0] <= 0) { bad(`Note ${i + 1} of voice ${v} has no valid time`, [0, 1], [v]); return; }
      if (n.id !== `${v}${i + 1}`) bad(`Note id ${n.id} should be ${v}${i + 1}`, n.start, [v], [n.id]);
      if (seen.has(n.id)) bad(`Note id ${n.id} appears twice`, n.start, [v], [n.id]);
      seen.add(n.id);
      if (cmp(n.start, t) !== 0) bad(`Gap or overlap before ${n.id}`, n.start, [v], [n.id]);
      const inBar = mod(n.start, M.bar);
      if (!VALUES.includes(n.dur.join('/'))) bad(`${n.id} has the unprintable duration ${n.dur.join('/')}`, n.start, [v], [n.id]);
      else if (cmp(add(inBar, n.dur), M.bar) > 0) bad(`${n.id} crosses a bar line`, n.start, [v], [n.id]);
      else if (!legalPlace(ex.metre, inBar, n.dur)) bad(`${n.id} hides the beat and should be split and tied`, n.start, [v], [n.id]);
      if (n.pitch !== null && !isPitch(n.pitch)) bad(`${n.id} has no valid pitch`, n.start, [v], [n.id]);
      if ((n.pitch === null) !== (n.role === 'rest')) bad(`${n.id}: a rest needs the role "rest" and no pitch`, n.start, [v], [n.id]);
      const samePitch = prev?.pitch && n.pitch && isPitch(n.pitch) && prev.pitch.step === n.pitch.step && prev.pitch.alter === n.pitch.alter && prev.pitch.octave === n.pitch.octave;
      if (n.tieStop && !(prev?.tieStart && samePitch)) bad(`Tie into ${n.id} has no beginning`, n.start, [v], [n.id]);
      if (prev?.tieStart && !n.tieStop) bad(`Tie from ${prev.id} has no end`, n.start, [v], [prev.id]);
      if (n.harmony !== null) {
        const h = hIds.get(n.harmony);
        if (!h) bad(`${n.id} names an unknown harmony`, n.start, [v], [n.id]);
        else if (isTime(h.start) && isFrac(h.dur) && (cmp(n.start, h.start) < 0 || cmp(n.start, add(h.start, h.dur)) >= 0)) bad(`${n.id} lies outside its harmony ${h.id}`, n.start, [v], [n.id]);
      }
      t = add(n.start, n.dur); prev = n;
    });
    if (prev?.tieStart) bad(`Tie from ${prev.id} has no end`, prev.start, [v], [prev.id]);
    if (cmp(t, ex.length) !== 0) bad(`Voice ${v} does not fill the piece`, t, [v]);
  }
  let t = null;
  ex.harmonies.forEach((h, i) => {
    if (!isTime(h.start) || !isTime(h.dur) || h.dur[0] <= 0) { bad(`Harmony ${h.id} has no valid time`); return; }
    if (!isKey(h.key) || !okDegree(h.bass) || !Array.isArray(h.tones) || !h.tones.length || !h.tones.every(okDegree) || !Array.isArray(h.figures)) bad(`Harmony ${h.id} is incomplete`, h.start);
    if (t && cmp(h.start, t) !== 0) bad(`Gap before harmony ${h.id}`, h.start);
    if (!ex.blocks[h.block]) bad(`Harmony ${h.id} names an unknown block`, h.start);
    if (i && h.block < ex.harmonies[i - 1].block) bad(`Harmony ${h.id} goes back to an earlier block`, h.start);
    t = add(h.start, h.dur);
  });
  if (t && cmp(t, ex.length) !== 0) bad('Harmonies do not reach the end', t);
  ex.blocks.forEach((b, i) => {
    if (!isTime(b.start) || !isTime(b.end) || cmp(b.start, b.end) >= 0 || !isKey(b.key) || typeof b.id !== 'string') bad(`Block ${i} is incomplete`);
    if (b.index !== i) bad(`Block ${i} has the index ${b.index}`, b.start);
  });
  t = [0, 1];
  ex.keys.forEach((k, i) => {
    if (!isKey(k.key) || !isTime(k.start) || !isTime(k.end)) { bad(`Key span ${i} is incomplete`); return; }
    if (cmp(k.start, t) !== 0) bad(`Gap before key span ${i}`, k.start);
    t = k.end;
  });
  if (cmp(t, ex.length) !== 0) bad('Key spans do not reach the end', t);
  if (out.length) return out;
  for (const k of ex.keys) for (const h of ex.harmonies) {
    if (cmp(h.start, k.start) >= 0 && cmp(h.start, k.end) < 0 && !(h.key.mode === k.key.mode && h.key.tonic.step === k.key.tonic.step && h.key.tonic.alter === k.key.tonic.alter)) bad(`Harmony ${h.id} and its key span name different keys`, h.start);
  }
  return out;
}
