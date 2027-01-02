// Normative data types. Files are plain JavaScript; use these through JSDoc imports.
export type Frac = [number, number]; // lowest terms, denominator > 0, unit = quarter note, 0 = first downbeat
export type Mode = 'major' | 'minor';
export type Step = 'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B';
export interface PitchClass { step: Step; alter: number }
export interface Pitch extends PitchClass { octave: number } // C4 = middle C = MIDI 60
export interface Key { tonic: PitchClass; mode: Mode }
export type Degree = string; // [#b]?[1-7], relative to major or NATURAL minor
export type Relation = 'I' | 'V' | 'vi' | 'IV' | 'ii' | 'iii' | 'i' | 'III' | 'v' | 'iv' | 'VI' | 'VII';
export type VoiceId = 'S' | 'A' | 'T' | 'B';

export interface Settings {
  version: 1;
  key: { tonic: string; mode: Mode }; // tonic from TONICS[mode], e.g. "Bb"
  metre: '4/4' | '2/2' | '3/4' | '6/8' | '12/8';
  bars: 8 | 12 | 16 | 24 | 32;
  language: 'baroque' | 'renaissance' | 'romantic' | 'impressionist';
  style: 'strict' | 'galant' | 'learned' | 'siciliana' | 'toccata' | 'chorale' | 'ren_motet' | 'ren_dance' | 'rom_song' | 'rom_nocturne' | 'imp_prelude' | 'imp_barcarolle';
  difficulty: 1 | 2 | 3 | 4 | 5;
  blocks: { id: string; weight: 1 | 2 | 3 }[];
  modulation: { enabled: boolean; targets: Relation[]; count: 'auto' | 1 | 2 | 3 | 4 | 5; means?: 'auto' | string[] }; // means: SPEC-MODULATIONS.md
  texture: { voices: 2 | 3 | 4; position: 'auto' | 1 | 2 | 3; handSpan: 'octave' | 'ninth' | 'tenth' };
  bassDiminution: 'style' | 'none' | 'light' | 'full';
  upperDiminution: 'style' | 'none' | 'light' | 'florid';
  pace: 'auto' | 'flowing' | 'broad';
  closing: 'auto' | 'cad_simple' | 'cad_compound' | 'cad_double' | 'sch_cudworth';
  tempo: 'auto' | number; // beats per minute, beat = METRES[metre].beat
  seed: number; // uint32
  motet?: { churchMode: 'auto' | ChurchMode; manner: 'palestrina' | 'monteverdi' | 'schuetz' | 'praetorius'; tune?: 'any' | string }; // tune: only for praetorius, id of a chorale (src/shared/chorales.js) or 'any'; absent = a new tune; only with form.id 'points' (SPEC-MOTET.md)
  idea?: string; // the combination the piece was drawn from (combinations.js); only the way of playing of a romantic piece asks for it (src/figuration/scenes.js)
  surplus?: 'draw'; // more blocks than fit are a pool to draw from; without it the heaviest are kept (settings from before there was a pool)
}
export type BlockRole = 'opening' | 'drill' | 'link' | 'modulation' | 'confirm' | 'closing' | 'coda';
export interface PlanItem {
  block: string; // block id, or "mod_out" / "mod_back" / "mod_on"
  variant: string; // variant id; for modulations "<newMode>:<pivotDegree>/<variant>"
  role: BlockRole;
  key: Key; relation: Relation; // key at the END of the item
  frameBars: number; // full length including an elided first bar
  elided: boolean; // first event is the last event of the previous item
  layout?: 'broad' | 'roomy' | 'light' | 'full' | 'waiting'; // a romantic block in a broader rhythm than its own (src/engine/breadth.js)
  firstAlt: number | null; // index into variant.alt
}
export interface Plan { frameBars: number; items: PlanItem[]; dropped: string[] }

