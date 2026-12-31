// The vocabulary of figurations and the manners built from it: complete, consistent, and with a source for each manner.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FIGURATIONS, FIGURATION_BY_ID, FIGURATION_GROUPS } from '../src/figuration/patterns.js';
import { MANNERS, MANNER_BY_ID, PLACES, mannersFor } from '../src/figuration/manners.js';
import { AMOUNTS } from '../src/figuration/choice.js';
import { LANGUAGES } from '../src/shared/languages.js';

const unique = (list) => assert.equal(new Set(list).size, list.length, String(list));
const places = (at, name) => { assert.ok(Array.isArray(at) && at.length, `${name}: no places`); unique(at); for (const p of at) assert.ok(Object.hasOwn(PLACES, p), `${name}: ${p}`); };
/** Ids that saved pieces and links already use. */
const OLD = 'none arp_up arp_down arp_wave broken pedal_top prelude alberti lh_wave lh_wide octaves drum r_waltz r_mazurka r_sarabande r_polonaise r_pavane r_siciliana r_gigue r_beats appoggiatura appoggiatura_low mordent upper_mordent turn trill slide passing passing_bass neighbour division mixed'.split(' ');

test('patterns: unique ids, texts, a known group, natural places, all old ids', () => {
  unique(FIGURATIONS.map((f) => f.id)); unique(FIGURATIONS.map((f) => f.label));
  for (const id of OLD) assert.ok(FIGURATION_BY_ID[id], id);
  const groups = FIGURATION_GROUPS.map(([id]) => id);
  for (const f of FIGURATIONS) {
    assert.ok(f.label && f.hint, f.id); assert.ok(groups.includes(f.group), f.id);
    if (f.id === 'none') assert.deepEqual(f.at, []); else places(f.at, f.id);
  }
});
test('patterns: broken chords and rhythms have what the renderer needs', () => {
  for (const f of FIGURATIONS) {
    if (['right', 'left'].includes(f.group)) for (const x of [f.four, f.six]) assert.match(x, /^[0-9.]+$/, f.id);
    if (f.group === 'rhythm') for (const [list, length] of [[f.t, 3], [f.d, 4], [f.c, 1.5]]) {
      assert.ok(list.length, f.id);
      list.forEach((x, i) => assert.ok(x >= 0 && x < length && Number.isInteger(x * 4) && (!i || x > list[i - 1]), `${f.id}: ${x}`));
    }
  }
});
test('ornaments: shapes are well formed', () => {
  for (const f of FIGURATIONS.filter((x) => x.shapes)) {
    assert.equal(f.group, 'ornament'); assert.ok(f.shapes.length, f.id);
    for (const s of f.shapes) {
      const name = `${f.id} ${JSON.stringify(s)}`;
      assert.equal(Number('start' in s) + Number('tail' in s), 1, name);
      const steps = (s.start ?? s.tail).split(' ').map(Number);
      assert.ok(steps.every((x) => Number.isInteger(x) && Math.abs(x) < 8), name);
      assert.equal(Number('lens' in s) + Number('share' in s), 1, name);
      if (s.lens) { assert.equal(s.lens.length, steps.length, name); for (const x of s.lens) assert.ok(x > 0 && Number.isInteger(x * 8), name); }
      else assert.ok(s.share > 0 && s.share < 1, name);
      steps.forEach((x, i) => assert.ok(!i || x !== steps[i - 1], `${name}: the same note twice`));
      if (s.tail) assert.notEqual(steps[0], 0, `${name}: the main note twice`);
      else if (s.whole) assert.ok(steps.at(-1) === 0 || s.next, `${name}: must end on the main note`);
      else assert.notEqual(steps.at(-1), 0, `${name}: the main note twice`);
      if (s.next) { unique(s.next); assert.ok(s.next.length && s.next.every(Number.isInteger), name); if (s.tail) for (const n of s.next) assert.notEqual(steps.at(-1), n, `${name}: the next note comes too early`); }
    }
  }
});
test('manners: unique ids, known patterns, valid places and ways of playing', () => {
  unique(MANNERS.map((m) => m.id)); unique(MANNERS.map((m) => m.label)); assert.ok(!MANNER_BY_ID.own, 'own is the set of the reader');
  for (const m of MANNERS) {
    for (const x of ['label', 'hint', 'source']) assert.ok(m[x], `${m.id} ${x}`);
    assert.ok(Object.hasOwn(LANGUAGES, m.language), m.id); assert.ok(AMOUNTS.includes(m.amount), m.id);
    unique(m.patterns.map((p) => p.id)); assert.ok(m.patterns.length, m.id);
    for (const p of m.patterns) {
      const name = `${m.id} ${p.id}`;
      assert.ok(FIGURATION_BY_ID[p.id] && p.id !== 'none' && p.id !== 'mixed', name); places(p.at, name);
      assert.ok(Number.isInteger(p.weight) && p.weight >= 1 && p.weight <= 5, name);
      for (const [k, v] of Object.entries(p.play ?? {})) assert.ok({ from: ['upper', 'main'].includes(v), turn: typeof v === 'boolean', share: v > 0 && v < 1 }[k], `${name} ${k}`);
    }
  }
});
test('every language has manners', () => { for (const id of Object.keys(LANGUAGES)) assert.ok(mannersFor(id).length >= 2, id); });
test('only the prelude is painted all over', () => assert.deepEqual(MANNERS.filter((m) => m.amount === 'all').map((m) => m.id), ['bach_prelude']));
test('every manner has a section with a link in the sources', () => {
  const parts = readFileSync(new URL('../docs/FIGURATION-SOURCES.md', import.meta.url), 'utf8').split(/^#+ /m);
  for (const m of MANNERS) { const part = parts.find((x) => x.startsWith(`\`${m.id}\``)); assert.ok(part, m.id); assert.match(part, /https:\/\//, m.id); }
});
