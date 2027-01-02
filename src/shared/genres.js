// Genres: a dance or a kind of piece as one coarse choice. Each is only a set of ordinary settings (metre, tempo, form, style,
// building blocks) and a way of playing (`manner` of src/figuration/manners.js, `patterns` that this genre cannot do without); everything can be changed afterwards. Which ones, and their recipes: SPEC-FORMS.md, own decisions [D].
import { DEFAULT_SETTINGS, METRES, STYLES } from './constants.js';
import { LANGUAGES } from './languages.js';
import { cleanChoice, mannerChoice } from '../figuration/choice.js';
import { FIGURATION_BY_ID } from '../figuration/patterns.js';
import { DEFAULT_MOTET, MOTET_METRES } from './motet.js';

const g = (language, id, label, hint, metre, bars, form, tempo, style, blocks, more = {}) => ({ language, id, label, hint, metre, bars, form, tempo, style, blocks: blocks.split(' '), ...more });
const B = 'baroque', R = 'renaissance', M = 'romantic', I = 'impressionist';
// A motet has no blocks (the composer in src/motet leaves them aside); they stand here for the moment when another form is chosen. `finals`: usual keys to draw from.
export const GENRES = [
  g(B, 'adagio', 'Slow sonata movement', 'After Corelli: two singing voices over a walking bass, with suspensions, a climax and a theme that comes home', '4/4', 16, 'sonata', 58, 'strict', 'ro_down sus_76 cad_compound', { voices: 4 }),
  g(B, 'minuet', 'Minuet', 'Graceful dance in three', '3/4', 16, 'rounded', 116, 'galant', 'sch_do_re_mi ro_down cad_simple', { bassDiminution: 'none', upperDiminution: 'none', manner: 'galant', patterns: ['s_minuet'] }),
  g(B, 'gavotte', 'Gavotte', 'Moderate dance in two. A real one begins with a half-bar upbeat', '2/2', 16, 'binary', 72, 'galant', 'sch_do_re_mi ro_up cad_compound', { bassDiminution: 'none', upperDiminution: 'none', manner: 'french', patterns: ['s_gavotte'] }),
  g(B, 'bourree', 'Bourrée', 'Quick dance in two. A real one begins with a short upbeat', '2/2', 16, 'binary', 88, 'galant', 'ro_down seq_step76 cad_compound', { bassDiminution: 'none', upperDiminution: 'none', manner: 'bach', patterns: ['s_bourree'] }),
  g(B, 'allemande', 'Allemande', 'Serious, moderate, flowing lines in four', '4/4', 16, 'binary', 66, 'learned', 'ro_down seq_fifths cad_double', { bassDiminution: 'none', upperDiminution: 'none', manner: 'french', patterns: ['s_allemande'] }),
  g(B, 'courante', 'Courante', 'Lively, in three, with a voice that runs', '3/4', 24, 'binary', 126, 'galant', 'ro_up ro_down cad_simple', { bassDiminution: 'none', upperDiminution: 'none', manner: 'bach', patterns: ['s_courante'] }),
  g(B, 'sarabande', 'Sarabande', 'Slow and stately in three, weight on the second beat', '3/4', 16, 'binary', 58, 'chorale', 'ro_down cad_half cad_compound', { manner: 'french', patterns: ['s_sarabande'] }),
  g(B, 'gigue', 'Gigue', 'Fast, in groups of three', '12/8', 16, 'binary', 108, 'siciliana', 'ro_up seq_fifths cad_compound', { bassDiminution: 'none', upperDiminution: 'none', manner: 'bach', patterns: ['s_gigue'] }),
  g(B, 'siciliana', 'Siciliana', 'Slow rocking, dotted, in minor', '12/8', 12, 'ternary', 52, 'siciliana', 'ped_tonic cad_phrygian cad_compound', { mode: 'minor', manner: 'corelli', patterns: ['r_siciliana'] }),
  g(B, 'pastorale', 'Pastorale', 'Shepherds\' music over a drone', '12/8', 12, 'ternary', 56, 'siciliana', 'ped_tonic cad_simple', { mode: 'major', manner: 'corelli', patterns: ['r_siciliana'] }),
  g(B, 'polonaise', 'Polonaise', 'Processional dance in three with a galloping figure', '3/4', 16, 'ternary', 84, 'galant', 'ro_up ro_down cad_compound', { voices: 4, manner: 'bach', patterns: ['r_polonaise'] }),
  g(B, 'chaconne', 'Chaconne', 'Variations over a bass that stays, in three', '3/4', 32, 'ground', 92, 'galant', 'ro_down cad_compound', { manner: 'french' }),
  g(B, 'rondeau', 'Rondeau', 'A refrain and its couplets', '3/4', 24, 'rondo', 108, 'galant', 'sch_do_re_mi ro_down cad_compound', { manner: 'french' }),
  g(B, 'prelude', 'Prelude', 'Broken chords over pedals and sequences', '4/4', 16, 'sentence', 72, 'toccata', 'ped_tonic seq_fifths cad_double', { voices: 4, bassDiminution: 'none', upperDiminution: 'none', manner: 'bach_prelude' }),
  g(B, 'chorale', 'Chorale', 'Two equal verses and an answer, chord by chord', '4/4', 16, 'bar', 54, 'chorale', 'ro_up sus_43 cad_compound'),
  g(B, 'aria', 'Da capo aria', 'A song, a contrast, the song again with ornaments', '4/4', 24, 'ternary', 66, 'galant', 'sch_romanesca sch_prinner cad_compound', { returns: 'varied', manner: 'galant' }),
  g(B, 'concerto', 'Concerto movement', 'An opening that comes back in other keys', '4/4', 24, 'ritornello', 96, 'galant', 'ro_up seq_fifths cad_compound', { mode: 'major', bassDiminution: 'light', manner: 'naples' }),
  g(R, 'pavane', 'Pavane', 'Slow processional dance in two, three strains, each played twice', '2/2', 24, 'strains', 56, 'ren_motet', 'ren_fauxbourdon ren_plagal ren_basis', { manner: 'ren_dance', patterns: ['r_pavane'] }),
  g(R, 'galliard', 'Galliard', 'The leaping partner of the pavane, in three', '3/4', 24, 'strains', 126, 'ren_dance', 'ren_plagal ren_landini ren_basis', { voices: 4, manner: 'ren_dance', patterns: ['r_galliard'] }),
  g(R, 'almain', 'Almain', 'Walking dance in two', '4/4', 16, 'strains', 84, 'ren_dance', 'ren_plagal sus_76 ren_basis', { voices: 4, manner: 'ren_dance' }),
  g(R, 'saltarello', 'Saltarello', 'Hopping dance in groups of three', '6/8', 32, 'strains', 92, 'ren_dance', 'ren_plagal ren_tenor ren_basis', { voices: 4, manner: 'ren_dance', patterns: ['r_gigue'] }),
  g(R, 'branle', 'Branle', 'Simple round dance', '2/2', 16, 'strains', 80, 'ren_dance', 'ren_plagal ren_tenor ren_basis', { voices: 4, manner: 'ren_dance' }),
  g(R, 'folia', 'Folia', 'Variations on the Folia bass', '3/4', 32, 'ground', 88, 'ren_dance', 'ren_folia ren_basis', { mode: 'minor', manner: 'ortiz' }),
  g(R, 'passamezzo', 'Passamezzo', 'Variations on the passamezzo antico', '4/4', 16, 'ground', 84, 'ren_dance', 'ren_antico ren_basis', { mode: 'minor', manner: 'ortiz' }),
  g(R, 'motet', 'Motet', 'Voices enter one after another with the same motif, phrase by phrase, in a church mode', '2/2', 24, 'points', 54, 'ren_motet', 'ren_fauxbourdon seq_step76 ren_basis', { finals: { major: ['C', 'F', 'G'], minor: ['D', 'E', 'G', 'A'] } }),
  g(R, 'chanson', 'Chanson', 'The first line twice, then two new ones', '4/4', 16, 'custom', 76, 'ren_motet', 'ren_plagal ren_fauxbourdon ren_basis', { scheme: 'AABC', manner: 'ortiz' }),
  g(M, 'song', 'Song without words', 'A singing tune over a rocking left hand', '4/4', 24, 'ternary', 69, 'rom_song', 'rom_round rom_inner rom_dominants rom_supertonic rom_ninth', { manner: 'mendelssohn', metres: ['6/8'] }),
  g(M, 'nocturne', 'Nocturne', 'Slow song over wide arpeggios, the return with ornaments', '12/8', 24, 'ternary', 52, 'rom_nocturne', 'rom_sigh6 rom_climb rom_ninth rom_supertonic', { returns: 'varied', upperDiminution: 'florid', manner: 'chopin', metres: ['6/8', '4/4'] }),
  g(M, 'waltz', 'Waltz', 'Bass on one, chords on two and three', '3/4', 32, 'song', 152, 'rom_song', 'rom_round rom_sigh6 rom_thirteenth rom_supertonic', { manner: 'chopin_waltz' }),
  g(M, 'mazurka', 'Mazurka', 'Polish dance in three, weight on the later beats', '3/4', 32, 'rondo', 126, 'rom_song', 'rom_ctdim rom_sigh6 rom_dominants rom_thirteenth rom_neapolitan', { manner: 'chopin_mazurka' }),
  g(M, 'barcarolle', 'Barcarolle', 'Boat song, rocking in groups of three', '6/8', 32, 'ternary', 56, 'rom_nocturne', 'rom_inner rom_climb rom_ninth rom_neapolitan', { manner: 'chopin' }),
  g(M, 'fantasia', 'Fantasia', 'Restless: several ideas, far keys, enharmonic turns', '4/4', 32, 'custom', 72, 'rom_nocturne', 'rom_away rom_creep rom_dim_chain rom_neapolitan rom_french', { scheme: 'ABCA', far: true, difficulty: 5, manner: 'chopin', metres: ['12/8'] }),
  g(M, 'intermezzo', 'Intermezzo', 'Dense chords, a quiet return', '4/4', 24, 'rounded', 63, 'rom_song', 'rom_climb rom_round rom_creep rom_dim_dominant rom_french', { manner: 'mendelssohn' }),
  g(M, 'romance', 'Romance', 'A tender refrain that keeps returning', '4/4', 24, 'rondo', 60, 'rom_song', 'rom_round rom_climb rom_dim_dominant rom_sigh rom_thirteenth', { manner: 'mendelssohn' }),
  g(M, 'impromptu', 'Impromptu', 'Quick broken chords over long notes', '3/4', 32, 'ternary', 112, 'rom_song', 'rom_inner rom_climb rom_dominants rom_supertonic', { manner: 'chopin' }),
  g(M, 'berceuse', 'Berceuse', 'Cradle song: ever finer variations over one bass', '6/8', 32, 'ground', 48, 'rom_nocturne', 'ped_tonic rom_sigh6 rom_ninth', { mode: 'major', upperDiminution: 'florid', manner: 'chopin' }),
  g(M, 'funeral_march', 'Funeral march', 'Heavy even steps in minor', '4/4', 24, 'ternary', 50, 'rom_song', 'rom_sigh6 rom_round rom_creep rom_neapolitan rom_aug6', { mode: 'minor', manner: 'chopin' }),
  g(I, 'prelude_imp', 'Prelude', 'Gliding chords as colours', '4/4', 16, 'song', 58, 'imp_prelude', 'imp_triads imp_pedal imp_eleventh'),
  g(I, 'sarabande_imp', 'Sarabande', 'Slow parallel chords, weight on the second beat', '3/4', 16, 'ternary', 56, 'imp_prelude', 'imp_triads imp_sixth imp_eleventh', { manner: 'ravel', patterns: ['r_sarabande'] }),
  g(I, 'slow_waltz', 'Slow waltz', 'A bass note, a soft chord, a bare melody', '3/4', 16, 'song', 72, 'imp_barcarolle', 'imp_pedal imp_sixth imp_eleventh', { manner: 'satie' }),
  g(I, 'arabesque', 'Arabesque', 'Winding broken chords', '4/4', 16, 'ternary', 72, 'imp_prelude', 'imp_triads imp_modal imp_eleventh', { manner: 'debussy' }),
  g(I, 'barcarolle_imp', 'Barcarolle', 'Rocking over a held bass', '6/8', 24, 'ternary', 52, 'imp_barcarolle', 'imp_pedal imp_sixth imp_eleventh', { manner: 'debussy' }),
  g(I, 'pavane_imp', 'Pavane', 'An old procession seen from afar', '4/4', 16, 'ternary', 54, 'imp_prelude', 'imp_modal imp_pedal imp_eleventh', { manner: 'ravel', patterns: ['r_pavane'] }),
];
export const GENRE_BY_ID = Object.fromEntries(GENRES.map((x) => [x.id, x]));
export const genresFor = (language) => GENRES.filter((x) => x.language === language);
/** How a romantic piece is played: one of its ways (src/figuration/scenes.js) brings the textures, the manner only its ornaments and closes. A funeral march has no ornaments. */
export function scenesIn(manner, { pace, model } = {}, genre = null) {
  const c = mannerChoice(manner, { pace, model });
  return cleanChoice({ ...c, patterns: ['scenes', ...(genre === 'funeral_march' ? [] : c.patterns.filter((f) => FIGURATION_BY_ID[f].group === 'ornament' && f !== 'dotted_beat') /* the composed tune has its dotted beats already */)] });
}
/** The way of playing as a complete choice of figurations: the palette of the genre's manner and the figures it cannot do without. Neither: plain chords.
 *  A dance has one step: its rhythm takes the place of the other accompaniments of the palette and is heard in a good part of the piece.
 *  The reader's speed and "two bars only" are kept. */
