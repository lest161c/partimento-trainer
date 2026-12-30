// Ways of changing the key ("means") and the keys they lead to. Musical content, sources and limits: SPEC-MODULATIONS.md.
import { RELATIONS, RELATION_WEIGHT } from './constants.js';
import { degreePc, fifths } from './pitch.js';

/** Keys outside the circle of close relatives. The names are ids; `label` is what the reader sees. Each language says which of them it visits. */
export const FAR_RELATIONS = {
  major: {
    min: { degree: '1', mode: 'minor', label: 'i', name: 'its own minor' },
    fVI: { degree: 'b6', mode: 'major', label: '♭VI', name: 'major third below' }, xIII: { degree: '3', mode: 'major', label: 'III', name: 'major third above' },
    fIII: { degree: 'b3', mode: 'major', label: '♭III', name: 'minor third above' }, xVI: { degree: '6', mode: 'major', label: 'VI', name: 'minor third below' },
    fII: { degree: 'b2', mode: 'major', label: '♭II', name: 'a semitone above' }, xII: { degree: '2', mode: 'major', label: 'II', name: 'a whole tone above' },
    fVII: { degree: 'b7', mode: 'major', label: '♭VII', name: 'a whole tone below' }, sIV: { degree: '#4', mode: 'major', label: '♯IV', name: 'a tritone away' },
  },
  minor: {
    maj: { degree: '1', mode: 'major', label: 'I', name: 'its own major' }, fII: { degree: 'b2', mode: 'major', label: '♭II', name: 'a semitone above' },
    miii: { degree: '3', mode: 'minor', label: 'iii', name: 'minor third above' },
  },
};
const FAR_WEIGHT = { min: 2, maj: 3, fVI: 4, xIII: 3, fIII: 3, xVI: 2, fII: 2, xII: 3, fVII: 3, sIV: 1, miii: 2 };
const FAR_BY_LANGUAGE = {
  baroque: { major: ['min'], minor: ['maj'] }, renaissance: { major: [], minor: [] },
  romantic: { major: ['fVI', 'xIII', 'fIII', 'xVI', 'fII', 'min', 'sIV'], minor: ['maj', 'fII', 'miii'] },
  impressionist: { major: ['fIII', 'fVI', 'xIII', 'xVI', 'xII', 'fVII', 'fII', 'sIV'], minor: ['maj'] },
};
export const relationOf = (mode, id) => RELATIONS[mode][id] ?? FAR_RELATIONS[mode][id];
export const relationWeight = (id) => RELATION_WEIGHT[id] ?? FAR_WEIGHT[id];
export const relationLabel = (id) => FAR_RELATIONS.major[id]?.label ?? FAR_RELATIONS.minor[id]?.label ?? id;
/** Ids of all keys a language visits from a home key of this mode, close ones first. */
export const relationsFor = (language, mode) => [...Object.keys(RELATIONS[mode]), ...FAR_BY_LANGUAGE[language][mode]];
/** Would the key need more than seven sharps or flats? Then it is not offered: nobody writes it so. */
export const writable = (home, id) => { const r = relationOf(home.mode, id); return Math.abs(fifths({ tonic: degreePc(home, r.degree), mode: r.mode })) <= 7 || id in RELATIONS[home.mode]; };

