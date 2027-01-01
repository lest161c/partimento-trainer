// Tonal plan and sequence of blocks (SPEC sections 5, 6, 9). Random walks that can always be completed to the exact
// length, scored; the best plans are returned in order.
import { METRES, RANGES, STYLES, formFor } from '../shared/constants.js';
import { BLOCK_BY_ID } from '../shared/catalogue.js';
import { LANGUAGES, languageOf } from '../shared/languages.js';
import { midi } from '../shared/pitch.js';
import { parseTonic, frameBarsOf } from '../shared/settings.js';
import { MEANS_BY_ID, relationWeight } from '../shared/modulations.js';
import { byTheBar, closeWeight, isLight, isShortLead, isWide } from './breadth.js';
import { rng as makeRng } from '../shared/random.js';
import { movesFor, relatedKey, linksBetween, linkTable, linkMoves, join, FOLLOW, PERFECT } from './library.js';

export const noSolution = (msg) => Object.assign(new Error(msg), { code: 'NO_SOLUTION' });
const homeRelation = (mode) => (mode === 'major' ? 'I' : 'i');
const LEVEL1_LINKS = /\/(up_tone|seventh|step_up|down_tone)$/;
const BEFORE_RETURN = 0.75; // the last quarter belongs to the home key
const SCALES = ['ro_up', 'ro_down'], WHOLE = /^(full|broad)$/;
const UNFIT_OPENING = ['cad_evaded', 'cad_deceptive', 'seq_chromatic']; // they disappoint an expectation that does not exist yet
const MOVING = ['galant', 'siciliana', 'toccata'];
// Blocks whose bass repeats the head of the subject of an imitation
const RECALL = { scale_up: ['ro_up/lower', 'ro_up/full'], scale_down: ['ro_down/upper'] };
const CONFIRM_WITHIN = 6; // frame bars from the pivot to the goal of the cadence

/** Number of foreign keys wanted. */
function keyCount(s, form, needsForeign) {
  if (!s.modulation.enabled) return 0;
  const [lo, hi] = form.foreignKeys;
  if (s.modulation.count !== 'auto') return s.modulation.count;
  const n = s.difficulty <= 2 ? lo : s.difficulty <= 4 ? Math.floor((lo + hi) / 2) : hi;
  return Math.min(s.modulation.targets.length, Math.max(n, needsForeign ? 1 : 0));
}
/** Random sequence of relations, home at both ends, with a link for every change. */
function keySequence(s, home, count, needs, rng, passable) { // needs: per block that home cannot offer, the relations that can
  const h = homeRelation(home.mode);
  const chosen = [];
  let pool = [...s.modulation.targets];
  for (let i = 0; i < count; i++) {
    if (!pool.length) pool = s.modulation.targets.filter((t) => t !== chosen.at(-1) || s.modulation.targets.length === 1);
    const missing = needs.filter((set) => !chosen.some((t) => set.includes(t)));
    const need = missing.length >= count - i ? pool.filter((t) => missing[0].includes(t)) : [];
    const t = rng.weighted((need.length ? need : pool).map((x) => ({ x, weight: relationWeight(x) }))).x;
    chosen.push(t);
    pool = pool.filter((x) => x !== t);
  }
  // heavier first and the subdominant side late, with some freedom
  const rank = (t) => -relationWeight(t) + (['IV', 'ii', 'iv', 'VI'].includes(t) ? 1.5 : 0);
  if (new Set(chosen).size === chosen.length) {
    const r = new Map(chosen.map((t) => [t, rank(t) + rng.next() * 1.6]));
    chosen.sort((a, b) => r.get(a) - r.get(b));
  }
  const out = [h];
  for (const t of chosen) {
    if (out.at(-1) === t || (out.at(-1) !== h && !passable(relatedKey(home, out.at(-1)), relatedKey(home, t)))) out.push(h);
    out.push(t);
  }
  return [...out, h];
}

/** The falling scale of the Cudworth cadence needs its octave inside the range of the top voice (impossible on B flat
 *  and B), and in three parts the alto needs room for the third under the last note, except in the very last chord. In minor no
 *  three-part middle form was found in any key: the alto cannot go from the raised 7 to the third. */
export function singable(m, key, voices, final = false) {
  if (!m.melody) return true;
  if (voices === 3 && !final && key.mode === 'minor') return false;
  const low = midi({ ...key.tonic, octave: 4 }), room = voices === 3 && !final ? 8 : 0;
  return [low - 12, low, low + 12].some((t) => t + 12 <= RANGES.S[1] && t >= RANGES.S[0] && t - room >= RANGES.A[0]);
}

/** The leading note must sound in the first two frame bars and the tonic on beat one. */
function opensKey(m, voices) {
  if (m.solo) return m.solo[0][0] === '1';
  if (m.start !== 'T') return false;
  const ln = m.mode === 'major' ? '7' : '#7';
  let at = 0;
  return m.events.some((e, i) => { const ok = at < 2 * m.spb && (e.bass === ln || e.tones.some((t) => t.degree === ln && (voices > 2 || t.guide))); at += m.slots[i]; return ok; });
}

