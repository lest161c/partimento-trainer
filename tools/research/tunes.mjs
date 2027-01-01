// Counts the faults of the tunes of the romantic combinations, as composed and as played (tests/helpers/tunes.mjs, tests/helpers/playing.mjs).
// node tools/research/tunes.mjs [first seed] [last seed] [combination,...] [-v: every place]
import * as T from '../../tests/helpers/tunes.mjs';
import { frozen, parallels, pieces, where } from '../../tests/helpers/playing.mjs';
import { ROMANTIC } from './texture.mjs';

const args = process.argv.slice(2), all = args.includes('-v'), [from = 201, to = 210, ids] = args.filter((x) => x !== '-v');
const FAULTS = { early: T.early, twice: T.twice, stands: T.stands, wobbles: T.wobbles, zigzags: T.zigzags, lifts: T.lifts, frozen, parallels }, sum = {};
let n = 0;
for (const id of ids?.split(',') ?? ROMANTIC) for (let seed = Number(from); seed <= Number(to); seed++) {
  const [p] = pieces([seed], [id]);
  n++;
  for (const [name, find] of Object.entries(FAULTS)) for (const way of ['plain', 'ex']) {
    const list = find(p[way]), row = sum[name] ??= { composed: 0, played: 0 };
    row[way === 'plain' ? 'composed' : 'played'] += list.length;
    if (all) for (const x of list) console.log(way === 'plain' ? 'composed' : 'played', name, where(p, x));
  }
}
console.log(`${n} pieces`); console.table(sum);
