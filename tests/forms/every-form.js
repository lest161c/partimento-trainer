// All forms and genres of one language: the parts are there, close as they should, and what comes back sounds the same.
import test from 'node:test';
import assert from 'node:assert/strict';
import { generate, generateWithVoicings } from '../../src/generate.js';
import { FORM_BY_ID, formsFor, lengthsOf, planOf } from '../../src/shared/forms.js';
import { genreFiguration, genresFor, genreSettings } from '../../src/shared/genres.js';
import { LANGUAGES } from '../../src/shared/languages.js';
import { normaliseSettings } from '../../src/shared/settings.js';
import { figurate } from '../../src/figuration/index.js';
import { toMusicXml, parseMusicXml } from '../../src/xml/index.js';
import { cmp } from '../../src/shared/fraction.js';
import { samePitch } from '../../src/shared/pitch.js';

/** Share of the chords in whole returns in the same key whose top note is that of the first time. */
export function sameTop(ex) {
  const top = (i) => ex.notes.S.find((n) => n.harmony === ex.harmonies[i].id && n.pitch)?.pitch;
  let all = 0, same = 0;
  (ex.returns ?? []).forEach((k, i) => {
    if (k === null || JSON.stringify(ex.harmonies[k].key) !== JSON.stringify(ex.harmonies[i].key) || !top(k) || !top(i)) return;
    all++; if (samePitch(top(k), top(i))) same++;
  });
  return all ? same / all : 1;
}
/** A form with `own` (points of imitation) has no plan of phrases to compare with; tests/forms/motet.test.js looks at its parts. */
function sound(ex, report, name) {
  assert.equal(report.errors, 0, name);
  assert.ok(ex.form, `${name}: ${ex.plan.dropped}`);
  if (!FORM_BY_ID[ex.settings.form.id]?.own) assert.deepEqual(ex.form.sections.map((s) => s.letter), planOf(ex.settings.form, ex.plan.frameBars).map(([l]) => l), name);
  assert.equal(cmp(ex.form.sections.at(-1).end, ex.length), 0, name);
  for (const p of ex.form.phrases) assert.ok(p.like === null || p.like < ex.form.phrases.indexOf(p), name);
}
export function everyForm(language) {
  const L = LANGUAGES[language];
  test(`${language}: every form at every length, in major and minor`, () => {
    let n = 0, sum = 0, count = 0;
    for (const f of formsFor(language)) for (const mode of ['major', 'minor']) for (const bars of lengthsOf(f, '4/4')) {
      const name = `${f.id} ${mode} ${bars}`, { exercise: ex, report } = generate({ language, seed: 100 + ++n, key: { tonic: mode === 'major' ? 'G' : 'E', mode }, metre: '4/4', bars, difficulty: 3, form: { id: f.id, returns: 'same' },
        blocks: L.defaultBlocks.map((id) => ({ id, weight: 2 })), texture: { voices: 4 }, modulation: { enabled: true, targets: L.targets[mode], count: 'auto', means: 'auto' } });
      sound(ex, report, name);
      if (f.id !== 'ground' && ex.form.phrases.some((p) => p.whole)) { sum += sameTop(ex); count++; }
    }
    assert.ok(sum / count > 0.9, `returns sound the same: ${(sum / count).toFixed(2)}`);
  });
  test(`${language}: every genre composes in its form, with its patterns, and is played in its manner`, () => {
    for (const g of genresFor(language)) {
      const key = g.mode === 'minor' ? { tonic: 'D', mode: 'minor' } : { tonic: 'F', mode: 'major' }, wish = genreSettings(g.id, { key, seed: 7 });
      assert.deepEqual(normaliseSettings(wish).issues, [], g.id);
      const { exercise: ex, report } = generate(wish);
      sound(ex, report, g.id);
      assert.deepEqual(ex.plan.dropped.filter((d) => !d.startsWith('relaxed')), [], g.id);
      assert.ok(ex.title.startsWith(`${g.label} in `));
      const played = figurate(ex, genreFiguration(g.id));
      assert.ok(parseMusicXml(toMusicXml(played)), g.id);
      if (!g.manner && !g.patterns) { assert.equal(played, ex, g.id); continue; }
      assert.notEqual(JSON.stringify(played.notes), JSON.stringify(ex.notes), g.id);
      for (const f of g.patterns ?? []) assert.ok(played.figuration.patterns.includes(f), `${g.id}: ${f} is heard`);
    }
  });
  test(`${language}: other upper voices bring the returns back as well`, () => {
    const id = formsFor(language).find((f) => ['ternary', 'strains'].includes(f.id)).id, { voicings } = generateWithVoicings({ language, seed: 5, key: { tonic: 'D', mode: 'major' }, metre: '4/4', bars: 16, form: { id, returns: 'same' }, blocks: L.defaultBlocks.map((b) => ({ id: b, weight: 2 })), texture: { voices: 4 } });
    for (const v of voicings) assert.ok(sameTop(v.exercise) > 0.7, `${v.label}: ${sameTop(v.exercise)}`);
  });
}