/** Broad layouts are for closes. Where one chord fills a bar, only wide patterns stay, and chosen blocks that have no wide one. */
function layouts(list, quick, chosen) {
  if (!quick) return list.filter((m) => !m.layout || m.layout === 'waiting' || (m.layout !== 'full' && (m.cadence || m.block.startsWith('cad_'))));
  const calm = (m) => isWide(m) || isLight(m) || isShortLead(m), wide = new Set(list.filter(calm).map((m) => m.block)), kept = new Set(chosen.map((b) => b.id).filter((id) => !wide.has(id)));
  return list.filter((m) => calm(m) || (kept.has(m.block) && !m.layout));
}

/** `loosen` 0: all rules of form hold. 1: a related key may be shorter and without a block of its own. 2: they are only wishes. */
export function context(settings, relax, loosen = 0, quick = !relax && byTheBar(settings)) {
  const metre = METRES[settings.metre], frame = metre.frame, F = frameBarsOf(settings), form = formFor(F);
  const home = { tonic: parseTonic(settings.key.tonic), mode: settings.key.mode };
  const style = STYLES[settings.style], level = settings.difficulty;
  const L = languageOf(settings), romantic = settings.language === 'romantic', stock = {}, moves = (mode) => (stock[mode] ??= layouts(movesFor(mode, frame, settings.language ?? 'baroque').filter((m) => (settings.idea || m.layout !== 'waiting') && m.minVoices <= settings.texture.voices), quick, settings.blocks));
  let selected = settings.blocks.filter((b) => BLOCK_BY_ID[b.id].kind === 'pattern');
  const dropped = [];
  for (let n = 1; n <= Math.min(relax, 3); n++) dropped.push(`relaxed:${n}`);
  if (loosen) dropped.push(`relaxed:form${loosen}`);
  const drop = (b) => { selected = selected.filter((x) => x !== b); dropped.push(b.id); };
  const foreignOff = relax >= 3 || !settings.modulation.enabled;
  // at home a cadence may also be the last one of the piece, where it has more room
  const mayClose = (id) => PERFECT.includes(id) && (settings.closing === 'auto' || settings.closing === id);
  const possible = (id, key) => moves(key.mode).some((m) => m.block === id && singable(m, key, settings.texture.voices, key === home && mayClose(id)));
  if (foreignOff) for (const b of selected.filter((x) => !possible(x.id, home))) drop(b);
  const patterns = selected.length;
  for (let n = 4; n <= relax && selected.length > 1 && n < 3 + patterns; n++) {
    if (n === 4) dropped.push('relaxed:4');
    drop([...selected].sort((a, b) => a.weight - b.weight || BLOCK_BY_ID[b.id].minFrameBars - BLOCK_BY_ID[a.id].minFrameBars)[0]);
  }
  // last resort: each block alone, with any suitable opening and link regardless of difficulty
  const lastResort = relax >= 3 + Math.max(1, patterns);
  if (lastResort) {
    const single = settings.blocks.filter((b) => BLOCK_BY_ID[b.id].kind === 'pattern' && possible(b.id, home));
    if (relax - 3 - Math.max(1, patterns) >= single.length) return null;
    selected = [single[relax - 3 - Math.max(1, patterns)]];
    dropped.length = 0;
    dropped.push('relaxed:1', 'relaxed:2', 'relaxed:3', 'relaxed:4', ...settings.blocks.filter((b) => BLOCK_BY_ID[b.id].kind === 'pattern' && b !== selected[0]).map((b) => b.id));
  }
  const needs = selected.filter((b) => !possible(b.id, home)).map((b) => settings.modulation.targets.filter((t) => possible(b.id, relatedKey(home, t))));
  if (!selected.length) return null;
  const weightOf = Object.fromEntries(selected.map((b) => [b.id, b.weight]));
  const broadShare = settings.pace === 'broad' ? 0.9 : settings.pace === 'flowing' ? 0.05 : style.broad;
  const only = (settings.closing !== 'auto') && settings.closing;
  const ownCadences = selected.filter((b) => PERFECT.includes(b.id)).map((b) => b.id);

  const basic = (m) => { // general taste, independent of the position in the piece
    let w = m.broad ? 0.3 + 1.7 * broadShare : 1.4 - broadShare;
    if (level === 1) w *= m.dissonant ? 0.2 : 1; else if (level >= 3) w *= m.dissonant ? 1.8 : m.plain ? 0.7 : 1;
    if (m.alt !== null) w *= 0.8;
    if (m.layout && !quick) w *= 0.5;
    if (quick && !isWide(m)) w *= 0.3;
    if (m.average >= 3.5 && MOVING.includes(settings.style)) w *= 0.2; // whole bars without motion
    return w;
  };
  const pools = {};
  for (const mode of ['major', 'minor']) {
    pools[mode] = [];
    for (const m of moves(mode)) {
      const sel = weightOf[m.block];
      if (m.block === 'imitation' || (settings.texture.voices === 3 && m.id === 'sch_ponte/arpeggio')) continue; // the alto cannot keep the leading note under this top voice
      if (!sel && ((m.difficulty > level && !lastResort) || ['sch_quiescenza', 'sch_ponte', 'ped_dominant', 'ped_tonic'].includes(m.block) && !style.prefer[m.block])) continue;
      const w = basic(m) * (sel ? 2.5 + 1.5 * sel : (0.35 + 0.35 * (style.prefer[m.block] ?? 0)) * (m.bars <= 2 ? 1 : 0.45));
      pools[mode].push({ m, w, sel: Boolean(sel) });
    }
  }
  const all = moves(home.mode).filter((m) => singable(m, home, settings.texture.voices, true));
  const openers = (ids, w) => all.filter((m) => ids.includes(m.block) && singable(m, home, settings.texture.voices) && (L.openingLeadingNote ? opensKey(m, settings.texture.voices) : m.start === 'T' || BLOCK_BY_ID[m.block].offTonic)).map((m) => ({ m, w: w * basic(m), sel: Boolean(weightOf[m.block]) }));
  let opening;
  if (weightOf.imitation) opening = openers(['imitation'], 1);
  else {
    const mine = selected.map((b) => b.id);
    // A chosen block opens the piece only if it is made for that. Otherwise the style speaks first and the chosen block follows.
    const schema = mine.filter((id) => BLOCK_BY_ID[id].use === 'opening'), own = mine.filter((id) => style.opening.includes(id) && !schema.includes(id));
    const plain = mine.filter((id) => ['ro_up', 'ro_down', 'cad_simple'].includes(id) && !own.includes(id));
    const usual = style.opening.filter((id) => !weightOf[id] && (id === 'imitation' ? level >= 3 && F >= 12 : BLOCK_BY_ID[id].difficulty <= Math.max(2, level)));
    opening = [...openers(schema, 6), ...openers(own, 3), ...openers(plain, 0.4), ...openers(usual, schema.length ? 0.3 : 2)];
    if (F <= 8 || loosen > 1) opening.push(...openers(mine.filter((id) => ![...schema, ...own, ...plain, ...UNFIT_OPENING].includes(id)), 1.5));
    if (!opening.length || loosen > 1) opening.push(...openers(L === LANGUAGES.baroque ? ['sch_do_re_mi', 'ro_up', 'cad_simple'] : style.opening, 0.5));
  }
  if (lastResort) opening.push(...openers([...new Set(all.map((m) => m.block))].filter((id) => id !== 'imitation'), 0.1));
  const wantTop = { 1: '1', 2: '3', 3: '5' }[settings.texture.position];
  if (wantTop) opening = opening.map((o) => ({ ...o, w: o.m.fixed && o.m.firstGuide !== wantTop ? o.w * 0.15 : o.w }));
  let closeIds = only ? [only] : ownCadences.length && loosen < 2 ? ownCadences : [...new Set([...ownCadences, ...style.closing, ...(L === LANGUAGES.baroque ? ['cad_simple', 'cad_compound'] : [])])];
  if (!only && !ownCadences.length && level === 1) closeIds = closeIds.filter((id) => BLOCK_BY_ID[id].difficulty <= 2);
  const closing = all.filter((m) => closeIds.includes(m.block) && m.start !== 'S6')
    .map((m) => ({ m, w: basic(m) * (weightOf[m.block] ? 5 : only || style.closing.includes(m.block) ? 1 : 0.1), sel: Boolean(weightOf[m.block]) }));
  if (!closing.length && L !== LANGUAGES.baroque) closing.push(...all.filter((m) => L.closings.includes(m.block) && m.start !== 'S6').map((m) => ({ m, w: basic(m), sel: Boolean(weightOf[m.block]) })));
  if (!closing.length) closing.push(...all.filter((m) => m.block === 'cad_compound' && m.start !== 'S6').map((m) => ({ m, w: basic(m), sel: Boolean(weightOf[m.block]) })));
  if (romantic) for (const o of closing) o.w *= closeWeight(o.m, true, quick);
  // Several blocks could open the piece: the seed names one, so that each has its turn.
  const starts = romantic ? [...new Set(opening.map((o) => o.m.block))].filter((id) => weightOf[id] && (BLOCK_BY_ID[id].use === 'opening' || style.opening.includes(id))) : [];
  const opener = starts.length > 1 ? makeRng(settings.seed, 'opener').pick(starts) : null;
  if (opener) opening = opening.map((o) => ({ ...o, w: o.m.block === opener ? 6 * o.w : o.w }));
  const coda = all.filter((m) => BLOCK_BY_ID[m.block].coda && weightOf[m.block] && m.lastSlots === m.spb && (settings.texture.voices > 2 || m.block === 'ped_tonic'))
    .map((m) => ({ m, w: 1, sel: true }));
  const wanted = selected.every((b) => b.id === 'imitation') ? 1 : Math.max(form.statements, selected.length); // an entry opens the piece once
  // Related keys: long enough to be heard as keys, home first.
  const minSpan = F < 12 || loosen > 1 ? 2 : loosen ? 3 : 4, minHome = loosen > 1 ? 1 : F < 12 ? 2 : loosen ? 3 : 4;
  const inKey = (relation) => { const key = relatedKey(home, relation); return selected.some((b) => !PERFECT.includes(b.id) && !['first', 'retransition', 'after_cadence'].includes(BLOCK_BY_ID[b.id].use) && possible(b.id, key)); };
  return { quick, opener, loosen, minSpan, minHome, needCoda: loosen < 2 && F >= 12 && coda.length > 0, drillable: loosen || F < 12 ? () => false : inKey, settings, frame, F, form, home, style, level, selected, weightOf, dropped, needs, pools, opening, closing, coda, broadShare,
    wanted, statements: relax >= 1 ? selected.length : wanted };
}

