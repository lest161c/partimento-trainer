// Reads the bass notes and figures of Handel's 21 figured bass exercises from a typeset PDF file and writes src/library/handel.js.
// node tools/extract-handel.mjs <file.pdf>   (needs mutool). Only notes and figures are taken: no headings, no layout. SPEC-LIBRARY.md.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readPage, staves } from './extract-partimenti.mjs';

const STEPS = 'CDEFGAB', near = (a, b, e = 0.8) => Math.abs(a - b) <= e;
const REST = { '‰': 0.5, 'Œ': 1, 'Ó': 2, '≈': 0.25, '∑': 4 }, HEAD = { 'œ': 1, '˙': 2, w: 4 }, ACC = { '#': 1, b: -1, n: 0 };
/** Keys of the figure font: [row, sign]. Rows count from the top. */
const FIGURE = { 2: [1, 2], 3: [1, 3], 4: [1, 4], 5: [1, 5], 6: [1, 6], 7: [1, 7], 8: [1, 8], 9: [1, 9], '!': [1, '#'], '#': [1, 'b'], '*': [1, 'n'], '%': [1, 5, '+'], '\uFB02': [1, 6, '+'],
  w: [2, 2], e: [2, 3], r: [2, 4], t: [2, 5], y: [2, 6], u: [2, 7], i: [2, 8], o: [2, 9], Q: [2, '#'], E: [2, 'b'], I: [2, 'n'], R: [2, 4, '+'], W: [2, 2, '+'], s: [3, 2], g: [3, 5], A: [3, '#'], K: [3, 'n'] };
/** A stroke through the figure or a plus asks for this many semitones above the bass. */
const STROKE = { 2: 2, 4: 6, 5: 7, 6: 9 }, NATURAL = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** Glyphs under one bar -> [[time, 'figures from top to bottom'], ...]. A sign beside a digit alters it, a sign alone is the third. */
function figures(b, warn) {
  const cols = [];
  for (const g of b.figs.filter((q) => q.ch !== '`').sort((p, q) => p.x - q.x)) { if (!FIGURE[g.ch]) { warn(`unknown figure ${g.ch}`); continue; } const c = cols.at(-1); if (c && g.x - c.x < 8) c.list.push(FIGURE[g.ch]); else cols.push({ x: g.x, list: [FIGURE[g.ch]] }); }
  return cols.map(({ x, list }) => {
    const i = Math.max(0, b.notes.findLastIndex((n) => n.x <= x + 1)), n = b.notes[i], end = b.notes[i + 1]?.x ?? b.x1 - 6, parts = [2, 1, 0.5, 0.25, 4].includes(n.len) ? 2 : 3;
    const at = n.at + (Math.min(parts - 1, Math.round(((x - 3 - n.x) / (end - n.x)) * parts)) * n.len) / parts, text = [];
    for (const row of [1, 2, 3]) {
      const here = list.filter((q) => q[0] === row), digit = here.find((q) => typeof q[1] === 'number'), sign = here.find((q) => typeof q[1] === 'string');
      let acc = sign?.[1] ?? '';
      if (digit?.[2]) { const step = STEPS[(STEPS.indexOf(n.step) + digit[1] - 1) % 7], plain = (((NATURAL[step] - NATURAL[n.step] - n.alter) % 12) + 12) % 12; acc = { 0: 'n', 1: '#', [-1]: 'b' }[STROKE[digit[1]] - plain] ?? warn('odd stroke'); }
      if (here.length) text.push(acc + (digit?.[1] ?? ''));
    }
    return [at, text.join('/')];
  });
}

