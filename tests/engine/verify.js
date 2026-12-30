// Independent reading of an Exercise for the engine tests: only pitches, times and the shared pitch arithmetic.
import { METRES, rangesFor, HAND_SPANS, stylesOf, RELATIONS, LENGTHS, TONICS } from '../../src/shared/constants.js';
import { BLOCKS, BLOCK_BY_ID, inLanguage } from '../../src/shared/catalogue.js';
import { LANGUAGES } from '../../src/shared/languages.js';
import { midi, dia, degreePc, pcKey, pcDegree } from '../../src/shared/pitch.js';
import { rng } from '../../src/shared/random.js';

const n = (f) => f[0] / f[1];
const PRINT = [6, 4, 3, 2, 1.5, 1, 0.75, 0.5, 0.25];
export function verify(x) {
  const out = [], bad = (rule, msg) => out.push({ rule, msg });
  // a romantic melody has liberties of its own, each as narrow as SPEC-ROMANTIC-MELODY.md section 5 says
  const RANGES = rangesFor(x.settings.language), song = x.settings.language === 'romantic';
  const M = METRES[x.metre], bar = n(M.bar), total = x.bars * bar, home = x.key, names = x.voices.map((v) => v.id);
  if (n(x.length) !== total) bad('length', `${n(x.length)} instead of ${total}`);
  const ids = new Set();
  for (const v of names) {
    let at = 0, prev = null;
    x.notes[v].forEach((o, i) => {
      const s = n(o.start), d = n(o.dur);
      if (Math.abs(s - at) > 1e-9) bad('gap', `${o.id} at ${s}, expected ${at}`);
      if (!PRINT.includes(d)) bad('duration', `${o.id} ${d}`);
      if (Math.floor(s / bar + 1e-9) !== Math.floor((s + d) / bar - 1e-9)) bad('barline', o.id);
      if (o.id !== `${v}${i + 1}` || ids.has(o.id)) bad('id', o.id);
      ids.add(o.id);
      if (o.tieStop && !(prev?.tieStart && midi(prev.pitch) === midi(o.pitch) && prev.pitch.step === o.pitch.step)) bad('tie', o.id);
      if (!o.tieStop && prev?.tieStart) bad('tie', `${prev.id} leads nowhere`);
      if (o.pitch) {
        if (midi(o.pitch) < RANGES[v][0] || midi(o.pitch) > RANGES[v][1]) bad('range', `${o.id} ${midi(o.pitch)}`);
        if (Math.abs(o.pitch.alter) > 2) bad('spelling', o.id);
        if (prev?.pitch) {
          const ds = Math.abs(dia(o.pitch) - dia(prev.pitch)), ms = Math.abs(midi(o.pitch) - midi(prev.pitch));
          if (ds === 1 && ms > 2) bad('augmented_second', `${prev.id}-${o.id}`);
          const back = x.notes[v][i + 1]?.pitch, seventh = song && v === 'S' && ds === 6 && ms === 10 && midi(o.pitch) > midi(prev.pitch) && back && dia(back) === dia(o.pitch) - 1;
          if ((ds > 7 || ds === 6) && !seventh) bad('leap', `${prev.id}-${o.id}`);
          if (!'SB'.includes(v) && ds > 4) bad('leap', `${prev.id}-${o.id}`);
        }
      }
      prev = o; at = s + d;
    });
    if (Math.abs(at - total) > 1e-9) bad('length', `${v} ends at ${at}`);
  }
  const sound = (v, t) => x.notes[v].find((o) => n(o.start) <= t + 1e-9 && n(o.start) + n(o.dur) > t + 1e-9);
  // harmonies
  x.harmonies.forEach((h, i) => {
    const t = n(h.start), b = sound('B', t);
    if (i && Math.abs(n(x.harmonies[i - 1].start) + n(x.harmonies[i - 1].dur) - t) > 1e-9) bad('harmony_gap', h.id);
    if (!b?.pitch || pcKey(b.pitch) !== pcKey(degreePc(h.key, h.bass))) bad('bass_degree', h.id);
    const up = names.slice(0, -1).map((v) => sound(v, t)).filter((o) => o?.pitch && o.role !== 'appoggiatura').map((o) => pcKey(o.pitch));
    const want = new Set(h.tones.map((d) => pcKey(degreePc(h.key, d))));
    const melody = names.map((v) => sound(v, t)).some((o) => o?.role === 'appoggiatura');
    // with fewer voices than tones the bass counts, and of a full chord the 5 may be left out, or one of 3 and 6 beside a dissonance
    const number = (d) => ((dia({ ...degreePc(h.key, d), octave: 6 }) - dia({ ...degreePc(h.key, h.bass), octave: 0 })) % 7) + 1;
    const heard = h.tones.filter((d) => up.includes(pcKey(degreePc(h.key, d)))).map(number), silent = h.tones.filter((d) => !up.includes(pcKey(degreePc(h.key, d)))).map(number);
    const crowded = want.size > names.length - 1, spare = (n) => n === 1 || n === 5 || (n === 4 && heard.includes(6) && !heard.includes(2)) || (n === 2 && heard.includes(4)) || ((n === 3 || n === 6) && heard.some((q) => [2, 3, 4, 6, 7].includes(q)));
    if (up.some((p) => !want.has(p)) || (!melody && names.length > 2 && !silent.every((n) => (n === 1 || n === 5 || crowded) && spare(n)) && !(names.length === 3 && x.blocks[h.block].id === 'sch_cudworth' && i === x.harmonies.length - 1))) bad('harmony_match', `${h.id} heard ${heard} silent ${silent}`);
    // figures name existing intervals
    for (const f of h.figures) if (f.number && f.number !== 8 && !(f.number === 3 && h.figures.length === 1 && x.harmonies[i + 1]?.held)) {
      const bassPc = degreePc(h.key, h.bass);
      const nums = h.tones.map((d) => ((dia({ ...degreePc(h.key, d), octave: 6 }) - dia({ ...bassPc, octave: 0 })) % 7) + 1);
      if (!nums.includes(f.number === 9 ? 2 : f.number)) bad('figure', `${h.id} ${f.number}`);
    }
  });
  // every note is in the scale of its key or in its harmony
  for (const v of names) for (const o of x.notes[v]) if (o.pitch) {
    const h = x.harmonies.find((q) => q.id === o.harmony) ?? x.harmonies[0], d = pcDegree(h.key, o.pitch);
    const scale = h.key.mode === 'major' ? /^[1-7]$/ : /^([1-7]|#6|#7)$/;
    const i = x.notes[v].indexOf(o), to = x.notes[v][i + 1], at = to && x.harmonies.find((q) => q.id === to.harmony);
    const leads = song && v === 'S' && to?.pitch && n(o.dur) <= n(M.slot) && Math.abs(midi(to.pitch) - midi(o.pitch)) === 1 && Math.abs(dia(to.pitch) - dia(o.pitch)) === 1 && [at.bass, ...at.tones].includes(pcDegree(at.key, to.pitch));
    if (!leads && (!d || !(scale.test(d) || h.tones.includes(d) || h.bass === d))) bad('foreign_note', `${o.id} ${d} in ${h.id}`);
  }
  // two-voice frame, hand
  const times = [...new Set(names.flatMap((v) => x.notes[v].map((o) => n(o.start))))].sort((a, b) => a - b);
  let last = null;
  for (const t of times) {
    const now = names.map((v) => sound(v, t)?.pitch ?? null), up = now.slice(0, -1).filter(Boolean);
    const m = now.map((p) => p && midi(p));
    const present = m.filter((q) => q !== null);
    if (present.some((q, i) => i && q > present[i - 1])) bad('crossing', t);
    const struck = names.slice(1, -1).some((v) => { const o = sound(v, t); return o && n(o.start) === t && !o.tieStop; });
    if (up.length && midi(up[0]) - midi(up.at(-1)) > (song && !struck ? 24 : HAND_SPANS[x.settings.texture.handSpan])) bad('hand_span', t);
    if (last) for (let i = 0; i < now.length; i++) for (let j = i + 1; j < now.length; j++) {
      if ([now[i], now[j], last[i], last[j]].some((p) => !p)) continue;
      if (midi(now[i]) === midi(last[i]) || midi(now[j]) === midi(last[j])) continue;
      const iv = (p, q) => { const a = midi(p) - midi(q), b = dia(p) - dia(q); return a % 12 === 0 && b % 7 === 0 ? 8 : a % 12 === 7 && b % 7 === 4 ? 5 : 0; };
      const q = iv(now[i], now[j]);
      if (q && q === iv(last[i], last[j])) bad(`parallel_${q}`, `${names[i]}${names[j]} at ${t}`);
    }
    last = now;
  }
  // form
  const closingId = x.blocks.find((b) => b.role === 'closing')?.id;
  const first = x.harmonies[0], end = x.harmonies.at(-1);
  const same = (a, b) => pcKey(a.tonic) === pcKey(b.tonic) && a.mode === b.mode;
  const away = BLOCK_BY_ID[x.blocks[0].id]?.offTonic, arrives = x.harmonies.find((h) => h.bass === '1' && h.tones.includes('3')); // made to begin elsewhere: the tonic within two bars
  if (!same(first.key, home) || (away ? !arrives || n(arrives.start) >= 2 * bar * M.barsPerFrame : first.bass !== '1' && x.blocks[0].id !== 'imitation')) bad('opening_key', first.bass);
  if (!same(end.key, home) || end.bass !== '1' || !end.tones.includes('3') && names.length > 2 && !(names.length === 3 && closingId === 'sch_cudworth')) bad('final_key', end.bass);
  const fb = bar * M.barsPerFrame;
  if (Math.abs(n(end.dur) - fb) > 1e-9) bad('final_length', n(end.dur));
  const closing = x.blocks.find((b) => b.role === 'closing'), goalAt = closing && n(closing.end) - fb;
  if (!closing || !BLOCK_BY_ID[closing.id]?.closes) bad('closing', closing?.id);
  else if (pcKey(sound('S', goalAt).pitch) !== pcKey(home.tonic)) bad('closing_top', 'not on 1');
  let at = 0;
  x.keys.forEach((k, i) => {
    if (Math.abs(n(k.start) - at) > 1e-9) bad('key_gap', i);
    at = n(k.end);
    if (!i) return;
    const old = x.keys[i - 1].key, block = x.blocks.findIndex((b) => b.id.startsWith('mod_') && n(b.start) === n(k.start));
    const pivot = x.harmonies.find((h) => h.id === k.pivot.harmony);
    if (n(pivot.start) !== n(k.start) || pcKey(degreePc(k.key, k.pivot.newDegree)) !== pcKey(old.tonic)) bad('pivot', i);
    // A link of the common-chord kind needs an old tonic that belongs to the new key; the others ("major:6:major/mediant") are judged by what they are called after.
    const [table, way] = x.blocks[block].variant.split('/'), far = table.split(':').length > 2;
    if (!far) for (const d of ['1', '3', '5']) { const nd = pcDegree(k.key, degreePc(old, d)); if (!nd || !/^[1-7]$/.test(nd)) bad('pivot', `${d} of the old tonic is not diatonic`); }
    const ln = pcKey(degreePc(k.key, k.key.mode === 'major' ? '7' : '#7')), inLink = x.harmonies.filter((h) => n(h.start) >= n(k.start) && n(h.start) < n(x.blocks[block].end));
    if (!/^(direct|mediant|phrygianclausula|augmented|mutation|planing|modal|eleventh|wholetone|mixture)/.test(far ? way : '') && !inLink.some((h) => [h.bass, ...h.tones].some((d) => pcKey(degreePc(h.key, d)) === ln)) && names.length > 2) bad('link_leading_note', i);
    const c = x.blocks[k.confirmedBy];
    if (!c || !same(c.key, k.key) || !(c.id.startsWith('cad_') || ['sch_cudworth', 'sch_prinner'].includes(c.id) || BLOCK_BY_ID[c.id].closes || BLOCK_BY_ID[c.id].confirms)) bad('confirmed', i);
    else if (n(c.end) > n(k.end) + fb + 1e-9 || n(c.end) - fb - n(k.start) > (x.settings.language === 'romantic' && x.form && M.frame === 't' ? 8 : 6) * fb + 1e-9) bad('confirmed_late', i);
    if (n(k.end) - n(k.start) < 2 * fb) bad('key_span', i);
  });
  if (!same(x.keys[0].key, home) || !same(x.keys.at(-1).key, home)) bad('home', '');
  if (x.keys.length > 1 && n(x.keys.at(-1).start) > 0.75 * total + 1e-9) bad('return', n(x.keys.at(-1).start));
  // coverage and repetition
  for (const b of x.settings.blocks) if (BLOCK_BY_ID[b.id].kind === 'pattern' && !x.blocks.some((q) => q.id === b.id) && !x.plan.dropped.includes(b.id)) bad('coverage', b.id);
  x.blocks.forEach((b, i) => { const p = x.blocks[i - 1]; if (p && p.id === b.id && p.variant === b.variant && p.relation === b.relation) bad('repetition', `${b.id}/${b.variant} twice in a row, ${x.plan.items[i].firstAlt}`); });
  return out;
}
/** Without a language as before (baroque only); with one, blocks, styles and closings of that language. */
export function randomSettings(seed, language = 'baroque') {
  const r = rng(seed, 'random settings'), mode = r.pick(['major', 'minor']);
  const metre = r.pick(Object.keys(METRES)), known = BLOCKS.filter((b) => inLanguage(b.id, language)), blocks = known.filter(() => r.next() < 0.5);
  const size = 1 + r.int(5);
  return {
    language, key: { tonic: r.pick(TONICS[mode]), mode }, metre, bars: r.pick(LENGTHS), style: r.pick(stylesOf(language)), difficulty: 1 + r.int(5),
    blocks: Array.from({ length: size }, () => r.pick(blocks.length ? blocks : known)).map((b) => ({ id: b.id, weight: 1 + r.int(3) })),
    modulation: { enabled: r.next() < 0.8, targets: Object.keys(RELATIONS[mode]).filter(() => r.next() < 0.5), count: r.next() < 0.7 ? 'auto' : 1 + r.int(5) },
    texture: { voices: 2 + r.int(3), position: r.pick(['auto', 'auto', 1, 2, 3]), handSpan: r.pick(['octave', 'ninth', 'tenth']) },
    bassDiminution: r.pick(['style', 'style', 'none', 'light', 'full']), upperDiminution: r.pick(['style', 'style', 'none', 'light', 'florid']),
    pace: r.pick(['auto', 'flowing', 'broad']), closing: r.pick(['auto', 'auto', 'auto', ...LANGUAGES[language].closings]), seed: r.int(2 ** 31),
  };
}