const roleOf = (relation, before, home) => (relation === home ? 'mod_back' : before === home ? 'mod_out' : 'mod_on');
/** Where ways of modulating were asked for: the chosen ones, else the common chord, else whatever leads there at all. */
function waysFor(ctx, from, to, role) {
  const { means, language } = { ...ctx.settings.modulation, language: ctx.settings.language }, voices = ctx.settings.texture.voices;
  const all = linksBetween(from, to, ctx.frame, language).filter((m) => MEANS_BY_ID[m.means].minVoices <= voices && (!MEANS_BY_ID[m.means].when || MEANS_BY_ID[m.means].when === role));
  const common = all.filter((m) => m.means === 'pivot'), simple = common.filter((m) => ctx.level > 1 || LEVEL1_LINKS.test(m.variant));
  const weigh = (list, w = 1) => list.map((m) => ({ m, w: w / list.length }));
  if (means === 'auto') {
    const usual = all.filter((m) => m.means !== 'pivot' && MEANS_BY_ID[m.means].difficulty <= Math.max(2, ctx.level));
    // Romantic pieces rather stand on the dominant before they come home, and use the common chord less.
    const list = weigh(usual, 3).map((x) => (x.m.means === 'retransition' ? { ...x, w: 2 * x.w } : x));
    if (usual.length) return { free: true, list: [...list, ...weigh(simple.length ? simple : common, { impressionist: 0.2, romantic: 0.5 }[language] ?? 1)] };
  } else {
    const chosen = all.filter((m) => means.includes(m.means));
    if (chosen.length) return { free: true, list: weigh(chosen) };
  }
  return common.length ? { free: true, list: weigh(simple.length ? simple : common) } : { free: false, list: weigh(all) };
}
/** The ways from key to key; the same question comes up in every attempt at a plan, so the answers are kept with the context. */
export function linksFor(ctx, from, to, role) {
  const id = [from.tonic.step, from.tonic.alter, from.mode, to.tonic.step, to.tonic.alter, to.mode, role].join(), known = (ctx.ways ??= new Map());
  if (!known.has(id)) known.set(id, findLinks(ctx, from, to, role));
  return known.get(id);
}
function findLinks(ctx, from, to, role) {
  if (ctx.settings.modulation.means) return waysFor(ctx, from, to, role).list;
  const table = linkTable(from, to);
  if (!table) return []; // a remote key without a chosen way: nothing leads there
  const all = linkMoves(table, ctx.frame, ctx.settings.language);
  const ok = all.filter((m) => (ctx.level === 1 ? LEVEL1_LINKS.test(m.variant) : ctx.level === 2 ? !m.variant.includes('tritone') : true));
  return (ok.length ? ok : all).map((m) => ({ m, w: 1 }));
}

