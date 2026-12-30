// Genres: a dance or a kind of piece as one coarse choice. Each is only a set of ordinary settings (metre, tempo, form, style,
// building blocks) and a way of playing; everything can be changed afterwards. Which ones, and their recipes: SPEC-FORMS.md, own decisions [D].
import { DEFAULT_SETTINGS, METRES, STYLES } from './constants.js';
import { LANGUAGES } from './languages.js';
import { DEFAULT_MOTET, MOTET_METRES } from './motet.js';

const g = (language, id, label, hint, metre, bars, form, tempo, style, blocks, more = {}) => ({ language, id, label, hint, metre, bars, form, tempo, style, blocks: blocks.split(' '), ...more });
const B = 'baroque', R = 'renaissance', M = 'romantic', I = 'impressionist';
// A motet has no blocks (the composer in src/motet leaves them aside); they stand here for the moment when another form is chosen. `finals`: usual keys to draw from.
export const GENRES = [
  g(B, 'minuet', 'Minuet', 'Graceful dance in three', '3/4', 16, 'rounded', 116, 'galant', 'sch_do_re_mi ro_down cad_simple'),
  g(B, 'gavotte', 'Gavotte', 'Moderate dance in two. A real one begins with a half-bar upbeat', '2/2', 16, 'binary', 72, 'galant', 'sch_do_re_mi ro_up cad_compound', { figuration: 'r_beats' }),
  g(B, 'bourree', 'Bourrée', 'Quick dance in two. A real one begins with a short upbeat', '2/2', 16, 'binary', 88, 'galant', 'ro_down seq_step76 cad_compound', { bassDiminution: 'light' }),
  g(B, 'allemande', 'Allemande', 'Serious, moderate, flowing lines in four', '4/4', 16, 'binary', 66, 'learned', 'ro_down seq_fifths cad_double', { upperDiminution: 'florid' }),
  g(B, 'courante', 'Courante', 'Lively, in three, over a running bass', '3/4', 24, 'binary', 126, 'galant', 'ro_up ro_down cad_simple', { bassDiminution: 'full', upperDiminution: 'light' }),
  g(B, 'sarabande', 'Sarabande', 'Slow and stately in three, weight on the second beat', '3/4', 16, 'binary', 58, 'chorale', 'ro_down cad_half cad_compound', { figuration: 'r_sarabande' }),
  g(B, 'gigue', 'Gigue', 'Fast, in groups of three', '12/8', 16, 'binary', 108, 'siciliana', 'ro_up seq_fifths cad_compound', { figuration: 'r_gigue' }),
  g(B, 'siciliana', 'Siciliana', 'Slow rocking, dotted, in minor', '12/8', 12, 'ternary', 52, 'siciliana', 'ped_tonic cad_phrygian cad_compound', { mode: 'minor', figuration: 'r_siciliana' }),
  g(B, 'pastorale', 'Pastorale', 'Shepherds\' music over a drone', '12/8', 12, 'ternary', 56, 'siciliana', 'ped_tonic cad_simple', { mode: 'major' }),
  g(B, 'polonaise', 'Polonaise', 'Processional dance in three with a galloping figure', '3/4', 16, 'ternary', 84, 'galant', 'ro_up ro_down cad_compound', { voices: 4, figuration: 'r_polonaise' }),
  g(B, 'chaconne', 'Chaconne', 'Variations over a bass that stays, in three', '3/4', 32, 'ground', 92, 'galant', 'ro_down cad_compound'),
  g(B, 'rondeau', 'Rondeau', 'A refrain and its couplets', '3/4', 24, 'rondo', 108, 'galant', 'sch_do_re_mi ro_down cad_compound'),
  g(B, 'prelude', 'Prelude', 'Broken chords over pedals and sequences', '4/4', 16, 'sentence', 72, 'toccata', 'ped_tonic seq_fifths cad_double', { voices: 4, bassDiminution: 'none', upperDiminution: 'none', figuration: 'prelude' }),
  g(B, 'chorale', 'Chorale', 'Two equal verses and an answer, chord by chord', '4/4', 16, 'bar', 54, 'chorale', 'ro_up sus_43 cad_compound'),
  g(B, 'aria', 'Da capo aria', 'A song, a contrast, the song again with ornaments', '4/4', 24, 'ternary', 66, 'galant', 'sch_romanesca sch_prinner cad_compound', { returns: 'varied' }),
  g(B, 'concerto', 'Concerto movement', 'An opening that comes back in other keys', '4/4', 24, 'ritornello', 96, 'galant', 'ro_up seq_fifths cad_compound', { mode: 'major', bassDiminution: 'light' }),
  g(R, 'pavane', 'Pavane', 'Slow processional dance in two, three strains, each played twice', '2/2', 24, 'strains', 56, 'ren_motet', 'ren_fauxbourdon ren_plagal ren_basis', { figuration: 'r_pavane' }),
  g(R, 'galliard', 'Galliard', 'The leaping partner of the pavane, in three', '3/4', 24, 'strains', 126, 'ren_dance', 'ren_plagal ren_landini ren_basis', { voices: 4 }),
  g(R, 'almain', 'Almain', 'Walking dance in two', '4/4', 16, 'strains', 84, 'ren_dance', 'ren_plagal sus_76 ren_basis', { voices: 4 }),
  g(R, 'saltarello', 'Saltarello', 'Hopping dance in groups of three', '6/8', 32, 'strains', 92, 'ren_dance', 'ren_plagal ren_tenor ren_basis', { voices: 4, figuration: 'r_gigue' }),
  g(R, 'branle', 'Branle', 'Simple round dance', '2/2', 16, 'strains', 80, 'ren_dance', 'ren_plagal ren_tenor ren_basis', { voices: 4, figuration: 'r_beats' }),
  g(R, 'folia', 'Folia', 'Variations on the Folia bass', '3/4', 32, 'ground', 88, 'ren_dance', 'ren_folia ren_basis', { mode: 'minor' }),
  g(R, 'passamezzo', 'Passamezzo', 'Variations on the passamezzo antico', '4/4', 16, 'ground', 84, 'ren_dance', 'ren_antico ren_basis', { mode: 'minor' }),
  g(R, 'motet', 'Motet', 'Voices enter one after another with the same motif, phrase by phrase, in a church mode', '2/2', 24, 'points', 54, 'ren_motet', 'ren_fauxbourdon seq_step76 ren_basis', { finals: { major: ['C', 'F', 'G'], minor: ['D', 'E', 'G', 'A'] } }),
  g(R, 'chanson', 'Chanson', 'The first line twice, then two new ones', '4/4', 16, 'custom', 76, 'ren_motet', 'ren_plagal ren_fauxbourdon ren_basis', { scheme: 'AABC' }),
  g(M, 'song', 'Song without words', 'A singing tune over a rocking left hand', '4/4', 24, 'ternary', 69, 'rom_song', 'rom_ctdim rom_neapolitan cad_compound', { figuration: 'lh_wave' }),
  g(M, 'nocturne', 'Nocturne', 'Slow song over wide arpeggios, the return with ornaments', '12/8', 12, 'ternary', 52, 'rom_nocturne', 'rom_ctdim ped_tonic rom_aug6', { returns: 'varied', figuration: 'lh_wide' }),
  g(M, 'waltz', 'Waltz', 'Bass on one, chords on two and three', '3/4', 32, 'song', 152, 'rom_song', 'rom_ctdim cad_compound rom_thirteenth', { figuration: 'r_waltz' }),
  g(M, 'mazurka', 'Mazurka', 'Polish dance in three, weight on the later beats', '3/4', 24, 'rondo', 126, 'rom_song', 'rom_ctdim rom_dominants cad_compound', { figuration: 'r_mazurka' }),
  g(M, 'barcarolle', 'Barcarolle', 'Boat song, rocking in groups of three', '6/8', 24, 'ternary', 56, 'rom_nocturne', 'ped_tonic rom_ctdim rom_neapolitan', { figuration: 'lh_wide' }),
  g(M, 'fantasia', 'Fantasia', 'Restless: several ideas, far keys, enharmonic turns', '4/4', 32, 'custom', 72, 'rom_nocturne', 'rom_ctdim rom_aug6 rom_neapolitan rom_dominants', { scheme: 'ABCA', far: true, difficulty: 5, figuration: 'arp_wave' }),
  g(M, 'intermezzo', 'Intermezzo', 'Dense chords, a quiet return', '4/4', 24, 'rounded', 63, 'rom_song', 'rom_ctdim rom_dominants rom_aug6'),
  g(M, 'romance', 'Romance', 'A tender refrain that keeps returning', '4/4', 24, 'rondo', 60, 'rom_song', 'rom_ctdim sus_43 rom_thirteenth', { figuration: 'lh_wave' }),
  g(M, 'impromptu', 'Impromptu', 'Quick broken chords over long notes', '3/4', 24, 'ternary', 112, 'rom_song', 'rom_ctdim cad_compound rom_neapolitan', { figuration: 'arp_wave' }),
  g(M, 'berceuse', 'Berceuse', 'Cradle song: ever finer variations over one bass', '6/8', 32, 'ground', 48, 'rom_nocturne', 'ped_tonic cad_simple', { mode: 'major' }),
  g(M, 'funeral_march', 'Funeral march', 'Heavy even steps in minor', '4/4', 24, 'ternary', 50, 'rom_song', 'rom_ctdim rom_neapolitan cad_compound', { mode: 'minor', figuration: 'r_beats' }),
  g(I, 'prelude_imp', 'Prelude', 'Gliding chords as colours', '4/4', 16, 'song', 58, 'imp_prelude', 'imp_triads imp_pedal imp_eleventh'),
  g(I, 'sarabande_imp', 'Sarabande', 'Slow parallel chords, weight on the second beat', '3/4', 16, 'ternary', 56, 'imp_prelude', 'imp_triads imp_sixth imp_eleventh', { figuration: 'r_sarabande' }),
  g(I, 'slow_waltz', 'Slow waltz', 'A bass note, a soft chord, a bare melody', '3/4', 16, 'song', 72, 'imp_barcarolle', 'imp_pedal imp_sixth imp_eleventh', { figuration: 'r_waltz' }),
  g(I, 'arabesque', 'Arabesque', 'Winding broken chords', '4/4', 16, 'ternary', 72, 'imp_prelude', 'imp_triads imp_modal imp_eleventh', { figuration: 'arp_wave' }),
  g(I, 'barcarolle_imp', 'Barcarolle', 'Rocking over a held bass', '6/8', 24, 'ternary', 52, 'imp_barcarolle', 'imp_pedal imp_sixth imp_eleventh', { figuration: 'lh_wave' }),
  g(I, 'pavane_imp', 'Pavane', 'An old procession seen from afar', '4/4', 16, 'ternary', 54, 'imp_prelude', 'imp_modal imp_pedal imp_eleventh', { figuration: 'r_pavane' }),
];
export const GENRE_BY_ID = Object.fromEntries(GENRES.map((x) => [x.id, x]));
export const genresFor = (language) => GENRES.filter((x) => x.language === language);
const FAR = ['fIII', 'fVI', 'xIII', 'fII', 'maj', 'VI', 'III', 'vi'];

