// What the piece says about itself (`exercise.motet`), tested against the notes: points, entries, cadences. SPEC-MOTET rules 1 to 5, 8, 16.
import { degreePc, midi } from '../../shared/pitch.js';
import { CHURCH_MODES } from '../../shared/motet.js';
import { dissonances } from './counterpoint.js';
import { nameOf, num } from './lines.js';

const mod7 = (n) => ((n % 7) + 7) % 7;
/** The notes of an entry as the line has them, from its start on; null if no note begins there. */
export const heard = (view, e) => { const l = view.lines[e.voice], i = l.findIndex((n) => n.start === num(e.start)); return i < 0 ? null : l.slice(i); };

/** Steps of an entry against the subject: how often does the distance change? A tonal answer changes it once, by a step. */
export function changes(steps, subject) {
  let n = 0, last = 0, far = false;
  steps.forEach((s, i) => { const d = s - subject[i]; if (d !== last) { n++; if (Math.abs(d - last) > 1) far = true; last = d; } });
  return far ? 9 : n;
}

export function points({ ex, view }, say) {
  const P = ex.motet.points, manner = view.manner, V = view.voices, strict = manner === 'palestrina', bad = (rule, t, at, v = [], n = []) => say(rule, 'error', t, at, v, n);
  const firmus = ex.motet.manner === 'praetorius' ? ex.motet.cantus ?? [] : []; // over a tune: a voice with the whole line takes part in the point without an entry
  const real = P.filter((p) => p.kind === 'imitation'), blocks = P.filter((p) => p.kind === 'block');
  if (!real.length) bad('imitation', 'No point of imitation at all', 0);
  if (ex.bars >= 24 && P.length < 2) bad('entries_count', 'A piece of this length needs at least two points', 0);
  if (strict && P.length > (ex.bars >= 24 ? 3 : ex.bars === 16 ? 2 : 1)) say('entries_count', 'warning', 'More points than this length can hold', num(P.at(-1).start));
  if (strict && blocks.length > 1) say('entries_count', 'warning', 'More than one passage in chords', num(blocks[1].start));
  P.forEach((p, i) => {
    if (i && num(p.start) < num(P[i - 1].start)) bad('imitation', 'The points are not in order of time', num(p.start));
    if (p.kind === 'block') { if (chordal(view, num(p.start), num(p.end), firmus.length ? V[0] : null) < 0.5) bad('imitation', 'A passage is announced in chords, but the voices do not move together', num(p.start)); return; }
    const E = p.entries, from = num(p.start), to = num(p.end), min = strict ? 4 : 3;
    if (p.exact < min) bad('imitation', `Fewer than ${min === 4 ? 'four' : 'three'} notes are imitated`, from);
    if (p.exact > p.subject.length) bad('imitation', 'More notes are said to be imitated than the motif has', from);
    const [low, high] = { palestrina: [5, 9], monteverdi: [4, 7], schuetz: [3, 9] }[manner] ?? [4, 9];
    if (p.subject.length < low || p.subject.length > high) say('imitation', 'warning', p.subject.length < low ? 'The motif is very short' : 'The motif is very long', from);
    if (num(E[0].start) !== from && !firmus.some((c) => c.line === p.line && num(c.start) === from)) bad('imitation', 'The point does not begin with its first entry', from);
    let model = null;
    E.forEach((e, k) => {
      const t = num(e.start), line = heard(view, e), n = Math.min(p.exact, p.subject.length);
      if (!line) { bad('imitation', 'An entry is announced, but no note begins there', t, [e.voice]); return; }
      const own = line.slice(0, e.notes.length);
      if (e.notes.length < n || own.length < e.notes.length || e.notes.some((id, j) => id !== own[j].id) || own.some((x, j) => j && !x.prev)) { bad('imitation', 'The notes named for this entry are not the ones that follow its start', t, [e.voice], own); return; }
      if (t < from || t >= to) bad('imitation', 'Entry outside its point', t, [e.voice], [own[0]]);
      const count = k ? n : Math.min(own.length, p.subject.length), steps = own.slice(0, count).map((x) => x.dia - own[0].dia), wrong = changes(steps, p.subject.map((s) => s.step));
      if (own.slice(0, count - 1).some((x, j) => x.dur !== num(p.subject[j].dur))) bad('imitation', 'The entry does not have the rhythm of the motif', t, [e.voice], own);
      if (wrong > (k ? 1 : 0)) bad('imitation', k ? 'The entry does not have the steps of the motif' : 'The first entry is not the motif that is announced', t, [e.voice], own);
      model ??= own[0];
      const gap = mod7(own[0].dia - model.dia), before = E[k - 1];
      // Schütz and Monteverdi: two voices may sing the motif together in thirds, sixths or tenths
      const partner = ['schuetz', 'monteverdi'].includes(manner) && E.slice(0, k).find((o) => num(o.start) === t), apart = partner && heard(view, partner)?.[0], paired = Boolean(apart) && [2, 5].includes(mod7(own[0].dia - apart.dia));
      // Schütz: later statements may go on round the circle, each a fourth or a fifth from the one before
      const former = manner === 'schuetz' && (i > 0 || k >= V.length) && E.slice(0, k).findLast((o) => num(o.start) < t), lead = former && heard(view, E.find((o) => o.start[0] === former.start[0] && o.start[1] === former.start[1]))?.[0], onward = Boolean(lead) && [3, 4].includes(mod7(own[0].dia - lead.dia));
      if (!paired && !p.rise && !onward && ![0, 3, 4].includes(gap)) say('entry_pitch', i === 0 && k < V.length ? 'error' : 'warning', 'The entry is not on the unison, octave, fourth or fifth of the first', t, [e.voice], [own[0]]);
      if (before) {
        const d = t - num(before.start);
        if (d < 0) bad('imitation', 'The entries are not in order of time', t, [e.voice]);
        else if (d === 0 && !paired) bad('entry_distance', 'Two voices enter with the motif at the same moment', t, [before.voice, e.voice]);
        else if (strict && i === 0 && k < V.length && (d % 2 || d > 16)) say('entry_distance', 'warning', d % 2 ? 'At the opening the voices should enter an even number of beats apart' : 'The next voice enters very late', t, [e.voice], [own[0]]);
      }
      const back = own[0].back, rest = back ? t - back.end : t, need = strict ? 1 : 0.5;
      if (back && rest < need) bad('entry_rest', 'The voice does not rest before it enters', t, [e.voice], [back, own[0]]);
      if (back && rest > 24) say('entry_rest', 'warning', 'The voice was silent for more than six bars', t, [e.voice], [own[0]]);
      // the others go on
      if (i === 0 && k === 0) return;
      const singing = V.filter((v) => v !== e.voice).map((v) => view.at(v, t - 0.25)).filter(Boolean);
      if (singing.length && singing.every((x) => x.end === t && !x.next) && !E.some((o) => o !== e && Math.abs(num(o.start) - t) <= 2)) bad('entry_texture', 'All voices stop where this one enters', t, [e.voice], [own[0]]);
    });
    const long = firmus.filter((c) => c.line === p.line && num(c.start) >= from - 2 && num(c.start) < to).map((c) => c.voice).filter((v) => !E.some((e) => e.voice === v)), missing = V.filter((v) => !long.includes(v) && !E.some((e) => e.voice === v));
    if (missing.length && real[0] === p) bad('entries_count', 'The first motif does not pass through this voice', from, missing);
    else if (E.length + long.length < Math.min(3, V.length)) bad('entries_count', 'Fewer than three entries in a point of imitation', from);
    else if (missing.length > (['monteverdi', 'praetorius'].includes(manner) && V.length > 3 ? 1 : 0)) say('entries_count', 'warning', 'The motif does not pass through this voice', from, missing);
    // two lines of a real chorale may begin alike
    for (const o of real.slice(0, real.indexOf(p))) if (o.subject.length === p.subject.length && o.subject.every((s, j) => s.step === p.subject[j].step && num(s.dur) === num(p.subject[j].dur)) && !(firmus.length && o.line === p.line && o.treatment !== p.treatment) && !(ex.motet.tune?.chorale && o.line !== p.line)) bad('new_motif', 'This point has the motif of an earlier one', from);
  });
  if (manner === 'monteverdi' && P.length < Math.floor(ex.bars / 8) + 1) say('entries_count', 'warning', 'Few points for this manner, in which every phrase has its own', 0);
  const all = real.reduce((n, p) => n + p.entries.length, 0) + firmus.filter((c) => c.factor > 1).length, want = Math.ceil(({ 12: 6, 16: 8, 24: 8, 32: 10 }[ex.bars] ?? 6) * (V.length / 4));
  if (all < want) say('entries_count', all < V.length ? 'error' : 'warning', 'Too few entries for this length', 0);
  const E = real.flatMap((p) => p.entries).filter((e, i, all) => num(e.start) > 0 && num(e.start) !== num(all[i - 1]?.start ?? [-1, 1])), hard = E.filter((e) => { const s = view.sounding(num(e.start)); return s.length > 2 && s.every((n) => n.start === num(e.start)); });
  if (view.old && E.length > 3 && hard.length > E.length / 2) say('entry_texture', 'warning', 'The other voices mostly strike together with an entry instead of going on', num(hard[0].start));
}
/** Share of the attacks in which all sounding voices (three or more, or all there are) strike together. */
export function chordal(view, from, to, top = null) { // top: only where this voice strikes, passing notes between its chords do not count
  const T = view.attacks.filter((t) => t >= from && t < to && (!top || view.at(top, t)?.start === t));
  return T.length ? T.filter((t) => { const s = view.sounding(t); return s.length > 2 && s.filter((n) => n.start === t).length >= s.length - (s.length > 3 ? 1 : 0); }).length / T.length : 0;
}

