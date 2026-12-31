// Realisation of a figured bass in 2 to 4 voices. Imports only src/shared. API: SPEC-NOTES-realiser.md.
import { solve } from './search.js';
import { analyse } from './chord.js';
import { midi, pitchName } from '../shared/pitch.js';

export { realise, realisations, eachRealisation, layVoices } from './exercise.js';
export { diminishTop } from './diminish.js';

const noSolution = (msg) => Object.assign(new Error(msg), { code: 'NO_SOLUTION' });

/** A piece that ends on 1 closes with 1 on top unless a fixed guide or `top` says otherwise. */
function withDefaults(events, settings) {
  const out = events.map((e) => ({ ...e, tones: e.tones.map((t) => (typeof t === 'string' ? { degree: t } : t)) }));
  const last = out[out.length - 1], first = out[0];
  if (last.top === undefined && !last.fixed && last.bass === '1' && last.tones.some((t) => t.degree === '1')) last.top = '1';
  const want = { 1: '1', 2: '3', 3: '5' }[settings.texture.position];
  if (first.top === undefined && !first.fixed && want && first.bass === '1' && first.tones.some((t) => t.degree === want)) first.top = want;
  return out;
}

/** Best voicing of all events. SPEC 11 `voiceEvents`. */
export function voiceEvents(events, bass, settings, rng = null) {
  const list = withDefaults(events, settings);
  const r = solve(list, bass, settings, { rng });
  if (!r.voices) throw noSolution(`no voicing at event ${r.failAt} (bass ${list[r.failAt].bass})`);
  return r.voices;
}

const POSITION = { 1: 'octave on top', 3: 'third on top', 5: 'fifth on top' };
const text = (voices) => voices.map((v) => v.map((p) => (p ? pitchName(p) : '-')).join(' ')).join('|');

/** Different realisations by starting position. Where the top voice is prescribed, the inner voices or the register differ.
 *  @returns {{label: string, voices: object[][], cost: number}[]} best first */
export function alternatives(events, bass, settings, { count = 3, keepFigure = true, free = false, given = null, returns = null, tops = null } = {}) {
  const list = withDefaults(events, free ? { ...settings, texture: { ...settings.texture, position: 'auto' } } : settings);
  const found = [], seen = new Set();
  // The figures stay as they are in the best realisation. In two voices the figures name more than one note can show.
  let numbers = null;
  if (given) { // printed harmonies: every tone that has a voice must stay
    numbers = list.map((e, i) => (!given[i] || given[i].length > (e.voicesMax ?? settings.texture.voices) - 1 ? undefined : analyse({ ...e, tones: given[i].map((degree) => ({ degree })) }, bass[i]).N));
  } else {
    const base = solve(list, bass, settings);
    if (!base.voices) return [];
    if (keepFigure && settings.texture.voices > 2) numbers = base.numbers;
  }
  const tryOne = (label, rules, mustDiffer) => {
    let r = solve(list, bass, settings, { rules, numbers });
    if (r.voices && returns) { // what comes back in the bass comes back above it, too
      const other = (x) => returns.filter((k, i) => k !== null && midi(x.voices[k][0]) !== midi(x.voices[i][0])).length;
      for (const model of [(k) => k, (k, i) => i]) { // the later place like the first one, or the first one like the later
        const like = { ...rules };
        returns.forEach((k, i) => { if (k !== null) for (const at of [k, i]) like[at] = { ...like[at], like: r.voices[model(k, i)].map((p) => p && midi(p)) }; });
        const again = solve(list, bass, settings, { rules: like, numbers });
        if (again.voices && other(again) < other(r)) r = again;
      }
      const most = Math.max(0.25 * returns.filter((k) => k !== null).length, tops ? returns.filter((k, i) => k !== null && tops[k] !== tops[i]).length : 0); // no stricter than the piece itself, whose refrain may come back an octave lower
      if (tops && other(r) > most) { // the composed top voice knows a way: keep it, and change what lies below
        const again = solve(list, bass, settings, { rules: Object.fromEntries(list.map((_, i) => [i, { ...rules[i], like: tops[i] === null ? undefined : [tops[i]] }])), numbers });
        if (again.voices && other(again) < other(r)) r = again;
      }
      if (other(r) > most) return; // the listener would not know it again
    }
    if (!r.voices || seen.has(text(r.voices))) return;
    if (mustDiffer && found.some((f) => f.voices[mustDiffer.at].every((p, k) => (p && pitchName(p)) === (r.voices[mustDiffer.at][k] && pitchName(r.voices[mustDiffer.at][k]))))) return;
    seen.add(text(r.voices));
    found.push({ label, voices: r.voices, cost: r.cost });
  };
  const at = list.findIndex((e) => !e.fixed && e.top === undefined && !e.split);
  const open = at >= 0 && at < list.length - 1 ? at : -1;
  if (open >= 0) {
    for (const t of list[open].tones) tryOne(open === 0 && POSITION[t.degree] ? POSITION[t.degree] : `${t.degree} on top${open ? ` at chord ${open + 1}` : ''}`, { [open]: { top: t.degree } });
  }
  // further choices: second voice of the opening chords
  for (let i = 0; i < list.length && found.length < count && settings.texture.voices > 2; i++) {
    for (const d of new Set([...list[i].tones.map((t) => t.degree), list[i].bass])) if (found.length < count + 1) tryOne(`${d} below the top${i ? ` at chord ${i + 1}` : ''}`, { [i]: { second: d } });
  }
  for (let i = open + 1; open >= 0 && i < list.length - 1 && found.length < count; i++) {
    if (list[i].fixed || list[i].top !== undefined) continue;
    for (const t of list[i].tones) if (found.length < count) tryOne(`${t.degree} on top at chord ${i + 1}`, { [i]: { top: t.degree } });
  }
  return found.sort((a, b) => a.cost - b.cost);
}
