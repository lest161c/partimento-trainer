// What an independent reading of whole romantic pieces found wrong in the way they are played, counted over every combination with four seeds. The measures: tests/helpers/playing.mjs
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { blocks, clusters, early, frozen, grips, leaning, parallels, pieces, pulses, shrill, stands, stuck, where } from './helpers/playing.mjs';

let all = [];
before(() => { all = pieces([101, 102, 103, 104]); });
/** At most `most` places in all pieces. */
const few = (find, most, use = () => true) => { const list = all.filter(use).flatMap((p) => find(p).map((f) => where(p, f))); assert.ok(list.length <= most, `${list.length} places, at most ${most}:\n${list.slice(0, 12).join('\n')}`); };
/** Only what the figuration brings; what stands in the piece as composed is not its fault. */
const brought = (find) => (p) => { const old = find(p.plain); return find(p.ex).filter((f) => !old.some((g) => Math.abs(g.at - f.at) < 2.1)); };

test('a hundred pieces', () => assert.ok(all.length >= 100));
test('no note outside the chord is held by a close or by its moved chords', () => few(brought(frozen), 1));
test('no accompaniment is stuck on one key', () => few((p) => stuck(p.ex), 0));
test('no seconds struck together below C4, the thirteenth above the seventh', () => few((p) => clusters(p.ex), 0));
test('full chords in both hands for four bars at most, also in a middle part', () => few((p) => blocks(p.ex), 0, (p) => !['rom_cadences', 'rom_funeral'].includes(p.id)) /* a hymn and a procession are chords */);
test('repeated chords move inside', () => few((p) => pulses(p.ex), 1));
test('the left hand strikes no more than a tenth at once', () => few((p) => grips(p.ex), 0));
test('closes and registers bring no parallel octaves or fifths between melody and bass', () => few(brought(parallels), 0));
test('the closes leave the high point of the melody where it is, and no note stands for two bars before the end', () => { few(brought(early), 2); few((p) => stands(p.ex), 0); });
test('no note leans on its chord, or lies outside it, for a whole bar', () => few((p) => leaning(p.ex), 0));
test('a doubled melody does not go above A6', () => few((p) => shrill(p.ex), 0));
