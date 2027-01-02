// Exercise -> MusicXML 4.0 partwise. Contract: SPEC section 13; additional options in SPEC-NOTES-realiser.md.
import { METRES } from '../shared/constants.js';
import { add, sub, cmp, mul, div, frac, toNumber } from '../shared/fraction.js';
import { degreePc, fifths, members, samePitch, signatureAlter, STEPS, dia } from '../shared/pitch.js';
import { CHORALE_BY_ID } from '../shared/chorales.js';
import { CHURCH_MODES, choraleText, motetLabel } from '../shared/motet.js';
import { tuneBelow } from '../shared/staves.js';
import { pedalled } from '../shared/sustain.js';
import { modeDegree } from './degrees.js';
import { phraseSlurs } from './slurs.js';
import { spelled } from './spelling.js';
export { parseMusicXml } from './read.js';

export const DEFAULT_OPTIONS = { realisation: 'full', figures: 'full', degrees: true, blockLabels: true, keyLabels: true,
  degreeStyle: 'number', keySignatures: 'home', raised: 'sign', extensions: false, sharedStems: false, say: (text) => text,
  movingClef: false }; // the lowest line of a motet may lie high: bars above middle C then stand in the treble clef, as in old organ basses
const TYPES = { 32: ['breve', 0], 24: ['whole', 1], 16: ['whole', 0], 12: ['half', 1], 8: ['half', 0], 6: ['quarter', 1], 4: ['quarter', 0], 3: ['eighth', 1], 2: ['eighth', 0], 1.5: ['16th', 1], 1: ['16th', 0], 0.75: ['32nd', 1], 0.5: ['32nd', 0], 0.25: ['64th', 0] };
const ACCIDENTAL = { '-2': 'flat-flat', '-1': 'flat', 0: 'natural', 1: 'sharp', 2: 'double-sharp' };
const PREFIX = { '-2': 'flat-flat', '-1': 'flat', 0: 'natural', 1: 'sharp', 2: 'sharp-sharp' };
const VOICE_NUMBER = { S: 1, A: 2, T: 3, B: 5 };
export const escapeXml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
let DIVISIONS = 4; // 8 for a piece with thirty-second notes, 16 with sixty-fourths; set at the start of toMusicXml
const units = (f) => { const n = f[0] * DIVISIONS / f[1]; if (!Number.isInteger(n)) throw new Error(`duration ${f} does not fit the divisions`); return n; };
const sign = (alter) => (alter > 0 ? '♯'.repeat(alter) : '♭'.repeat(-alter));
const keyText = (k, church) => `${k.tonic.step}${sign(k.tonic.alter)} ${CHURCH_MODES[church]?.label ?? k.mode}`;
const degreeText = (d) => d.replace('#', '♯').replace('b', '♭');
/** Scale degrees in circles cannot be taken for figures: "#7" -> "♯⑦". */
export const circled = (d) => degreeText(d).replace(/[1-7]/, (n) => String.fromCodePoint(0x245f + Number(n)));
const endOf = (x) => add(x.start, x.dur);
const numberOver = (bass, pc) => ((STEPS.indexOf(pc.step) - STEPS.indexOf(bass.step) + 7) % 7) + 1;