const CLASSES = ['T', 'T3', 'T3r', 'D', 'S6', 'C6'];
/** Bars gained by putting y after x (elision saves one), or -1; ignores guides. */
const gain = (end, endOnZero, cadence, y) => {
  if (y.start === 'Q') return end === 'T' && cadence ? y.bars : -1;
  if (endOnZero && end === y.start) return y.bars - 1;
  return FOLLOW[end]?.includes(y.start) ? y.bars : -1;
};
const longEnough = (ctx, si, pos, spanStart) => pos - 1 - spanStart >= (si === 0 ? ctx.minHome : ctx.foreign[si] ? ctx.minSpan : 2);
/** Memoised test: can a legal plan of exact length still follow? Ignores guides and coverage. */
function reachability(ctx, spans) {
  const memo = new Map(), sigs = {}, F = ctx.F;
  const compress = (list) => { const o = new Map(); for (const { m } of list) o.set([m.start, m.end, m.endOnZero, m.cadence, m.bars].join(), m); return [...o.values()]; };
  for (const mode of ['major', 'minor']) sigs[mode] = compress(ctx.pools[mode]);
  const closing = compress(ctx.closing), coda = compress(ctx.coda);
  const last = spans.length - 1;
  return function reach(si, x, pos, spanStart, confirmed) {
    if (pos > F || (si > 0 && !confirmed && pos - 1 - spanStart > CONFIRM_WITHIN)) return false;
    const since = confirmed || si === 0 ? 8 + Math.min(4, pos - 1 - spanStart) : pos - spanStart;
    const k = (((si * 6 + CLASSES.indexOf(x.end)) * 4 + (x.endOnZero ? 2 : 0) + (x.cadence ? 1 : 0)) * 40 + pos) * 16 + since;
    const known = memo.get(k);
    if (known !== undefined) return known;
    let ok = false;
    if (si === last) {
      for (const y of closing) {
        const g = gain(x.end, x.endOnZero, x.cadence, y), end = pos + g;
        if (g < 0 || (si > 0 && !confirmed && end - 1 - spanStart > CONFIRM_WITHIN)) continue;
        if ((end === F && !ctx.needCoda) || coda.some((c) => { const h = gain(y.end, y.endOnZero, true, c); return h >= 0 && end + h === F; })) { ok = true; break; }
      }
    } else if (x.end === 'T' && x.endOnZero && (confirmed || si === 0) && longEnough(ctx, si, pos, spanStart) && (si + 1 < last || pos - 1 <= BEFORE_RETURN * F)) {
      ok = spans[si + 1].links.some(({ m }) => reach(si + 1, m, pos - 1 + m.bars, pos - 1, false));
    }
    if (!ok) for (const y of sigs[spans[si].key.mode]) {
      const g = gain(x.end, x.endOnZero, x.cadence, y);
      if (g < 0 || (si > 0 && !confirmed && pos + g - 1 - spanStart > CONFIRM_WITHIN)) continue;
      if (reach(si, y, pos + g, spanStart, confirmed || y.cadence)) { ok = true; break; }
    }
    memo.set(k, ok);
    return ok;
  };
}

