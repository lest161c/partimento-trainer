// Voices as lists of attacks, and the note-level test that diminution must pass (SPEC 7, "Parallels").
import { midi, dia, parseDegree } from '../shared/pitch.js';
import { fromDia, degreePc } from '../shared/pitch.js';
import { TICKS } from './expand.js';
import { METRES } from '../shared/constants.js';

/** @returns {Record<string, {tick,ticks,p,role,event,join}[]>} join = continue the previous sound */
export function buildVoices({ events, bass, ends, steps, solo, settings, dims, total }) {
  const ids = { 2: ['S'], 3: ['S', 'A'], 4: ['S', 'A', 'T'] }[settings.texture.voices];
  const compound = METRES[settings.metre].slot[1] === 2;
  const voices = Object.fromEntries([...ids, 'B'].map((v) => [v, []]));
  const rest = (v, tick, ticks, event, role = 'rest') => voices[v].push({ tick, ticks, p: null, role, event, join: false });
  if (solo) {
    const each = solo.pitches.map((p, i) => ({ p, ticks: solo.notes[i][1] * TICKS }));
    let t = 0;
    for (const x of each) { voices.S.push({ tick: t, ticks: x.ticks, p: x.p, role: 'solo', event: -1, join: false }); t += x.ticks; }
    for (const v of [...ids.slice(1), 'B']) rest(v, 0, t, -1);
  }
  const push = (v, i, tick, ticks, p, role, joinable) => {
    const last = voices[v].at(-1);
    const join = Boolean(joinable && last?.p && !last.divided && midi(last.p) === midi(p) && dia(last.p) === dia(p));
    voices[v].push({ tick, ticks, p, role, event: i, join });
  };
  const divided = (v, i, p, role, joinable, from, slots) => { // slots of one event, some of them divided
    let run = 0, firstRun = true;
    const e = events[i], flush = (k) => { if (run) push(v, i, from + (k - run) * TICKS, run * TICKS, p, firstRun ? role : 'chord', firstRun && joinable); if (run) firstRun = false; run = 0; };
    for (let k = 0; k < slots; k++) {
      const d = dims.get(`${v}|${i}|${k}`);
      if (!d) { run++; continue; }
      flush(k); firstRun = false;
      let t = from + k * TICKS;
      d.pitches.forEach((q, j) => { voices[v].push({ tick: t, ticks: d.ticks[j], p: q, role: d.roles[j], event: i, join: false, divided: true, key: `${v}|${i}|${k}` }); t += d.ticks[j]; });
    }
    flush(slots);
    void e;
  };
  for (const s of steps) {
    const i = s.event, e = events[i], half = Math.floor(e.slots / 2);
    const from = e.tick + (s.part === 2 ? half * TICKS : 0), slots = s.part === 0 ? e.slots : s.part === 1 ? half : e.slots - half;
    if (s.part !== 2) {
      if (ends[i] === bass[i]) divided('B', i, bass[i], 'chord', e.held, e.tick, e.slots);
      else { push('B', i, e.tick, half * TICKS, bass[i], 'chord', false); push('B', i, e.tick + half * TICKS, (e.slots - half) * TICKS, ends[i], 'chord', false); }
    }
    ids.forEach((v, k) => {
      const p = s.set[k];
      if (!p) { rest(v, from, slots * TICKS, i); return; }
      if (v === 'S' && e.melody) {
        const sum = e.melody.reduce((a, x) => a + x[1], 0), base = parseDegree(e.top).degree;
        const ticks = compound && e.melody.length === 4 ? [4, 4, 2, 2] : e.melody.map((x) => (x[1] / sum) * TICKS);
        let t = from;
        e.melody.forEach(([d], j) => {
          const q = fromDia(degreePc(e.key, d), dia(p) + parseDegree(d).degree - base);
          voices.S.push({ tick: t, ticks: ticks[j] * slots, p: q, role: j === 0 ? 'appoggiatura' : d === e.top ? 'chord' : 'passing', event: i, join: false });
          t += ticks[j] * slots;
        });
        return;
      }
      divided(v, i, p, s.prepared[k] ? 'suspension' : 'chord', s.prepared[k] || e.held || s.part === 2, from, slots);
    });
  }
  for (const [v, list] of Object.entries(voices)) if (list.at(-1).tick + list.at(-1).ticks !== total) throw new Error(`voice ${v} has the wrong length`);
  return voices;
}