/** Roman numeral with the quality of the triad, e.g. ii, V, vii°. */
export function romanOf(h) {
  const bass = degreePc(h.key, h.bass), pcs = [bass, ...h.tones.map((d) => degreePc(h.key, d))];
  const N = new Set(pcs.map((p) => numberOver(bass, p)));
  const up = N.has(6) ? (N.has(4) && N.has(2) ? 1 : N.has(4) ? 3 : 5) : N.has(4) && N.has(2) && !N.has(3) ? 1 : 0;
  const root = STEPS[(STEPS.indexOf(bass.step) + up) % 7];
  const find = (n) => pcs.find((p) => p.step === STEPS[(STEPS.indexOf(root) + n - 1) % 7]);
  const semi = (p) => ({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[p.step] + p.alter + 24);
  const rootPc = find(1) ?? { step: root, alter: signatureAlter(fifths(h.key), root) };
  const gap = (n) => (find(n) ? (semi(find(n)) - semi(rootPc)) % 12 : null);
  const place = ((STEPS.indexOf(root) - STEPS.indexOf(h.key.tonic.step) + 7) % 7);
  const plain = degreePc(h.key, String(place + 1)).alter, name = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'][place];
  const third = (gap(3) + 12) % 12, fifth = gap(5) === null ? 7 : (gap(5) + 12) % 12;
  // a leading note of minor stands on its usual place and needs no sign
  const shift = rootPc.alter - plain - (h.key.mode === 'minor' && place === 6 && rootPc.alter > plain ? 1 : 0);
  return sign(shift) + (find(3) && third === 3 ? name.toLowerCase() : name) + (fifth === 6 ? '°' : fifth === 8 ? '+' : '');
}

/** Figures of a harmony as shown under a given signature: [{number, accidental, raised, runs}] */
function shownFigures(h, next, sig, homeSig, options) {
  const bass = degreePc(h.key, h.bass), tones = new Map(h.tones.map((d) => { const pc = degreePc(h.key, d); return [numberOver(bass, pc), pc]; }));
  const toneOf = (f) => tones.get(f.number === null ? 3 : f.number === 9 ? 2 : f.number === 8 ? 1 : f.number);
  let list = h.figures.map((f) => ({ ...f }));
  if (sig !== homeSig) { // the signature has changed: accidentals are written against the new one
    list = list.map((f) => { const pc = toneOf(f); if (!pc) return f; const a = pc.alter !== signatureAlter(sig, pc.step) ? pc.alter : null; return { number: f.number, accidental: a }; })
      .filter((f) => f.number !== null || f.accidental !== null).map((f) => (f.number === 3 && f.accidental !== null ? { number: null, accidental: f.accidental } : f));
    if (!h.held) for (const [n, pc] of tones) if (n !== 1 && pc.alter !== signatureAlter(sig, pc.step) && !list.some((f) => toneOf(f) === pc)) list.push({ number: n === 3 ? null : n, accidental: pc.alter });
    list.sort((a, b) => (b.number ?? 3) - (a.number ?? 3));
  }
  if (options.figures === 'sparse' && !next?.held) { // a figure that moves over a held bass keeps its beginning
    const has = (n) => list.some((f) => f.number === n), six = has(6) && !has(5) && !has(4) && !has(3);
    const altered = list.some((f) => f.accidental !== null);
    const dissonant = has(7) || has(9) || has(4) || has(2) || (has(6) && has(5)) || has(8);
    if (!altered && !dissonant && (!h.held || six)) list = h.held ? list : [];
  }
  return list.map((f) => {
    const pc = toneOf(f);
    const nextTones = next?.held ? next.tones.map((d) => degreePc(next.key, d)) : [];
    return { ...f, raised: Boolean(pc && f.accidental !== null && f.accidental > signatureAlter(sig, pc.step)), runs: Boolean(pc && nextTones.some((p) => p.step === pc.step && p.alter === pc.alter)) };
  });
}

/** Marks of expression as MusicXML, in the order they are written: a hairpin ends before the next mark begins. */
function expressionMarks({ dynamics, hairpins, words }) {
  return [...hairpins.flatMap((h) => [{ at: h.from, rank: 3, xml: `<wedge type="${h.kind === 'cresc' ? 'crescendo' : 'diminuendo'}" number="1"/>` }, { at: h.to, rank: 0, end: true, xml: '<wedge type="stop" number="1"/>' }]),
    ...dynamics.map((d) => ({ at: d.at, rank: 1, xml: `<dynamics><${d.mark}/></dynamics>` })),
    ...words.map((w) => ({ at: w.at, rank: 2, xml: `<words font-style="italic" xml:lang="it">${escapeXml(w.text)}</words>` }))].sort((a, b) => cmp(a.at, b.at) || a.rank - b.rank);
}

/** @param {import('../shared/types').Exercise} exercise @param {Partial<import('../shared/types').XmlOptions>} [options] @returns {string} */
export function toMusicXml(exercise, options = {}) {
  const o = { ...DEFAULT_OPTIONS, ...options }, ex = spelled(exercise), M = METRES[ex.metre], homeSig = ex.fifths, church = ex.churchMode?.name; // in a church mode the key is only the third over the final
  DIVISIONS = [...Object.values(ex.notes), ex.harmonies].reduce((most, l) => l.reduce((m, x) => Math.max(m, x.dur[1], x.start[1]), most), 4);
  const upper = o.realisation === 'none' ? [] : ex.voices.map((v) => v.id).filter((v) => v !== 'B' && (o.realisation === 'full' || v === 'S'));
  const two = upper.length > 0, out = [], low = new Set(['B', ...ex.voices.filter((v) => v.staff === 2 && upper.includes(v.id)).map((v) => v.id)]), staffOf = (v, n) => (low.has(v) || (v === 'S' && tuneBelow(ex, n.start)) ? 2 : 1);
  const line = (depth, text) => out.push('  '.repeat(depth) + text);
  const barStart = (b) => mul(M.bar, frac(b));

  // signature of every bar
  const signature = Array.from({ length: ex.bars }, (_, b) => {
    if (o.keySignatures !== 'local' || church) return homeSig;
    const span = ex.keys.find((k) => cmp(k.start, barStart(b)) <= 0 && cmp(k.end, barStart(b + 1)) >= 0) ?? ex.keys.find((k) => cmp(k.start, barStart(b)) <= 0 && cmp(k.end, barStart(b)) > 0);
    return fifths(span.key);
  });
  const barOf = (t) => Math.floor(toNumber(div(t, M.bar)));

  // accidentals, bar by bar over all voices of a staff in order of time
  const accidental = new Map(), anew = new Set(Object.values(ex.notes).flatMap((l) => l.filter((n, i) => n.tieStop && n.pitch && l[i - 1]?.pitch && n.pitch.step !== l[i - 1].pitch.step).map((n) => n.id))); // held over into the other spelling
  for (const [staff, number] of [[upper.filter((v) => !low.has(v)), 1], [[...upper.filter((v) => low.has(v) || (v === 'S' && ex.figuration?.below)), 'B'], 2]]) {
    let before = new Map();
    for (let b = 0; b < ex.bars; b++) {
      const state = new Map(), from = barStart(b), to = barStart(b + 1);
      const list = staff.flatMap((v, k) => ex.notes[v].filter((n) => n.pitch && cmp(n.start, from) >= 0 && cmp(n.start, to) < 0 && staffOf(v, n) === number).flatMap(members).map((n) => ({ n, k })));
      list.sort((x, y) => cmp(x.n.start, y.n.start) || x.k - y.k);
      const last = new Map();
      for (const { n } of list) {
        const id = dia(n.pitch), sig = signatureAlter(signature[b], n.pitch.step);
        last.set(id, n.pitch.alter);
        if (n.tieStop && !anew.has(n.id)) continue;
        const now = state.get(id) ?? sig;
        if (n.pitch.alter !== now) accidental.set(n.id, { kind: ACCIDENTAL[n.pitch.alter], cautionary: false });
        else if (!state.has(id) && before.has(id) && before.get(id) !== n.pitch.alter) accidental.set(n.id, { kind: ACCIDENTAL[n.pitch.alter], cautionary: true });
        state.set(id, n.pitch.alter);
      }
      before = last;
    }
  }

  // beams: notes shorter than a quarter inside one beat
  const beams = new Map(), beamed = toNumber(METRES[M.as ?? ex.metre].beat);
  for (const v of [...upper, 'B']) {
    const groups = new Map();
    let open = null;
    for (const n of ex.notes[v]) {
      const beat = toNumber(n.start) / beamed, b = Math.floor(beat + 1e-9);
      if (!n.pitch || toNumber(n.dur) >= 1) { open = null; continue; }
      if (!open || open.beat !== b) { open = { beat: b, list: [] }; groups.set(n.id, open); }
      open.list.push(n);
    }
    for (const { list } of groups.values()) {
      if (list.length < 2) continue;
      const short = list.map((n) => toNumber(n.dur) < 0.5), shorter = list.map((n) => toNumber(n.dur) < 0.25), shortest = list.map((n) => toNumber(n.dur) < 0.125);
      list.forEach((n, i) => {
        const marks = [i === 0 ? 'begin' : i === list.length - 1 ? 'end' : 'continue'];
        if (short[i]) marks.push(short[i - 1] ? (short[i + 1] ? 'continue' : 'end') : short[i + 1] ? 'begin' : i === 0 ? 'forward hook' : 'backward hook');
        if (shorter[i]) marks.push(shorter[i - 1] ? (shorter[i + 1] ? 'continue' : 'end') : shorter[i + 1] ? 'begin' : i === 0 ? 'forward hook' : 'backward hook');
        if (shortest[i]) marks.push(shortest[i - 1] ? (shortest[i + 1] ? 'continue' : 'end') : shortest[i + 1] ? 'begin' : i === 0 ? 'forward hook' : 'backward hook');
        beams.set(n.id, marks);
      });
    }
  }

  const words = (text, placement, staff, offset, extra = '') => {
    line(3, `<direction placement="${placement}">`);
    line(4, `<direction-type><words${extra}>${escapeXml(text)}</words></direction-type>`);
    if (offset) line(4, `<offset>${offset}</offset>`);
    if (two) line(4, `<staff>${staff}</staff>`);
    line(3, '</direction>');
  };
  const labels = o.blockLabels ? ex.blocks.filter((b) => b.drilled || b.label === 'Subject in the bass' || ex.motet).map((b) => ({ at: b.start, text: o.say(motetLabel(ex, b.label)) })) : [];
  const keyMarks = o.keyLabels ? ex.keys.filter((k, i) => !k.passing && !(i > 1 && ex.keys[i - 1].passing && keyText(ex.keys.slice(0, i).findLast((x) => !x.passing).key) === keyText(k.key))).map((k) => ({ at: k.start, text: o.say(keyText(k.key, church)) })) : [];
  const marks = two && ex.expression ? expressionMarks(ex.expression) : [], stress = new Map(two && ex.expression ? ex.expression.accents.map((a) => [a.at.join('/'), a.kind]) : []);
  const slurs = new Map(); // of the tune, by note
  if (upper.includes('S')) for (const { from, to } of phraseSlurs(ex)) { slurs.set(from, [...(slurs.get(from) ?? []), 'start']); slurs.set(to, [...(slurs.get(to) ?? []), 'stop']); }
  // One pedal per harmony, only for textures that rely on it.
  const pedal = two ? pedalled(ex).flatMap((run) => [...run.map((h, i) => ({ at: h.start, type: i ? 'change' : 'start' })), { at: run.at(-1).end, type: 'stop', end: true }]) : [];
  const writePedal = (n) => {
    for (const p of pedal) {
      if (cmp(p.at, n.start) < (p.end ? 1 : 0) || cmp(p.at, endOf(n)) > (p.end ? 0 : -1)) continue;
      const offset = units(sub(p.at, n.start));
      line(3, `<direction placement="below"><direction-type><pedal type="${p.type}" line="yes" sign="no"/></direction-type>${offset ? `<offset>${offset}</offset>` : ''}<staff>2</staff></direction>`);
    }
  };
  const writeMarks = (n) => { // between the staves; above them the page has its labels
    for (const m of marks) {
      if (cmp(m.at, n.start) < (m.end ? 1 : 0) || cmp(m.at, endOf(n)) > (m.end ? 0 : -1)) continue;
      line(3, `<direction placement="below">`);
      line(4, `<direction-type>${m.xml}</direction-type>`);
      const offset = units(sub(m.at, n.start));
      if (offset) line(4, `<offset>${offset}</offset>`);
      line(4, '<staff>1</staff>');
      line(3, '</direction>');
    }
  };
  const within = (list, n) => list.filter((x) => cmp(x.at, n.start) >= 0 && cmp(x.at, endOf(n)) < 0);

  const writeFigures = (n, sig) => {
    if (o.figures === 'none') return;
    let at = n.start; // position reached by the elements written so far
    ex.harmonies.forEach((h, i) => {
      if (cmp(h.start, n.start) < 0 || cmp(h.start, endOf(n)) >= 0) return;
      const figs = shownFigures(h, ex.harmonies[i + 1], sig, homeSig, o);
      if (!figs.length) return;
      if (cmp(h.start, at) > 0) line(3, `<forward><duration>${units(sub(h.start, at))}</duration></forward>`);
      line(3, '<figured-bass>');
      for (const f of figs) {
        const slash = o.raised === 'slash' && f.raised && f.number !== null;
        line(4, `<figure>${f.accidental !== null && !slash ? `<prefix>${PREFIX[f.accidental]}</prefix>` : ''}${f.number !== null ? `<figure-number>${f.number}</figure-number>` : ''}${slash ? '<suffix>slash</suffix>' : ''}${o.extensions && f.runs ? '<extend type="start"/>' : ''}</figure>`);
      }
      line(4, `<duration>${units(h.dur)}</duration>`);
      line(3, '</figured-bass>');
      if (cmp(h.start, at) > 0) { line(3, `<backup><duration>${units(sub(h.start, at))}</duration></backup>`); } else at = add(h.start, h.dur);
    });
  };

  const degreeOf = (n) => {
    const i = ex.harmonies.findIndex((h) => cmp(h.start, n.start) === 0), h = ex.harmonies[i];
    if (!o.degrees || !h || h.held) return null;
    if (ex.motet && !ex.lowest?.some((l) => l.pitch && samePitch(l.pitch, n.pitch) && cmp(l.start, n.start) <= 0 && cmp(endOf(l), n.start) > 0)) return null; // another voice is the lowest here
    if (o.degreeStyle === 'roman') return romanOf(h);
    // in a given piece there is no room for "7=3": the page says it in words
    const span = !ex.outline && ex.keys.find((k) => k.pivot?.harmony === h.id), show = o.degreeStyle === 'circled' ? circled : degreeText;
    return span ? `${show(span.pivot.oldDegree)}=${show(span.pivot.newDegree)}` : show(modeDegree(church, h.bass));
  };

  // On request the tenor shares the stem of the alto wherever both move together through a whole bar.
  const sharing = (b) => {
    if (!o.sharedStems || ex.motet || !upper.includes('T') || low.has('T')) return false;
    const [a, t] = ['A', 'T'].map((v) => ex.notes[v].filter((n) => barOf(n.start) === b));
    return a.length === t.length && a.every((n, i) => n.pitch && t[i].pitch && cmp(n.start, t[i].start) === 0 && cmp(n.dur, t[i].dur) === 0);
  };
  /** Does the bass itself strike the lowest note at this moment? */
  const lowestB = (n) => ex.notes.B.some((b) => b.pitch && cmp(b.start, n.start) === 0 && degreeOf(b));
  const clefOf = (b) => {
    const own = o.movingClef ? ex.notes.B.filter((n) => n.pitch && barOf(n.start) === b) : [];
    return own.length && own.every((n) => dia(n.pitch) >= 28) ? ['G', 2] : ['F', 4];
  };
  const clefs = Array.from({ length: ex.bars }, (_, b) => clefOf(b)), clef = (b, n) => `<clef${n ? ` number="${n}"` : ''}><sign>${clefs[b][0]}</sign><line>${clefs[b][1]}</line></clef>`;
  const writeNote = (n, v, chord = false, more = false) => {
    const d = units(n.dur), [type, dots] = TYPES[(d * 4) / DIVISIONS] ?? [], full = !n.pitch && cmp(n.dur, M.bar) === 0;
    const hidden = !n.pitch && v !== 'S' && v !== 'B' && !ex.motet ? ' print-object="no"' : ''; // a resting inner voice needs no sign, but in a motet its entry must be seen
    line(3, `<note id="${escapeXml(n.id)}"${hidden}>`);
    if (chord) line(4, '<chord/>');
    if (n.pitch) line(4, `<pitch><step>${n.pitch.step}</step><alter>${n.pitch.alter}</alter><octave>${n.pitch.octave}</octave></pitch>`);
    else line(4, full ? '<rest measure="yes"/>' : '<rest/>');
    line(4, `<duration>${d}</duration>`);
    if (n.tieStop) line(4, '<tie type="stop"/>');
    if (n.tieStart) line(4, '<tie type="start"/>');
    line(4, `<voice>${two ? VOICE_NUMBER[chord && !more ? 'A' : v] : 1}</voice>`);
    if (!full) { line(4, `<type>${type}</type>`); if (dots) line(4, '<dot/>'); }
    const acc = accidental.get(n.id);
    if (acc) line(4, `<accidental${acc.cautionary ? ' cautionary="yes"' : ''}>${acc.kind}</accidental>`);
    if (n.pitch && two && (low.size > 1 || tuneBelow(ex, n.start)) && staffOf(v, n) === 2) line(4, `<stem>${v === 'B' ? 'down' : 'up'}</stem>`);
    else if (n.pitch && v !== 'B' && upper.length > 1 && !tuneBelow(ex, n.start)) line(4, `<stem>${v === 'S' ? 'up' : 'down'}</stem>`);
    if (two) line(4, `<staff>${staffOf(v, n)}</staff>`);
    if (!chord) (beams.get(n.id) ?? []).forEach((m, i) => line(4, `<beam number="${i + 1}">${m}</beam>`));
    const stressed = v === 'S' && !more && !chord && n.pitch && !n.tieStop && stress.get(n.start.join('/'));
    const slur = !chord && !more && slurs.get(n.id);
    if (n.tieStop || n.tieStart || slur || stressed) line(4, `<notations>${n.tieStop ? '<tied type="stop"/>' : ''}${n.tieStart ? '<tied type="start"/>' : ''}${(slur || []).map((type) => `<slur number="1" type="${type}"${type === 'start' ? ' placement="above"' : ''}/>`).join('')}${stressed ? `<articulations><${stressed}/></articulations>` : ''}</notations>`);
    const degree = (v === 'B' || (ex.motet && low.has(v) && !lowestB(n))) && n.pitch && !more ? degreeOf(n) : null;
    if (degree) line(4, `<lyric number="1"><syllabic>single</syllabic><text>${escapeXml(degree)}</text></lyric>`);
    line(3, '</note>');
    if (n.with && !more) for (const x of members(n).slice(1)) writeNote(x, v, true, true);
  };

  line(0, '<?xml version="1.0" encoding="UTF-8" standalone="no"?>');
  line(0, '<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">');
  line(0, '<score-partwise version="4.0">');
  line(1, `<work><work-title>${escapeXml(o.say(ex.title))}</work-title></work>`);
  const chorale = choraleText(ex); if (chorale) line(1, `<movement-title>${escapeXml(o.say(chorale))}</movement-title>`);
  line(1, `<identification><encoding><software>partimento-trainer</software></encoding>${chorale ? `<source>${escapeXml(o.say(`Melody: J. Zahn, Die Melodien der deutschen evangelischen Kirchenlieder, no. ${CHORALE_BY_ID[ex.motet.tune.chorale].zahn}`))}</source>` : ''}</identification>`);
  line(1, '<part-list><score-part id="P1"><part-name print-object="no">Partimento</part-name></score-part></part-list>');
  line(1, '<part id="P1">');
  for (let b = 0; b < ex.bars; b++) {
    const from = barStart(b), to = barStart(b + 1), first = b === 0;
    line(2, `<measure number="${b + 1}">`);
    if (first || signature[b] !== signature[b - 1]) {
      const mode = ex.keys.find((k) => cmp(k.start, from) <= 0 && cmp(k.end, from) > 0)?.key.mode ?? ex.key.mode;
      line(3, '<attributes>');
      if (first) line(4, `<divisions>${DIVISIONS}</divisions>`);
      line(4, `<key><fifths>${signature[b]}</fifths><mode>${church ?? (o.keySignatures === 'local' ? mode : ex.key.mode)}</mode></key>`);
      if (first) {
        line(4, `<time${ex.metre === '2/2' ? ' symbol="cut"' : ''}><beats>${M.beats}</beats><beat-type>${M.beatType}</beat-type></time>`);
        if (two) { line(4, '<staves>2</staves>'); line(4, '<clef number="1"><sign>G</sign><line>2</line></clef>'); line(4, clef(0, 2)); }
        else line(4, o.treble ? '<clef><sign>G</sign><line>2</line></clef>' : clef(0));
      }
      line(3, '</attributes>');
    }
    if (!first && clefs[b][0] !== clefs[b - 1][0]) line(3, `<attributes>${clef(b, two ? 2 : 0)}</attributes>`);
    if (first) {
      const [unit, dot] = TYPES[(units(ex.tempo.beat) * 4) / DIVISIONS];
      line(3, '<direction placement="above">');
      if (ex.tempo.words) line(4, `<direction-type><words font-weight="bold">${escapeXml(ex.tempo.words)} </words></direction-type>`);
      line(4, `<direction-type><metronome><beat-unit>${unit}</beat-unit>${dot ? '<beat-unit-dot/>' : ''}<per-minute>${ex.tempo.bpm}</per-minute></metronome></direction-type>`);
      if (two) line(4, '<staff>1</staff>');
      line(4, `<sound tempo="${toNumber(mul(ex.tempo.beat, frac(ex.tempo.bpm)))}"/>`);
      line(3, '</direction>');
    }
    const inBar = (v) => ex.notes[v].filter((n) => cmp(n.start, from) >= 0 && cmp(n.start, to) < 0);
    const shared = sharing(b), tenor = shared ? inBar('T') : [];
    upper.forEach((v, k) => {
      if (shared && v === 'T') return;
      if (k) line(3, `<backup><duration>${units(M.bar)}</duration></backup>`);
      for (const [i, n] of inBar(v).entries()) {
        if (v === 'S') for (const l of within(labels, n)) words(l.text, 'above', 1, units(sub(l.at, n.start)), ' font-weight="bold"');
        if (v === 'S' && marks.length) writeMarks(n);
        writeNote(n, v);
        if (shared && v === 'A') writeNote(tenor[i], 'T', true);
      }
    });
    if (two) line(3, `<backup><duration>${units(M.bar)}</duration></backup>`);
    for (const n of inBar('B')) {
      if (!two) for (const l of within(labels, n)) words(l.text, 'above', 1, units(sub(l.at, n.start)), ' font-weight="bold"');
      for (const l of within(keyMarks, n)) words(l.text, 'below', 2, units(sub(l.at, n.start)), ' font-style="italic"');
      if (pedal.length) writePedal(n);
      writeFigures(n, signature[b]);
      writeNote(n, 'B');
    }
    if (b === ex.bars - 1) line(3, '<barline location="right"><bar-style>light-heavy</bar-style></barline>');
    line(2, '</measure>');
  }
  line(1, '</part>');
  line(0, '</score-partwise>');
  return `${out.join('\n')}\n`;
}