/** Blocks that may follow x here, with the part of their weight that does not depend on what was heard before. */
function successors(ctx, reach, cache, { si, x, pos, spanStart, confirmed, span, last }) {
  const open = si > 0 && !confirmed, key = ((x.no * 8 + si) * 40 + pos) * 16 + (open ? pos - spanStart : 15);
  let list = cache.get(key);
  if (list) return list;
  list = [];
  for (const { m, w, sel } of ctx.pools[span.key.mode]) {
    if (m.id === x.id) continue; // never twice in a row
    const j = join(x, m);
    if (!j) continue;
    const end = pos + m.bars - (j.elided ? 1 : 0);
    if (open && end - 1 - spanStart > CONFIRM_WITHIN) continue;
    if (!singable(m, span.key, ctx.settings.texture.voices) || !reach(si, m, end, spanStart, confirmed || m.cadence)) continue;
    if (x.use === 'before_cadence' && !m.cadence && !m.block.startsWith('cad_')) continue;
    if (m.use === 'retransition' && si !== last && ctx.loosen < 2) continue; // it prepares the last return
    if (x.use === 'retransition' && !['T', 'T3', 'D42'].includes(m.start)) continue;
    let weight = w;
    if (m.block === x.block) weight *= 0.08;
    if (PERFECT.includes(m.block) && PERFECT.includes(x.block)) weight *= 0.2;
    if (m.use === 'retransition') weight *= si === last ? 1.5 : 0.2;
    if (m.use === 'opening') weight *= x.block.startsWith('mod_') || x.cadence ? 1 : 0.25;
    if (m.cadence && open) weight *= sel ? 3 : 1.6;
    if (!j.elided && x.endOnZero && x.end === m.start) weight *= 0.12; // separate repetition of the same harmony: only to fit the length
    const leads = []; // selected blocks that could come right after m
    for (const n of ctx.pools[span.key.mode]) if (n.sel && n.m.id !== m.id && !leads.includes(n.m.block) && join(m, n.m)) leads.push(n.m.block);
    list.push({ m, elided: j.elided, w: weight, sel, leads, role: m.cadence && open ? 'confirm' : sel ? 'drill' : 'link' });
  }
  cache.set(key, list);
  return list;
}

