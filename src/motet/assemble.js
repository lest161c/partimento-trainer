// Lines -> Exercise, as SPEC-MOTET.md section 6 asks: harmonies are read from the sound, facts are written down for the checker.
import { METRES } from '../shared/constants.js';
import { frac, toNumber } from '../shared/fraction.js';
import { pcDegree, pitchName, signatureAlter } from '../shared/pitch.js';
import { hash32 } from '../shared/random.js';
import { churchName } from '../shared/motet.js';
import { figuresFor, intervalSet } from '../engine/figures.js';
import { writeVoice } from '../realise/rhythm.js';
import { dOf } from './tuning.js';

const time = (t) => frac(Math.round(t * 2), 4); // ticks of an eighth, halves allowed -> quarters
const at = (line, t) => line.find((n) => n.s <= t && n.e > t);

/** What each note is against the others; a suspended note is cut where it becomes a dissonance. */
function withRoles(lines, T, second) {
  const dissonant = (a, b, sound) => { const r = T.rel(a.p, b.p), low = Math.min(...sound.map((x) => T.M[x.p])); return r === 4 || (r === 3 && (T.M[a.p] === low || T.M[b.p] === low)); };
  return lines.map((line, v) => line.flatMap((n, i) => {
    if (!n.p) return [{ ...n, role: 'rest' }];
    if (n.s < second) return n.e <= second ? [{ ...n, role: 'solo' }] : [{ ...n, e: second, role: 'solo' }, { ...n, s: second, role: 'chord', join: true }];
    const others = lines.filter((_, w) => w !== v), next = line[i + 1], prev = line[i - 1];
    const sound = (t) => others.map((l) => at(l, t)).filter((x) => x?.p);
    if (n.role) return [n];
    const now = sound(n.s), bad = now.some((x) => x.s < n.s && dissonant(n, x, [n, ...now]));
    if (bad && (n.e - n.s <= 1 || (n.s % 4 === 2 && n.e - n.s === 2))) return [{ ...n, role: prev?.p && next?.p && (dOf(next.p) - dOf(n.p)) * (dOf(n.p) - dOf(prev.p)) < 0 ? 'neighbour' : 'passing' }];
    if (next?.p && dOf(next.p) === dOf(n.p) - 1) for (const t of [n.e - 2, n.e - 1]) {
      if (t <= n.s || t % 4) continue; const then = sound(t);
      if (then.some((x) => x.s === t && dissonant(n, x, [n, ...then]))) return [{ ...n, e: t, role: 'chord' }, { ...n, s: t, role: 'suspension', join: true }];
    }
    return [{ ...n, role: 'chord' }];
  }));
}

