// The reader of foreign files: archives, encodings, sloppy and hostile input. All fixtures are written for these tests.
import assert from 'node:assert/strict';
import test from 'node:test';
import { crc32, deflateRawSync } from 'node:zlib';
import { ImportError, NOTICE_EXAMPLES, noticeText, readScore } from '../../src/import/index.js';
import { readXml } from '../../src/import/xml.js';
import { scoreInZip } from '../../src/import/zip.js';

const bytes = (s) => new TextEncoder().encode(s), latin = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0));
const note = '<note><pitch><step>C</step><octave>4</octave></pitch><duration>4</duration></note>', time = '<attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>';
const body = `<part-list><score-part id="P1"><part-name>Bass</part-name></score-part></part-list><part id="P1"><measure number="1">${time}${note}</measure><measure number="2">${note}</measure></part>`, simple = `<score-partwise>${body}</score-partwise>`;
/** A zip archive of {name: content}; options change single entries to something wrong. */
function zip(files, { store = false, badCrc = false, flags = 0 } = {}) {
  const parts = [], list = [];
  let at = 0;
  for (const [name, content] of Object.entries(files)) {
    const raw = typeof content === 'string' ? Buffer.from(content) : content, data = store ? raw : deflateRawSync(raw), n = Buffer.from(name), head = Buffer.alloc(30), entry = Buffer.alloc(46), crc = crc32(raw) ^ (badCrc ? 1 : 0);
    head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(store ? 0 : 8, 8); head.writeUInt16LE(n.length, 26);
    entry.writeUInt32LE(0x02014b50, 0); entry.writeUInt16LE(flags | 0x800, 8); entry.writeUInt16LE(store ? 0 : 8, 10); entry.writeUInt32LE(crc >>> 0, 16); entry.writeUInt32LE(data.length, 20); entry.writeUInt32LE(raw.length, 24); entry.writeUInt16LE(n.length, 28); entry.writeUInt32LE(at, 42);
    parts.push(head, n, data); list.push(entry, n); at += 30 + n.length + data.length;
  }
  const dir = Buffer.concat(list), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(list.length / 2, 8); end.writeUInt16LE(list.length / 2, 10); end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(at, 16);
  return new Uint8Array(Buffer.concat([...parts, dir, end]));
}
const container = (path) => `<?xml version="1.0"?><container><rootfiles><rootfile full-path="${path}"/></rootfiles></container>`;
const fails = (input, code, name) => assert.rejects(readScore(typeof input === 'string' ? bytes(input) : input, name), (e) => { assert.ok(e instanceof ImportError, e.stack); assert.equal(e.code, code); assert.equal(e.message, noticeText(e.notice)); return true; });
const count = (s) => s.parts.reduce((k, p) => k + p.notes.length, 0);