const perfect = (a, b) => { const m = (((midi(a) - midi(b)) % 12) + 12) % 12, d = (((dia(a) - dia(b)) % 7) + 7) % 7; return d === 4 && m === 7 ? 5 : d === 0 && m === 0 ? 8 : 0; };

/** Breaches between consecutive attacks: [{tick, keys, what}]; keys = diminutions involved. */
export function attackBreaches(voices, events, slotOf) {
  const names = Object.keys(voices), ptr = Object.fromEntries(names.map((v) => [v, 0])), out = [];
  const times = [...new Set(names.flatMap((v) => voices[v].map((n) => n.tick)))].sort((a, b) => a - b);
  const shifted = new Set(events.filter((e) => e.parallel).map((e) => e.tick)); // parallels are meant here
  let before = null;
  for (const t of times) {
    const now = {};
    for (const v of names) { const l = voices[v]; while (ptr[v] + 1 < l.length && l[ptr[v] + 1].tick <= t) ptr[v]++; now[v] = l[ptr[v]]; }
    const sound = names.map((v) => now[v]);
    const report = (what, i, j) => out.push({ tick: t, what, keys: [now[names[i]], now[names[j]], before?.[names[i]], before?.[names[j]]].map((n) => n?.key).filter(Boolean) });
    for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) {
      const a = sound[i].p, b = sound[j].p;
      if (!a || !b) continue;
      const isBass = j === names.length - 1;
      if (midi(a) < midi(b) || (isBass && midi(a) === midi(b))) report('crossing', i, j);
      if (!before || shifted.has(t)) continue;
      const a0 = before[names[i]].p, b0 = before[names[j]].p;
      if (!a0 || !b0) continue;
      const ma = midi(a) - midi(a0), mb = midi(b) - midi(b0);
      if (!ma || !mb) continue;
      const q = perfect(a, b);
      if (!q) continue;
      const was = midi(a0) - midi(b0), diminished = isBass && q === 5 && ((was % 12) + 12) % 12 === 6 && (((dia(a0) - dia(b0)) % 7) + 7) % 7 === 4;
      if (q === perfect(a0, b0) || diminished) report('parallel', i, j);
      else if (i === 0 && isBass && Math.sign(ma) === Math.sign(mb) && Math.abs(dia(a) - dia(a0)) > 2 && (now.S.key || now.B.key || before.S.key || before.B.key)) report('hidden', i, j);
    }
    before = now;
  }
  // consecutive harmonies on neighbouring slots, first notes
  const at = (v, tick) => voices[v].findLast((n) => n.tick <= tick);
  for (let i = 1; i < events.length; i++) {
    if ((events[i - 1].slots > 1 && !slotOf) || events[i].parallel) continue;
    for (let x = 0; x < names.length; x++) for (let y = x + 1; y < names.length; y++) {
      const a0 = at(names[x], events[i - 1].tick), a = at(names[x], events[i].tick), b0 = at(names[y], events[i - 1].tick), b = at(names[y], events[i].tick);
      if (!a0.p || !a.p || !b0.p || !b.p || midi(a.p) === midi(a0.p) || midi(b.p) === midi(b0.p)) continue;
      const q = perfect(a.p, b.p);
      if (q && q === perfect(a0.p, b0.p)) out.push({ tick: events[i].tick, what: 'parallel harmonies', keys: [] });
    }
  }
  return out;
}
