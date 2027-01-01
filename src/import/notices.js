// Every English sentence about an imported file, for errors and for remarks. The German stands in src/ui/lang/de.js.
const from = (program) => () => `This is a file of ${program}. Open it there, choose Export in the File menu, take MusicXML and import the new file.`;
const bar = (n) => (n.bar ? `bar ${n.bar}` : 'one bar');
const bars = (n, one, many) => (n.n > 1 ? `${n.n} bars ${many}, the first is ${bar(n)}.` : `${bar(n).replace(/^./, (c) => c.toUpperCase())} ${one}.`);
const count = (n, one, many) => (n.n === 1 ? `1 ${one}` : `${n.n ?? 'Some'} ${many}`);

const ERRORS = {
  'empty': () => 'This file is empty.',
  'not-a-score': () => 'This is not a MusicXML file. Open the score in the program it was written with, export it as MusicXML and import that file.',
  'museScore-file': from('MuseScore'),
  'sibelius-file': from('Sibelius'),
  'finale-file': from('Finale'),
  'dorico-file': from('Dorico'),
  'capella-file': from('capella'),
  'midi-file': () => 'This is a MIDI file. It does not say how the notes are written. Open it in a notation program, check it and export it as MusicXML.',
  'pdf-or-picture': () => 'A PDF or a picture cannot be read. If you have the score in a notation program, export it there as MusicXML.',
  'archive-of-scores': () => 'This archive holds several scores. Unpack it and import the files in it.',
  'damaged': () => 'This file is damaged or incomplete. Download or export it again.',
  'too-big': () => 'This file is too big: at most 30 MB, and 200 MB when unpacked.',
  'no-notes': () => 'This score has no notes with a pitch.',
  'metre': (n) => (n.what ? `The metre ${n.what} cannot be practised here.` : 'This metre cannot be practised here.'),
  'no-bass': () => 'No bass line was found in this score.',
  'rhythm': (n) => `The rhythm of ${bar(n)} cannot be read.`,
};
const REMARKS = {
  'repaired': () => 'The file has errors in its structure. It was read as far as it can be understood; compare it with the score.',
  'figures-from-text': (n) => `The figures are typed as plain text in the file: ${count(n, 'figure was', 'figures were')} read from it.`,
  'figures-unclear': (n) => `${count(n, 'figure', 'figures')} could not be read, the first in ${bar(n)}.`,
  'percussion': () => 'Percussion is left out.',
  'ornaments': (n) => `${count(n, 'grace note or cue note is', 'grace notes and cue notes are')} left out.`,
  'hidden-notes': (n) => `${count(n, 'note that is', 'notes that are')} hidden in the score ${n.n === 1 ? 'is' : 'are'} left out.`,
  'transposed': (n) => (n.what ? `${n.what}: a transposing instrument, read as it sounds.` : 'A transposing instrument is read as it sounds.'),
  'endings': (n) => `Repeats are written once; the first and second ending follow one another, from ${bar(n)}.`,
  'bar-long': (n) => bars(n, 'holds more than its metre allows', 'hold more than their metre allows'),
  'bar-short': (n) => bars(n, 'is not filled by every part', 'are not filled by every part'),
  'no-metre': () => 'The file gives no metre. It was guessed from the length of the bars.',
  'too-long': (n) => `An exercise holds at most ${n.n ?? 96} bars. The rest is left out.`,
  'signature-changes': () => 'The signature changes in these bars. The notes are right, but they are written with the first signature.',
  'bass-simplified': (n) => `Triplets and very short notes in the bass are simplified in ${n.n > 1 ? `${n.n} bars, the first is ${bar(n)}` : bar(n)}.`,
  'bass-goes-on': (n) => `Broken chords and chords after the beat are not taken for the bass: their lowest note goes on, from ${bar(n)}.`,
  'no-printed-figures': () => 'This part has no printed figures. They are read from the other parts.',
  'no-figures-here': () => 'No figures are printed in these bars.',
  'figures-unplaced': (n) => `${count(n, 'figure stands', 'figures stand')} where the bass rests and no chord was found for ${n.n === 1 ? 'it' : 'them'}, ${n.n === 1 ? '' : 'the first in '}${bar(n)}.`,
  'figures-against-parts': (n) => `${n.n === 1 ? 'In 1 chord' : `In ${n.n ?? 'some'} chords`} the printed figures and the parts have different accidentals, ${n.n === 1 ? '' : 'the first in '}${bar(n)}. The figures are kept as printed.`,
  'only-a-bass': () => 'Nothing else sounds over this bass. Its chords follow the rule of the octave.',
  'figure-refused': (n) => `This is not a figure that can be read${n.bar ? `, ${bar(n)}` : ''}. Write numbers from 2 to 9, with #, b or n before them, for example 6/5 or #.`,
  'figure-nowhere': (n) => `A correction stands where the bass has no note${n.bar ? `, ${bar(n)}` : ''}. It was left out.`,
};
const SENTENCES = new Map([...Object.entries(ERRORS), ...Object.entries(REMARKS)]);

export const noticeText = (notice) => (SENTENCES.get(notice?.code) ?? SENTENCES.get('not-a-score'))(notice ?? {});
/** One of each, with and without its parameters: for the language test. */
export const NOTICE_EXAMPLES = [...SENTENCES.keys()].flatMap((code) => [{ code }, { code, bar: '12', n: 1, what: 'Horn in F' }, { code, bar: '12', n: 3, what: 'Horn in F' }])
  .map((n) => (n.code === 'metre' && n.what ? { ...n, what: '5/8' } : n)).filter((n, i, all) => all.findIndex((m) => noticeText(m) === noticeText(n)) === i);

export class ImportError extends Error {
  constructor(code, more = {}) { super(noticeText({ code, ...more })); this.name = 'ImportError'; this.code = code; this.notice = { code, ...more }; }
}