// languages = where it is usual. idiom: see catalogue.js. minVoices = fewest voices in which it can be heard.
// reach = relations it can lead to or come back from, by the mode of the home key (tests compare this with the patterns).
const B = 'baroque', REN = 'renaissance', ROM = 'romantic', IMP = 'impressionist';
const m = (id, label, languages, difficulty, hint, reach, extra = {}) => ({ id, label, languages, difficulty, hint, reach: { major: (reach[0] ?? '').split(' ').filter(Boolean), minor: (reach[1] ?? '').split(' ').filter(Boolean) }, idiom: null, minVoices: 2, ...extra });
export const MEANS = [
  m('pivot', 'Common chord', [B, REN, ROM, IMP], 1, 'The old tonic already belongs to the new key; its dominant follows', ['V vi IV ii iii', 'III v iv VI VII']),
  // Renaissance: the clausulae decide
  m('tenorclausula', 'Tenor clausula', [REN], 1, 'The bass falls 2 to 1 of the new key under a 7-6 suspension', ['V IV vi', 'III v iv']),
  m('bassclausula', 'Bass clausula', [REN], 1, 'The bass leaps 5 to 1 of the new key under a 4-3 suspension', ['V IV vi iii', 'III v iv VI']),
  m('cantizans', 'Soprano clausula in the bass', [REN], 2, 'The bass itself rises 7 to 1 of the new key, with a sixth', ['V IV vi ii iii', 'III VI VII']),
  m('phrygianclausula', 'Phrygian clausula', [REN], 2, 'The bass falls a semitone into the new tonic, the top rises a whole tone: no leading note', ['iii', 'v iv VI']),
  m('mutation', 'Soft hexachord', [REN], 2, 'A flat enters: the old 7 is lowered and becomes the new 4', ['V IV', '']),
  m('direct', 'New phrase, new key', [REN], 1, 'After a cadence the next phrase simply begins a third away', ['vi iii', 'III VI'], { after: 'cadence' }),
  // Baroque and galant
  m('prinner', 'Modulating Prinner', [B], 2, 'The old 1 is read as 4: bass 4-3-2-1 under 6-5-4-3 of the key of the dominant', ['V', ''], { when: 'mod_out' }),
  m('fonte', 'Fonte', [B], 2, 'Down a step, minor to major: 7-1 in the bass under 4-3', ['ii', 'VII'], { }),
  m('monte', 'Monte', [B], 3, 'Up a step: the bass rises by semitone into 7-1, the top falls 4-3', ['ii', 'VII']),
  m('risingfour', 'Raised 4 in the bass', [B, ROM], 2, 'Bass 4, raised 4, 5: a dominant of the dominant opens the door', ['V vi IV', 'III v iv']),
  m('fifths', 'Through falling fifths', [B, ROM], 2, 'A chain of sevenths by falling fifths runs into the new key', ['vi iii ii', 'III VI VII']),
  m('phrygianhalf', 'Phrygian half cadence', [B], 2, 'Lowered 6 with a sixth falls to 5 of the new minor key, then its tonic', ['vi ii', 'III VII v iv']),
  m('leadingseventh', 'Diminished seventh on the new 7', [B, ROM], 3, 'The new leading note in the bass carries a diminished seventh', ['vi iii ii', 'III VI VII v iv'], { idiom: 'chromatic', minVoices: 3 }),
  m('parallel', 'Minore, maggiore', [B, ROM], 2, 'The tonic stays, major and minor change places; the common dominant stands between', ['min', 'maj'], { after: 'cadence', minVoices: 3 }),
  // Romantic
  m('mediant', 'Common tone, third apart', [ROM, IMP], 2, 'One note stays and is heard anew: the next tonic lies a third away', ['fVI xIII fIII xVI', ''], { idiom: 'chromatic', minVoices: 3, after: 'cadence' }),
  m('aug6', 'German sixth reinterpreted', [ROM], 3, 'A dominant seventh and a German sixth sound alike: each may resolve as the other', ['fII xIII fVI iii', 'fII VI'], { idiom: 'chromatic', minVoices: 4 }),
  m('dim7', 'Diminished seventh reinterpreted', [ROM], 4, 'A diminished seventh has four possible leading notes: it leaves by another one than it seemed to have', ['fIII xVI sIV xIII fVI iii', 'miii VI'], { idiom: 'chromatic', minVoices: 4 }),
  m('neapolitan', 'Neapolitan pivot', [ROM], 3, 'A major chord on the lowered 2 of the new key, then six-four and dominant', ['fII iii vi', 'fII III iv v VI'], { idiom: 'chromatic', minVoices: 3 }),
  m('mixture', 'Through the minor', [ROM], 3, 'A chord borrowed from the minor of the old or the new key belongs to both', ['fVI xIII fIII xVI', ''], { idiom: 'chromatic', minVoices: 4 }),
  m('augmented', 'Augmented triad', [ROM], 4, 'One note of the tonic slides a semitone; the augmented chord opens on another side', ['xIII fVI', ''], { idiom: 'chromatic', minVoices: 3 }),
  m('deceptive', 'Deceptive entry', [ROM], 2, 'Six-four and dominant promise the old tonic; the bass steps up a semitone instead, and that is the new one', ['fVI iii xIII', 'VI'], { idiom: 'chromatic', minVoices: 4 }),
  m('slide', 'Sliding dominants', [ROM], 3, 'One dominant seventh slides into another: bass or middle voices move by semitone, the rest stays', ['fIII xVI vi xIII fVI fII', 'III fII'], { idiom: 'chromatic', minVoices: 4 }),
  m('thirds', 'Chain of thirds', [ROM], 3, 'Triads a third apart follow each other until one of them is the new tonic', ['xIII fVI fII', 'fII'], { idiom: 'chromatic', minVoices: 4 }),
  m('retransition', 'Dominant pedal home', [ROM], 2, 'The way back stands on 5 with growing tension until the beginning returns', ['V vi IV ii iii fVI xIII fIII xVI fII min sIV', 'III VI iv v VII fII maj miii'], { idiom: 'chromatic', minVoices: 4, when: 'mod_back' }),
  // Impressionist
  m('planing', 'Gliding chords', [IMP], 1, 'The whole tonic chord glides by steps until another one is the tonic', ['vi ii iii fIII fVI xIII xVI xII fVII fII', 'VI VII III'], { idiom: 'colour', minVoices: 3, noLeading: true }),
  m('modal', 'Lowered 7 to 1', [IMP], 1, 'The new tonic is reached from the chord a whole tone below it, without a leading note', ['V IV vi ii iii', 'III v iv VI VII'], { idiom: 'colour', minVoices: 4, noLeading: true }),
  m('eleventh', 'Dominant eleventh', [IMP], 2, 'The subdominant chord over the new 5, then the new tonic', ['V vi IV ii iii fIII fVI xIII xVI xII fVII', 'III VI VII'], { idiom: 'colour', minVoices: 3, noLeading: true }),
  m('wholetone', 'Whole-tone dominant', [IMP], 4, 'An augmented dominant belongs to the whole-tone scale, not to a key: it can open in several directions', ['xII fVII fVI xIII sIV', ''], { idiom: 'colour', minVoices: 3 }),
];
export const MEANS_BY_ID = Object.fromEntries(MEANS.map((x) => [x.id, x]));
export const meansFor = (language) => MEANS.filter((x) => x.languages.includes(language));
/** "major:b6:major/aug6_iii" -> "aug6"; links without a name of this list work with a common chord. */
export const meansOf = (variant) => { const id = String(variant).split('/').at(-1).split('_')[0]; return id in MEANS_BY_ID ? id : 'pivot'; };
export const isLink = (id) => /^mod_/.test(id ?? '');
