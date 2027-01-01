// What a form or a genre asks of the other settings, and the choices left to the program.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PLAYS } from '../../src/figuration/scenes.js';
import { normaliseSettings } from '../../src/shared/settings.js';
import { FORMS, planOf, parsePhrase, lengthsOf, schemePlan } from '../../src/shared/forms.js';
import { GENRES, genreFiguration, genreSettings } from '../../src/shared/genres.js';
import { BLOCK_BY_ID, inLanguage } from '../../src/shared/catalogue.js';
import { FIGURATION_BY_ID, MANNER_BY_ID } from '../../src/figuration/index.js';
import { generate } from '../../src/generate.js';
import { transposeExercise } from '../../src/ui/transpose.js';
import { sameTop } from './every-form.js';

const ids = (x) => normaliseSettings(x).issues.map((i) => i.id), to = (x) => normaliseSettings(x).settings;

test('every plan fills its length, names known closes and returns only what was heard', () => {
  for (const f of FORMS) for (const [F, plan] of Object.entries(f.plans)) {
    const phrases = plan.flatMap(([, t]) => t.split(' ').map(parsePhrase)), heard = new Set();
    assert.equal(phrases.reduce((n, p) => n + p.bars, 0), +F, `${f.id} ${F}`);
    for (const p of phrases) { if (p.like) assert.ok(heard.has(p.like), `${f.id} ${F} ${p.like}`); heard.add(p.motif); }
    assert.equal(phrases.at(-1).close, 'f'); assert.equal(phrases.at(-1).key, 'home');
  }
});
test('settings without a form stay without one, and nothing is changed twice', () => {
  assert.equal('form' in to({}), false);
  for (const x of [{ form: { id: 'rondo' }, bars: 8 }, { form: { id: 'custom', scheme: 'xyz' } }, { form: 'ground', metre: '6/8' }, { form: { id: 'binary' }, modulation: { enabled: false, targets: [] } }, ...GENRES.map((g) => genreSettings(g.id))]) {
    const once = to(x), again = normaliseSettings(once); assert.deepEqual(again.settings, once); assert.deepEqual(again.issues.filter((i) => i.severity === 'warning'), []);
  }
});
test('a form changes what stands in its way and says so', () => {
  assert.deepEqual([to({ form: { id: 'rondo' }, bars: 8 }).bars, ids({ form: { id: 'rondo' }, bars: 8 }).includes('form_bars')], [24, true]);
  const keyless = { form: { id: 'binary' }, bars: 16, modulation: { enabled: false, targets: [] } };
  assert.ok(to(keyless).modulation.enabled); assert.ok(ids(keyless).includes('form_keys'));
  assert.equal(to({ form: { id: 'ground' } }).modulation.enabled, false); assert.ok(ids({ form: { id: 'ground' } }).includes('form_still'));
  assert.ok(ids({ form: { id: 'ternary' }, bars: 16, difficulty: 4, blocks: [{ id: 'imitation', weight: 2 }, { id: 'ro_up', weight: 2 }] }).includes('form_imitation'));
  assert.ok(ids({ form: { id: 'nonsense' } }).includes('invalid_value')); assert.equal(to({ form: { id: 'nonsense' } }).form.id, 'auto');
  assert.ok(ids({ form: { id: 'strains' }, language: 'romantic', bars: 16 }).includes('form_language'));
});
test('a scheme of one\'s own', () => {
  assert.equal(to({ form: { id: 'custom', scheme: 'abaca' }, bars: 24 }).form.scheme, 'ABACA');
  assert.equal(schemePlan('ABACA', 16), null); assert.deepEqual(schemePlan('ABACA', 24).map(([, t]) => t.split(' ').length), [1, 1, 1, 2, 1]); assert.ok(lengthsOf({ id: 'custom', scheme: 'ABCA' }, '4/4').includes(16));
  for (const scheme of ['ABA', 'AAB', 'ABCA', 'AABA', 'ABCB']) for (const F of [12, 16, 24, 32]) { const p = planOf({ id: 'custom', scheme }, F); if (p) assert.equal(p.flatMap(([, t]) => t.split(' ')).reduce((n, x) => n + parsePhrase(x).bars, 0), F); }
  const { exercise, report } = generate({ form: { id: 'custom', scheme: 'ABCA', returns: 'same' }, bars: 16, seed: 3, modulation: { enabled: true, targets: ['V', 'vi', 'IV'], count: 'auto', means: 'auto' } });
  assert.equal(report.errors, 0); assert.equal(exercise.form.sections.map((s) => s.letter).join(''), 'ABCA'); assert.ok(sameTop(exercise) > 0.9);
});
test('genres are made of things that exist', () => {
  assert.equal(new Set(GENRES.map((g) => g.id)).size, GENRES.length);
  for (const g of GENRES) { for (const b of g.blocks) assert.ok(BLOCK_BY_ID[b] && inLanguage(b, g.language), `${g.id} ${b}`); if (g.manner) assert.equal(MANNER_BY_ID[g.manner]?.language, g.language, g.id); for (const f of g.patterns ?? []) assert.ok(FIGURATION_BY_ID[f] && f !== 'none', `${g.id} ${f}`); }
});
test('a genre is played with the palette of its manner; a dance has its own rhythm in it', () => {
  const now = { manner: 'own', patterns: ['trill'], amount: 'all', pace: 'slow', model: true, turn: 4 };
  // A romantic piece is played in one of its ways (src/figuration/scenes.js): the palette holds `scenes` and the ornaments. The tune writes the dotted beats itself, and a funeral march has no ornaments.
  for (const g of GENRES.filter((x) => x.language === 'romantic')) {
    const c = genreFiguration(g.id, now), ornaments = g.id === 'funeral_march' ? [] : MANNER_BY_ID[g.manner].patterns.map((p) => p.id).filter((f) => FIGURATION_BY_ID[f].group === 'ornament' && f !== 'dotted_beat');
    assert.deepEqual([...c.patterns].sort(), ['scenes', ...ornaments].sort(), g.id); assert.ok(PLAYS[g.id].length >= 3, g.id);
  }
  for (const [id, rhythm] of [['waltz', 'waltz_low'], ['mazurka', 'mazurka_low'], ['barcarolle', 'barcarolle'], ['funeral_march', 'march']]) assert.ok(PLAYS[id].some((p) => [p.first, ...p.others].includes(rhythm)), id);
  for (const g of GENRES.filter((x) => x.language !== 'romantic')) {
    const c = genreFiguration(g.id, now), dance = (g.patterns ?? []).some((f) => ['rhythm', 'suite'].includes(FIGURATION_BY_ID[f].group)), piano = (g.patterns ?? []).some((f) => FIGURATION_BY_ID[f].group === 'romantic'), palette = (MANNER_BY_ID[g.manner]?.patterns.map((p) => p.id) ?? []).filter((f) => FIGURATION_BY_ID[f].group === 'ornament' || (!dance && !(piano && MANNER_BY_ID[g.manner].patterns.find((p) => p.id === f).at.includes('phrase')))); // its own piano texture takes the place of the main one, a middle part keeps its contrast
    assert.deepEqual([...c.patterns].sort(), [...new Set([...palette, ...(g.patterns ?? [])])].sort(), g.id);
    assert.deepEqual([c.manner, c.amount, c.pace, c.model, c.turn], [g.manner ?? 'own', dance ? 'some' : MANNER_BY_ID[g.manner]?.amount ?? 'some', 'slow', true, 0], g.id);
  }
  for (const [id, rhythm] of [['sarabande', 's_sarabande'], ['sarabande_imp', 'r_sarabande'], ['gigue', 's_gigue'], ['polonaise', 'r_polonaise'], ['siciliana', 'r_siciliana'], ['pavane', 'r_pavane'], ['galliard', 'r_galliard']]) assert.ok(genreFiguration(id).patterns.includes(rhythm), id);
  for (const none of [undefined, 'none', 'chorale']) assert.deepEqual(genreFiguration(none, now).patterns, []);
});
test('a genre is a name as long as language and metre fit', () => {
  const waltz = genreSettings('waltz'); assert.equal(to(waltz).genre, 'waltz');
  assert.ok(ids({ ...waltz, metre: '4/4' }).includes('genre_left')); assert.equal(to({ ...waltz, metre: '4/4' }).genre, undefined);
});
test('ornamented returns keep the bass; another key keeps form and title', () => {
  const wish = { ...genreSettings('aria', { key: { tonic: 'G', mode: 'major' }, seed: 2 }) }, { exercise: ex } = generate(wish), bass = (p) => ex.notes.B.filter((n) => n.start[0] / n.start[1] >= p.start[0] / p.start[1] && n.start[0] / n.start[1] < p.end[0] / p.end[1] - 4).map((n) => n.pitch && `${n.pitch.step}${n.pitch.alter}`).slice(1).join();
  const p = ex.form.phrases.find((x) => x.whole); assert.ok(p); assert.equal(bass(p), bass(ex.form.phrases[p.like]));
  const moved = transposeExercise(ex, { step: 'A', alter: 0 }); assert.equal(moved.title, 'Da capo aria in A major'); assert.deepEqual(moved.form, ex.form);
});
test('a running bass comes to rest at the end, also when the refrain ran on', () => {
  const { report, rejected } = generate({ key: { tonic: 'G', mode: 'minor' }, metre: '3/4', bars: 32, style: 'toccata', seed: 846069054, blocks: ['seq_up3_down2', 'sus_23', 'sch_cudworth'].map((id) => ({ id, weight: 2 })), form: { id: 'ritornello', returns: 'varied' }, modulation: { enabled: true, targets: ['III', 'v', 'iv'], count: 'auto', means: 'auto' } });
  assert.equal(report.errors, 0); assert.ok(rejected.length < 4, rejected.map((r) => r.rules).join());
});
