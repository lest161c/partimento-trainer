// Values shared by engine, checker, XML writer and interface. Explained in SPEC.md.
export const VERSION = 1;

// frame 'd' = 4 slots, 't' = 3 slots per frame bar. slot = length of one slot in quarter notes (Frac).
/** Metres of historical pieces only: METRES['3/8'] finds them, but they are not offered for composing (Object.keys does not list them). */
const PIECE_METRES = {
  '2/4': { beats: 2, beatType: 4, bar: [2, 1], frame: 'd', slot: [1, 1], barsPerFrame: 2, slotStrength: [3, 1, 2, 1], beat: [1, 1] },
  '3/2': { beats: 3, beatType: 2, bar: [6, 1], frame: 't', slot: [2, 1], barsPerFrame: 1, slotStrength: [3, 1, 1], beat: [2, 1] },
  '3/8': { beats: 3, beatType: 8, bar: [3, 2], frame: 't', slot: [1, 2], barsPerFrame: 1, slotStrength: [3, 1, 1], beat: [1, 2] },
};
export const METRES = {
  __proto__: PIECE_METRES,
  '4/4': { beats: 4, beatType: 4, bar: [4, 1], frame: 'd', slot: [1, 1], barsPerFrame: 1, slotStrength: [3, 1, 2, 1], beat: [1, 1] },
  '2/2': { beats: 2, beatType: 2, bar: [4, 1], frame: 'd', slot: [1, 1], barsPerFrame: 1, slotStrength: [3, 1, 2, 1], beat: [2, 1] },
  '3/4': { beats: 3, beatType: 4, bar: [3, 1], frame: 't', slot: [1, 1], barsPerFrame: 1, slotStrength: [3, 1, 1], beat: [1, 1] },
  '6/8': { beats: 6, beatType: 8, bar: [3, 1], frame: 'd', slot: [3, 2], barsPerFrame: 2, slotStrength: [3, 1, 3, 1], beat: [3, 2] },
  '12/8': { beats: 12, beatType: 8, bar: [6, 1], frame: 'd', slot: [3, 2], barsPerFrame: 1, slotStrength: [3, 1, 2, 1], beat: [3, 2] },
};
export const LENGTHS = [8, 12, 16, 24, 32];
export const TONICS = {
  major: ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'F', 'Bb', 'Eb', 'Ab', 'Db'],
  minor: ['A', 'E', 'B', 'F#', 'C#', 'G#', 'D', 'G', 'C', 'F', 'Bb', 'Eb'],
};
// Related keys of the home key: roman = name, degree and mode of the new tonic.
export const RELATIONS = {
  major: {
    V: { degree: '5', mode: 'major' }, vi: { degree: '6', mode: 'minor' }, IV: { degree: '4', mode: 'major' },
    ii: { degree: '2', mode: 'minor' }, iii: { degree: '3', mode: 'minor' },
  },
  minor: {
    III: { degree: '3', mode: 'major' }, v: { degree: '5', mode: 'minor' }, iv: { degree: '4', mode: 'minor' },
    VI: { degree: '6', mode: 'major' }, VII: { degree: '7', mode: 'major' },
  },
};
export const RELATION_WEIGHT = { V: 5, vi: 4, IV: 3, ii: 3, iii: 1, III: 5, v: 4, iv: 3, VI: 2, VII: 2 };

// By number of FRAME bars (written bars / barsPerFrame), first row with frameBars <= max. So many related keys that each can last four bars.
export const FORM = [
  { max: 4, foreignKeys: [0, 0], statements: 1, maxBlocks: 1 },
  { max: 6, foreignKeys: [0, 1], statements: 1, maxBlocks: 2 },
  { max: 8, foreignKeys: [1, 1], statements: 2, maxBlocks: 2 },
  { max: 12, foreignKeys: [1, 1], statements: 3, maxBlocks: 3 },
  { max: 16, foreignKeys: [1, 2], statements: 4, maxBlocks: 4 },
  { max: 24, foreignKeys: [2, 3], statements: 6, maxBlocks: 6 },
  { max: 32, foreignKeys: [3, 4], statements: 8, maxBlocks: 8 },
];
export const formFor = (frameBars) => FORM.find((f) => frameBars <= f.max);