export interface Note {
  id: string; // voice id + running number from 1, e.g. "S12"; unique
  start: Frac; dur: Frac; // never crosses a bar line; always one printable value (SPEC 10.3)
  pitch: Pitch | null; // null = rest
  with?: Pitch[]; // more pitches struck with this one, in a texture for piano (src/library/textures.js)
  tieStart: boolean; tieStop: boolean;
  harmony: string | null; // id of the harmony at `start`
  frame?: true; // romantic melody: the note that the hand position or the fixed guide gives the top voice in this harmony (SPEC-ROMANTIC-MELODY.md)
  summit?: true; // romantic melody: its one high point, reached by a fourth at most and left downwards by step or third
  role: 'chord' | 'suspension' | 'passing' | 'neighbour' | 'appoggiatura' | 'solo' | 'rest';
}
export interface Figure { number: number | null; accidental: -2 | -1 | 0 | 1 | 2 | null }
export interface Harmony {
  numeral?: string; // given pieces only: the chord in the key of its place, "V7/IV"
  id: string; // "h1", "h2", ...
  start: Frac; dur: Frac;
  block: number; // index into blocks (the block that begins here if elided)
  key: Key;
  bass: Degree; tones: Degree[]; // tones = sounding upper degrees without repetition, in key
  held: boolean; // bass continues from the previous harmony
  figures: Figure[];
}
export interface BlockSpan {
  index: number; id: string; variant: string; role: BlockRole; label: string;
  start: Frac; end: Frac; // end = end of its last harmony; overlaps the next block when that one is elided
  short?: string; // name for a narrow place
  key: Key; relation: Relation; drilled: boolean; // true if the user selected this block id
  answerOf: number | null; // imitation only: index of the voice phrase it answers, otherwise null
}
export interface KeySpan {
  key: Key; relation: Relation; start: Frac; end: Frac; // contiguous, cover the piece; a new span begins at the pivot harmony
  pivot: null | { harmony: string; oldDegree: Degree; newDegree: Degree; signal: Degree }; // signal = first new degree foreign to the old key
  signal?: Degree | null; // given pieces only: the new note, also where no common chord leads over
  passing?: true; // given pieces only: shorter than two bars and no line closes in it, told as touched and not as a new key
  confirmedBy: number | null; // block index of the cadence in this key
}
export interface Exercise {
  version: 1; id: string; // "pt-" + 8 hex digits of hash32(JSON.stringify(settings)+attempt)
  title: string; settings: Settings; attempt: number;
  metre: Settings['metre'] | '2/4' | '3/2' | '3/8' | '9/8' | '6/4' | '4/2'; bars: number; length: Frac; // the last six only in historical and imported pieces
  key: Key; fifths: number; // written key signature, constant for the whole piece
  tempo: { beat: Frac; bpm: number; words?: string };
  voices: { id: VoiceId; staff: 1 | 2 }[]; // top to bottom, bass always last
  notes: Record<string, Note[]>; // per voice id, gapless from 0 to length, sorted
  harmonies: Harmony[]; blocks: BlockSpan[]; keys: KeySpan[]; plan: Plan;
  balance?: Partial<Record<VoiceId, number>>; // loudness of a voice in playback, 1 = usual
  plain?: Exercise; // the same music as plain chords, for an exercise in a texture: figurations are drilled on this
  figuration?: { kind: string; label: string; pedal?: boolean }; // set by src/figuration; pedal = the accompaniment is to ring through each harmony
  form?: FormSpans; // only when the settings ask for a form (SPEC-FORMS.md)
  upbeat?: Frac; // romantic only: the accompaniment begins alone, and here the tune enters with an upbeat
  expression?: Expression; // romantic only: how to play it
  outline?: { form: 'song' | 'ternary' | 'period' | 'bar' | null; sections: { letter: string; start: Frac; end: Frac }[] }; // only in pieces of the library: the form as src/library/analyse.js reads it; empty if there is one part
  returns?: (number | null)[]; // per harmony: index of the harmony it repeats
  churchMode?: { name: ChurchMode; final: PitchClass }; // motets: key.mode is only the third over the final, `fifths` is the signature of the church mode
  lowest?: Note[]; // motets: the lowest sounding voice as one gapless line, ids "L1", "L2" ...: the figured bass for practice
  motet?: MotetFacts;
  sonata?: SonataFacts;
}
/** A slow sonata movement (form.id 'sonata', SPEC-STRUCTURE.md). */
export interface SonataFacts {
  detail: 'full' | 'frame' | 'chords'; // with ornaments, main notes, plain chords: the same piece with layers taken away
  parts: { part: 'theme' | 'answer' | 'chain' | 'climax' | 'return'; start: Frac; close: Frac; relation: string }[]; // close = the arrival; relation = its key against the home key
}
/** An imported score before it is an exercise: SPEC-IMPORT.md, section 3; read by cleanSource in src/library/source.js. */
export interface Source {
  version: 1; title: string; composer: string; metre: string; fifths: number; key: { tonic: string; mode: Mode };
  notes: string; figures: string; given: 'printed' | 'parts' | 'octave'; firstBar: number; tempo?: number; upper?: { voice: 'S' | 'A' | 'T'; notes: string }[];
}
export interface Expression { // times in quarters from the beginning, each list in order
  dynamics: { at: Frac; mark: 'pp' | 'p' | 'mp' | 'mf' | 'f' | 'ff' }[]; hairpins: { from: Frac; to: Frac; kind: 'cresc' | 'dim' }[]; // never two at once
  words: { at: Frac; text: string }[]; accents: { at: Frac; kind: 'accent' | 'tenuto' }[]; // on the top note that starts there
  slowing: { from: Frac; to: Frac }[]; // where the player holds back a little
}
export interface FormSpans {
  id: string; sections: { letter: string; start: Frac; end: Frac }[];
  phrases: { section: number; motif: string; start: Frac; end: Frac; close: 'full' | 'half' | 'open' | 'coda'; relation: string; like: number | null; whole: boolean }[]; // like = index of the phrase that returns
}
export interface Finding {
  rule: string; severity: 'error' | 'warning' | 'info'; message: string; // plain English
  start: Frac; end: Frac; voices: VoiceId[]; notes: string[]; block: number | null;
}
export interface CheckReport { ok: boolean; errors: number; warnings: number; findings: Finding[]; rulesRun: string[] } // ok = errors === 0

