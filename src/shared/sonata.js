// A slow movement after Corelli: theme, answer, spinning out, climax, the theme at home again. Shared by the composer (src/sonata), its checker (src/check/sonata.js) and the page.
export const isSonata = (settings) => (settings?.language ?? 'baroque') === 'baroque' && settings?.form?.id === 'sonata';
export const SONATA_BARS = [12, 16, 24], SONATA_TEMPO = 58;
/** How much of the music is written out. The later ones are the same piece with less in it. */
export const DETAILS = [
  { id: 'full', label: 'With ornaments', hint: 'The whole piece' },
  { id: 'frame', label: 'Main notes', hint: 'The same voices without passing notes and ornaments' },
  { id: 'chords', label: 'Chords only', hint: 'The same bass and harmony as plain chords' },
];
/** What each part does. letter: for the line of the form; equal letters are the same music. */
export const PARTS = {
  theme: { label: 'Theme', letter: 'A', hint: 'The idea of the piece, in the home key.' },
  answer: { label: 'Answer', letter: 'A', hint: 'The theme again in a near key.' },
  chain: { label: 'Spinning out', letter: 'B', hint: 'A chain of suspensions moves on into another key.' },
  climax: { label: 'Climax', letter: 'C', hint: 'The voices climb to the highest note, then the cadence relieves.' },
  return: { label: 'Theme again', letter: 'A', hint: 'The theme comes home and closes the piece.' },
};
/** For the shelf: the whole piece, and its main notes beside it; the plain chords are in `plain` already. Nothing is composed again when it is opened, so it stays what it was. */
export function withLayers(versions) {
  const [whole, frame] = ['full', 'frame'].map((id) => versions.find((v) => v.exercise.sonata?.detail === id)?.exercise); if (!whole?.plain || !frame) return null;
  const { plain, ...main } = frame; return { ...whole, main };
}
/** The levels of detail of a piece from the shelf: {exercise, others: [{label, exercise}]}. A piece saved without them is only itself. */
export function fromLayers({ main, ...exercise }) {
  const plan = exercise.plan, plain = exercise.plain && { ...exercise.plain, plan }, label = (id) => DETAILS.find((d) => d.id === id).label; if (!main || !plain || !exercise.sonata) return { exercise, others: [] };
  return { exercise, others: [{ label: label('frame'), exercise: { ...main, plan, plain } }, { label: label('chords'), exercise: plain }] };
}
export const partOf = (block) => Object.values(PARTS).find((p) => p.label === block?.label) ?? null;
/** One line under the title. */
export const sonataLine = (ex) => `${ex.bars} bars of ${ex.metre}, after Corelli's slow movements. ${ex.blocks.map((b) => b.label).join(', ')}`;

/** What a movement does not use is left aside without a word; the page says so once for all. Called before the settings are looked at. */
export function clearForSonata(src) {
  Object.assign(src, { blocks: [], closing: 'auto', style: 'strict', pace: 'auto', modulation: { enabled: false, targets: [], count: 'auto', means: 'auto' } });
}
/** Called by normaliseSettings when the form is `sonata`: s is changed in place, every change is named. */
export function normaliseSonata(s, say) {
  if (s.metre !== '4/4') { say('sonata_metre', 'warning', 'metre', `The slow movement is written in 4/4; ${s.metre} was changed`); s.metre = '4/4'; }
  if (!SONATA_BARS.includes(s.bars)) { const bars = SONATA_BARS.find((n) => n >= s.bars) ?? 24; say('sonata_bars', 'warning', 'bars', `The slow movement has 12, 16 or 24 bars; set to ${bars}`); s.bars = bars; }
  if (s.texture.voices < 3) { say('sonata_voices', 'warning', 'voices', 'The slow movement needs at least three voices'); s.texture.voices = 3; }
  s.modulation.enabled = false; // the course of the piece takes the place of related keys
}