function walk(ctx, spans, reach, options, rng) {
  const last = spans.length - 1, items = [], count = {}, seen = new Map();
  let si = 0, pos = 0, spanStart = 0, confirmed = false, x = null, here = false, recalled = false;
  const recall = (m) => !recalled && items.length > 0 && RECALL[items[0].m.solo && items[0].m.variant]?.includes(m.id) && (ctx.foreign[si] || last === 0);
  const put = (m, role, elided, block = m.block) => {
    const span = spans[si], sel = ctx.weightOf[m.block];
    if (sel) count[m.block] = (count[m.block] ?? 0) + 1;
    if (sel && role === 'drill') here = true;
    const again = role !== 'modulation' && recall(m);
    if (again) recalled = true;
    const id = `${m.id}|${span.relation}`;
    seen.set(id, (seen.get(id) ?? 0) + 1);
    const start = pos - (elided ? 1 : 0);
    pos = start + m.bars;
    items.push({ m, start, si, item: { block, variant: m.variant, ...(m.layout ? { layout: m.layout } : {}), role, key: span.key, relation: span.relation, frameBars: m.bars, elided, firstAlt: m.alt, ...(again ? { recall: true } : {}) } });
    x = m;
  };
  const wholeFirst = (m) => ctx.weightOf[m.block] && !count[m.block] && SCALES.includes(m.block) && !WHOLE.test(m.variant); // half a scale before the whole one
  const open = ctx.opening.filter((o) => !(ctx.loosen < 2 && wholeFirst(o.m)) && reach(0, o.m, o.m.bars, 0, false));
  if (!open.length) return null;
  put(rng.weighted(open.map((o) => ({ ...o, weight: o.w }))).m, 'opening', false);
  for (let guard = 0; guard < 80; guard++) {
    const span = spans[si], opts = [];
    const missing = ctx.selected.filter((b) => !count[b.id]);
    const fewest = Math.min(...ctx.selected.map((b) => (count[b.id] ?? 0) / b.weight));
    const neediest = ctx.selected.reduce((a, b) => ((count[b.id] ?? 0) / b.weight < (count[a.id] ?? 0) / a.weight ? b : a)).id;
    const deficit = (ctx.wanted * (pos + 3)) / ctx.F - Object.values(count).reduce((a, b) => a + b, 0), behind = deficit > 0 ? 3 + 5 * deficit : 1;
    const later = (id) => spans.slice(si + 1).some((s) => BLOCK_BY_ID[id].modes.includes(s.key.mode));
    if (si === last) {
      for (const { m, w } of ctx.closing) {
        if (m.id === x.id) continue;
        const j = join(x, m);
        if (!j) continue;
        const end = pos + m.bars - (j.elided ? 1 : 0)
        if (si > 0 && !confirmed && end - 1 - spanStart > CONFIRM_WITHIN) continue;
        const stillMissing = missing.filter((b) => b.id !== m.block);
        if (ctx.needCoda) { /* only with what follows it */ } else if (end === ctx.F && !stillMissing.length) opts.push({ m, elided: j.elided, weight: w * 3, role: 'closing' });
        else if (end === ctx.F) opts.push({ m, elided: j.elided, weight: w * 0.05, role: 'closing' });
        for (const c of ctx.coda) {
          const jc = join(m, c.m);
          if (jc && end + c.m.bars - (jc.elided ? 1 : 0) === ctx.F) opts.push({ m, elided: j.elided, weight: w * 4, role: 'closing', coda: { m: c.m, elided: jc.elided } });
        }
      }
    } else if (x.end === 'T' && x.endOnZero && (confirmed || si === 0) && longEnough(ctx, si, pos, spanStart) && (si + 1 < last || pos - 1 <= BEFORE_RETURN * ctx.F) && (here || !ctx.foreign[si] || !ctx.drillable(span.relation))) {
      const mine = missing.some((b) => !later(b.id) && BLOCK_BY_ID[b.id].modes.includes(span.key.mode));
      const share = pos / ctx.F, due = (si + 1) / spans.length;
      const w = (mine ? 0.3 : 1) * (share < due - 0.12 ? 0.6 : share < due ? 3 : 8);
      for (const { m, w: usual } of spans[si + 1].links) {
        if (m.after === 'cadence' && !x.cadence && ctx.loosen < 2) continue; // a new phrase in a new key needs a finished one before it
        if (m.fixed && x.fixed && x.lastGuide !== m.firstGuide && m.firstSlots < 2) continue;
        if (reach(si + 1, m, pos - 1 + m.bars, pos - 1, false)) opts.push({ m, elided: true, weight: w * usual * (ctx.settings.modulation.means && items.some((k) => k.m.means === m.means) ? 0.4 : 1), role: 'modulation' });
      }
    }
    const list = successors(ctx, reach, options, { si, x, pos, spanStart, confirmed, span, last }), direct = list.some((n) => n.sel);
    for (const n of list) {
      const { m, sel } = n, done = count[m.block] ?? 0, again = seen.get(`${m.id}|${span.relation}`) ?? 0;
      let weight = n.w;
      if (wholeFirst(m)) { if (ctx.loosen < 2) continue; weight *= 0.2; }
      if (items.length === 1 && x.use === 'opening' && m.block === 'sch_prinner') weight *= 40; // the answer follows its opening
      if (ctx.foreign[si] && !here && n.role === 'drill') weight *= 3;
      if (recall(m)) weight *= 60;
      if (sel) weight *= (done ? 1 : 6) * behind / ((1 + done / ctx.weightOf[m.block] - fewest) ** 1.5 * (1 + 0.5 * again));
      else if (again) weight *= 0.3 / again;
      if (deficit > 0 && !direct && n.leads.includes(neediest)) weight *= 5;
      opts.push({ m, elided: n.elided, weight, role: n.role });
    }
    if (!opts.length) return null;
    // the subject of an imitation returns at the head of the first related key
    const heads = !ctx.loosen && items.at(-1).item.role === 'modulation' ? opts.filter((o) => o.role !== 'modulation' && recall(o.m)) : [];
    const o = rng.weighted(heads.length && rng.next() < 0.8 ? heads : opts);
    if (o.role === 'modulation') {
      si += 1; confirmed = false; here = false; spanStart = pos - 1;
      put(o.m, 'modulation', true, si === last || spans[si].relation === spans[0].relation ? 'mod_back' : spans[si - 1].relation === spans[0].relation ? 'mod_out' : 'mod_on');
      continue;
    }
    put(o.m, o.role, o.elided);
    if (o.m.cadence) confirmed = true;
    if (o.role === 'closing') { if (o.coda) put(o.coda.m, 'coda', o.coda.elided); return { items, count }; }
  }
  return null;
}

