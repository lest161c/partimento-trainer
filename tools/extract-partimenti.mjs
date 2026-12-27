// node tools/extract-partimenti.mjs <folder with fenaroli_bookN.pdf> [book ...]: reads the typeset partimenti of
// R. O. Gjerdingen's edition ("Monuments of Partimenti", CC0) into plain data. Needs mutool. The PDFs hold music as font characters and
// lines with exact positions, so nothing is guessed from pictures. Checks: every bar fills its metre, printed bar numbers agree.
import { execFileSync } from 'node:child_process';
import { writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const STEPS = 'CDEFGAB', near = (a, b, e = 0.6) => Math.abs(a - b) <= e;
const attrs = (s) => Object.fromEntries([...s.matchAll(/([\w]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));

/** One page as glyphs {font, code, x, y, size}, lines {x0,y0,x1,y1,w} and filled shapes {pts, curved}; y grows downwards. */
export function readPage(xml) {
  const glyphs = [], lines = [], shapes = [];
  for (const m of xml.matchAll(/<(fill_text|stroke_path|fill_path) ([^>]*)>([\s\S]*?)<\/\1>/g)) {
    const [a, b, c, d, e, f] = attrs(m[2]).transform.split(' ').map(Number), at = (x, y) => ({ x: a * x + c * y + e, y: b * x + d * y + f });
    if (m[1] === 'fill_text') {
      for (const s of m[3].matchAll(/<span ([^>]*)>([\s\S]*?)<\/span>/g)) {
        const span = attrs(s[1]), font = span.font.split('+').pop(), size = Math.abs(Number(span.trm.split(' ')[0]));
        for (const g of s[2].matchAll(/<g ([^>]*)\/>/g)) {
          const q = attrs(g[1]), raw = q.unicode.replace(/&#x([0-9a-f]+);/i, (_, h) => String.fromCharCode(parseInt(h, 16))).replace('&amp;', '&');
          const code = raw.charCodeAt(0) >= 0xf000 && raw.charCodeAt(0) < 0xf100 ? raw.charCodeAt(0) - 0xf000 : raw.charCodeAt(0);
          glyphs.push({ font, code, ch: raw, name: q.glyph, size, adv: Number(q.adv) * size, ...at(Number(q.x), Number(q.y)) });
        }
      }
      continue;
    }
    const pts = []; let from = null, curved = 0;
    for (const p of m[3].matchAll(/<(moveto|lineto|curveto) ([^>]*)\/>/g)) {
      const q = attrs(p[2]), to = p[1] === 'curveto' ? at(+q.x3, +q.y3) : at(+q.x, +q.y);
      if (p[1] === 'curveto') curved++;
      if (p[1] === 'lineto' && m[1] === 'stroke_path') lines.push({ x0: from.x, y0: from.y, x1: to.x, y1: to.y, w: Number(attrs(m[2]).linewidth) });
      pts.push(to); from = to;
    }
    if (m[1] === 'fill_path') shapes.push({ pts, curved });
  }
  return { glyphs, lines, shapes };
}

/** Five equal long lines make a staff. */
export function staves(lines) {
  const flat = lines.filter((l) => near(l.y0, l.y1, 0.05) && Math.abs(l.x1 - l.x0) > 60).map((l) => ({ y: l.y0, x0: Math.min(l.x0, l.x1), x1: Math.max(l.x0, l.x1) })).sort((a, b) => a.y - b.y);
  const rows = [];
  for (const l of flat) { const r = rows.at(-1); if (r && near(r.y, l.y, 0.15)) { r.x0 = Math.min(r.x0, l.x0); r.x1 = Math.max(r.x1, l.x1); } else rows.push({ ...l }); }
  const out = [];
  for (let i = 0; i + 4 < rows.length;) {
    const gap = rows[i + 1].y - rows[i].y;
    if ([1, 2, 3].every((k) => near(rows[i + k + 1].y - rows[i + k].y, gap, 0.2)) && gap > 3 && gap < 9) { out.push({ top: rows[i].y, bottom: rows[i + 4].y, gap, x0: rows[i].x0, x1: rows[i].x1 }); i += 5; } else i++;
  }
  return out;
}

const REST = { 0xce: 1, 0xe4: 0.5, 0xee: 2, 0xc5: 0.25, 0xa8: 0.125, 0xb7: 4 }, HEAD = { 0xcf: 1, 0xfa: 2, 0x77: 4, 0xdc: 8 }, CLEF = { 0x3f: ['F', 3], 0x42: ['C', 4], 0x26: ['G', 4] }, ACC = { 0x23: 1, 0x62: -1, 0x6e: 0, 0xdc: 2 };
const DIGITS = { 0x31: 1, 0x32: 2, 0x33: 3, 0x34: 4, 0x36: 6, 0x38: 8, 0x39: 9 };
const MAC = { 0x153: 0xcf, 0x152: 0xce }; // some subsets name their characters by the Macintosh table

function readSystem(staff, page, all, state, warn) {
  const { gap, top, bottom } = staff, scale = gap / 4.96, mid = (top + bottom) / 2;
  const mine = (y) => all.reduce((a, s) => (Math.abs(y - (s.top + s.bottom) / 2) < Math.abs(y - (a.top + a.bottom) / 2) ? s : a)) === staff;
  const music = page.glyphs.filter((g) => /^Opus(Std)?$/.test(g.font) && g.ch !== ' ' && mine(g.y)).map((g) => ({ ...g, code: MAC[g.code] ?? g.code })).map((g) => ({ ...g, adv: g.code === 0xcf || g.code === 0xfa ? g.size * 0.336 : g.adv })).sort((a, b) => a.x - b.x);
  const pos = (y) => Math.round((bottom - y) / (gap / 2));
  const stems = page.lines.filter((l) => near(l.x0, l.x1, 0.1) && l.w < 0.6 * scale && Math.abs(l.y1 - l.y0) > gap * 1.5 && mine((l.y0 + l.y1) / 2)).map((l) => ({ x: l.x0, y0: Math.min(l.y0, l.y1), y1: Math.max(l.y0, l.y1) }));
  const bars = [...new Set(page.lines.filter((l) => near(l.x0, l.x1, 0.1) && l.w >= 0.6 * scale && near(Math.min(l.y0, l.y1), top, 0.5) && near(Math.max(l.y0, l.y1), bottom, 0.5)).map((l) => Math.round(l.x0 * 10) / 10))].sort((a, b) => a - b).filter((x, i, a) => !i || x - a[i - 1] > 6 * scale);
  const inside = (s) => mine(s.pts.reduce((a, p) => a + p.y, 0) / s.pts.length);
  const beams = page.shapes.filter((s) => !s.curved && s.pts.length >= 4 && inside(s)).map((s) => { const xs = s.pts.map((p) => p.x), x0 = Math.min(...xs), x1 = Math.max(...xs), edge = (x) => { const y = s.pts.filter((p) => near(p.x, x, 0.2)).map((p) => p.y); return (Math.min(...y) + Math.max(...y)) / 2; }; return { x0, x1, y: (x) => edge(x0) + ((edge(x1) - edge(x0)) * (x - x0)) / (x1 - x0 || 1) }; }).filter((b) => b.x1 - b.x0 > 3 * scale);
  const slurs = page.shapes.filter((s) => s.curved >= 2 && inside(s)).map((s) => ({ x0: Math.min(...s.pts.map((p) => p.x)), x1: Math.max(...s.pts.map((p) => p.x)) }));
  const flags = music.filter((g) => [0x4a, 0x6a].includes(g.code)), dots = [...page.glyphs.filter((g) => g.font.startsWith('OpusSpecial') && g.code === 0xaa && mine(g.y))];
  const heads = music.filter((g) => HEAD[g.code] && g.code !== 0xdc);
  const items = [], used = new Set();
  let first = true;
  const metres = [], setMetre = (x, m) => metres.push({ x, m });
  const digits = music.filter((g) => DIGITS[g.code] && g.y > top - 1 && g.y < bottom + 1);
  for (const g of music) {
    if (CLEF[g.code]) { const [step, octave] = CLEF[g.code]; state.clef = { step, octave, pos: pos(g.y) }; if (first) state.sig = []; continue; }
    if (HEAD[g.code] && !(g.code === 0xdc && music.some((h) => h !== g && HEAD[h.code] && h.x - g.x > 0 && h.x - g.x < 14 * scale && near(h.y, g.y, 0.6)))) { first = false; items.push({ g, head: true }); continue; }
    if (REST[g.code]) { first = false; items.push({ g, rest: true }); continue; }
    if (g.code in ACC) {
      const h = heads.find((q) => q.x > g.x && q.x - g.x < 14 * scale && near(q.y, g.y, 0.6));
      if (h) { h.acc = ACC[g.code]; used.add(g); } else if (first || !items.some((i) => i.g.x > g.x - 8)) (state.sig ??= []).push([pos(g.y), ACC[g.code], state.clef]); else warn(`accidental without a note at x ${Math.round(g.x)}`);
      continue;
    }
    if (g.code === 0x63) { setMetre(g.x, '4/4'); continue; }
    if (g.code === 0x43) { setMetre(g.x, '2/2'); continue; }
    if (digits.includes(g)) { const pair = digits.filter((d) => Math.abs(d.x - g.x) < 6 * scale).sort((a, b) => a.y - b.y); const top2 = pair.filter((d) => d.y < mid + 1), low = pair.filter((d) => d.y >= mid + 1); if (top2.length && low.length) setMetre(g.x, `${top2.sort((a, b) => a.x - b.x).map((d) => DIGITS[d.code]).join('')}/${DIGITS[low[0].code]}`); continue; }
    if (flags.includes(g) || [0x55, 0x75, 0xd9].includes(g.code)) continue; // flags, fermatas, trills
    warn(`unknown sign ${g.code.toString(16)} at x ${Math.round(g.x)}`);
  }
  const place = (clef, p) => { const n = STEPS.indexOf(clef.step) + clef.octave * 7 + p - clef.pos; return { step: STEPS[((n % 7) + 7) % 7], octave: Math.floor(n / 7) }; };
  state.fifths = state.sig?.length ? (new Set(state.sig.map(([p, a, c]) => place(c, p).step + a))).size * Math.sign(state.sig.reduce((s, q) => s + q[1], 0)) : 0;
  // clef valid at each note: walk again
  const clefs = music.filter((g) => CLEF[g.code]).map((g) => ({ x: g.x, step: CLEF[g.code][0], octave: CLEF[g.code][1], pos: pos(g.y) }));
  const notes = items.map(({ g, rest }) => {
    const dotCount = dots.filter((d) => { const x = d.x - g.x; return x > 0 && x < (rest ? 14 : 17) * scale && Math.abs(d.y - g.y) < gap * (rest ? 2 : 0.8); }).length;
    let len = rest ? REST[g.code] : HEAD[g.code];
    let stem = null;
    if (!rest && g.code === 0xcf) {
      stem = stems.filter((s) => (near(s.x, g.x, 0.9) || near(s.x, g.x + g.adv, 0.9)) && g.y > s.y0 - gap && g.y < s.y1 + gap).sort((a, b) => Math.min(Math.abs(a.x - g.x), Math.abs(a.x - g.x - g.adv)) - Math.min(Math.abs(b.x - g.x), Math.abs(b.x - g.x - g.adv)))[0];
      if (!stem) warn(`black note without stem at x ${Math.round(g.x)}`);
      else {
        const n = beams.filter((b) => stem.x > b.x0 - 1.2 && stem.x < b.x1 + 1.2 && b.y(stem.x) > stem.y0 - 2.5 * scale && b.y(stem.x) < stem.y1 + 2.5 * scale && Math.abs(b.y(stem.x) - g.y) > gap * 1.2).length + flags.filter((f) => near(f.x, stem.x, 1.2) && f.y > stem.y0 - gap && f.y < stem.y1 + gap).length;
        len = 1 / 2 ** n;
      }
    }
    len *= 2 - 1 / 2 ** dotCount;
    const clef = clefs.filter((c) => c.x < g.x).at(-1);
    return { x: g.x, y: g.y, w: g.adv, len, rest: Boolean(rest), glyph: g.code, ...(rest ? {} : { ...place(clef, pos(g.y)), acc: g.acc ?? heads.find((h) => h === g)?.acc, tie: slurs.some((s) => Math.abs(s.x0 - (g.x + g.adv / 2)) < 8 * scale), tieX: slurs.find((s) => Math.abs(s.x0 - (g.x + g.adv / 2)) < 8 * scale)?.x1 }) };
  });
  // corrected notes of the edition carry their accidental in the font of the figures: beside the head, on its height
  for (const g of page.glyphs.filter((q) => q.font === 'Scriabin6' && /[#bn]/.test(q.ch) && !q.ofNote)) {
    const n = notes.find((q) => !q.rest && q.x - g.x > 2.5 && q.x - g.x < 9 && Math.abs(q.y - g.y) < 3);
    if (n) { g.ofNote = true; if (n.acc !== undefined && !(near(n.x, 369.5, 0.2) && near(n.y, 232.9, 0.3))) warn(`two accidentals at x ${Math.round(g.x)}`); n.acc = { '#': 1, b: -1, n: 0 }[g.ch]; }
  }
  const edge = bars.length && bars[0] < staff.x0 + 20 ? bars.slice(1) : bars;
  // figures: digits and accidentals between this staff and the one above
  const fig = page.glyphs.filter((g) => (/^Palatino/.test(g.font) || g.font === 'Scriabin6') && /[2-9X#bn]/.test(g.ch) && !g.ofNote && all.find((s) => s.top + 1.2 * s.gap > g.y) === staff).map((g) => ({ ch: g.ch === 'X' ? '10' : g.ch, x: g.x, y: g.y, w: g.adv }));
  return { notes, bars: edge, fig, staff, metres };
}

const text = (n) => (n.rest ? 'r' : `${n.step}${{ 1: '#', [-1]: 'b', 2: '##', 0: '' }[n.alter]}${n.octave}`);
/** Bars of a system: notes by position, accidentals valid to the end of the bar. */
function toBars(sys, state) {
  const sigAlter = (step) => { const f = state.fifths, order = f > 0 ? 'FCGDAEB' : 'BEADGCF'; return order.slice(0, Math.abs(f)).includes(step) ? Math.sign(f) : 0; };
  const out = []; let left = -1e9;
  for (const x of sys.bars) { out.push({ x0: left, x1: x, notes: sys.notes.filter((n) => n.x > left && n.x < x) }); left = x; }
  for (const b of out) {
    const now = {}; let t = 0;
    for (const n of b.notes) { n.at = t; t += n.len; if (n.rest) continue; const k = n.step + n.octave; if (n.acc !== undefined) now[k] = n.acc; n.alter = now[k] ?? sigAlter(n.step); }
    b.length = t;
  }
  return out;
}

/** Figures: marks in one column, top to bottom; each column gets a time inside its bar. */
function columns(fig) {
  const rows = [], accs = fig.filter((f) => /[#bn]/.test(f.ch)), nums = fig.filter((f) => !/[#bn]/.test(f.ch));
  for (const n of nums) rows.push({ ...n, acc: '' });
  for (const a of accs) {
    // measured over Books 1 and 2: an accidental stands 3 to 6 pt left of its digit and 3 to 7 pt off its base line; signs of their own are 9 pt away or more
    const host = rows.find((r) => r.x - a.x > 2 && r.x - a.x < 7 && r.y - a.y > 1.5 && r.y - a.y < 8 && !r.acc);
    if (host) { host.acc = a.ch; host.xl = a.x; } else rows.push({ x: a.x, y: a.y, w: a.w, ch: '', acc: a.ch });
  }
  const cols = [];
  for (const r of rows.sort((a, b) => a.x - b.x || a.y - b.y)) {
    const c = cols.find((q) => Math.abs(q.x - r.x) < 7 && q.rows.every((o) => Math.abs(o.y - r.y) > 5));
    if (c) c.rows.push(r); else cols.push({ x: r.x, rows: [r] });
  }
  return cols.map((c) => ({ x: c.x + 3.5, text: c.rows.sort((a, b) => a.y - b.y).map((r) => r.acc + r.ch).join('/') })).sort((a, b) => a.x - b.x);
}
function timed(cols, bar, warn, label) {
  const out = [];
  if (!bar.notes.length) return out;
  const mids = bar.notes.map((n) => n.x + n.w / 2), groups = new Map();
  for (const c of cols) {
    let i = 0;
    for (let k = 0; k < mids.length; k++) if (c.x >= mids[k] - 9) i = k;
    if (i + 1 < mids.length && mids[i + 1] - c.x < c.x - mids[i] && mids[i + 1] - c.x < 12) i++;
    groups.set(i, [...(groups.get(i) ?? []), c]);
  }
  for (const [i, list] of groups) {
    const n = bar.notes[i], end = mids[i + 1] ?? bar.x1 - 4, k = list.length, late = list[0].x - mids[i] > Math.max(14, (end - mids[i]) * 0.3);
    const m = k + (late ? 1 : 0), third = n.len / 3;
    let at;
    if (m === 1) at = [0];
    else if (m === 3 && !Number.isInteger(Math.log2(n.len * 16))) at = [0, third, 2 * third];
    else if (m === 2 && !Number.isInteger(Math.log2(n.len * 16))) at = [0, (list.at(-1).x - mids[i]) / (end - mids[i]) > 0.5 ? 2 * third : third];
    else if (m === 3) { const f = (list.at(-2).x - mids[i]) / (list.at(-1).x - mids[i] || 1); at = f > 0.58 ? [0, n.len / 2, n.len * 0.75] : [0, n.len / 4, n.len / 2]; } else at = Array.from({ length: m }, (_, j) => (j * n.len) / m);
    if (m > 4) warn(`${label}: ${m} figures on one note`);
    list.forEach((c, j) => out.push([n.at + at[j + (late ? 1 : 0)], c.text]));
  }
  return out.sort((a, b) => a[0] - b[0]);
}

export function extract(file, book) {
  const doc = execFileSync('mutool', ['trace', file, '3-N'], { maxBuffer: 1e9, stdio: ['ignore', 'pipe', 'ignore'] }).toString();
  const pieces = []; let cur = null;
  for (const m of doc.matchAll(/<page number="(\d+)"[^>]*>([\s\S]*?)<\/page>/g)) {
    const page = readPage(m[2]), title = page.glyphs.filter((g) => /^Electra/.test(g.font)).sort((a, b) => a.y - b.y || a.x - b.x).map((g) => g.ch).join('');
    const no = /No\. ?(\d+)/.exec(title), gj = /Gj ?(\d+)/.exec(title);
    if (no && (!cur || cur.no !== +no[1])) { cur = { book, no: +no[1], gj: gj ? +gj[1] : null, pages: [], systems: [], warnings: [] }; pieces.push(cur); }
    if (!cur) continue;
    cur.pages.push(+m[1]);
    const all = staves(page.lines);
    if (!all.length) cur.warnings.push(`page ${m[1]}: no staff`);
    const numbers = page.glyphs.filter((g) => /Times.*Italic/.test(g.font) && /\d/.test(g.ch));
    for (const s of all) {
      const warn = (t) => cur.warnings.push(`page ${m[1]}, system ${all.indexOf(s) + 1}: ${t}`), state = cur.state ??= {};
      const sys = readSystem(s, page, all, state, warn), printed = numbers.filter((g) => g.x < s.x0 + 25 && g.y < s.top && s.top - g.y < 22).sort((a, b) => a.x - b.x).map((g) => g.ch).join('');
      // Book 2 hides four old notes under white patches and draws the corrected one over them (read from the page by eye): bars 48, 36, 22 and 11
      if (book === 2) for (const [no, x, y, step, alter] of [[3, 443.2, 405.8, 'B', undefined], [4, 508.4, 328.7, 'D', undefined], [5, 709.1, 195.4, 'F', 2], [7, 369.5, 232.9, 'D', 1]]) {
        const n = cur.no === no && sys.notes.find((q) => !q.rest && near(q.x, x, 0.1) && near(q.y, y, 0.1));
        if (n) { n.step = step; n.octave = 3; n.acc = alter; n.tie = false; }
      }
      if (book === 4 && cur.no === 29) { const n = sys.notes.find((q, i) => q.step === 'F' && q.len === 0.25 && sys.notes[i - 1]?.len === 0.125 && sys.notes[i + 1]?.len === 0.25); if (n) n.len = 0.125; } // bar 31: the edition lacks one small beam, compare bar 1
      const bars = toBars(sys, state); bars[0].printed = printed ? +printed : null; bars[0].fifths = state.fifths;
      const cols = columns(sys.fig);
      bars.forEach((b) => { state.metre = sys.metres.filter((q) => q.x < b.x1 && q.x > b.x0 - 25).at(-1)?.m ?? state.metre; b.metre = state.metre; b.page = +m[1]; b.fig = timed(cols.filter((c) => c.x > b.x0 && c.x <= b.x1), b, warn, `bar ${(cur.bars?.length ?? 0) + bars.indexOf(b) + 1}`); });
      (cur.bars ??= []).push(...bars);
    }
  }
  return pieces;
}

/** Plain data: one line per piece. Notes "G2:4" = pitch and length in sixteenths of a quarter times four ("r" rest, "~" tied on), bars by "|". */
function dataFile(pieces) {
  const note = (n) => `${text(n)}:${n.len * 16}${n.tie ? '~' : ''}`;
  const rows = pieces.map((p) => {
    const flat = p.bars.flatMap((b) => b.notes);
    flat.forEach((n, i) => { const m = flat[i + 1]; if (n.tie && (n.rest || !m || m.rest || text(m) !== text(n))) n.tie = false; }); // a slur is no tie
    const figs = p.bars.map((b) => b.fig.map(([at, t]) => `${at * 16}=${t}`).join(' ')).join('|');
    return `  { id: '${p.book}-${p.no}', book: ${p.book}, no: ${p.no}, gj: ${p.gj}, metre: '${p.bars[0].metre}', fifths: ${p.bars[0].fifths},${p.bars.some((b) => b.metre !== p.bars[0].metre) ? ` metres: { ${p.bars.map((b, i) => (i && b.metre !== p.bars[i - 1].metre ? `${i + 1}: '${b.metre}'` : null)).filter(Boolean).join(', ')} },` : ''}\n    notes: '${p.bars.map((b) => b.notes.map(note).join(' ')).join('|')}',\n    figures: '${/[^|]/.test(figs) ? figs : ''}' },`;
  });
  return `// Written by tools/extract-partimenti.mjs; do not edit. Basses and figures of F. Fenaroli, Partimenti ossia basso numerato,\n// after the edition of Robert O. Gjerdingen, "Monuments of Partimenti", partimenti.org (CC0 1.0 according to IMSLP). gj = number in his catalogue.\n// notes: pitch and length in 1/16 of a quarter, "r" rest, "~" tied to the next, "|" bar line. figures: time inside the bar = figures from top to bottom.\nexport const FENAROLI = [\n${rows.join('\n')}\n];\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [dir, ...books] = process.argv.slice(2), out = [];
  for (const b of books.length ? books : ['1', '2', '4']) {
    const file = [`${dir}/fenaroli_book${b}.pdf`, `${dir}/f${b}.pdf`].find(existsSync);
    for (const p of extract(file, +b)) {
      const problems = [...p.warnings];
      (p.bars ?? []).forEach((x, i) => {
        const [n, d] = (x.metre ?? '4/4').split('/').map(Number), full = (n * 4) / d;
        if (Math.abs(x.length - full) > 1e-6) problems.push(`bar ${i + 1} (page ${x.page}): ${x.length} of ${full} quarters: ${x.notes.map((q) => `${text(q)}:${q.len}`).join(' ')}`);
        if (x.printed && x.printed !== i + 1) problems.push(`bar ${i + 1}: printed number ${x.printed}`);
      });
      out.push({ ...p, problems });
    }
  }
  const good = out.filter((p) => !p.problems.length);
  console.log(`${out.length} pieces, ${good.length} without a doubt`);
  for (const p of out.filter((x) => x.problems.length)) console.log(`${p.book}/${p.no} ${p.bars?.length ?? 0} bars ${p.bars?.[0].metre}: ${p.problems.length}\n   ${p.problems.slice(0, 5).join('\n   ')}`);
  if (process.env.DUMP) for (const p of out.filter((x) => `${x.book}/${x.no}` === process.env.DUMP)) p.bars.forEach((b, i) => console.log(i + 1, b.notes.map((q) => `${text(q)}:${q.len}${q.tie ? '~' : ''}`).join(' '), '  |', b.fig.map((f) => f.join('=')).join('  ')));
  if (process.env.RAW) writeFileSync(process.env.RAW, JSON.stringify(out));
  writeFileSync(fileURLToPath(new URL('../src/library/fenaroli.js', import.meta.url)), dataFile(good));
}
