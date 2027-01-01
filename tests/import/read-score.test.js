// The reader of foreign MusicXML: what it takes from a score. All fixtures are written for these tests.
import assert from 'node:assert/strict';
import test from 'node:test';
import { describe, readScore, TICKS } from '../../src/import/index.js';
import { pitchName } from '../../src/shared/pitch.js';

const bytes = (s) => new TextEncoder().encode(s);
const p = (name) => { const [, step, alter, octave] = /^([A-G])([#b]*)(-?\d)$/.exec(name); return `<pitch><step>${step}</step>${alter ? `<alter>${alter[0] === '#' ? alter.length : -alter.length}</alter>` : ''}<octave>${octave}</octave></pitch>`; };
const n = (name, dur, more = '') => `<note>${/<chord/.test(more) ? '<chord/>' : ''}${name === 'r' ? '<rest/>' : p(name)}<duration>${dur}</duration>${more.replace('<chord/>', '')}</note>`;
const fb = (figures, more = '') => `<figured-bass>${figures.map((f) => `<figure>${f}</figure>`).join('')}${more}</figured-bass>`;
const num = (k, more = '') => `<figure-number>${k}</figure-number>${more}`;
const attr = ({ div = 1, fifths = 0, mode = '', time = '4/4', more = '' } = {}) => `<attributes><divisions>${div}</divisions><key><fifths>${fifths}</fifths>${mode && `<mode>${mode}</mode>`}</key><time><beats>${time.split('/')[0]}</beats><beat-type>${time.split('/')[1]}</beat-type></time>${more}</attributes>`;
/** parts: arrays of bars; a bar is its content or [attributes of the measure, content] */
const xml = (parts, { head = '', names = [] } = {}) => `<?xml version="1.0"?><score-partwise>${head}<part-list>${parts.map((_, i) => `<score-part id="P${i + 1}"><part-name>${names[i] ?? ''}</part-name></score-part>`).join('')}</part-list>${parts.map((bars, i) => `<part id="P${i + 1}">${bars.map((b, k) => (Array.isArray(b) ? `<measure ${b[0]}>${b[1]}</measure>` : `<measure number="${k + 1}">${b}</measure>`)).join('')}</part>`).join('')}</score-partwise>`;
const read = (...args) => readScore(bytes(xml(...args)));
const short = (part) => part.notes.map((x) => `${pitchName(x.pitch)}@${x.start / TICKS}+${x.dur / TICKS}`).join(' ');
const figures = (part) => part.figures.map((f) => `${f.start / TICKS}${f.dur === null ? '' : `+${f.dur / TICKS}`}=${f.hold ? 'hold' : ''}${f.figures.map((x) => `${{ '-1': 'b', 0: 'n', 1: '#', 2: '##' }[x.accidental] ?? ''}${x.number ?? ''}${x.stroke ? `(${x.stroke})` : ''}`).join('/')}`).join(' ');
const codes = (s) => s.notices.map((x) => x.code);

test('notes, chords, rests, voices, staves, backup and forward', async () => {
  const s = await read([[attr({ div: 2, fifths: -1, mode: 'minor', more: '<staves>2</staves>' }) + n('D5', 4, '<voice>1</voice><staff>1</staff>') + n('F5', 4, '<chord/><voice>1</voice><staff>1</staff>') + n('r', 2) + n('E5', 2, '<voice>1</voice><staff>1</staff>')
    + '<backup><duration>8</duration></backup><forward><duration>2</duration></forward>' + n('Bb2', 6, '<voice>5</voice><staff>2</staff>')]], { names: ['Organ'] });
  assert.equal(short(s.parts[0]), 'D5@0+2 F5@0+2 Bb2@1+3 E5@3+1');
  assert.deepEqual(s.parts[0].notes.map((x) => [x.voice, x.staff]), [['1', 1], ['1', 1], ['5', 2], ['1', 1]]);
  assert.deepEqual([s.parts[0].name, s.parts[0].staves, s.length], ['Organ', 2, 4 * TICKS]);
  assert.deepEqual(s.bars[0], { number: '1', start: 0, length: 3840, metre: '4/4', fifths: -1, mode: 'minor', upbeat: false });
});
test('divisions may change, also inside a bar; rounded triplets meet the beat again', async () => {
  const third = (name, d) => n(name, d, '<type>eighth</type><time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification>');
  const s = await read([[attr({ div: 8 }) + third('C4', 3) + third('D4', 3) + third('E4', 2) + '<attributes><divisions>1</divisions></attributes>' + n('F4', 3), attr({ div: 256 }) + n('G4', 1024)], [attr({ div: 4 }) + n('C3', 16), n('G2', 16)]]);
  assert.equal(short(s.parts[0]).replace(/\.\d+/g, '.'), 'C4@0+0. D4@0.+0. E4@0.+0. F4@1+3 G4@4+4');
  assert.deepEqual(s.parts[0].notes.slice(0, 3).map((x) => x.dur), [320, 320, 320]);
});
test('ties are kept where both ends meet, and taken from the notation if the sound is not given', async () => {
  const s = await read([[attr() + n('C4', 4, '<tie type="start"/>'), n('C4', 2, '<tie type="stop"/>') + n('D4', 2, '<notations><tied type="start"/></notations>'), n('D4', 2, '<notations><tied type="stop"/></notations>') + n('E4', 2, '<tie type="start"/>')]]);
  assert.deepEqual(s.parts[0].notes.map((x) => [x.tieStart, x.tieStop]), [[true, false], [false, true], [true, false], [false, true], [false, false]]);
});
test('grace notes, cue notes, percussion and hidden notes beside printed ones are left out and named', async () => {
  const drums = [attr({ more: '<clef><sign>percussion</sign></clef>' }) + '<note><unpitched/><duration>4</duration></note>'];
  const s = await read([[attr() + `<note><grace/>${p('D5')}</note>` + n('C5', 2) + `<note><cue/>${p('G5')}<duration>2</duration></note>` + `<backup><duration>4</duration></backup><note print-object="no">${p('B4')}<duration>4</duration><voice>2</voice></note>`], drums]);
  assert.equal(s.parts.length, 1); assert.equal(short(s.parts[0]), 'C5@0+2');
  assert.deepEqual(s.notices, [{ code: 'percussion' }, { code: 'ornaments', n: 2 }, { code: 'hidden-notes', n: 1 }]);
  const hidden = await read([[attr() + `<note print-object="no">${p('B4')}<duration>4</duration></note>`]]);
  assert.equal(short(hidden.parts[0]), 'B4@0+4');
});
test('a transposing part is read as it sounds, its signature is not used; a violone stays as written', async () => {
  const t = (c, d, o = '') => `<transpose><diatonic>${d}</diatonic><chromatic>${c}</chromatic>${o}</transpose>`;
  const s = await read([[attr({ fifths: 3, more: t(-3, -2) }) + n('C5', 2) + n('F#5', 2)], [attr({ fifths: 0, more: t(0, 0, '<octave-change>-1</octave-change>') }) + n('A3', 4)], [attr({ fifths: 2, more: t(-2, -1, '<octave-change>-1</octave-change>') }) + n('D5', 4)]], { names: ['Clarinet in A', 'Violone', 'Bass clarinet'] });
  assert.deepEqual(s.parts.map(short), ['A4@0+2 D#5@2+2', 'A3@0+4', 'C4@0+4']);
  assert.equal(s.bars[0].fifths, 0); assert.deepEqual(s.notices[0], { code: 'transposed', what: 'Clarinet in A' });
  for (const [c, d, written, fifths] of [[-2, -1, 2, 0], [-9, -5, 3, 0], [2, 1, -2, 0], [-7, -4, 1, 0], [3, 2, 0, -3], [-5, -3, 0, 1]]) assert.equal((await read([[attr({ fifths: written, more: t(c, d) }) + n('C5', 4)]])).bars[0].fifths, fifths, `${c}`);
  assert.equal(short((await read([[attr({ more: '<transpose><chromatic>-3</chromatic></transpose>' }) + n('C5', 4)]])).parts[0]), 'A4@0+4', 'without diatonic steps');
});
test('the signature of the bass counts where old parts have different ones', async () => {
  const s = await read([[attr({ fifths: 0 }) + n('C5', 4)], [attr({ fifths: -1 }) + n('C3', 4)]]);
  assert.equal(s.bars[0].fifths, -1);
});
test('upbeat, a bar split by a repeat sign, the short last bar, endings', async () => {
  const right = (more) => `<barline location="right"><bar-style>light-heavy</bar-style>${more}</barline>`;
  const s = await read([[['number="0" implicit="yes"', attr() + n('G4', 1)], n('C4', 4), n('D4', 3) + right('<repeat direction="backward"/>'), ['number="X1" implicit="yes"', n('E4', 1)], n('F4', 4),
    '<barline location="left"><ending number="1" type="start"/></barline>' + n('G4', 4) + right('<ending number="1" type="stop"/><repeat direction="backward"/>'), '<barline location="left"><ending number="2" type="start"/></barline>' + n('A4', 3) + right('<ending number="2" type="stop"/>')]]);
  assert.deepEqual(s.bars.map((b) => [b.number, b.length / TICKS, b.upbeat]), [['0', 1, true], ['2', 4, false], ['3', 4, false], ['5', 4, false], ['6', 4, false], ['7', 3, false]]);
  assert.equal(short(s.parts[0]), 'G4@0+1 C4@1+4 D4@5+3 E4@8+1 F4@9+4 G4@13+4 A4@17+3');
  assert.deepEqual(s.notices, [{ code: 'endings', bar: '7' }]);
});
test('a whole-bar rest does not lengthen an upbeat; a part without its last rests does not shorten a bar', async () => {
  const s = await read([[['number="0" implicit="yes"', attr() + n('G4', 1)], n('C4', 4), n('C4', 4), n('C4', 4)], [['number="0" implicit="yes"', attr() + '<note><rest measure="yes"/><duration>4</duration></note>'], n('C3', 2), n('C3', 4), n('C3', 4)]]);
  assert.deepEqual(s.bars.map((b) => b.length / TICKS), [1, 4, 4, 4]); assert.deepEqual(codes(s), []);
});
test('a bar that is too long: one part against the others is cut, all together are kept and named', async () => {
  const cut = await read([[attr() + n('C5', 4)], [attr() + n('E4', 3) + n('D4', 2)], [attr() + n('C3', 4)]]);
  assert.deepEqual([cut.bars[0].length / TICKS, short(cut.parts[1]), cut.notices[0]], [4, 'E4@0+3 D4@3+1', { code: 'bar-long', bar: '1', n: 1 }]);
  const free = await read([[attr() + n('C5', 10), n('D5', 4)], [attr() + n('C3', 10), n('D3', 4)]]);
  assert.deepEqual([free.bars.map((b) => b.length / TICKS), codes(free)], [[10, 4], ['bar-long']]);
});
test('metre and signature change, also when announced at the end of a bar', async () => {
  const time = (b, t, sign = '') => `<attributes><time${sign}><beats>${b}</beats><beat-type>${t}</beat-type></time></attributes>`;
  const s = await read([[attr() + n('C4', 4) + '<attributes><key><fifths>2</fifths></key></attributes>' + time(3, 4), n('D4', 3), time('3+2', 8) + n('E4', 2.5), time(4, 4, ' symbol="cut"') + n('E4', 4), time(2, 2, ' symbol="cut"') + n('E4', 4)]]);
  assert.deepEqual(s.bars.map((b) => `${b.metre} ${b.fifths}`), ['4/4 0', '3/4 2', '5/8 2', '2/2 2', '2/2 2']);
});
test('no metre in the file: guessed and named', async () => {
  const s = await read([[n('C4', 3), n('D4', 3), n('E4', 2)]]);
  assert.deepEqual([s.bars.map((b) => b.metre), codes(s)], [['3/4', '3/4', '3/4'], ['no-metre']]);
});
test('figures: numbers, accidentals before and after, a sign alone, several on one note', async () => {
  const s = await read([[attr({ div: 2, fifths: 1 }) + fb([num(6), num(5, '<suffix>flat</suffix>')]) + n('B2', 2) + fb(['<prefix>sharp</prefix>']) + n('B2', 2)
    + fb([num(4)], '<duration>1</duration>') + fb([num(3)], '<duration>1</duration>') + n('D3', 2) + fb(['<prefix>natural</prefix>' + num(7)]) + n('r', 2)]]);
  assert.equal(figures(s.parts[0]), '0=6/b5 1=# 2+0.5=4 2.5+0.5=3 3=n7');
  const open = await read([[attr() + fb([num(4)]) + fb([num(3)]) + n('D3', 4)]]);
  assert.equal(figures(open.parts[0]), '0+2=4 2+2=3', 'without durations they share the note');
  const later = await read([[attr() + fb([num(6)], '<offset>2</offset>') + n('D3', 4)]]);
  assert.equal(figures(later.parts[0]), '2=6');
  const grace = await read([[attr() + fb([num(6)]) + `<note><grace/>${p('E3')}</note>` + n('D3', 4)]]);
  assert.equal(figures(grace.parts[0]), '0=6');
});
test('a stroke over a rest is worked out from the bass note just left', async () => {
  const s = await read([[attr() + n('A2', 1) + fb([num(6, '<suffix>backslash</suffix>')]) + n('r', 1) + n('G2', 2)]]); assert.equal(s.parts[0].figures[0].figures[0].accidental, 1);
});
test('strokes and plus raise from the signature; the slash through 5 is the diminished fifth', async () => {
  const one = async (bass, fifths, k, suffix) => (await read([[attr({ fifths }) + fb([num(k, `<suffix>${suffix}</suffix>`)]) + n(bass, 4)]])).parts[0].figures[0].figures[0];
  assert.deepEqual(await one('A2', 0, 6, 'backslash'), { number: 6, accidental: 1, stroke: 'backslash' });
  assert.equal((await one('G2', -2, 6, 'back-slash')).accidental, 0);
  assert.equal((await one('A2', 2, 4, 'cross')).accidental, 1); assert.equal((await one('A2', 3, 4, 'plus')).accidental, 1);
  assert.equal((await one('G2', 2, 4, 'plus')).accidental, 1, 'already the tritone by the signature');
  assert.equal((await one('B2', 0, 5, 'backslash')).accidental, 1); assert.equal((await one('B2', 0, 5, 'slash')).accidental, 0); assert.equal((await one('C3', 0, 5, 'slash')).accidental, -1);
});
test('lines of extension: alone they hold the chord, beside a figure they repeat their own', async () => {
  const line = '<extend type="continue"/>';
  const s = await read([[attr() + fb([num(6, '<extend type="start"/>'), num(5)]) + n('F3', 1) + fb([line, num(4)]) + n('F3', 1) + fb([line]) + n('E3', 1) + fb(['']) + n('D3', 1)]]);
  assert.equal(figures(s.parts[0]), '0=6/5 1=6/4 2=hold');
});
test('two digits in one figure, and what is no figure', async () => {
  const s = await read([[attr() + fb([num(56)]) + n('F3', 2) + fb([num(65)]) + n('G3', 2), fb([num('tasto')]) + n('C3', 4)]]);
  assert.equal(figures(s.parts[0]), '0+1=5 1+1=6 2=6/5'); assert.deepEqual(s.notices, [{ code: 'figures-unclear', bar: '2', n: 1 }]);
});
test('figures typed as syllables under the bass are used, a text and verse numbers are not', async () => {
  const ly = (...t) => t.map((x, i) => `<lyric number="${i + 1}"><text>${x}</text></lyric>`).join('');
  const bass = [attr() + n('C3', 1, ly('6')) + n('D3', 1, ly('6', '4')) + n('E3', 1, ly('#')) + n('F3', 1), n('C3', 2, ly('98')) + n('D3', 1, ly('7')) + n('D3', 1, ly('♯6'))];
  const s = await read([[attr() + n('C5', 4, ly('A')), n('C5', 4, ly('men'))], bass]);
  assert.equal(figures(s.parts[1]), '0=6 1=6/4 2=# 4=9 5=8 6=7 7=#6'); assert.deepEqual(s.notices, [{ code: 'figures-from-text', n: 6 }]);
  const verses = await read([Array.from({ length: 8 }, (_, i) => (i ? '' : attr()) + n('C3', 4, ly(String(i + 1))))].map((b) => b.map((x) => x.replace(/<text>\d/, '<text>1'))));
  assert.equal(verses.parts[0].figures.length, 0);
});
test('title and composer from the fields, from the page, or none', async () => {
  const of = async (head) => { const s = await read([[attr() + n('C4', 4)]], { head }); return [s.title, s.composer]; };
  const credit = (text, more) => `<credit page="1"><credit-words ${more}>${text}</credit-words></credit>`;
  assert.deepEqual(await of('<work><work-number>op. 9</work-number><work-title>Suite</work-title></work><movement-number>2</movement-number><movement-title>Aria</movement-title><identification><creator type="lyricist">X</creator><creator type="composer">Anna  B&#228;r</creator></identification>'), ['Suite op. 9: 2. Aria', 'Anna Bär']);
  assert.deepEqual(await of('<work><work-title>Gr&amp;uuml;&#xDF;e</work-title></work>'), ['Grüße', '']);
  for (const x of ['Composer', 'Komponist', 'Composer / arranger', '[Composer]', 'Unknown', '', '.,;:1']) assert.equal((await of(`<identification><creator type="composer">${x}</creator></identification>`))[1], '', x);
  assert.deepEqual(await of('<movement-title>Untitled score</movement-title>' + credit('Small Piece', 'justify="center" font-size="24"') + credit('for two', 'justify="center" font-size="12"') + credit('© 2020', 'justify="right"') + credit('arr. K.', 'justify="right"') + credit('Music by C. Muster', 'justify="right"')), ['Small Piece', 'C. Muster']);
});
test('tempo in quarters', async () => {
  const d = (x) => `<direction>${x}</direction>`, of = async (x) => (await read([[attr() + d(x) + n('C4', 4)]])).tempos[0]?.tempo;
  assert.equal(await of('<sound tempo="72"/>'), 72); assert.equal(await of('<direction-type><metronome><beat-unit>quarter</beat-unit><beat-unit-dot/><per-minute>40</per-minute></metronome></direction-type>'), 60); assert.equal(await of(''), undefined);
  const s = await read([[attr() + d('<sound tempo="72"/>') + n('C4', 4), n('C4', 2) + d('<sound tempo="100"/>') + n('C4', 2)], [attr() + d('<sound tempo="72"/>') + n('C3', 4), n('C3', 4)]]); assert.deepEqual(s.tempos, [{ start: 0, tempo: 72 }, { start: 6 * TICKS, tempo: 100 }]);
});
test('pieces of a bar with metres of their own are one bar again; a real change of metre stays', async () => {
  const bar = (time, ...notes) => attr({ time }) + notes.map((x) => n(...x)).join(''), four = bar('4/4', ['C4', 4]), three = bar('3/4', ['D4', 3]), one = bar('1/4', ['E4', 1]), two = bar('2/4', ['F4', 2]);
  const seen = async (...bars) => (await read([bars])).bars.map((b) => `${b.metre}:${b.length / TICKS}${b.upbeat ? ' up' : ''}`).join(' ');
  // a chorale: upbeat, fermatas inside two bars, short last bar
  const s = await read([[one, four, three, one, four, three, one, three, one, four, three]]);
  assert.deepEqual(s.bars.map((b) => [b.metre, b.length / TICKS, b.upbeat]), [['4/4', 1, true], ...Array(6).fill(['4/4', 4, false]), ['4/4', 3, false]]);
  assert.equal(short(s.parts[0]), 'E4@0+1 C4@1+4 D4@5+3 E4@8+1 C4@9+4 D4@13+3 E4@16+1 D4@17+3 E4@20+1 C4@21+4 D4@25+3');
  assert.deepEqual(describe(s).sections.map((x) => [x.from, x.to, x.metre]), [[0, 7, '4/4']]);
  assert.equal(await seen(four, two, two, four), '4/4:4 4/4:4 4/4:4');
  assert.equal(await seen(four, two, four), '4/4:4 2/4:2 4/4:4');
  assert.equal(await seen(four, three, three, three, three, four), '4/4:4 3/4:3 3/4:3 3/4:3 3/4:3 4/4:4');
  assert.equal(await seen(four, two, two, two, two, four), '4/4:4 2/4:2 2/4:2 2/4:2 2/4:2 4/4:4');
  const many = Array.from({ length: 20000 }, (_, i) => (i ? [three, two][i % 2] : four)), t = performance.now(); await read([many]); assert.ok(performance.now() - t < 5000);
});