function score(ctx, w) {
  const { items, count } = w;
  let s = 0;
  const total = Object.values(count).reduce((a, b) => a + b, 0);
  const weightSum = ctx.selected.reduce((a, b) => a + b.weight, 0);
  let drilledBars = 0, slots = 0, events = 0;
  const same = new Map(), cads = new Map();
  items.forEach(({ m, start, si, item }, i) => {
    const sel = ctx.weightOf[m.block];
    if (sel) drilledBars += m.bars - (item.elided ? 1 : 0);
    slots += m.slots.reduce((a, b) => a + b, 0); events += m.slots.length;
    const goal = start + m.bars - 1;
    if (m.cadence && item.role !== 'closing') s += goal % 4 === 0 ? 2 : goal % 2 === 0 ? 1 : 0;
    if (item.role === 'modulation') s += start % 4 === 0 ? 2 : start % 2 === 0 ? 1 : 0;
    const k = [m.block, m.variant, m.alt, item.relation].join(), k2 = [m.block, m.variant].join();
    if (!m.block.startsWith('mod')) {
      if (same.has(k)) s -= sel ? 1.5 : 5;
      if (same.has(k2)) s -= sel ? 0.5 : 2;
      same.set(k, 1); same.set(k2, 1);
      if (!sel) s += Math.min(1, 0.35 * (ctx.style.prefer[m.block] ?? 0));
    } else { if (same.has(k2)) s -= 1; same.set(k2, 1); }
    if (i && items[i - 1].m.block === m.block) s -= items[i - 1].m.variant === m.variant ? 15 : 10;
    if (i && PERFECT.includes(m.block) && PERFECT.includes(items[i - 1].m.block)) s -= 3; // two full closes in a row
    if (i && !item.elided && items[i - 1].m.endOnZero && items[i - 1].m.end === m.start) s -= 3;
    if (PERFECT.includes(m.block)) cads.set(m.block, (cads.get(m.block) ?? 0) + 1);
    if (m.use === 'retransition' && si !== items.at(-1).si) s -= 4;
    if (item.recall) s += 8;
  });
  const [first, second] = items;
  if (first.m.use === 'opening' && ctx.weightOf.sch_prinner) s += second?.m.block === 'sch_prinner' ? 6 : -6;
  if (ctx.style.opening.includes(first.m.block) || (first.m.use === 'opening' && ctx.weightOf[first.m.block])) s += 6;
  if (ctx.opener && first.m.block === ctx.opener) s += 9;
  // a drill in the second half, and most of the time spent on what was chosen
  if (!items.some((x) => ctx.weightOf[x.m.block] && !['closing', 'coda'].includes(x.item.role) && x.start + x.m.bars / 2 >= ctx.F / 2)) s -= 10;
  if (drilledBars / ctx.F < 0.5) s -= 16 * (0.5 - drilledBars / ctx.F) + 2;
  for (const b of ctx.selected) {
    const n = count[b.id] ?? 0;
    const share = total ? n / total : 0;
    s -= 6 * Math.abs(share - b.weight / weightSum);
    if (ctx.F >= 12 && BLOCK_BY_ID[b.id].use !== 'first') {
      if (n >= 2) s += 3;
      if (new Set(items.filter((x) => x.m.block === b.id).map((x) => x.item.relation)).size >= 2) s += 2.5;
    }
  }
  s += 18 * (drilledBars / ctx.F) + 3 * Math.min(total, ctx.wanted);
  if (ctx.F >= 12 && items.length > 2 && items.at(-2).item.role === 'modulation') s -= 4; // a block should stand before the last cadence
  const pace = slots / events, want = 1.2 + 0.9 * ctx.broadShare;
  s -= 3 * Math.max(0, want - pace) + 1.5 * Math.max(0, pace - want - 0.7);
  // compactness: no key area much longer than its share
  const n = items.at(-1).si + 1;
  for (let k = 1; k < n - 1; k++) if (items.some((x) => x.si === k && ctx.weightOf[x.m.block] && x.item.role !== 'confirm')) s += 2.5;
  const len = Array(n).fill(0);
  items.forEach((x) => { len[x.si] += x.m.bars - (x.item.elided ? 1 : 0); });
  const ways = ctx.settings.modulation.means, used = new Set(items.map((x) => x.m.means).filter(Boolean));
  if (Array.isArray(ways)) s += 12 * ways.filter((id) => used.has(id)).length;
  else if (ways) s += 2 * [...used].filter((id) => id !== 'pivot').length;
  for (const l of len) s -= 1.2 * Math.abs(l - ctx.F / n) / (ctx.F / n);
  return s;
}

