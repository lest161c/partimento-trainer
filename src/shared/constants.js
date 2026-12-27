// Values shared by engine, checker, XML writer and interface. Explained in SPEC.md.
export const VERSION = 1;

// frame 'd' = 4 slots, 't' = 3 slots per frame bar. slot = length of one slot in quarter notes (Frac).
export const METRES = {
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
  strict: { label: 'Strict exercise', metres: ['4/4', '2/2', '3/4'], tempo: { '4/4': 72, '2/2': 88, '3/4': 76 }, voices: 4, broad: 0.2,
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
  chorale: { label: 'Slow, chorale-like', metres: ['4/4', '3/4', '2/2'], tempo: { '4/4': 54, '3/4': 56, '2/2': 66 }, voices: 4, broad: 0.8,
    bassDiminution: 'none', upperDiminution: 'none', prefer: { sus_43: 3, sus_76: 3, sus_98: 3, seq_romanesca: 2, cad_compound: 3, cad_deceptive: 2 },
    opening: ['seq_romanesca', 'sus_43', 'sus_98'], closing: ['cad_compound', 'cad_double'] },
};

export const DEFAULT_SETTINGS = {
  version: VERSION,
  key: { tonic: 'C', mode: 'major' },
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
].map((p) => ({ ...p, set: { ...p.set, texture: { voices: STYLES[p.set.style].voices } } })); // as many voices as the style asks for
