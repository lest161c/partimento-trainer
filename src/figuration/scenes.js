// How a romantic piece is played: for every combination (settings.idea) or kind of piece (settings.genre) a few ways, of which the seed draws one.
// TASKS-ROMANTIC-PRESETS.md has the contract; general piano writing of the time, no figure from a piece. Which texture suits what: own decisions [D]
// after a comparison with real scores (lyric pieces, waltzes, mazurkas of the period).
import { rng } from '../shared/random.js';

/** One way: `first` carries the first part and its returns, `others` the contrasting parts in turn (none = one texture from beginning to end), `last` the last return if it changes.
 *  `bpm` counts the beats of the metre (dotted quarters in 6/8 and 12/8). `shapes` = "form:bars", a scheme of letters for a form of its own; without it those of the combination.
 *  `pace: 'flowing'`: a chord on every beat also at a quick tempo. `tune` = what the melody is like (`TUNES` in src/shared/cantilena.js). */
const way = (id, metres, [from, to], textures, more = {}) => { const [first, ...others] = textures.split(' '); return { id, metres: metres.split(' '), bpm: [from, to], first, others, ...more }; };
const minor = { modes: ['minor'] }, major = { modes: ['major'] };

/** key -> [{ id, metres, modes?, bpm, shapes?, first, others, last?, tune?, weight? }]; first, others, last: figurations of the group `romantic`. */
export const PLAYS = {
  // ---- combinations
  rom_first: [ // one note of the figure changes: everything else has to be simple
    way('eighths', '4/4', [92, 104], 'nocturne', { tune: 'plain', shapes: 'period:8 period:12' }),
    way('prelude', '3/4', [80, 92], 'mazurka_low', { tune: 'dotted', shapes: 'period:8 period:16 sentence:16' }),
    way('sixteenths', '4/4', [66, 80], 'rising_run', { tune: 'plain', shapes: 'period:8 sentence:16' }),
  ],
  rom_cadences: [ // the one preset in which a hymn is at home
    way('chorale', '4/4', [44, 54], 'full_chords', { ...minor, tune: 'hymn', shapes: 'ternary:24' }),
    way('sarabande', '3/4', [54, 66], 'low_gymnopedie creeping_broken', { tune: 'plain', shapes: 'ternary:24' }),
    way('pulsing', '4/4', [54, 66], 'creeping_broken inner_arpeggio', { tune: 'still', shapes: 'ternary:24' }),
  ],
  rom_chromatic: [
    way('wave', '12/8', [46, 56], 'nocturne after_held', { tune: 'plain', shapes: 'ternary:24' }),
    way('split', '12/8', [40, 50], 'split_chord full_chords', { tune: 'song', shapes: 'ternary:24' }),
    way('pulsing', '4/4', [54, 66], 'creeping_broken inner_arpeggio', { tune: 'still', shapes: 'ternary:24 sentence:16' }),
  ],
  rom_song_plan: [
    way('inner', '4/4', [66, 80], 'inner_arpeggio after_beat', { shapes: 'ternary:24' }),
    way('rocking', '6/8', [44, 54], 'barcarolle after_beat', { shapes: 'ternary:24 ternary:32' }),
    way('duet', '6/8', [44, 54], 'duet after_held', { ...major, shapes: 'ternary:24 ternary:32' }),
    way('cello', '4/4', [63, 76], 'soft_chords tune_below', { tune: 'plain', shapes: 'ternary:24' }),
  ],
  rom_nocturne_plan: [
    way('wave', '12/8', [42, 54], 'nocturne soft_chords', { tune: 'song', shapes: 'ternary:24' }),
    way('split', '12/8', [40, 46], 'split_chord full_chords', { tune: 'song', shapes: 'ternary:24' }),
    way('stride', '4/4', [60, 72], 'stride rising_run', { ...minor, last: 'nocturne', tune: 'late', shapes: 'ternary:24' }),
    way('two_voices', '6/8', [40, 50], 'nocturne duet', { ...major, tune: 'song', shapes: 'ternary:32' }),
  ],
  rom_waltz_plan: [
    way('brilliant', '3/4', [138, 168], 'waltz_low', { ...major, shapes: 'song:32' }),
    way('cello', '3/4', [96, 120], 'tune_below waltz_low', { ...minor, tune: 'slow_waltz', shapes: 'song:32' }),
    way('sixths', '3/4', [108, 126], 'waltz_low duet', { ...major, tune: 'slow_waltz', shapes: 'song:32' }),
    way('minor', '3/4', [126, 152], 'waltz_low double_grips', { ...minor, shapes: 'song:32' }),
  ],
  rom_mazurka_plan: [
    way('lively', '3/4', [138, 168], 'waltz_low mazurka_low low_gymnopedie', { ...major, shapes: 'rondo:32' }),
    way('veiled', '3/4', [108, 126], 'low_gymnopedie waltz_low mazurka_low', { ...minor, shapes: 'rondo:32 rondo:24' }),
    way('drone', '3/4', [126, 150], 'mazurka_low waltz_low duet', { shapes: 'rondo:32 rondo:24' }),
    way('even', '3/4', [112, 132], 'waltz_low after_beat mazurka_low', { ...minor, shapes: 'rondo:32' }),
  ],
  rom_funeral: [
    way('bells', '4/4', [46, 58], 'march nocturne', { tune: 'march', shapes: 'ternary:24 ternary:32', weight: 3 }),
    way('procession', '4/4', [44, 52], 'full_chords', { tune: 'hymn', shapes: 'ternary:24' }),
    way('late_chords', '4/4', [46, 54], 'after_held inner_arpeggio', { tune: 'march', shapes: 'ternary:24' }),
  ],
  rom_fantasia_plan: [
    way('storm', '4/4', [80, 96], 'rising_run full_chords free_voices', { tune: 'plain', shapes: 'ABCA:32' }),
    way('sweeping', '4/4', [66, 80], 'etude tune_below', { tune: 'plain', shapes: 'ABACA:32' }),
    way('pulsing', '12/8', [54, 66], 'soft_chords nocturne etude', { tune: 'plain', shapes: 'ABCA:32' }),
    way('octaves', '4/4', [72, 84], 'etude full_chords creeping_chords', { ...minor, tune: 'march', shapes: 'ABCA:32' }),
  ],
  rom_minor_colour: [ // the lowered 6 lies in an inner voice and has to be heard there
    way('drops', '4/4', [60, 72], 'repeated_note tune_below', { tune: 'song', shapes: 'ternary:24' }),
    way('band', '12/8', [50, 60], 'inner_arpeggio after_held', { tune: 'still', shapes: 'ternary:16 ternary:24' }),
    way('intermezzo', '3/4', [72, 84], 'free_voices after_beat', { tune: 'plain', shapes: 'ternary:24' }),
  ],
  rom_creeping: [ // a tune that hardly moves, so that the bass is heard
    way('pulsing', '4/4', [54, 66], 'creeping_chords', { tune: 'still', shapes: 'sentence:16', weight: 1 }),
    way('broken', '4/4', [54, 66], 'creeping_broken', { tune: 'still', shapes: 'sentence:16' }),
    way('grips', '3/4', [84, 100], 'double_grips', { tune: 'still', shapes: 'sentence:24' }),
    way('bells', '12/8', [48, 58], 'after_held inner_arpeggio', { tune: 'still', shapes: 'sentence:16' }),
    way('bare', '4/4', [52, 62], 'double_grips', { ...minor, tune: 'still', shapes: 'sentence:16', weight: 1 }),
  ],
  rom_old_new: [ // the figure is the same in every leg and changes only after the sequence
    way('dance', '3/4', [112, 138], 'waltz_low', { tune: 'legs', pace: 'flowing', shapes: 'sentence:24' }),
    way('running', '4/4', [72, 88], 'rising_run stride', { tune: 'legs', shapes: 'sentence:24' }),
    way('striding', '4/4', [63, 76], 'stride inner_arpeggio', { tune: 'legs', shapes: 'sentence:24' }),
  ],
  rom_sighs: [ // at the moment of a suspension nothing else is struck
    way('cello', '3/4', [50, 60], 'tune_below after_held', { ...minor, tune: 'sighs', shapes: 'sentence:24' }),
    way('late', '4/4', [60, 72], 'stride inner_arpeggio', { tune: 'late_sighs', shapes: 'sentence:24' }),
    way('sorrow', '4/4', [66, 80], 'after_held free_voices', { tune: 'sighs', shapes: 'sentence:24' }),
    way('swaying', '12/8', [44, 54], 'after_held', { tune: 'sighs', shapes: 'sentence:24' }),
  ],
  rom_long_wait: [
    way('pulsing', '12/8', [60, 72], 'soft_chords', { tune: 'plain', shapes: 'sentence:24' }),
    way('drops', '4/4', [60, 72], 'repeated_note', { tune: 'song', shapes: 'sentence:24' }),
    way('swelling', '4/4', [63, 76], 'nocturne repeated_note', { tune: 'plain', shapes: 'sentence:24' }),
  ],
  rom_coda: [
    way('speaking', '4/4', [50, 62], 'free_voices low_gymnopedie', { tune: 'plain', shapes: 'ternary:24 binary:16' }),
    way('inner', '4/4', [56, 66], 'inner_arpeggio after_held', { tune: 'song', shapes: 'ternary:16 ternary:24' }),
    way('running', '4/4', [66, 80], 'rising_run after_beat', { tune: 'plain', shapes: 'binary:16 ternary:24' }),
  ],
  rom_far_keys: [ // the change of key is a change of light
    way('band', '12/8', [48, 58], 'inner_arpeggio after_held', { tune: 'still', shapes: 'ternary:24' }),
    way('chorale', '4/4', [58, 68], 'stride full_chords', { tune: 'song', shapes: 'ternary:24' }),
    way('broad', '12/8', [44, 52], 'split_chord soft_chords', { tune: 'plain', shapes: 'ternary:24' }),
  ],
  rom_enharmonic: [
    way('hollow', '12/8', [42, 52], 'nocturne soft_chords', { ...minor, tune: 'still', shapes: 'ternary:24' }),
    way('growing', '4/4', [58, 68], 'inner_arpeggio soft_chords', { tune: 'plain', shapes: 'ternary:24 ternary:16' }),
    way('triplets', '3/4', [120, 144], 'low_gymnopedie after_beat', { tune: 'running', shapes: 'ternary:24' }),
    way('split', '12/8', [42, 50], 'split_chord nocturne', { ...major, tune: 'song', shapes: 'ternary:16 ternary:24' }),
  ],
  rom_openings: [ // four beginnings, each to be heard from its bass: light textures
    way('speaking', '4/4', [66, 80], 'free_voices', { tune: 'plain', shapes: 'period:8 sentence:16' }),
    way('rocking', '6/8', [50, 60], 'barcarolle', { shapes: 'period:16 sentence:24' }),
    way('light', '3/4', [96, 112], 'after_beat', { tune: 'plain', shapes: 'period:16 sentence:16' }),
    way('flowing', '4/4', [92, 104], 'nocturne', { tune: 'plain', shapes: 'period:8 sentence:16', weight: 1 }),
  ],
  rom_dominant_colours: [ // the chord stays long enough to taste it
    way('light', '4/4', [69, 84], 'after_beat inner_arpeggio', { tune: 'plain', shapes: 'ternary:24' }),
    way('soft', '3/4', [76, 92], 'soft_chords free_voices', { tune: 'plain', shapes: 'ternary:24' }),
    way('wave', '12/8', [48, 56], 'nocturne split_chord', { tune: 'song', shapes: 'ternary:24' }),
  ],
  rom_sixths: [
    way('stride', '4/4', [56, 66], 'stride full_chords', { ...minor, tune: 'late', shapes: 'ternary:24' }),
    way('split', '12/8', [44, 52], 'split_chord soft_chords', { tune: 'song', shapes: 'ternary:24' }),
    way('drops', '4/4', [60, 70], 'repeated_note after_held', { tune: 'plain', shapes: 'ternary:24' }),
  ],
  rom_descent: [
    way('pulsing', '4/4', [56, 66], 'creeping_broken nocturne', { tune: 'still', shapes: 'ternary:24' }),
    way('grips', '4/4', [63, 76], 'double_grips free_voices', { tune: 'still', shapes: 'ternary:24' }),
    way('falling', '12/8', [50, 62], 'etude after_held', { tune: 'plain', shapes: 'ternary:24' }),
  ],
  rom_put_off: [ // a push towards the cadence that fails
    way('driving', '4/4', [76, 92], 'rising_run soft_chords', { tune: 'plain', shapes: 'sentence:16 period:12' }),
    way('pulsing', '6/8', [63, 76], 'soft_chords', { tune: 'plain', shapes: 'sentence:32 period:24' }),
    way('full_voice', '4/4', [66, 80], 'nocturne octave_song', { tune: 'plain', shapes: 'sentence:16' }),
  ],
  rom_lingering: [
    way('inner', '4/4', [54, 66], 'inner_arpeggio after_held', { tune: 'song', shapes: 'sentence:16 period:12' }),
    way('rocking', '6/8', [42, 52], 'barcarolle', { shapes: 'sentence:32 period:24' }),
    way('distant', '3/4', [66, 80], 'low_gymnopedie', { tune: 'plain', shapes: 'sentence:16 period:16' }),
  ],
  rom_from_afar: [
    way('searching', '4/4', [56, 68], 'free_voices rising_run', { tune: 'plain', shapes: 'sentence:16' }),
    way('wave', '12/8', [46, 54], 'nocturne soft_chords', { tune: 'song', shapes: 'sentence:16' }),
    way('broken', '4/4', [60, 72], 'inner_arpeggio soft_chords', { tune: 'late', shapes: 'sentence:16' }),
  ],
  rom_epilogue: [
    way('bells', '4/4', [52, 63], 'after_held nocturne', { tune: 'plain', shapes: 'ternary:16 ternary:24' }),
    way('band', '12/8', [44, 52], 'inner_arpeggio after_held', { tune: 'still', shapes: 'ternary:16' }),
    way('intermezzo', '3/4', [63, 76], 'free_voices low_gymnopedie', { tune: 'plain', shapes: 'ternary:16 ternary:24' }),
  ],
  // ---- kinds of piece; without a combination their tempo is that of the genre
  song: [
    way('inner', '4/4', [56, 88], 'inner_arpeggio after_beat'),
    way('cello', '4/4', [56, 88], 'free_voices tune_below', { tune: 'plain' }),
    way('chords', '4/4', [56, 88], 'soft_chords inner_arpeggio'),
    way('rocking', '6/8', [40, 63], 'barcarolle inner_arpeggio'),
    way('duet', '6/8', [40, 63], 'duet after_held', major),
  ],
  nocturne: [
    way('wave', '12/8', [38, 60], 'nocturne soft_chords', { tune: 'song' }),
    way('split', '12/8', [38, 60], 'split_chord full_chords', { tune: 'song' }),
    way('two_voices', '12/8', [38, 60], 'nocturne duet', { ...major, tune: 'song' }),
    way('stride', '4/4', [50, 76], 'stride rising_run', { last: 'nocturne', tune: 'late' }),
    way('wave6', '6/8', [36, 56], 'nocturne duet', { tune: 'song' }),
  ],
  waltz: [
    way('brilliant', '3/4', [126, 200], 'waltz_low', { weight: 3 }),
    way('sixths', '3/4', [90, 200], 'waltz_low duet', major),
    way('minor', '3/4', [90, 200], 'waltz_low double_grips', minor),
    way('cello', '3/4', [80, 126], 'tune_below waltz_low', { ...minor, tune: 'slow_waltz' }),
  ],
  mazurka: [
    way('lively', '3/4', [90, 190], 'waltz_low mazurka_low low_gymnopedie'),
    way('drone', '3/4', [90, 190], 'mazurka_low waltz_low duet'),
    way('veiled', '3/4', [90, 190], 'low_gymnopedie waltz_low mazurka_low', minor),
  ],
  barcarolle: [
    way('rocking', '6/8', [40, 72], 'barcarolle inner_arpeggio'),
    way('duet', '6/8', [40, 72], 'barcarolle duet'),
    way('wave', '6/8', [40, 72], 'nocturne soft_chords'),
  ],
  fantasia: [
    way('storm', '4/4', [60, 108], 'rising_run full_chords free_voices'),
    way('sweeping', '4/4', [60, 108], 'etude tune_below'),
    way('octaves', '4/4', [60, 108], 'etude full_chords creeping_chords', { ...minor, tune: 'march' }),
    way('pulsing', '12/8', [44, 76], 'soft_chords nocturne etude'),
  ],
  intermezzo: [
    way('speaking', '4/4', [48, 80], 'free_voices after_beat', { tune: 'plain' }),
    way('syncopated', '4/4', [48, 80], 'after_held inner_arpeggio', { tune: 'plain' }),
    way('dense', '4/4', [48, 80], 'soft_chords free_voices', { tune: 'plain' }),
  ],
  romance: [
    way('duet', '4/4', [46, 76], 'duet after_beat soft_chords', major),
    way('inner', '4/4', [46, 76], 'inner_arpeggio free_voices soft_chords'),
    way('serenade', '4/4', [46, 76], 'stride inner_arpeggio tune_below', { tune: 'late' }),
  ],
  impromptu: [
    way('sweeping', '3/4', [88, 144], 'etude soft_chords', { tune: 'plain' }),
    way('running', '3/4', [88, 144], 'rising_run soft_chords', { tune: 'plain' }),
    way('band', '3/4', [88, 144], 'inner_arpeggio after_held', { tune: 'still' }),
  ],
  berceuse: [ // one bass from beginning to end; only the tune changes
    way('cradle', '6/8', [36, 60], 'barcarolle'),
    way('wave', '6/8', [36, 60], 'nocturne'),
    way('split', '6/8', [36, 60], 'split_chord'),
  ],
  funeral_march: [
    way('bells', '4/4', [40, 66], 'march nocturne', { weight: 3 }),
    way('procession', '4/4', [40, 66], 'full_chords', { tune: 'hymn' }),
    way('late_chords', '4/4', [40, 66], 'after_held inner_arpeggio'),
  ],
  // ---- any other piece in the romantic language, or a metre that none of the ways above has
  default: [
    way('inner', '4/4 2/2 12/8 6/8', [30, 200], 'inner_arpeggio after_held'),
    way('wave', '4/4 12/8 6/8 3/4', [30, 200], 'nocturne soft_chords'),
    way('speaking', '4/4 2/2 3/4', [30, 200], 'free_voices nocturne'),
    way('split', '12/8 6/8', [30, 200], 'split_chord soft_chords'),
    way('light', '3/4 2/2', [30, 200], 'after_beat inner_arpeggio'),
  ],
};
/** The ways written for this combination or kind of piece itself, or null. */
export const ownPlays = (settings) => PLAYS[settings?.idea] ?? PLAYS[settings?.genre] ?? null;
/** One of several ways: each draws its own number, so that the one drawn from the whole list is drawn again from any part of it that still holds it. */
export function drawPlay(list, settings) {
  const score = (x) => -Math.log(rng(settings.seed ?? 0, 'play', settings.idea ?? settings.genre ?? '', x.id).next() + 1e-12) / (x.weight ?? 2);
  return list.length ? list.reduce((a, b) => (score(b) < score(a) ? b : a)) : null;
}
/** The way a piece is played, or null if nothing fits. Pure: the same settings give the same one. Mode and tempo are wishes, the metre is none: a piece that was moved into
 *  another tempo or mode keeps to its own ways, one in a strange metre takes a general one. */
export function playOf(settings) {
  if (!settings) return null;
  const bpm = typeof settings.tempo === 'number' ? settings.tempo : null, metre = (x) => x.metres.includes(settings.metre), mode = (x) => !x.modes || x.modes.includes(settings.key.mode), pace = (x) => !bpm || (bpm >= x.bpm[0] && bpm <= x.bpm[1]);
  for (const list of [ownPlays(settings) ?? [], PLAYS.default]) for (const tests of [[metre, mode, pace], [metre, mode], [metre]]) { const fit = list.filter((x) => tests.every((t) => t(x))); if (fit.length) return drawPlay(fit, settings); }
  return null;
}
