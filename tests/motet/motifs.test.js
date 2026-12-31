// Sixty seeds with the same settings: the motifs must not fall back on the few rhythms and tunes that fit most easily.
import test from 'node:test';
import assert from 'node:assert/strict';
import { settingsOf, compose } from './pieces.js';

test('rhythms and tunes of the motifs are spread over sixty seeds', () => {
  const motifs = []; for (let seed = 1; seed <= 60; seed++) motifs.push(compose(settingsOf({ seed })).motet.points[0].subject);
  const rows = (f) => { const c = {}; for (const m of motifs) c[f(m)] = (c[f(m)] ?? 0) + 1; return Object.values(c); };
  const rhythms = rows((m) => m.map((o) => o.dur.join('/')).join(' ')), tunes = rows((m) => m.map((o) => o.step).join(' '));
  assert.ok(rhythms.length >= 13, `${rhythms.length} rhythms`); assert.ok(Math.max(...rhythms) <= 12, 'no rhythm in more than a fifth of the pieces');
  assert.ok(tunes.length >= 45, `${tunes.length} tunes`); assert.ok(Math.max(...tunes) <= 5, 'no tune returns all the time');
  const long = motifs.filter((m) => m[0].dur[0] / m[0].dur[1] >= 4).length; assert.ok(long >= 13 && long <= 36, `${long} of 60 begin with a whole note or a longer one`);
});
