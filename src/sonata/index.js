// Composes a slow movement in the manner of Corelli. Course of keys and parts -> framework woven from passages of his (splice.js) -> heights for the whole piece
// -> surface by the rules of diminution (vary.js) -> tenor -> Exercise. Also the same piece with less in it: main notes, plain chords.
import { rng } from '../shared/random.js';
import { parseTonic } from '../shared/settings.js';
import { assemble } from './assemble.js';
import { composeMovement } from './compose.js';
import { plainChords } from './plain.js';

let last = null;
/** Pure and deterministic in (settings, attempt). @returns {{exercise: import('../shared/types').Exercise, simpler: {detail: string, exercise: object}[]}} @throws code NO_SOLUTION */
export function composeSonata(settings, { attempt = 0 } = {}) {
  const sign = JSON.stringify([settings, attempt]); if (last?.sign === sign) return last.result; // asked again for the simpler versions
  const home = { tonic: parseTonic(settings.key.tonic), mode: settings.key.mode }, r = composeMovement({ home, bars: settings.bars, rng: rng(settings.seed, 'sonata', attempt) });
  if (!r) throw Object.assign(new Error(`no movement found (attempt ${attempt})`), { code: 'NO_SOLUTION' });
  const write = (x, detail) => assemble({ ...r, ...x }, { settings, attempt, detail }), bare = plainChords({ ...r, voices: r.frame }, { cuts: r.story.map((x) => x.at), count: settings.texture.voices - 1 });
  const chords = bare && write(bare, 'chords'), exercise = { ...write({}, 'full'), ...(chords ? { plain: chords } : {}) };
  const result = { exercise, simpler: [{ detail: 'frame', exercise: { ...write({ voices: r.frame }, 'frame'), ...(chords ? { plain: chords } : {}) } }, ...(chords ? [{ detail: 'chords', exercise: chords }] : [])] };
  last = { sign, result }; return result;
}