/** Best plans for one relaxation step, best first. Each: {plan, moves, score, home}. */
export function planCandidates(settings, rng, relax = 0, loosen = 0, { walks = 260, keep = 40 } = {}) {
  const ctx = context(settings, relax, loosen);
  if (!ctx) return [];
  const { means, targets } = settings.modulation;
  ctx.wishes = Array.isArray(means) && settings.modulation.enabled ? means.map((id) => targets.filter((t) => MEANS_BY_ID[id].reach[ctx.home.mode].includes(t))).filter((x) => x.length) : [];
  let count = keyCount(settings, ctx.form, ctx.needs.length + ctx.wishes.length > 0);
  if (relax === 2) count = Math.min(count, 1);
  if (relax >= 3) count = 0;
  if (count && ctx.needs.some((set) => !set.length)) return [];
  if (!count && ctx.needs.length) return [];
  // fewer keys rather than short ones, unless the number was asked for
  for (const least = settings.modulation.count === 'auto' ? Math.min(count, 1) : count; count >= least; count--) {
    const best = plansWith(ctx, count, rng, walks).slice(0, keep);
    if (best.length) return best.map((w) => ({ score: w.score, home: ctx.home, moves: w.items.map((x) => x.m),
      plan: { frameBars: ctx.F, items: w.items.map((x) => x.item), dropped: [...ctx.dropped, ...(Array.isArray(means) ? means.filter((id) => !w.items.some((x) => x.m.means === id)).map((id) => `means:${id}`) : [])] } }));
  }
  return [];
}
function plansWith(ctx, count, rng, walks) {
  const { settings } = ctx, found = new Map(), sequences = new Set(), nSeq = count === 0 ? 1 : 5;
  const passable = settings.modulation.means ? (a, b) => { const x = waysFor(ctx, a, b, 'mod_on'); return x.free && x.list.length > 0; } : linkTable;
  // Left to itself, an exercise keeps to keys with a way of its own level, as long as one of the selected keys has one.
  const near = settings.modulation.means === 'auto' ? settings.modulation.targets.filter((r) => { const k = relatedKey(ctx.home, r); return waysFor(ctx, ctx.home, k, 'mod_out').free && waysFor(ctx, k, ctx.home, 'mod_back').free; }) : [];
  const within = near.length && near.length < settings.modulation.targets.length ? { ...settings, modulation: { ...settings.modulation, targets: near } } : settings;
  for (let q = 0; q < nSeq; q++) {
    const seq = count ? keySequence(within, ctx.home, count, [...ctx.needs, ...ctx.wishes], rng, passable) : [homeRelation(ctx.home.mode)];
    if (sequences.has(seq.join())) continue;
    sequences.add(seq.join());
    const spans = seq.map((relation) => ({ relation, key: relatedKey(ctx.home, relation), links: [] }));
    ctx.foreign = seq.map((relation) => relation !== seq[0]);
    for (let i = 1; i < spans.length; i++) spans[i].links = linksFor(ctx, spans[i - 1].key, spans[i].key, roleOf(seq[i], seq[i - 1], seq[0]));
    const reach = reachability(ctx, spans), options = new Map();
    if (!ctx.opening.some((o) => reach(0, o.m, o.m.bars, 0, false))) continue;
    const share = walks / Math.min(nSeq, 3);
    for (let n = 0; n < share || (!found.size && n < 4 * share); n++) { // longer while nothing fits
      const w = walk(ctx, spans, reach, options, rng);
      if (!w || ctx.selected.some((b) => !w.count[b.id])) continue;
      if (Object.values(w.count).reduce((a, b) => a + b, 0) < ctx.statements) continue;
      const id = w.items.map(({ item }) => `${item.block}${item.variant}${item.layout ?? ''}${item.firstAlt}${item.relation}${item.elided}`).join();
      if (!found.has(id)) found.set(id, { ...w, score: score(ctx, w), home: ctx.home });
    }
  }
  return [...found.values()].sort((a, b) => b.score - a.score);
}
/** SPEC 11: the best plan; throws NO_SOLUTION when this relaxation step has none. */
export function planExercise(settings, rng, relax = 0) {
  const c = [0, 1, 2].map((loosen) => planCandidates(settings, rng, relax, loosen)).find((x) => x.length) ?? [];
  if (!c.length) throw noSolution(`no plan at relaxation ${relax}`);
  return c[0].plan;
}
export const MAX_RELAX = 20;
/** Order in which the demands are lowered: [relaxation step of SPEC 9, looseness of the form]. A short key is better than none. */
export const STEPS_DOWN = [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2], [2, 0], [2, 1], [2, 2], [3, 0], [3, 2],
  ...Array.from({ length: MAX_RELAX - 3 }, (_, i) => [[i + 4, 0], [i + 4, 2]]).flat()];