// MIDI limits (inclusive).
export const RANGES = { S: [60, 81], A: [55, 76], T: [48, 72], B: [36, 62] };
export const VOICE_IDS = { 2: ['S', 'B'], 3: ['S', 'A', 'B'], 4: ['S', 'A', 'T', 'B'] };
export const HAND_SPANS = { octave: 12, ninth: 14, tenth: 16 };

// Parameter sets described by musical features; no claim of historical authenticity.
export const STYLES = {
  strict: { label: 'Strict exercise', metres: ['4/4', '2/2', '3/4'], tempo: { '4/4': 72, '2/2': 88, '3/4': 76 }, voices: 4, broad: 0.2, still: true,
    bassDiminution: 'none', upperDiminution: 'none', prefer: { ro_up: 3, ro_down: 3, cad_compound: 3, cad_double: 2, sus_43: 2, seq_step76: 2 },
    opening: ['ro_up', 'cad_simple', 'ro_down'], closing: ['cad_compound', 'cad_double'] },
  galant: { label: 'Galant solfeggio', metres: ['4/4', '3/4', '2/2'], tempo: { '4/4': 80, '3/4': 84, '2/2': 96 }, voices: 3, broad: 0.4,
    bassDiminution: 'light', upperDiminution: 'florid', prefer: { sch_prinner: 3, sch_romanesca: 3, sch_do_re_mi: 3, sch_meyer: 2, sch_fonte: 2, sch_monte: 2, sch_cudworth: 2 },
    opening: ['sch_do_re_mi', 'sch_romanesca', 'sch_meyer', 'sch_sol_fa_mi'], closing: ['cad_compound', 'sch_cudworth', 'cad_double'] },
  learned: { label: 'Learned, imitative', metres: ['4/4', '2/2', '3/4'], tempo: { '4/4': 76, '2/2': 92, '3/4': 80 }, voices: 3, broad: 0.1,
    bassDiminution: 'light', upperDiminution: 'light', prefer: { imitation: 4, seq_fifths: 3, seq_step76: 3, sus_chain: 3, ped_dominant: 2, seq_down3_up2: 2 },
    opening: ['imitation', 'seq_step76', 'seq_down3_up2'], closing: ['cad_double', 'cad_compound'] },
  siciliana: { label: 'Siciliana', metres: ['12/8', '6/8'], tempo: { '12/8': 63, '6/8': 63 }, voices: 3, broad: 0.5,
    bassDiminution: 'light', upperDiminution: 'light', prefer: { cad_phrygian: 3, sch_romanesca: 2, ped_tonic: 2, seq_step76: 2, sch_indugio: 2 },
    opening: ['ped_tonic', 'sch_do_re_mi', 'sch_sol_fa_mi'], closing: ['cad_compound', 'cad_double'] },
  toccata: { label: 'Toccata-like', metres: ['4/4', '12/8'], tempo: { '4/4': 88, '12/8': 80 }, voices: 3, broad: 0.3,
    bassDiminution: 'full', upperDiminution: 'florid', prefer: { ped_tonic: 3, ped_dominant: 3, seq_fifths: 3, ro_down: 2, seq_chromatic: 2 },
    opening: ['ped_tonic', 'ro_down'], closing: ['cad_double'] },
  chorale: { label: 'Slow, chorale-like', metres: ['4/4', '3/4', '2/2'], tempo: { '4/4': 54, '3/4': 56, '2/2': 66 }, voices: 4, broad: 0.8, still: true,
    bassDiminution: 'none', upperDiminution: 'none', prefer: { sus_43: 3, sus_76: 3, sus_98: 3, seq_romanesca: 2, cad_compound: 3, cad_deceptive: 2 },
    opening: ['seq_romanesca', 'sus_43', 'sus_98'], closing: ['cad_compound', 'cad_double'] },
  // Styles of the other harmonic languages (languages.js)
  ren_motet: { language: 'renaissance', label: 'Motet-like', metres: ['2/2', '4/4', '3/4'], tempo: { '2/2': 72, '4/4': 63, '3/4': 72 }, voices: 4, broad: 0.5, still: true,
    bassDiminution: 'none', upperDiminution: 'light', prefer: { ren_tenor: 3, ren_basis: 3, seq_step76: 2, ren_plagal: 2, ren_fauxbourdon: 2 },
    opening: ['ren_fauxbourdon', 'ren_plagal', 'seq_step56'], closing: ['ren_basis'] },
  ren_dance: { language: 'renaissance', label: 'Dance on a ground', metres: ['3/4', '4/4', '2/2', '6/8'], tempo: { '3/4': 104, '4/4': 92, '2/2': 88, '6/8': 66 }, voices: 3, broad: 0.4,
    bassDiminution: 'none', upperDiminution: 'florid', prefer: { ren_folia: 4, ren_antico: 4, ren_moderno: 4, ren_basis: 3 },
    opening: ['ren_folia', 'ren_antico', 'ren_moderno'], closing: ['ren_basis'] },
  rom_song: { language: 'romantic', label: 'Song without words', metres: ['4/4', '3/4', '2/2'], tempo: { '4/4': 69, '3/4': 80, '2/2': 80 }, voices: 4, broad: 0.5,
    bassDiminution: 'none', upperDiminution: 'light', prefer: { rom_thirteenth: 3, rom_neapolitan: 2, rom_ctdim: 3, rom_dominants: 3, rom_minor_plagal: 2, cad_compound: 2 },
    opening: ['rom_ctdim', 'cad_simple', 'ped_tonic'], closing: ['rom_thirteenth', 'rom_aug6', 'cad_compound'] },
  rom_nocturne: { language: 'romantic', label: 'Nocturne, slow and chromatic', metres: ['12/8', '6/8', '4/4'], tempo: { '12/8': 56, '6/8': 56, '4/4': 58 }, voices: 4, broad: 0.7,
    bassDiminution: 'none', upperDiminution: 'light', prefer: { rom_omnibus: 3, rom_mediant: 3, rom_aug6: 3, rom_ctdim: 2, seq_chromatic: 2, ped_tonic: 2 },
    opening: ['ped_tonic', 'rom_ctdim', 'rom_mediant'], closing: ['rom_aug6', 'rom_neapolitan', 'cad_compound'] },
  imp_prelude: { language: 'impressionist', label: 'Prelude, chords as colours', metres: ['4/4', '3/4', '2/2'], tempo: { '4/4': 60, '3/4': 66, '2/2': 66 }, voices: 4, broad: 0.6, still: true,
    bassDiminution: 'none', upperDiminution: 'none', prefer: { imp_triads: 3, imp_ninths: 3, imp_whole_tone: 2, imp_modal: 2, imp_sixth: 2 },
    opening: ['imp_pedal', 'imp_triads', 'imp_modal'], closing: ['imp_eleventh'] },
  imp_barcarolle: { language: 'impressionist', label: 'Rocking, over pedals', metres: ['6/8', '12/8', '3/4'], tempo: { '6/8': 54, '12/8': 54, '3/4': 72 }, voices: 4, broad: 0.7, still: true,
    bassDiminution: 'none', upperDiminution: 'none', prefer: { imp_pedal: 4, imp_sixth: 3, imp_modal: 2, ped_tonic: 2 },
    opening: ['imp_pedal', 'imp_sixth'], closing: ['imp_eleventh'] },
};
export const stylesOf = (language) => Object.keys(STYLES).filter((id) => (STYLES[id].language ?? 'baroque') === language);