export function cadences({ ex, view }, say) {
  const C = ex.motet.cadences, held = new Set(dissonances(view).filter((d) => d.kind === 'suspension').map((d) => d.note)), bad = (t, at, v = [], n = []) => say('cadence_claim', 'error', t, at, v, n);
  const usual = CHURCH_MODES[ex.churchMode.name].cadences;
  for (const c of C) {
    const t = num(c.start), goal = degreePc(ex.key, c.degree), on = (n) => Boolean(n) && n.pitch.step === goal.step && n.alter === goal.alter, roles = Object.entries(c.roles), evaded = c.kind === 'evaded';
    const who = (r) => roles.find(([, x]) => x === r)?.[0], arrive = (v) => { const n = view.at(v, t); return n?.start === t ? n : null; };
    let kept = 0;
    if (t % 2 && c.kind !== 'evaded') say('cadence_place', 'warning', 'The cadence arrives on a weak beat', t);
    for (const [v, role] of roles) {
      const n = arrive(v), p = n?.prev ?? view.at(v, t - 0.25);
      if (role === 'altizans') { if (!view.at(v, t)) bad('A voice named in the cadence is silent', t, [v]); continue; }
      if (!p) { bad(`${NAME[role]} without a note before the arrival`, t, [v]); continue; }
      const way = mod7(goal.step === p.pitch.step ? 0 : 'CDEFGAB'.indexOf(goal.step) - 'CDEFGAB'.indexOf(p.pitch.step)), semis = ((midi({ ...goal, octave: 4 }) - p.midi) % 12 + 12) % 12, there = on(n) && Math.abs(n.dia - p.dia) <= (role === 'bassizans' ? 4 : 1);
      if (there) kept++;
      const wanted = { cantizans: way === 1, tenorizans: way === 6, bassizans: way === 3 }[role]; // from the leading note, from the second above, from the fifth
      if (!wanted || (!there && !evaded)) { bad(`${NAME[role]} does not go ${{ cantizans: 'from the leading note', tenorizans: 'down by step', bassizans: 'from the fifth' }[role]} to the goal`, t, [v], [p, n]); continue; }
      if (role === 'cantizans' && semis !== (c.kind === 'phrygian' ? 2 : 1)) bad(c.kind === 'phrygian' ? 'A Phrygian cadence has no raised leading note' : 'The leading note is not raised', p.start, [v], [p]);
      if (role === 'tenorizans' && c.kind === 'authentic' && semis !== 10) bad('The falling step of the cadence should be a whole tone', p.start, [v], [p]);
      if (role === 'tenorizans' && c.kind === 'phrygian' && semis !== 11) bad('The falling step of a Phrygian cadence should be a semitone', p.start, [v], [p]);
      if (role === 'cantizans' && c.kind !== 'plagal') {
        let s = p.prev, k = 0; while (s && k++ < 5 && !on(s)) s = s.prev;
        if (!(s && t - s.end <= (s.end === p.start ? 3 : 2.5) && held.has(s)) && view.old) { // the tune of a real chorale may rise into its last note without one: nothing can be changed there
          const own = ex.motet.tune?.chorale && ex.motet.cantus?.some((o) => o.voice === v && o.notes.some((id) => n?.ids.includes(id)) && o.notes.some((id) => p.ids.includes(id)));
          say('cadence_suspension', own ? 'info' : 'warning', 'Cadence without a prepared suspension', t, [v], [p]);
        }
      }
    }
    if (['authentic', 'phrygian'].includes(c.kind)) {
      if (!who('cantizans')) bad('Cadence without a voice that rises to the goal', t);
      if (!who('tenorizans')) { if (who('bassizans') && c.kind === 'authentic') say('cadence_place', 'warning', 'Cadence without a voice that falls to the goal by step', t); else bad('Cadence without a voice that falls to the goal by step', t); }
    }
    if (evaded && roles.length && (kept === roles.length && on(view.lowest(t)))) bad('The cadence is called evaded but arrives in full', t);
    if (c.kind === 'plagal' && !(on(view.lowest(t)) && view.voices.some((v) => { const n = arrive(v); return n?.prev && on(n) && mod7(n.prev.dia - n.dia) === 3; }) && t > 0)) bad('A plagal cadence needs a step from the fourth to the goal in the bass', t);
    if (!usual.includes(c.degree) && !(c.kind === 'plagal' && c.degree === '1')) say('cadence_place', 'warning', `A cadence on ${nameOf(goal)} is unusual in this mode`, t);
    for (const v of view.voices) {
      const n = view.at(v, t), stops = Boolean(n) && !n.next && n.end < view.length;
      if (c.stops.includes(v) && !stops) bad('The voice should rest after the cadence but goes on', t, [v], [n]);
      if (stops && !c.stops.includes(v)) bad('The voice rests after the cadence, which is not announced', t, [v], [n]);
    }
  }
  const whole = C.filter((c) => c.kind !== 'evaded'), times = whole.map((c) => num(c.start)).sort((a, b) => a - b), last = whole.reduce((a, c) => (!a || num(c.start) > num(a.start) ? c : a), null);
  if (!whole.length) { say('final_close', 'error', 'The piece has no cadence', view.length - 4); return; }
  if (times[0] > 40) say('cadence_place', 'warning', 'The first cadence comes later than ten bars', times[0]);
  for (let i = 1; i < times.length; i++) if (times[i] - times[i - 1] > 40) say('cadence_place', 'warning', 'More than ten bars without a cadence', times[i - 1]);
  const left = view.length - num(last.start), home = last.degree === '1' || (ex.churchMode.name === 'phrygian' && last.degree === '4');
  if (left > 12) say('final_close', 'error', 'The last cadence is more than three bars before the end', num(last.start));
  if (!home) say('final_close', 'error', 'The last cadence is not on the final', num(last.start));
  else if (left >= 8 && left <= 12 && !view.voices.some((v) => view.lines[v].some((n) => n.dur >= 4 && n.end > num(last.start) + 2 && n.pitch.step === ex.key.tonic.step))) say('final_close', 'warning', 'No voice holds the final while the others close', num(last.start));
}
const NAME = { cantizans: 'The upper line of the cadence', tenorizans: 'The falling line of the cadence', bassizans: 'The bass of the cadence' };
export const CLAIMS = [[['imitation', 'entries_count', 'entry_pitch', 'entry_distance', 'entry_rest', 'entry_texture', 'new_motif'], points], [['cadence_claim', 'cadence_place', 'cadence_suspension', 'final_close'], cadences]];
