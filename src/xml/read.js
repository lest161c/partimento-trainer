// Reads back what index.js writes (and simple MusicXML of the same shape). For tests and for checking an export.
import { add, sub, frac, cmp } from '../shared/fraction.js';

const unescape = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
/** Small strict XML reader: elements, attributes, text. Throws when tags do not match. */
export function parseXml(text) {
  const re = /<\?[^>]*\?>|<!DOCTYPE[^>]*>|<!--[\s\S]*?-->|<\/([\w-]+)\s*>|<([\w-]+)((?:\s+[\w:-]+="[^"<]*")*)\s*(\/?)>|([^<]+)/gy;
  const root = { name: '#document', attrs: {}, children: [], text: '' }, stack = [root];
  let at = 0;
  while (at < text.length) {
    re.lastIndex = at;
    const m = re.exec(text);
    if (!m) throw new Error(`malformed XML at ${at}: ${text.slice(at, at + 40)}`);
    at = re.lastIndex;
    const top = stack[stack.length - 1];
    if (m[1]) { if (top.name !== m[1]) throw new Error(`</${m[1]}> closes <${top.name}>`); stack.pop(); }
    else if (m[2]) {
      const e = { name: m[2], attrs: {}, children: [], text: '' };
      for (const a of m[3].matchAll(/([\w:-]+)="([^"]*)"/g)) { if (a[1] in e.attrs) throw new Error(`attribute ${a[1]} twice`); e.attrs[a[1]] = unescape(a[2]); }
      top.children.push(e);
      if (!m[4]) stack.push(e);
    } else if (m[5]) { if (/&(?!(amp|lt|gt|quot|apos);)/.test(m[5])) throw new Error('unescaped &'); if (stack.length === 1 && m[5].trim()) throw new Error('text outside the root'); top.text += unescape(m[5]); }
  }
  if (stack.length !== 1) throw new Error(`<${stack[stack.length - 1].name}> is not closed`);
  if (root.children.length !== 1) throw new Error('one root element expected');
  return root.children[0];
}
const kids = (e, name) => e.children.filter((c) => c.name === name);
const kid = (e, name) => e.children.find((c) => c.name === name);
const val = (e, name) => kid(e, name)?.text.trim();
const ALTER = { sharp: 1, flat: -1, natural: 0, 'sharp-sharp': 2, 'double-sharp': 2, 'flat-flat': -2 };

/** @returns {{title: string, metre: string, fifths: {bar: number, fifths: number}[], tempo: number, staves: number, bars: number,
 *  notes: Record<string, object[]>, figures: object[], lyrics: object[], words: object[], expression?: object}} notes keyed by voice number */
export function parseMusicXml(text) {
  const root = parseXml(text);
  if (root.name !== 'score-partwise') throw new Error('score-partwise expected');
  const out = { title: val(kid(root, 'work'), 'work-title'), metre: null, fifths: [], tempo: null, staves: 1, bars: 0, notes: {}, figures: [], lyrics: [], words: [] };
  const marks = { dynamics: [], hairpins: [], words: [], accents: [] };
  let start = [0, 1], divisions = 1, length = null;
  for (const m of kids(kid(root, 'part'), 'measure')) {
    out.bars++;
    let at = start, figureAt = null;
    const time = (e, name = 'duration') => frac(Number(val(e, name)), divisions);
    for (const e of m.children) {
      if (e.name === 'attributes') {
        if (kid(e, 'divisions')) divisions = Number(val(e, 'divisions'));
        if (kid(e, 'key')) out.fifths.push({ bar: out.bars, fifths: Number(val(kid(e, 'key'), 'fifths')) });
        if (kid(e, 'time')) { const t = kid(e, 'time'); out.metre = `${val(t, 'beats')}/${val(t, 'beat-type')}`; length = frac(Number(val(t, 'beats')) * 4, Number(val(t, 'beat-type'))); }
        if (kid(e, 'staves')) out.staves = Number(val(e, 'staves'));
      } else if (e.name === 'backup') { at = sub(at, time(e)); figureAt = null; } else if (e.name === 'forward') { at = add(at, time(e)); figureAt = null; } else if (e.name === 'direction') {
        const w = kids(e, 'direction-type').flatMap((d) => kids(d, 'words'));
        const here = kid(e, 'offset') ? add(at, time(e, 'offset')) : at;
        for (const d of kids(e, 'direction-type')) {
          for (const x of kids(d, 'dynamics')) marks.dynamics.push({ at: here, mark: x.children[0].name });
          for (const x of kids(d, 'pedal')) (out.pedal ??= []).push({ at: here, type: x.attrs.type });
          for (const x of kids(d, 'wedge')) if (x.attrs.type === 'stop') marks.hairpins.at(-1).to = here; else marks.hairpins.push({ from: here, to: null, kind: x.attrs.type === 'crescendo' ? 'cresc' : 'dim' });
        }
        for (const x of w) if (x.attrs['xml:lang']) marks.words.push({ at: here, text: x.text }); else out.words.push({ text: x.text, start: kid(e, 'offset') ? add(at, time(e, 'offset')) : at, placement: e.attrs.placement });
        if (kid(e, 'sound')?.attrs.tempo) out.tempo = Number(kid(e, 'sound').attrs.tempo);
      } else if (e.name === 'figured-bass') {
        const s = figureAt ?? at;
        out.figures.push({ start: s, dur: time(e), figures: kids(e, 'figure').map((f) => ({ number: val(f, 'figure-number') ? Number(val(f, 'figure-number')) : null, accidental: val(f, 'prefix') ? ALTER[val(f, 'prefix')] : null, slash: val(f, 'suffix') === 'slash' })) });
        figureAt = add(s, time(e));
      } else if (e.name === 'note') {
        const p = kid(e, 'pitch'), v = val(e, 'voice'), ties = kids(e, 'tie').map((t) => t.attrs.type);
        if (kid(e, 'chord')) at = out.notes[v].at(-1).start;
        const n = { id: e.attrs.id, start: at, dur: time(e), pitch: p ? { step: val(p, 'step'), alter: Number(val(p, 'alter') ?? 0), octave: Number(val(p, 'octave')) } : null,
          tieStart: ties.includes('start'), tieStop: ties.includes('stop'), staff: Number(val(e, 'staff') ?? 1), accidental: val(e, 'accidental') ?? null, beams: kids(e, 'beam').map((b) => b.text) };
        (out.notes[v] ??= []).push(n);
        for (const x of kids(e, 'notations').flatMap((y) => kids(y, 'articulations'))) marks.accents.push({ at: n.start, kind: x.children[0].name });
        for (const l of kids(e, 'lyric')) out.lyrics.push({ start: at, text: val(l, 'text') });
        at = add(at, n.dur); figureAt = null;
      }
    }
    start = add(start, length);
    for (const [v, list] of Object.entries(out.notes)) { const l = list[list.length - 1]; if (cmp(add(l.start, l.dur), start) !== 0) throw new Error(`voice ${v} does not fill bar ${out.bars}`); }
  }
  if (marks.dynamics.length) out.expression = marks;
  return out;
}