export const DEFAULT_SETTINGS = {
  version: VERSION,
  key: { tonic: 'C', mode: 'major' },
  language: 'baroque', // languages.js
  metre: '4/4',
  bars: 16,
  style: 'strict',
  difficulty: 2,
  blocks: [{ id: 'ro_up', weight: 2 }, { id: 'ro_down', weight: 2 }, { id: 'cad_compound', weight: 2 }],
  modulation: { enabled: true, targets: ['V', 'vi'], count: 'auto' },
  texture: { voices: 4, position: 'auto', handSpan: 'ninth' },
  bassDiminution: 'style',
  upperDiminution: 'style',
  pace: 'auto',
  closing: 'auto',
  tempo: 'auto',
  seed: 1,
};
// Display and playback choices. They never change the composed exercise.
export const DEFAULT_VIEW = {
  realisation: 'guide', figures: 'full', degrees: true, blockLabels: true, keyLabels: true,
  play: { bass: true, realisation: true, metronome: false, countIn: true, loop: false, speed: 1, reveal: 'off' },
};

const b = (...ids) => ids.map((id) => ({ id, weight: 2 }));
// Each preset is merged over DEFAULT_SETTINGS (key, seed and tempo of the user stay as they are; mode only if given).
export const PRESETS = [
  { id: 'octave_cadences', label: 'Rule of the octave and cadences', set: { style: 'strict', metre: '4/4', bars: 16, difficulty: 1, blocks: b('ro_up', 'ro_down', 'cad_simple', 'cad_compound') } },
  { id: 'three_cadences', label: 'The three cadences', set: { style: 'strict', metre: '4/4', bars: 12, difficulty: 1, blocks: b('cad_simple', 'cad_compound', 'cad_double') } },
  { id: 'sequences', label: 'Bass motions', set: { style: 'strict', metre: '4/4', bars: 24, difficulty: 3, blocks: b('seq_fifths', 'seq_down3_up2', 'seq_step56', 'seq_step76') } },
  { id: 'suspensions', label: 'Suspensions', set: { style: 'chorale', metre: '4/4', bars: 16, difficulty: 2, blocks: b('sus_43', 'sus_76', 'sus_98', 'sus_23') } },
  { id: 'galant_schemata', label: 'Galant schemata', set: { style: 'galant', metre: '4/4', bars: 24, difficulty: 3, blocks: b('sch_romanesca', 'sch_prinner', 'sch_fonte', 'sch_monte', 'sch_converging') } },
  { id: 'siciliana_minor', label: 'Siciliana in minor', mode: 'minor', set: { style: 'siciliana', metre: '12/8', bars: 12, difficulty: 3, blocks: b('cad_phrygian', 'seq_step76', 'cad_compound') } },
  { id: 'pedals', label: 'Pedal points', set: { style: 'toccata', metre: '4/4', bars: 16, difficulty: 3, blocks: b('ped_tonic', 'ped_dominant', 'sch_quiescenza') } },
  { id: 'imitation', label: 'Imitative opening and chains', set: { style: 'learned', metre: '4/4', bars: 16, difficulty: 4, blocks: b('imitation', 'sus_chain', 'seq_fifths') } },
  { id: 'ren_clausulae', label: 'Renaissance: clausulae and fauxbourdon', set: { language: 'renaissance', style: 'ren_motet', metre: '2/2', bars: 16, difficulty: 2, blocks: b('ren_tenor', 'ren_basis', 'ren_fauxbourdon', 'ren_plagal') } },
  { id: 'ren_grounds', label: 'Renaissance: folia and passamezzo', mode: 'minor', set: { language: 'renaissance', style: 'ren_dance', metre: '3/4', bars: 24, difficulty: 2, blocks: b('ren_folia', 'ren_antico', 'ren_basis') } },
  { id: 'rom_cadences', label: 'Romantic: three coloured cadences', set: { language: 'romantic', style: 'rom_song', metre: '4/4', bars: 16, difficulty: 2, blocks: b('rom_aug6', 'rom_neapolitan', 'rom_thirteenth') } },
  { id: 'rom_chromatic', label: 'Romantic: omnibus and mediants', mode: 'major', set: { language: 'romantic', style: 'rom_nocturne', metre: '12/8', bars: 16, difficulty: 4, blocks: b('rom_omnibus', 'rom_mediant', 'rom_ctdim', 'rom_dominants') } },
  { id: 'imp_parallels', label: 'Impressionist: parallel chords', set: { language: 'impressionist', style: 'imp_prelude', metre: '4/4', bars: 16, difficulty: 3, blocks: b('imp_triads', 'imp_ninths', 'imp_pedal') } },
  { id: 'imp_colours', label: 'Impressionist: colours and cadences', set: { language: 'impressionist', style: 'imp_barcarolle', metre: '6/8', bars: 24, difficulty: 3, blocks: b('imp_whole_tone', 'imp_sixth', 'imp_modal') } },
].map((p) => ({ ...p, set: { ...p.set, texture: { voices: STYLES[p.set.style].voices } } })); // as many voices as the style asks for