export function assemble({ settings, attempt, plan, lines, T, church, manner }) {
  const { L, names, points, cadences } = plan, M = METRES[settings.metre], key = { tonic: church.final, mode: settings.key.mode }, whole = time(L), relation = key.mode === 'major' ? 'I' : 'i';
  const order = points.flatMap((p) => p.times).sort((a, b) => a - b), second = plan.tune ? lines.map((l) => l.find((n) => n.p).s).sort((a, b) => a - b)[1] : order[1], cut = withRoles(lines, T, second), degree = (p) => pcDegree(key, T.pitch(p));
  const nameOf = (letter) => { const { step, alter } = T.pitch(3 * (28 + letter) + 1); return pitchName({ step, alter }); };

  // blocks: points and clausulae in order of time
  const spans = [...points.map((p, i) => ({ from: p.start0, to: p.stop, label: `Point ${i + 1}` })), ...cadences.map((c) => ({ from: c.at - 6, to: c.last ? L : c.at + 4, label: `Cadence on ${nameOf(T.degreeAt(c.i))}` }))]
    .sort((a, b) => a.from - b.from);
  const blocks = spans.map((b, i) => ({ index: i, id: '', variant: '', role: i === 0 ? 'opening' : i === spans.length - 1 ? 'closing' : 'link', label: b.label, start: time(b.from), end: time(b.to), key, relation, drilled: false, answerOf: null }));

  // harmonies: what sounds on every beat from the second entry on; a new one when the sound changes
  const harmonies = []; let was = null;
  for (let t = second; t < L; t += 2) {
    const sound = lines.map((l) => at(l, t)).filter((n) => n?.p).sort((a, b) => T.M[a.p] - T.M[b.p]); if (!sound.length) continue;
    const [low, ...rest] = sound, foot = degree(low.p), upper = [...new Set(rest.map((n) => degree(n.p)))].filter((d) => d !== foot), tones = upper.length ? upper : [foot], id = `${low.p}|${[...tones].sort()}`;
    if (was && was.id === id && low.s < t) continue;
    if (harmonies.length) harmonies.at(-1).end = t;
    harmonies.push({ from: t, end: L, bass: degree(low.p), tones, held: Boolean(was && low.s < t && was.low === low), block: Math.max(0, spans.findLastIndex((b) => b.from <= t)) }); was = { id, low };
  }
  const list = harmonies.map(({ from, end, block, bass, tones, held }, i) => ({ id: `h${i + 1}`, start: time(i ? from : second), dur: time(end - (i ? from : second)), block, key, bass, tones, held, figures: [] }));
  list.forEach((h, i) => {
    h.figures = figuresFor(key, h, list[i - 1], list[i + 1], key, T.sig);
    // a second and a sixth, both new over a held bass: the new numbers alone (SPEC 3.4, rule 4), not the short form 4/2
    const over = intervalSet(key, h), mark = (number) => { const pc = over.get(number); return { number, accidental: pc.alter === signatureAlter(T.sig, pc.step) ? null : pc.alter }; };
    if (h.held && [...over.keys()].filter((n) => n !== 1).sort().join() === '2,6' && h.figures.some((f) => f.number === 4)) h.figures = [mark(6), mark(2)];
  });
  const harmonyAt = (t) => { let id = null; for (const h of list) { if (toNumber(h.start) > t) break; id = h.id; } return id; };
  const write = (v, segments) => writeVoice(v, segments.map((n) => ({ start: time(n.s), dur: time(n.e - n.s), pitch: n.p ? T.pitch(n.p) : null, harmony: null, role: n.role, join: n.join })), settings.metre).map((n) => ({ ...n, harmony: harmonyAt(toNumber(n.start)) }));
  const notes = Object.fromEntries(names.map((v, i) => [v, write(v, cut[i])]));

  // the lowest sounding voice as one line
  const under = [];
  for (let t = 0; t < L; t += 0.5) {
    const n = cut.map((l) => at(l, t)).filter((x) => x?.p).sort((a, b) => T.M[a.p] - T.M[b.p] || a.s - b.s)[0] ?? null, l = under.at(-1);
    if (l && l.of === n) l.e = t + 0.5; else under.push({ of: n, s: t, e: t + 0.5, p: n?.p ?? 0, role: n?.role ?? 'rest', join: Boolean(n && l && l.p === n.p && (n.join || n.s < t)) });
  }
  const lowest = write('L', under);

  // facts
  const attack = (v, t) => notes[names[v]].find((n) => n.pitch && !n.tieStop && toNumber(n.start) === t / 2).id;
  const lineOf = (p) => (plan.tune ? { line: p.line, treatment: p.how, ...(p.by ? { rise: p.by } : {}) } : {}); // a motet over a tune
  const facts = {
    manner,
    points: points.map((p) => (p.kind === 'block' ? { ...lineOf(p), kind: 'block', start: time(p.start0), end: time(p.stop), subject: [], exact: 0, entries: [] } : { ...lineOf(p),
      kind: 'imitation', start: time(p.start0), end: time(p.stop), exact: p.subject.exact, subject: p.subject.steps.map((step, i) => ({ step, dur: time(p.subject.rhythm[i]) })),
      entries: p.entries.map((e) => ({ voice: names[e.v], start: time(e.at), notes: e.notes.map((n) => attack(e.v, n.s)) })) })),
    cadences: cadences.map((c) => {
      const sound = lines.map((l) => at(l, c.at)), low = sound.filter((n) => n?.p).sort((a, b) => T.M[a.p] - T.M[b.p])[0];
      return { start: time(c.at), degree: degree(c.x.notes[2].p), kind: c.phrygian ? 'phrygian' : dOf(low.p) % 7 === T.degreeAt(c.i) ? 'authentic' : 'evaded',
        roles: { [names[c.x.v]]: 'cantizans', ...(c.y ? { [names[c.y.v]]: 'tenorizans' } : {}), ...(c.z ? { [names[c.z.v]]: 'bassizans' } : {}) },
        stops: names.filter((_, v) => { const i = lines[v].indexOf(sound[v]); return sound[v]?.p && lines[v][i + 1] && !lines[v][i + 1].p; }) };
    }),
  };
  if (plan.tune) {
    facts.tune = { ...(plan.tune.given ? { chorale: plan.tune.given, names: plan.tune.lines.map((l) => l.name) } : {}), lines: plan.tune.lines.map((l) => ({ steps: l.degrees, lengths: l.rhythm, close: degree(3 * (28 + T.degreeAt(l.goal)) + 1) })) };
    facts.cantus = points.filter((p) => p.own).map(({ own }) => ({ voice: names[own.v], line: own.line, factor: own.factor, ...(own.from ? { from: own.from } : {}), start: time(own.s), notes: own.notes.map((n) => attack(own.v, n.s)) }));
  }
  if (manner === 'schuetz') facts.liberties = lines.flatMap((l, v) => l.map((n) => ({ s: n.s, kind: n.liberty ?? n.item?.liberty })).filter((n) => n.kind).map((n) => ({ ...n, note: attack(v, n.s) }))).sort((a, b) => a.s - b.s).map(({ note, kind }) => ({ note, kind }));
  const sections = points.map((p, i) => ({ letter: String(i + 1), start: time(p.start0), end: points[i + 1] ? time(points[i + 1].start0) : whole }));
  return {
    version: 1, id: `pt-${hash32(JSON.stringify(settings) + attempt).toString(16).padStart(8, '0')}`, title: `Motet in ${churchName(church)}`,
    settings, attempt, metre: settings.metre, bars: settings.bars, length: whole, key, fifths: T.sig, churchMode: church,
    tempo: { beat: M.beat, bpm: settings.tempo === 'auto' || settings.tempo === undefined ? 108 / toNumber(M.beat) : settings.tempo },
    voices: names.map((id) => ({ id, staff: id === 'T' || id === 'B' ? 2 : 1 })), notes, harmonies: list, blocks,
    keys: [{ key, relation, start: [0, 1], end: whole, pivot: null, confirmedBy: null }], plan: { frameBars: settings.bars, items: [], dropped: [] },
    form: { id: 'points', sections, phrases: [] }, lowest, motet: facts,
  };
}
