// How a romantic piece is played: for every combination (settings.idea) or kind of piece (settings.genre) a few ways, of which the seed draws one.
// TASKS-ROMANTIC-PRESETS.md has the contract; general piano writing of the time, no figure from a piece.
import { rng } from '../shared/random.js';

/** key -> [{ id, metres, modes?, bpm?, first, others, last?, tune?, weight? }]; first, others, last: figurations of the group `romantic`. */
export const PLAYS = {};
/** The way a piece is played, or null if nothing fits. Pure: the same settings give the same one. */
export function playOf(settings) {
  const list = PLAYS[settings?.idea] ?? PLAYS[settings?.genre] ?? PLAYS.default ?? [], bpm = typeof settings?.tempo === 'number' ? settings.tempo : null;
  const fit = list.filter((x) => x.metres.includes(settings.metre) && (!x.modes || x.modes.includes(settings.key.mode)) && (!bpm || !x.bpm || (bpm >= x.bpm[0] && bpm <= x.bpm[1])));
  return fit.length ? rng(settings.seed ?? 0, 'play', settings.idea ?? settings.genre ?? '').weighted(fit.map((x) => ({ x, weight: x.weight ?? 2 }))).x : null;
}
