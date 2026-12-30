// Harmonic languages: which blocks and styles belong together, and which rules of the baroque core they relax or tighten.
// Musical content and sources: SPEC-LANGUAGES.md. Blocks name their own languages in catalogue.js; those listed under
// `shares` are baroque blocks that the language keeps using.
export const LANGUAGES = {
  baroque: {
    label: 'Baroque and galant', period: 'about 1680 to 1790', hint: 'Rule of the octave, cadences, sequences and galant schemata',
    targets: { major: ['V', 'vi', 'IV'], minor: ['III', 'v', 'iv'] }, // the first selection of keys
    shares: [], defaultBlocks: ['ro_up', 'ro_down', 'cad_compound'], closings: ['cad_simple', 'cad_compound', 'cad_double', 'sch_cudworth'],
    openingLeadingNote: true, closingLeadingNote: true, preparedOnly: false,
  },
  renaissance: {
    label: 'Renaissance', period: 'about 1430 to 1600', hint: 'Clausulae, fauxbourdon and dance grounds; every dissonance is a prepared suspension',
    targets: { major: ['V', 'IV', 'vi', 'ii'], minor: ['III', 'iv', 'VII'] },
    shares: ['cad_phrygian', 'seq_step56', 'seq_step76', 'sus_76', 'dim_bass'], defaultBlocks: ['ren_fauxbourdon', 'ren_tenor', 'ren_basis'], closings: ['ren_basis'],
    openingLeadingNote: false, closingLeadingNote: true, preparedOnly: true,
  },
  romantic: {
    label: 'Romantic', period: 'about 1820 to 1890', hint: 'Songful openings, coloured and delayed cadences, chromatic lines, augmented sixths and mediants',
    targets: { major: ['fVI', 'fIII', 'xIII', 'vi', 'V'], minor: ['III', 'maj', 'fII', 'VI'] },
    shares: ['ro_up', 'ro_down', 'cad_simple', 'cad_compound', 'cad_double', 'cad_deceptive', 'cad_half', 'cad_phrygian', 'cad_evaded', 'seq_fifths', 'seq_down3_up2', 'seq_chromatic', 'seq_romanesca',
      'sch_fonte', 'sch_monte', 'sch_indugio', 'sch_quiescenza', 'sus_43', 'sus_76', 'sus_98', 'ped_tonic', 'ped_dominant', 'dim_bass'],
    defaultBlocks: ['rom_round', 'rom_creep', 'rom_supertonic'],
    closings: ['rom_supertonic', 'rom_thirteenth', 'rom_ninth', 'rom_dim_dominant', 'rom_aug6', 'rom_french', 'rom_neapolitan', 'rom_deceptive', 'rom_evaded', 'rom_sigh', 'rom_farewell', 'cad_simple', 'cad_compound', 'cad_double'],
    openingLeadingNote: false, closingLeadingNote: true, preparedOnly: false,
  },
  impressionist: {
    label: 'Impressionist', period: 'about 1885 to 1920', hint: 'Chords moved in parallel, ninths, added sixths, whole-tone colour, cadences without a leading note',
    targets: { major: ['fIII', 'fVI', 'xII', 'fVII', 'V'], minor: ['III', 'VII', 'iv'] },
    shares: ['cad_simple', 'ped_tonic'], defaultBlocks: ['imp_triads', 'imp_pedal', 'imp_eleventh'], closings: ['imp_eleventh', 'cad_simple'],
    openingLeadingNote: false, closingLeadingNote: false, preparedOnly: false,
  },
};
export const languageOf = (settings) => LANGUAGES[settings?.language] ?? LANGUAGES.baroque;

/** Does the whole upper chord shift by the step its top note makes? Then all voices move in parallel ("planing").
 *  a, b = {top: degree, tones: degrees, bass: degree}; the bass goes along or stays. Counts scale steps only; accidentals follow the colour of the pattern. */
export function shiftsAsBlock(a, b) {
  const step = (d) => Number(d.at(-1)) - 1, set = (tones, k) => [...new Set(tones.map((d) => (step(d) + k + 7) % 7))].sort().join('');
  const k = step(b.top) - step(a.top);
  const low = a.bass && b.bass ? step(b.bass) - step(a.bass) : 0;
  return k !== 0 && (low === 0 || (low - k) % 7 === 0) && set(a.tones, k) === set(b.tones, 0);
}