/** Ordinary settings for a genre. Key and seed stay as they are; the mode changes only if the genre needs it (the caller respells the key). */
export function genreSettings(id, { key = DEFAULT_SETTINGS.key, seed = DEFAULT_SETTINGS.seed } = {}) {
  const x = GENRE_BY_ID[id], mode = x.mode ?? key.mode, targets = LANGUAGES[x.language].targets[mode], far = targets.filter((r) => FAR.includes(r));
  return { ...structuredClone(DEFAULT_SETTINGS), language: x.language, genre: id, key: { ...key, mode }, seed, metre: x.metre, bars: x.bars, style: x.style, tempo: x.tempo, difficulty: x.difficulty ?? 3,
    form: { id: x.form, returns: x.returns ?? 'same', ...(x.scheme ? { scheme: x.scheme } : {}) }, blocks: x.blocks.map((b) => ({ id: b, weight: 2 })),
    ...(x.form === 'points' ? { motet: { ...DEFAULT_MOTET } } : {}),
    modulation: { enabled: !['ground', 'points'].includes(x.form), targets: x.far && far.length ? far : [...targets], count: 'auto', means: 'auto' },
    texture: { ...DEFAULT_SETTINGS.texture, voices: x.voices ?? STYLES[x.style].voices }, bassDiminution: x.bassDiminution ?? 'style', upperDiminution: x.upperDiminution ?? 'style' };
}
/** Is a piece in these settings still this genre? Its language and metre make it one; the rest is taste. */
export const isGenre = (id, s) => Boolean(GENRE_BY_ID[id]) && GENRE_BY_ID[id].language === s.language && (METRES[GENRE_BY_ID[id].metre] === METRES[s.metre] || (id === 'motet' && s.form?.id === 'points' && MOTET_METRES.includes(s.metre)));
