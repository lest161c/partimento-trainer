// Lines -> Exercise (src/shared/types.d.ts): harmonies with figures, parts, keys and the line of the form.
import { METRES } from '../shared/constants.js';
import { frac, toNumber } from '../shared/fraction.js';
import { fifths, midi, pcDegree } from '../shared/pitch.js';
import { hash32 } from '../shared/random.js';
import { PARTS, SONATA_TEMPO } from '../shared/sonata.js';
import { figuresFor } from '../engine/figures.js';
import { writeVoice } from '../realise/rhythm.js';
import { mod } from './keys.js';
import { dia } from '../shared/pitch.js';

const time = (t) => frac(Math.round(t * 16), 16), same = (a, b) => a.step === b.step && a.alter === b.alter, EPS = 1e-6;
const at = (line, t) => line.findLast((n) => n.t <= t + EPS);
const inside = (chord, p) => chord.some((q) => same(q, p)), sameKey = (a, b) => a.mode === b.mode && same(a.tonic, b.tonic);
const flat = { '-1': '-flat', 0: '', 1: '-sharp' }, spoken = (k) => `${k.tonic.step}${flat[k.tonic.alter]} ${k.mode}`;
const fail = (text) => Object.assign(new Error(text), { code: 'NO_SOLUTION' });

/** Notes of one line with ties joined: a held note is one note. */
const whole = (line) => line.reduce((out, n) => { const l = out.at(-1); if (n.tie && l?.p && n.p && midi(l.p) === midi(n.p)) l.len += n.len; else out.push({ ...n, tie: false }); return out; }, []);