function readBass(s, page, all, state, warn) {
  const mid = (s.top + s.bottom) / 2, mine = (y) => all.every((q) => Math.abs(y - mid) <= Math.abs(y - (q.top + q.bottom) / 2));
  const pos = (y) => Math.round((s.bottom - y) / (s.gap / 2)), pitch = (p) => { const n = 2 * 7 + 4 + p; return { step: STEPS[n % 7], octave: Math.floor(n / 7) }; };
  const music = page.glyphs.filter((g) => g.font === 'Maestro' && mine(g.y)).sort((a, b) => a.x - b.x), clef = music.find((g) => g.ch === '?');
  if (!clef) warn('no bass clef');
  const vertical = page.lines.filter((l) => near(l.x0, l.x1, 0.05) && Math.abs(l.y1 - l.y0) > s.gap).map((l) => ({ x: l.x0, y0: Math.min(l.y0, l.y1), y1: Math.max(l.y0, l.y1) }));
  const bars = [...new Set(vertical.filter((l) => near(l.y1, s.bottom, 1) && l.y0 < s.top - 20 && l.x > s.x0 + 5).map((l) => Math.round(l.x * 10) / 10))].sort((a, b) => a - b).filter((x, i, l) => !i || x - l[i - 1] > 6);
  const stems = vertical.filter((l) => l.y1 - l.y0 < 60), flags = music.filter((g) => 'jJ'.includes(g.ch)), dots = music.filter((g) => g.ch === '.');
  const beams = page.shapes.filter((q) => !q.curved && q.pts.length >= 4).map((q) => { const X = q.pts.map((p) => p.x), x0 = Math.min(...X), x1 = Math.max(...X), at = (x) => { const Y = q.pts.filter((p) => near(p.x, x, 0.5)).map((p) => p.y); return (Math.min(...Y) + Math.max(...Y)) / 2; }; return { x0, x1, y: (x) => at(x0) + ((x - x0) / (x1 - x0)) * (at(x1) - at(x0)) }; }).filter((b) => b.x1 - b.x0 > 3 && b.y(b.x0) > s.top - 45 && b.y(b.x0) < s.bottom + 45);
  const slurs = page.shapes.filter((q) => q.curved >= 2).map((q) => ({ x0: Math.min(...q.pts.map((p) => p.x)), x1: Math.max(...q.pts.map((p) => p.x)), y: q.pts[0].y })).filter((q) => q.x1 - q.x0 > 6 && mine(q.y));
  const first = music.find((g) => HEAD[g.ch] || REST[g.ch]).x, sig = music.filter((g) => g.ch in ACC && g.x < clef.x + 60 && g.x < first - 5 && !music.some((h) => HEAD[h.ch] && h.x - g.x > 2 && h.x - g.x < 11 && near(h.y, g.y, 0.8)));
  state.fifths = sig.reduce((n, g) => n + ACC[g.ch], 0);
  const digits = music.filter((g) => /[234]/.test(g.ch)).sort((a, b) => a.y - b.y);
  if (digits.length === 2) state.metre = digits.map((g) => g.ch).join('/'); else if (music.some((g) => g.ch === 'c')) state.metre = '4/4';
  const signed = new Set(sig.map((g) => pitch(pos(g.y)).step)), notes = [];
  for (const g of music) {
    if (REST[g.ch]) { notes.push({ x: g.x, w: 6, rest: true, len: REST[g.ch] * (dots.some((d) => d.x > g.x && d.x - g.x < 12) ? 1.5 : 1) }); continue; }
    if (!HEAD[g.ch]) { if (!(g.ch in ACC) && !'?&cC.jJ234 '.includes(g.ch)) warn(`unknown sign ${g.ch}`); continue; }
    let len = HEAD[g.ch]; const w = g.adv * 0.12; // the page is drawn at 12 per cent
    if (g.ch === 'œ') {
      const stem = stems.filter((l) => (near(l.x, g.x, 1) || near(l.x, g.x + w, 1)) && g.y > l.y0 - 3 && g.y < l.y1 + 3)[0];
      if (!stem) warn(`no stem at ${Math.round(g.x)}`);
      else len = 1 / 2 ** (beams.filter((b) => stem.x > b.x0 - 1 && stem.x < b.x1 + 1 && b.y(stem.x) > stem.y0 - 3 && b.y(stem.x) < stem.y1 + 3 && Math.abs(b.y(stem.x) - g.y) > s.gap).length + flags.filter((f) => near(f.x, stem.x, 1.2) && f.y > stem.y0 - 4 && f.y < stem.y1 + 4).length);
    }
    if (dots.some((d) => d.x > g.x + w - 1 && d.x - g.x < w + 9 && Math.abs(d.y - g.y) < s.gap)) len *= 1.5;
    const acc = music.find((a) => a.ch in ACC && !sig.includes(a) && g.x - a.x > 1 && g.x - a.x < 11 && near(a.y, g.y, 0.8));
    notes.push({ x: g.x, w, len, ...pitch(pos(g.y)), acc: acc && ACC[acc.ch], tie: slurs.some((q) => q.x0 > g.x && q.x0 - g.x < w + 5 && Math.abs(q.y - g.y) < 9) });
  }
  const out = []; let left = s.x0;
  for (const x of bars) {
    const b = { x0: left, x1: x, metre: state.metre, notes: notes.filter((n) => n.x > left && n.x < x), figs: [] }, now = {}; let t = 0;
    for (const n of b.notes) { n.at = t; t += n.len; if (n.rest) continue; const k = n.step + n.octave; if (n.acc !== undefined) now[k] = n.acc; n.alter = now[k] ?? (signed.has(n.step) ? Math.sign(state.fifths) : 0); }
    b.length = t; if (b.notes.length) out.push(b); left = x;
  }
  const next = all[all.indexOf(s) + 1]?.top ?? 1e9;
  for (const g of page.glyphs.filter((q) => q.font === 'FinalFiguredBass' && q.y > s.top && q.y < next + 2 * s.gap && q.ch !== ' ')) (out.find((b) => g.x > b.x0 - 2 && g.x < b.x1 - 2) ?? warn(`figure outside at ${Math.round(g.x)}`))?.figs.push(g);
  return out;
}
export function extract(file) {
  const doc = execFileSync('mutool', ['trace', file, '1-11'], { maxBuffer: 1e9, stdio: ['ignore', 'pipe', 'ignore'] }).toString(), pieces = [];
  for (const m of doc.matchAll(/<page number="(\d+)"[^>]*>([\s\S]*?)<\/page>/g)) {
    const page = readPage(m[2]), all = staves(page.lines), rows = new Map();
    for (const g of page.glyphs.filter((q) => /^Times/.test(q.font))) { const k = Math.round(g.y); rows.set(k, [...(rows.get(k) ?? []), g]); }
    const heads = [...rows].map(([y, l]) => ({ y, no: Number(/^No[.,] ?(\d+)/.exec(l.sort((a, b) => a.x - b.x).map((g) => g.ch).join('').trim())?.[1]) })).filter((h) => h.no);
    all.forEach((s, i) => {
      if (i % 2 === 0) return;
      const no = heads.filter((h) => h.y < all[i - 1].bottom).sort((a, b) => b.y - a.y)[0]?.no ?? pieces.at(-1)?.no;
      let p = pieces.find((q) => q.no === no); if (!p) pieces.push(p = { no, bars: [], warnings: [], state: {} });
      p.bars.push(...readBass(s, page, all, p.state, (t) => { p.warnings.push(`page ${m[1]} staff ${i}: ${t}`); }));
    });
  }
  return pieces;
}
const name = (n) => (n.rest ? 'r' : n.step + (n.alter > 0 ? '#'.repeat(n.alter) : 'b'.repeat(-n.alter)) + n.octave);
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const pieces = extract(process.argv[2]), rows = []; let doubts = 0;
  for (const p of pieces) {
    const [n, d] = p.state.metre.split('/').map(Number), figs = p.bars.map((b) => figures(b, (t) => p.warnings.push(t)));
    p.bars.forEach((b, i) => { if (Math.abs(b.length - (n * 4) / d) > 1e-6) p.warnings.push(`bar ${i + 1}: ${b.length} quarters`); });
    if (p.warnings.length) { doubts++; console.log(`No. ${p.no}: ${p.warnings.join('; ')}`); }
    if (process.env.DUMP) p.bars.forEach((b, i) => console.log(`${p.no}/${i + 1}`, b.notes.map((q) => `${name(q)}:${q.len}${q.tie ? '~' : ''}`).join(' '), '|', figs[i].map((f) => f.join('=')).join('  ')));
    rows.push(`  { no: ${p.no}, metre: '${p.state.metre}', fifths: ${p.state.fifths},\n    notes: '${p.bars.map((b) => b.notes.map((q) => `${name(q)}:${q.len * 16}${q.tie ? '~' : ''}`).join(' ')).join('|')}',\n    figures: '${figs.map((l) => l.map(([t, x]) => `${t * 16}=${x}`).join(' ')).join('|')}' },`);
  }
  console.log(`${pieces.length} exercises, ${pieces.reduce((k, p) => k + p.bars.length, 0)} bars, ${doubts} with a doubt`);
  if (!doubts) writeFileSync(fileURLToPath(new URL('../src/library/handel.js', import.meta.url)), `// Written by tools/extract-handel.mjs; do not edit. Basses and figures of G. F. Handel's figured bass exercises (composition lessons, about 1724 to 1734).\n// Read from the transcription on www.artlevine.com, whose numbering is used. Format as in fenaroli.js.\nexport const HANDEL = [\n${rows.join('\n')}\n];\n`);
}