test('archives: the container names the score; without it the first score is taken', async () => {
  const other = simple.replace('number="1"', 'number="99"');
  for (const store of [false, true]) assert.equal((await readScore(zip({ 'META-INF/container.xml': container('b/score.xml'), 'a.xml': other, 'b/score.xml': simple }, { store }))).bars[0].number, '1');
  assert.equal(count(await readScore(zip({ '__MACOSX/._a.xml': 'x', 'a.musicxml': simple }))), 2);
  assert.equal(count(await readScore(zip({ 'META-INF/container.xml': container('not-there.xml'), 'a.xml': simple }))), 2);
});
test('archives of other kinds and damaged ones', async () => {
  await fails(zip({ 'a.mscx': '<museScore/>', 'META-INF/container.xml': container('a.mscx') }), 'museScore-file');
  await fails(zip({ 'score.dat': 'x' }), 'finale-file'); await fails(zip({ 'x.bin': 'x' }), 'dorico-file', 'x.dorico');
  await fails(zip({ 'word/document.xml.rels': 'x' }), 'not-a-score'); await fails(zip({ 'a.mxl': 'x', 'b.mxl': 'y' }), 'archive-of-scores');
  const good = zip({ 'a.xml': simple });
  await fails(good.slice(0, good.length - 30), 'damaged'); await fails(zip({ 'a.xml': simple }, { badCrc: true }), 'damaged'); await fails(zip({ 'a.xml': simple }, { flags: 1 }), 'damaged');
  const torn = good.slice(); torn.fill(255, 40, 60); await fails(torn, 'damaged');
});
test('unpacking stops at the limit, whatever the archive claims', async () => {
  const bomb = zip({ 'a.xml': Buffer.alloc(30 * 1024 * 1024, 32) });
  assert.ok(bomb.length < 100000);
  await assert.rejects(scoreInZip(bomb, 1024 * 1024), (e) => e.code === 'too-big');
  await fails(new Uint8Array(30 * 1024 * 1024 + 1).fill(60), 'too-big');
});
test('every wrong kind of file is called by its name', async () => {
  for (const [head, code] of [['%PDF-1.7', 'pdf-or-picture'], ['\x89PNG\r\n', 'pdf-or-picture'], ['\xff\xd8\xff\xe0', 'pdf-or-picture'], ['MThd\0\0', 'midi-file'], ['\x0fSIBELIUS', 'sibelius-file'], ['ENIGMA BINARY FILE', 'finale-file'], ['{"a": 1}', 'not-a-score'], ['X:1\nT:Tune', 'not-a-score'], ['<html><body></body></html>', 'not-a-score'], ['<museScore version="4"/>', 'museScore-file'], ['', 'empty'], ['<score-partwise/>', 'no-notes'], ['<score-partwise>', 'damaged'], ['<', 'damaged']]) await fails(latin(head), code);
  await fails('something', 'sibelius-file', 'My song.SIB'); await fails('something', 'capella-file', 'a.capx');
});
test('encodings: byte order marks, UTF-16 with and without, Latin-1', async () => {
  const text = `<?xml version='1.0' encoding='ENC'?><score-partwise><movement-title>Übung ♯</movement-title>${body}</score-partwise>`, utf16 = (s, big) => { const b = new Uint8Array(s.length * 2); for (let i = 0; i < s.length; i++) { b[2 * i + (big ? 1 : 0)] = s.charCodeAt(i) & 255; b[2 * i + (big ? 0 : 1)] = s.charCodeAt(i) >> 8; } return b; };
  for (const b of [bytes('\ufeff' + text.replace('ENC', 'UTF-8')), bytes(text.replace('ENC', 'UTF-16')), bytes(text.replace('ENC', 'nonsense')), ...[false, true].flatMap((big) => [utf16('\ufeff' + text.replace('ENC', 'UTF-16'), big), utf16(text.replace('ENC', 'UTF-16'), big)])]) assert.equal((await readScore(b)).title, 'Übung ♯');
  assert.equal((await readScore(latin(text.replace('ENC', 'ISO-8859-1').replace(' ♯', '')))).title, 'Übung');
});
test('XML of every style: quotes, CDATA, comments, entities, DOCTYPE, namespaces', async () => {
  const wild = `<?xml version='1.0'?><!DOCTYPE score-partwise [<!ENTITY a "aaaa"><!ELEMENT x ANY>]><!-- <part> -- --><m:score-partwise xmlns:m='urn:x'><movement-title><![CDATA[A < B]]> &amp; &#x43;&a;</movement-title>${body.replace(/"/g, "'").replace(/<(\/?)(?=[a-z])/g, '<$1m:')}</m:score-partwise>`;
  const s = await readScore(bytes(wild));
  assert.equal(s.title, 'A < B & C&a;'); assert.equal(count(s), 2); assert.deepEqual(s.notices, []);
});
test('score-timewise gives the same as score-partwise', async () => {
  const head = body.slice(0, body.indexOf('<part id')).replace('</part-list>', '<score-part id="P2"><part-name>Alto</part-name></score-part></part-list>'), high = note.replace('4</octave>', '5</octave>');
  const time2 = `<score-timewise>${head}<measure number="1"><part id="P1">${time}${note}</part></measure><measure number="2"><part id="P1">${note}</part><part id="P2">${high}</part></measure></score-timewise>`;
  const part2 = `<score-partwise>${head}<part id="P1"><measure number="1">${time}${note}</measure><measure number="2">${note}</measure></part><part id="P2"><measure number="1"></measure><measure number="2">${high}</measure></part></score-partwise>`;
  assert.deepEqual(await readScore(bytes(time2)), await readScore(bytes(part2)));
});
test('a file that ends too early: harmless after the last bar, damaged before', async () => {
  const s = await readScore(bytes(simple.replace('</part></score-partwise>', '')));
  assert.equal(count(s), 2); assert.deepEqual(s.notices, [{ code: 'repaired' }]);
  const two = `<score-partwise><part-list><score-part id="P1"/><score-part id="P2"/></part-list><part id="P1"><measure>${time}${note}</measure><measure>${note}</measure></part><part id="P2"><measure>${time}${note}</measure><measure>${note}</measure></part></score-partwise>`;
  for (let i = 10; i < two.lastIndexOf('</measure>'); i += 37) await assert.rejects(readScore(bytes(two.slice(0, i))), (e) => e instanceof ImportError);
  assert.equal(count(await readScore(bytes(simple.replace('</duration>', '</durations>').replace('number="2"', 'number=2 loose')))), 2, 'tags that do not match');
});
test('names from the file never reach a prototype', async () => {
  const names = ['__proto__', 'constructor', 'toString'];
  for (const k of names) {
    const s = await readScore(bytes(simple.replaceAll('P1', k).replace('<measure number="1">', `<measure number="1" ${k}="x" __proto__="y"><${k}><polluted>1</polluted></${k}>`).replace('</duration>', `</duration><type>${k}</type><voice>${k}</voice>`)));
    assert.equal(s.parts[0].id, k); assert.equal(count(s), 2);
  }
  assert.equal({}.polluted, undefined); assert.equal({}.x, undefined);
});
test('numbers that are none, endless or negative do no harm', async () => {
  for (const d of ['1e999', '-4', 'NaN', '99999999999999999999', '0x10', '', '4'.repeat(400)]) for (const tag of ['duration', 'divisions', 'beats', 'beat-type', 'octave']) {
    let s = null;
    try { s = await readScore(bytes(simple.replace(new RegExp(`<${tag}>\\d+<`), `<${tag}>${d}<`))); } catch (e) { assert.ok(e instanceof ImportError, `${tag} ${d}: ${e.stack}`); }
    if (s) for (const x of [s.length, ...s.bars.flatMap((b) => [b.start, b.length]), ...s.parts.flatMap((p) => p.notes.flatMap((n) => [n.start, n.dur]))]) assert.ok(Number.isSafeInteger(x) && x >= 0, `${tag} ${d}`);
  }
});
test('hostile text is read in linear time and with bounded depth', async () => {
  const many = 400000, began = Date.now();
  await fails('<score-partwise>' + '<a>'.repeat(many), 'damaged');
  for (const junk of ['<a b="', '<', '< ', '<a ', '&', '<!--', '<![CDATA[', '</x>', '<a =', 'a'.repeat(5) + '<!DOCTYPE [', '<!a>', '<?a?>', '<!a [b]>']) assert.ok(readXml(`<score-partwise>${junk.repeat(many / 4)}`).root, junk);
  assert.ok(readXml(`<score-partwise>${'<!a>'.repeat(1e6)}`).root); // without a bracket in the whole file
  await fails(`<score-partwise>${body.replace(note, note.repeat(20001))}</score-partwise>`, 'too-big');
  await fails(`<score-partwise><part id="P1">${'<measure/>'.repeat(100001)}</part></score-partwise>`, 'too-big');
  await fails(`<score-timewise>${'<measure/>'.repeat(60000)}<measure>${Array.from({ length: 90 }, (_, i) => `<part id="${i}"/>`).join('')}</measure></score-timewise>`, 'too-big');
  assert.ok(Date.now() - began < 10000, `${Date.now() - began} ms`);
});
test('the limits: parts, elements in a bar of a part, depth, elements outside bars', async () => {
  const parts = (n) => `<score-partwise>${Array.from({ length: n }, (_, i) => `<part id="${i}"><measure>${time}${note}</measure></part>`).join('')}</score-partwise>`;
  assert.equal(count(await readScore(bytes(parts(100)))), 100); await fails(parts(101), 'too-big');
  const timewise = (n) => `<score-timewise><measure><part id="P1">${time}${note}${'<print/>'.repeat(n)}</part></measure></score-timewise>`;
  assert.equal(count(await readScore(bytes(timewise(19000)))), 1); await fails(timewise(20001), 'too-big');
  const deep = (n) => `<score-partwise>${'<a>'.repeat(n)}${'</a>'.repeat(n)}${body}</score-partwise>`;
  assert.equal(count(await readScore(bytes(deep(190)))), 2); await fails(deep(201), 'damaged');
  await fails(`<score-partwise>${'<a/>'.repeat(2000001)}${body}</score-partwise>`, 'too-big');
});
test('every notice is a sentence', () => {
  assert.ok(NOTICE_EXAMPLES.length > 25);
  for (const n of NOTICE_EXAMPLES) assert.match(noticeText(n), /^[A-Z0-9].*\.$/, n.code);
  assert.ok(!NOTICE_EXAMPLES.some((n) => /undefined|null|NaN/.test(noticeText(n)))); assert.equal(typeof noticeText({ code: '__proto__' }), 'string');
});