/** @param {{voices: object, chords: object[], beats: number, story: object[], home: object}} r @param {{settings: object, attempt: number, detail: string}} o */
export function assemble(r, { settings, attempt, detail }) {
  const { home, beats } = r, metre = settings.metre, order = settings.texture.voices === 4 && r.voices.T ? ['S', 'A', 'T', 'B'] : ['S', 'A', 'B'], lines = Object.fromEntries(order.map((v) => [v, whole(r.voices[v])]));
  const parts = r.story.map((x, k) => ({ ...x, from: x.at, to: r.story[k + 1]?.at ?? beats })), partAt = (t) => parts.findLastIndex((x) => x.from <= t + EPS);

  // harmonies: a new one where the chord, its bass or a suspension changes
  const list = [], upper = order.filter((v) => v !== 'B');
  for (let i = 0; i < 2 * beats; i++) {
    const t = i / 2, chord = r.chords[i], block = partAt(t), key = parts[block].key, low = at(lines.B, t), before = list.at(-1);
    const held = upper.map((v) => at(lines[v], t)).filter((n) => n.p && n.t < t - EPS && !inside(chord, n.p) && n.t + n.len > t + EPS).map((n) => n.p);
    const turned = !before || chord.length !== before.chord.length || chord.some((q, k) => !same(q, before.chord[k])), sign = held.map((p) => p.step + p.alter).sort().join();
    if (i % 2 && !turned && sign === before.sign) continue;
    let bass = low?.p && (inside(chord, low.p) || (i % 2 === 0 && low.t < t - EPS)) ? low.p : null; // a held bass may be the dissonance itself
    bass ??= lines.B.find((n) => n.t >= t && n.t < t + 1 && n.p && inside(chord, n.p))?.p ?? (before && !turned ? before.bass : chord[0]);
    if (before && !turned && sign === before.sign && same(bass, before.bass) && before.block === block) continue;
    const resolved = held.map((p) => dia({ ...p, octave: 4 }) - 1), stays = chord.filter((q) => !resolved.some((d) => mod(dia({ ...q, octave: 4 }) - d, 7) === 0) || upper.some((v) => { const n = at(lines[v], t); return n.p && same(n.p, q); }));
    const degree = (p) => { const d = pcDegree(key, p); if (d === null) throw fail('a note too far from the key'); return d; }, foot = degree(bass), tones = [...new Set([...stays, ...held].map(degree))].filter((d) => d !== foot);
    list.push({ t, block, key, chord, sign, bass, tones: tones.length ? tones : [foot], foot, held: Boolean(before && before.block === block && same(before.bass, bass)) });
  }
  const harmonies = list.map((h, i) => ({ id: `h${i + 1}`, start: time(h.t), dur: time((list[i + 1]?.t ?? beats) - h.t), block: h.block, key: h.key, bass: h.foot, tones: h.tones, held: h.held, figures: [] }));
  harmonies.forEach((h, i) => { h.figures = figuresFor(h.key, h, harmonies[i - 1], harmonies[i + 1], home); });
  const idAt = (t) => harmonies[list.findLastIndex((h) => h.t <= t + EPS)].id;

  // notes: a held note is cut where it becomes a dissonance
  const write = (v) => writeVoice(v, lines[v].flatMap((n, k, line) => {
    if (!n.p) return [{ start: time(n.t), dur: time(n.len), pitch: null, harmony: null, role: 'rest' }];
    const chord = (t) => r.chords[Math.min(r.chords.length - 1, Math.floor(2 * t + EPS))], cuts = [];
    for (let t = Math.floor(n.t) + 1; t < n.t + n.len - EPS; t++) if (inside(chord(n.t), n.p) !== inside(chord(t), n.p) && !cuts.length && !inside(chord(t), n.p)) cuts.push(t);
    const prev = line[k - 1]?.p, next = line[k + 1]?.p, steps = prev && next && Math.abs(dia(n.p) - dia(prev)) <= 1, back = steps && dia(prev) === dia(next);
    const role = inside(chord(n.t), n.p) ? 'chord' : n.t % 1 < EPS && n.len >= 1 ? 'appoggiatura' : back ? 'neighbour' : 'passing', [cut] = cuts;
    return cut === undefined ? [{ start: time(n.t), dur: time(n.len), pitch: n.p, harmony: null, role }] : [{ start: time(n.t), dur: time(cut - n.t), pitch: n.p, harmony: null, role }, { start: time(cut), dur: time(n.t + n.len - cut), pitch: n.p, harmony: null, role: 'suspension', join: true }];
  }), metre).map((n) => ({ ...n, harmony: idAt(toNumber(n.start)) }));
  const notes = Object.fromEntries(order.map((v) => [v, write(v)])), length = time(beats);

  const blocks = parts.map((x, i) => ({ index: i, id: '', variant: '', role: i === 0 ? 'opening' : i === parts.length - 1 ? 'closing' : 'link', label: PARTS[x.job].label, start: time(x.from), end: time(x.to), key: x.key, relation: x.goal, drilled: false, answerOf: null }));
  const keys = []; for (const b of blocks) { const last = keys.at(-1); if (last && sameKey(last.key, b.key)) { last.end = b.end; last.confirmedBy = b.index; } else keys.push({ key: b.key, relation: b.relation, start: b.start, end: b.end, pivot: null, confirmedBy: b.index }); }
  const M = METRES[metre];
  return {
    version: 1, id: `pt-${hash32(JSON.stringify(settings) + attempt + detail).toString(16).padStart(8, '0')}`, title: `Slow sonata movement in ${spoken(home)}`, settings, attempt, metre, bars: settings.bars, length, key: home, fifths: fifths(home),
    tempo: { beat: M.beat, bpm: settings.tempo === 'auto' || settings.tempo === undefined ? SONATA_TEMPO : settings.tempo },
    voices: order.map((id) => ({ id, staff: id === 'B' || (id === 'T' && detail !== 'chords') ? 2 : 1 })), notes, harmonies, blocks, keys, plan: { frameBars: settings.bars, items: [], dropped: [] },
    form: { id: 'sonata', sections: parts.map((x) => ({ letter: PARTS[x.job].letter, start: time(x.from), end: time(x.to) })), phrases: [] },
    sonata: { detail, parts: parts.map((x) => ({ part: x.job, start: time(x.from), close: time(x.close), relation: x.goal })) },
  };
}
