// Faults of voice leading without and with the closes, also where `check` stops early because of very short notes. node close-audit.mjs <repo> <part 0-2> [seeds] [list]
const [, , R, part = '0', seeds = '2,5', list = ''] = process.argv, load = (p) => import(`${R}/src/${p}`);
const { generate } = await load('generate.js'), { GENRES, genreSettings, genreFiguration } = await load('shared/genres.js'), { figurate, writeCloses } = await load('figuration/index.js'), { buildContext } = await load('check/context.js');
const C = await load('check/rules/counterpoint.js'), H = await load('check/rules/harmony.js'), { form_sections } = await load('check/rules/sections.js');
const q = (f) => f[0] / f[1], RULES = [C.parallels, C.voice_crossing, C.hand_span, C.melodic_leap, C.augmented_second, H.chord_incomplete, H.dissonance_resolution, H.leading_note_doubled, form_sections];
const errors = (e) => { const cx = buildContext(e); for (const r of RULES) r(cx); return cx.findings.filter((f) => f.severity === 'error'); };
const nameOf = (f) => (f.rule === 'hand_span' ? `hand_span ${f.voices.join('')}` : f.rule === 'form_sections' ? `form ${/another one/.test(f.message) ? 'other bass' : 'mid-bar'}` : f.rule);
const total = {}, seen = [];
for (const [i, g] of GENRES.entries()) {
  if (i % 3 !== +part) continue;
  for (const seed of seeds.split(',').map(Number)) {
    const c = genreFiguration(g.id); if (!c.patterns.length) continue;
    const src = generate(genreSettings(g.id, { seed })).exercise, w = writeCloses(src, c);
    const pairs = { chords: [src, w.ex], played: [figurate(src, c, []), figurate(src, c)] };
    for (const [layer, [a, b]] of Object.entries(pairs)) {
      const x = errors(a), y = errors(b), old = new Set(x.map((f) => f.rule + f.message));
      for (const [k, l] of [[0, x], [1, y]]) for (const f of l) ((total[layer] ??= {})[nameOf(f)] ??= [0, 0])[k]++;
      for (const f of y) if (!old.has(f.rule + f.message)) seen.push(`${layer} ${nameOf(f)} | ${g.id} ${seed} @${q(f.start)} ${w.regions.some((r) => q(f.start) >= q(r.from) - 0.01 && q(f.start) <= q(r.to) + 0.01) ? 'CLOSE' : 'outside'} ${f.message}`);
    }
  }
}
console.log(JSON.stringify(total)); if (list) console.log(seen.filter((x) => x.includes(list)).join('\n'));