export function genreFiguration(id, { pace, model } = {}) {
  const x = GENRE_BY_ID[id];
  if (x?.language === 'romantic') return scenesIn(x.manner, { pace, model }, id);
  const c = mannerChoice(x?.manner, { pace, model }), group = (f) => FIGURATION_BY_ID[f].group;
  if (!x?.patterns) return c;
  const dance = x.patterns.some((f) => ['rhythm', 'suite'].includes(group(f)));
  return cleanChoice({ ...c, patterns: [...x.patterns, ...c.patterns.filter((f) => group(f) === 'ornament' || !dance)], amount: dance ? 'some' : c.amount });
}
const FAR = ['fIII', 'fVI', 'xIII', 'fII', 'maj', 'VI', 'III', 'vi'];

/** Ordinary settings for a genre. Key and seed stay as they are; the mode changes only if the genre needs it (the caller respells the key). */
export function genreSettings(id, { key = DEFAULT_SETTINGS.key, seed = DEFAULT_SETTINGS.seed } = {}) {
  const x = GENRE_BY_ID[id], mode = x.mode ?? key.mode, targets = LANGUAGES[x.language].targets[mode], far = targets.filter((r) => FAR.includes(r));
  return { ...structuredClone(DEFAULT_SETTINGS), language: x.language, genre: id, key: { ...key, mode }, seed, metre: x.metre, bars: x.bars, style: x.style, tempo: x.tempo, difficulty: x.difficulty ?? 3,
    form: { id: x.form, returns: x.returns ?? 'same', ...(x.scheme ? { scheme: x.scheme } : {}) }, blocks: x.blocks.map((b) => ({ id: b, weight: 2 })),
    ...(x.form === 'points' ? { motet: { ...DEFAULT_MOTET } } : {}),
    modulation: { enabled: !['ground', 'points', 'sonata'].includes(x.form), targets: x.far && far.length ? far : [...targets], count: 'auto', means: 'auto' },
    texture: { ...DEFAULT_SETTINGS.texture, voices: x.voices ?? STYLES[x.style].voices }, bassDiminution: x.bassDiminution ?? 'style', upperDiminution: x.upperDiminution ?? 'style' };
}
/** Is a piece in these settings still this genre? Its language and metre make it one (`metres`: others that it has as well); the rest is taste. */
export const isGenre = (id, s) => { const x = GENRE_BY_ID[id]; return Boolean(x) && (id !== 'adagio' || s.form?.id === 'sonata') && x.language === s.language && (METRES[x.metre] === METRES[s.metre] || Boolean(x.metres?.includes(s.metre)) || (id === 'motet' && s.form?.id === 'points' && MOTET_METRES.includes(s.metre))); };