export interface XmlOptions {
  realisation: 'none' | 'guide' | 'full'; figures: 'none' | 'sparse' | 'full';
  degrees: boolean; blockLabels: boolean; keyLabels: boolean;
  say?: (text: string) => string; // names of blocks and keys and the title in the language of the page
  treble?: boolean; // one staff only: a melody in the treble clef
}
export type TimelineEvent =
  | { t: number; type: 'noteOn' | 'noteOff'; note: string; voice: VoiceId; midi: number }
  | { t: number; type: 'bar'; bar: number } | { t: number; type: 'beat'; beat: number; strong: boolean }
  | { t: number; type: 'harmony'; harmony: string } | { t: number; type: 'block'; block: number }
  | { t: number; type: 'key'; key: number } | { t: number; type: 'end' };

export type ChurchMode = 'dorian' | 'phrygian' | 'lydian' | 'mixolydian' | 'aeolian' | 'ionian';
/** What the composer says it wrote; the checker verifies it against the notes. Times in quarters, note ids of attacks (not of tied continuations). */
export interface MotetFacts {
  manner: string;
  points: {
    kind: 'imitation' | 'block'; // block = a chordal passage, planned
    start: Frac; end: Frac; // may overlap the next point
    subject: { step: number; dur: Frac }[]; // steps against the first note, in the scale of the mode; durations as written
    exact: number; // so many first notes are imitated by every entry (rhythm, and steps but for one tonal alteration)
    entries: { voice: VoiceId; start: Frac; notes: string[] }[]; // in order of time; notes = ids of the imitated notes; Schütz: two at the same moment = a pair in thirds, sixths or tenths
    // only over a tune (manner praetorius): the line it comes from (from 0), what is done with it, and by how many steps a repeated motif moves
    line?: number; treatment?: 'points' | 'before' | 'firmus' | 'rise' | 'chords'; rise?: 1 | -1;
  }[];
  cadences: {
    start: Frac; // the arrival
    degree: Degree; kind: 'authentic' | 'phrygian' | 'plagal' | 'evaded';
    roles: Partial<Record<VoiceId, 'cantizans' | 'tenorizans' | 'bassizans' | 'altizans'>>;
    stops: VoiceId[]; // voices that rest after the arrival
  }[];
  /** `chorale` and `names`: a real chorale and the numbers of its lines in the stanza. The tune: steps against the final in the scale of the mode, lengths in units (a quarter when sung in the values of the other voices). */
  tune?: { chorale?: string; names?: string[]; lines: { steps: number[]; lengths: number[]; close: Degree }[] };
  /** Whole lines of the tune in one voice, every length times `factor`; the last two or three notes may give way to the clausula. factor 2 and more = cantus firmus. */
  cantus?: { voice: VoiceId; line: number; factor: number; from?: number; start: Frac; notes: string[] }[]; // from: only the end of the line, from this note on
  liberties?: { note: string; kind: 'diminished_fourth' | 'chromatic_step' | 'restruck_suspension' }[]; // Schütz only, at most three, in order of time; note = id of the attack that takes the liberty
}
