// Plans for a musical form (SPEC-FORMS.md): phrase by phrase, each with its length, close and key; what was heard before returns.
import { BLOCK_BY_ID, inLanguage } from '../shared/catalogue.js';
import { rulesFor, unheard, wantedAt } from '../shared/heard.js';
import { rng as makeRng } from '../shared/random.js';
import { planOf, dramaticPlans, parsePhrase } from '../shared/forms.js';
import { FAR_RELATIONS, relationWeight, MEANS_BY_ID } from '../shared/modulations.js';
import { movesFor, relatedKey, FOLLOW, join, sharedFifths } from './library.js';
import { context, linksFor, singable } from './plan.js';
import { byTheBar, closeWeight, isFull, isLight, isShortLead, isTight, isWide, keepsHead, longPhrases } from './breadth.js';

const TRIES = 70, NODES = 260;
const CODA_SHARE = 0.8, PEDAL_SHARE = 0.65; // of the romantic pieces that have room for a coda; that come home over a held dominant [D]
const MAZURKA_SHARE = 0.55; // of the mazurkas; the others play the last refrain twice [D]
const LURE = 30; // where the name of the combination promises a block, it is this much more likely
const PROMISE = 60; // weighs more than everything else
const CODA_WORTH = 12; // where a coda was drawn, a plan without one must be much better
const PUT_OFF = ['rom_evaded', 'rom_deceptive'], PUT_OFF_SHARE = 0.25; // now and then the last close is first denied [D]
const far = (relation, mode) => relation in FAR_RELATIONS[mode];
const MINOR_KEYS = { III: 4, VI: 3, maj: 2, fII: 0.5 }; // how often romantic pieces in minor go there [D]
const NEAR = { major: ['V', 'vi', 'IV'], minor: ['III', 'v', 'iv'] };
/** Where a fixed top line stops on a dominant, the next fixed one must begin where it leads: the voicing finds no way otherwise. */
const WANTS = { 7: '1', '#7': '1', 4: '3', 2: '13' };
const sings = (x, m) => m.idiom !== 'chromatic' || !x.fixed || !m.fixed || x.end !== 'D' || !WANTS[x.lastGuide] || WANTS[x.lastGuide].includes(m.firstGuide);
const follows = (x, m) => sings(x, m) && (m.start === 'Q' ? x.end === 'T' && x.cadence : FOLLOW[x.end]?.includes(m.start));
const sharing = (own) => (x, m) => join(x, m)?.elided && !(own && sharedFifths(x, m));

/** Keys for the roles near, other and third. Without modulation every part stays at home. */
function chooseKeys(ctx, rng, sections) {
  const { modulation, key, language } = ctx.settings, romantic = language === 'romantic', homeId = key.mode === 'major' ? 'I' : 'i', out = { home: homeId };
  if (!modulation.enabled) return { home: homeId, n: homeId, o: homeId, p: homeId };
  const wished = new Set((Array.isArray(modulation.means) ? modulation.means : []).flatMap((id) => MEANS_BY_ID[id].reach[key.mode]));
  let pool = [...modulation.targets];
  if (romantic && key.mode === 'minor') { // only the parts that are there draw a key, in the order they come; the Neapolitan is for pieces that leave out the relative major
    const roles = [...new Set([...sections.flatMap(([, t]) => t.match(/@[nop]/g) ?? []).map((x) => x[1]), 'n', 'o', 'p'])];
    for (const k of roles) {
      const from = pool.length ? pool : modulation.targets;
      out[k] = rng.weighted(from.map((x) => ({ x, weight: (x === 'fII' && !modulation.targets.includes('III') ? 3 : MINOR_KEYS[x] ?? relationWeight(x) / 2) * (wished.has(x) ? 5 : 1) }))).x;
      pool = pool.filter((x) => x !== out[k]);
    }
    return out;
  }
  const near = NEAR[key.mode].find((r) => pool.includes(r) && rng.next() < 0.85);
  const take = (list) => {
    const from = list.length ? list : modulation.targets, r = rng.weighted(from.map((x) => ({ x, weight: relationWeight(x) * (wished.has(x) ? 5 : 1) * (romantic && far(x, key.mode) ? 1.5 : 1) }))).x;
    pool = pool.filter((x) => x !== r);
    return r;
  };
  if (near && !(wished.size && !wished.has(near) && rng.next() < 0.7)) { out.n = near; pool = pool.filter((x) => x !== near); } else out.n = take(pool);
  out.o = take(pool); out.p = take(pool);
  return out;
}

/** Cadences of the ending that the general stock of a mode does not hold. */
const spare = (ctx, mode) => ((ctx.spare ??= {})[mode] ??= (() => { const known = new Set(ctx.pools[mode].map((o) => o.m.no)); return ctx.closing.filter(({ m }) => m.mode === mode && !known.has(m.no)); })());
/** All moves of one phrase, or null. `head`: moves that must come first. */
function fill(ctx, rng, spec) {
  const { x: before, bars, from, to, lead, turn, close, last, first, head, like, used, closers, sectionStart } = spec, { barred } = ctx;
  const dead = new Set(); // places from which no way leads to the end
  let nodes = 0;
  const linkRole = to.relation === ctx.homeId ? 'mod_back' : from.relation === ctx.homeId ? 'mod_out' : 'mod_on';
  // Romantic links may dwell for three bars; one that stops on the dominant ends its phrase there.
  const romantic = ctx.settings.language === 'romantic', own = romantic && Boolean(ctx.settings.idea), fits = (m) => (own || !m.variant.includes('/aug6_long')) && (m.bars === 2 || romantic && (m.end === 'T' ? (m.bars === 3 || m.variant.includes('/aug6_long')) && bars >= 4 && !(lead && head) : m.bars === 3 && turn && close === 'h'));
  const lure = (m, n, pos) => (!spec.wanted ? 1 : spec.wanted(m, n, pos === bars) * LURE || 1);
  const links = (lead || turn ? linksFor(ctx, from.key, to.key, linkRole).filter(({ m }) => fits(m) && m.endOnZero && !(m.after === 'cadence' && !lead)) : [])
    .map((x) => (!romantic ? x : { ...x, w: x.w * (x.m.end === 'D' ? 20 : 1) * lure(x.m, 0, 0) * (own && lead && head?.[0].m.fixed && x.m.lastGuide !== head[0].m.firstGuide ? 0.15 : 1) })); // what returns with a top line of its own is led to
  const ends = (s) => s.pos === bars && s.key === to && s.x.endOnZero && s.x.lastSlots === s.x.spb && (last ? closers.has(s.x.id)
    : close === 'f' ? s.x.cadence && (!closers || closers.has(s.x.id)) : close === 'h' ? s.x.end === 'D' : close === 'x' || close === 'c' ? s.x.end === 'T' && !s.x.cadence : !s.x.cadence && ['D', 'T3', 'T'].includes(s.x.end));
  const step = (s) => {
    if (s.pos === bars) return ends(s) ? s.items : null;
    if (++nodes > NODES) return null;
    // what follows depends on nothing but this; what is not drawn from a combination keeps its order of random numbers, and with it its pieces
    const state = own ? `${s.pos} ${s.x?.no} ${s.key === to} ${s.copied} ${s.items.length}` : null;
    if (dead.has(state)) return null;
    const opts = [], n = s.items.length;
    const put = (m, elided, w, kind = 'block') => { const pos = s.pos + m.bars - (elided ? 1 : 0); if (pos > bars || !(w > 0)) return; const rank = -Math.log(rng.next() + 1e-9) / w; if (pos < bars || ends({ pos, x: m, key: kind === 'link' ? to : s.key })) opts.push({ m, elided, pos, kind, rank }); };
    if (lead && !n) {
      for (const { m, w } of links) if (!(s.x.fixed && m.fixed && s.x.lastGuide !== m.firstGuide && m.firstSlots < 2)) put(m, true, w, 'link');
    } else if (head && s.copied < head.length) {
      const h = head[s.copied];
      const j = !s.x ? { elided: false } : (lead && s.copied === 0) || h.elided && s.copied > 0 ? join(s.x, h.m) : follows(s.x, h.m) ? { elided: false } : null;
      if (j && (s.copied === 0 ? j.elided === lead : j.elided === h.elided)) put(h.m, j.elided, 1, 'copy');
    } else {
      if (turn && s.key === from && from !== to && s.x?.end === 'T' && s.x.endOnZero && n) for (const { m, w } of links) if (!(s.x.fixed && m.fixed && s.x.lastGuide !== m.firstGuide && m.firstSlots < 2) && (!romantic || m.end === 'T' || s.pos + m.bars - 1 === bars)) put(m, true, 14 * w, 'link');
      const pool = close === 'c' ? ctx.afterthoughts : !s.x ? ctx.opening.filter((o) => !o.m.solo) : ctx.pools[s.key.key.mode];
      for (const { m, w, sel } of pool) {
        const over = s.pos + m.bars - bars; // too long even if it shares a bar; a cadence must also reach the end
        if (over > 1 || (m.cadence && over < 0)) continue;
        if (m.id === s.x?.id || (m.cadence && !(close === 'f' || last))) continue;
        if (barred?.has(m.block) && !(spec.waits && barred.get(m.block) && over === (s.x ? join(s.x, m)?.elided ? 1 : 0 : 0))) continue;
        if (!singable(m, s.key.key, ctx.settings.texture.voices)) continue;
        const short = head && s.copied === head.length && n === head.length + (lead ? 1 : 0) && s.pos - 1 < Math.min(2, bars / 2); // the return would be cut off
        const j = !s.x ? { elided: false } : n && short && m.layout !== 'roomy' ? (follows(s.x, m) ? { elided: false } : null) : n ? join(s.x, m) : follows(s.x, m) ? { elided: false } : null;
        if (!j || (lead && n === 1 && !j.elided)) continue;
        if (own && j.elided && sharedFifths(s.x, m)) continue;
        let weight = close === 'c' ? w : w * (sel ? (used.has(m.block) ? 1 : romantic ? 9 : 5) : used.has(m.block) ? 0.25 : 1);
        if (m.block === s.x?.block) weight *= 0.05;
        if (romantic && !ctx.quick && !n && bars === 4 && (m.end === 'D' || m.bars > 2)) weight *= 0.25; // leaves no room for a broad close
        if (romantic && m.cadence) weight *= closeWeight(m, !ctx.still && (last || Boolean(closers)), ctx.quick);
        if (ctx.putOff?.has(m.block) && !last) weight = 0;
        if (m.use === 'opening') weight *= !n && sectionStart ? 3 : romantic && sel && !used.has(m.block) ? 1 : 0.3;
        for (const elided of j.elided && !(lead && n === 1) && follows(s.x, m) ? [true, false] : [j.elided]) {
          const pos = s.pos + m.bars - (elided ? 1 : 0);
          if (m.cadence && pos !== bars) continue; // a cadence only at the end of a phrase
          put(m, elided, weight * lure(m, s.items.length, pos) * (pos % 2 ? 0.6 : 1.4) * (pos === bars && like && m.id === like ? 40 : 1));
        }
      }
      if (last || (closers && close === 'f')) for (const { m, w } of spare(ctx, s.key.key.mode)) {
        if (m.id === s.x?.id || (!s.x && !(ctx.quick && bars === 4 && m.start === 'T')) || (ctx.putOff?.has(m.block) && !last)) continue;
        const short = head && s.copied === head.length && n === head.length + (lead ? 1 : 0) && s.pos - 1 < Math.min(2, bars / 2);
        const j = !s.x ? { elided: false } : n && (!short || m.layout === 'roomy') ? join(s.x, m) : follows(s.x, m) ? { elided: false } : null;
        if (j && s.pos + m.bars - (j.elided ? 1 : 0) === bars) put(m, j.elided, w * lure(m, n, bars) * (like === m.id ? 40 : 1));
      }
    }
    opts.sort((a, b) => a.rank - b.rank);
    for (const o of opts) {
      const r = step({ pos: o.pos, x: o.m, key: o.kind === 'link' ? to : s.key, copied: s.copied + (o.kind === 'copy' ? 1 : 0),
        items: [...s.items, { m: o.m, elided: o.elided, link: o.kind === 'link', key: o.kind === 'link' ? to : s.key, from: o.kind === 'copy' ? head[s.copied].index : null }] });
      if (r) return r;
      if (nodes > NODES) return null;
    }
    if (own) dead.add(state);
    return null;
  };
  void first;
  return step({ pos: 0, x: before, key: lead ? from : turn ? from : to, copied: 0, items: [] });
}

/** The beginning of a phrase, at least two bars that sound the same with another continuation, or null.
 *  A pattern that shares its last bar with the next one gives one bar less. */
function headOf(body, bars) {
  const part = [], need = Math.min(2, bars / 2);
  let n = 0;
  for (const [k, it] of body.entries()) {
    if (it.link || it.m.cadence) return null;
    part.push(it); n += it.m.bars - (it.elided && k ? 1 : 0);
    if (n > bars - 1) return null;
    const after = body[k + 1];
    if (n - (after?.elided && !after.link && after.m.layout !== 'roomy' ? 1 : 0) >= need) return part;
  }
  return null;
}

/** The last close of the piece takes other harmonies than the one heard before: over the same bass, or, where the phrase has rested a bar
 *  on its tonic, over any. Tells whether the bass of the phrase stayed as it was. */
function recolour(ctx, rng, got) {
  const it = got.at(-1), before = got.at(-2)?.m, bass = (m) => m.events.map((e) => e.bass).join();
  if (!it.m.cadence) return true;
  const put = (list) => { got[got.length - 1] = { ...it, m: rng.weighted(list.map((m) => ({ m, weight: ctx.weightOf[m.block] ? 3 : 1 }))).m, from: null }; };
  const shares = sharing(Boolean(ctx.settings.idea));
  const bars = got.reduce((a, x) => a + x.m.bars - (x.elided ? 1 : 0), 0), spares = (m) => bars - m.bars >= 2; // two bars of the tune stay as they were
  if (ctx.quick && it.elided && !isFull(it.m)) { // the same tune, but now the dominant takes a whole bar; if need be the pattern before the close makes room
    const wides = [...new Set([...ctx.colours, ...ctx.closing.map((o) => o.m)])].filter((m) => keepsHead(m) && spares(m) && !ctx.putOff.has(m.block) && m.mode === it.m.mode);
    const wide = wides.filter((m) => m.bars === it.m.bars && shares(before, m)), mid = got.at(-2);
    if (wide.length) { put(wide); return false; }
    const room = got.length > 2 && !mid.link && mid.elided ? wides.filter((m) => m.bars === it.m.bars + mid.m.bars - 1 && shares(got.at(-3).m, m)) : [];
    if (room.length && got.at(-3).m.bars > 1) { got.splice(-2, 1); put(room); return false; }
  }
  if (ctx.settings.closing !== 'auto') return true;
  const others = ctx.colours.filter((m) => m.id !== it.m.id && m.mode === it.m.mode && m.bars === it.m.bars && (!before || (it.elided ? shares(before, m) : follows(before, m))));
  const alike = others.filter((m) => m.slots.join() === it.m.slots.join() && bass(m) === bass(it.m)), far = alike.filter((m) => m.block !== it.m.block), same = far.length ? far : alike, list = same.length ? same : ctx.quick && it.elided && isShortLead(it.m) ? others.filter(isShortLead) : it.m.layout === 'roomy' && it.elided ? others.filter((m) => m.layout === 'roomy') : [];
  if (list.length) put(list);
  return same.length > 0 || !list.length;
}
/** If the tune has come back already in the last part, the last phrase does not repeat its close as well: it is a new one. */
const freshClose = (plan) => plan.map(([letter, text], i) => {
  const P = text.split(' '), k = P.length - (parsePhrase(P.at(-1)).close === 'c' ? 2 : 1), p = k > 0 && parsePhrase(P[k]);
  if (i < plan.length - 1 || !p || p.like || p.turn || !plan.slice(0, i).some(([, t]) => t.split(' ').some((x) => parsePhrase(x).motif === p.motif)) || !P.slice(0, k).some((x) => parsePhrase(x).motif === parsePhrase(plan[0][1].split(' ')[0]).motif)) return [letter, text];
  return [letter, P.map((x, n) => (n === k ? `k${p.bars}f` : x)).join(' ')];
});

/** One attempt at the whole form. */
function build(ctx, rng, sections, still, chosen = null) {
  const roles = chosen ?? chooseKeys(ctx, rng, sections), span = (relation) => ({ relation, key: relatedKey(ctx.home, relation) });
  const spans = Object.fromEntries(Object.entries(roles).map(([k, r]) => [k, span(r)])), home = spans.home;
  for (const k of ['n', 'o', 'p']) if (spans[k].relation === home.relation) spans[k] = home; else for (const q of ['n', 'o']) if (q !== k && spans[q].relation === spans[k].relation) spans[k] = spans[q];
  const phrases = sections.flatMap(([letter, text], s) => text.split(' ').map((t, k) => ({ ...parsePhrase(t), section: s, letter, start: k === 0 }))), goal = phrases.length - (phrases.at(-1).close === 'c' ? 2 : 1), end = phrases[goal]; // the last cadence; only a coda may follow it
  const closing = new Set(ctx.closing.map(({ m }) => m.id)), memory = new Map(), items = [], out = [], used = new Set();
  const returns = sections.length > 1 && sections.at(-1)[0][0] === sections[0][0][0], waiting = returns ? phrases.findLastIndex((p) => p.section < sections.length - 1) : goal - 1; // the phrase before the return
  let x = null, at = home, pos = 0;
  for (const [i, p] of phrases.entries()) {
    const last = i === goal, moves = roles.n !== roles.home;
    let to = spans[p.key], close = p.close;
    if (!moves && (p.key !== 'home')) { close = last || phrases[i + 1]?.motif === p.motif || still ? 'f' : 'h'; }
    const change = to !== at, lead = change && !p.turn && x?.end === 'T' && x.endOnZero, turn = change && !lead;
    const before = memory.get(p.motif + close) ?? memory.get(p.motif), closers = last || (p.motif === end.motif && close === 'f' && to.key.mode === home.key.mode) ? closing : null;
    const like = p.like ? memory.get(p.like)?.items.at(-1).m.id : null;
    let got = null, whole = false;
    const base = { x, bars: p.bars, from: at, to, lead, turn, close, last, like, used, closers, sectionStart: p.start, ...(ctx.rules.length ? { wanted: wantedAt(ctx.rules, { i, goal, section: p.section, sections: sections.map(([l]) => l), coda: i > goal }), waits: i === waiting } : {}) };
    if (before) {
      // the same moves in this key: another mode has its own version of a pattern, if it has one
      const inKey = (list) => { const o = list.map((it) => ({ ...it, m: it.m.mode === (it.link ? it.m.mode : at0(it).mode) ? it.m : movesFor(at0(it).mode, ctx.frame, ctx.settings.language ?? 'baroque').find((m) => m.id === it.m.id && m.alt === it.m.alt && m.layout === it.m.layout) })); return o.every((it) => it.m) ? o : null; };
      const at0 = () => (turn ? at : to).key;
      const body = before.items.filter((it, k) => !(it.link && k === 0)), linked = body.some((it) => it.link);
      const again = { ...base, close: before.close === 'h' ? before.really : close };
      if (!linked && !turn && before.bars === p.bars && before.close === close) {
        const head = inKey(body);
        if (head) { got = fill(ctx, rng, { ...again, head }); whole = Boolean(got) && got.filter((g) => !g.link).length === head.length; }
      } else if (linked && turn && before.bars === p.bars && before.close === close && before.from === at && before.to === to) {
        got = body.map((it, k) => ({ ...it, from: it.index, elided: k ? it.elided : false })); whole = follows(x, got[0].m); if (!whole) got = null;
      }
      if (!got) { // its beginning at least
        const part = headOf(body, p.bars);
        if (!part) return null;
        const head = inKey(part);
        if (head) got = fill(ctx, rng, { ...base, head }) ?? (close === 'h' ? fill(ctx, rng, { ...base, close: 'o', head }) : null);
        if (!got) return null; // a return that nobody can hear is none
      }
    } else {
      // a phrase that will return with another close needs a beginning that can be recognised by itself
      const partly = phrases.slice(i + 1).some((q) => q.motif === p.motif && (q.close !== p.close || q.bars !== p.bars));
      for (const c of close === 'h' ? ['h', 'h', 'h', 'o', 'o', 'o'] : partly ? [close, close, close] : [close]) {
        got = fill(ctx, rng, { ...base, close: c });
        if (got && (!partly || headOf(got.filter((it, k) => !(it.link && k === 0)), p.bars))) break;
        got = null;
      }
    }
    if (!got) return null;
    if (last && whole && ctx.settings.language === 'romantic' && !still) whole = recolour(ctx, rng, got);
    const from = items.length, sourceFrom = before?.phrase ?? null;
    for (const it of got) {
      const index = items.length;
      items.push({ ...it, index, phrase: i });
      it.index = index;
      if (ctx.weightOf[it.m.block] || !it.link) used.add(it.m.block);
    }
    const placed = items.slice(from);
    const heard = { items: placed, bars: p.bars, close, from: at, to, phrase: i, really: close === 'h' && got.at(-1).m.end !== 'D' ? 'o' : close };
    if (!memory.has(p.motif)) memory.set(p.motif, heard);
    if (!memory.has(p.motif + close)) memory.set(p.motif + close, heard);
    out.push({ section: p.section, motif: p.motif, bars: p.bars, from: pos, close: close === 'c' ? 'coda' : got.at(-1).m.cadence ? 'full' : got.at(-1).m.end === 'D' ? 'half' : 'open', relation: to.relation, like: sourceFrom, whole });
    pos += p.bars; x = got.at(-1).m; at = to;
  }
  return { items, phrases: out, home, sections };
}

function toPlan(ctx, w, still, form) {
  const coda = w.phrases.at(-1).close === 'coda' ? w.phrases.length - 1 : -1, goal = coda < 0 ? w.items.length - 1 : w.items.findLastIndex((it) => it.phrase < coda);
  const confirmed = new Set(), list = w.items.map((it, i) => {
    const { m } = it, sel = Boolean(ctx.weightOf[m.block]), relation = it.key.relation, foreign = relation !== w.home.relation;
    const before = i ? w.items[i - 1].key.relation : relation;
    if (it.link) confirmed.delete('now');
    const role = i === 0 ? 'opening' : it.link ? 'modulation' : i === goal ? 'closing' : i > goal ? 'coda' : m.cadence && foreign && !confirmed.has('now') ? 'confirm' : sel ? 'drill' : 'link';
    if (role === 'confirm') confirmed.add('now');
    return { block: it.link ? (relation === w.home.relation ? 'mod_back' : before === w.home.relation ? 'mod_out' : 'mod_on') : m.block, variant: m.variant, ...(m.layout ? { layout: m.layout } : {}), role, key: it.key.key, relation, frameBars: m.bars, elided: it.elided, firstAlt: m.alt,
      ...(it.from !== null && it.from !== undefined ? { copyOf: it.from } : {}), phrase: it.phrase, ...(still ? { variation: it.phrase } : {}) };
  });
  // The last chord of the piece has 1 on top, and so has every place where the same close is heard.
  const lastSource = list[goal].copyOf ?? goal;
  for (const [i, it] of list.entries()) if (!still && (i === lastSource || it.copyOf === lastSource) && !(w.items[i + 1]?.link && (w.items[i + 1].m.fixed || w.items[i + 1].m.variant.includes('/aug6_long')))) it.goalTop = true;
  let bar = 0;
  const sections = w.sections.map(([letter], s) => { const own = w.phrases.filter((p) => p.section === s), from = bar; bar += own.reduce((a, p) => a + p.bars, 0); return { letter, from, bars: bar - from }; });
  const count = new Set(w.items.map((x) => x.m.block)), missing = ctx.selected.filter((b) => !count.has(b.id)).map((b) => b.id), means = ctx.settings.modulation.means, ways = new Set(w.items.map((x) => x.m.means).filter(Boolean));
  return { frameBars: ctx.F, items: list, form: { id: form.id, sections, phrases: w.phrases },
    dropped: [...ctx.dropped, ...missing, ...(Array.isArray(means) && ctx.settings.modulation.enabled ? means.filter((id) => !ways.has(id)).map((id) => `means:${id}`) : [])] };
}

/** What the name of the combination promises and this plan does not hold (src/shared/heard.js). */
function broken(ctx, w) {
  if (!ctx.rules.length) return [];
  const coda = w.phrases.at(-1).close === 'coda' ? w.phrases.length - 1 : Infinity, goal = w.items.findLastIndex((x) => x.phrase < coda);
  return unheard(ctx.rules, { goal, sections: w.sections.map(([letter]) => letter), items: w.items.map((x) => ({ id: x.link ? 'mod_out' : x.m.block, variant: x.m.variant, bars: x.m.bars, phrase: x.phrase, section: w.phrases[x.phrase].section })) });
}
function score(ctx, w) {
  const blocks = w.items.filter((x) => !x.link), have = new Set(blocks.map((x) => x.m.block)), F = ctx.F;
  let s = 0;
  for (const b of ctx.selected) s += have.has(b.id) ? 6 : -14;
  s += 14 * blocks.filter((x) => ctx.weightOf[x.m.block]).reduce((a, x) => a + x.m.bars - (x.elided ? 1 : 0), 0) / F;
  // different parts should bring something different
  const motifs = new Map();
  for (const x of blocks) if (x.from === null && !x.m.cadence) motifs.set(x.m.block, new Set([...(motifs.get(x.m.block) ?? []), x.phrase]));
  for (const [id, set] of motifs) s -= (ctx.weightOf[id] ? 1 : 3) * (set.size - 1);
  const cads = blocks.filter((x) => x.from === null && x.m.cadence).map((x) => x.m.id);
  s -= 1.5 * (cads.length - new Set(cads).size);
  for (const x of blocks) if (x.from === null) s += Math.min(1, 0.35 * (ctx.style.prefer[x.m.block] ?? 0));
  if (ctx.style.opening.includes(blocks[0].m.block)) s += 4;
  if (ctx.opener && blocks[0].m.block === ctx.opener) s += ctx.quick && ctx.settings.form?.id !== 'rondo' ? 16 : 9; // a refrain opens too often to insist
  s += 3 * w.phrases.filter((p) => p.whole).length - 2 * w.phrases.filter((p) => p.close === 'open').length;
  if (ctx.settings.language === 'romantic') {
    s += curve(ctx, w);
    const goal = blocks.findLast((x) => !BLOCK_BY_ID[x.m.block].coda);
    s -= (isTight(goal.m) ? (ctx.still ? 4 : 25) : 0) + 1.5 * blocks.filter((x) => x.from === null && x.m.cadence && isTight(x.m)).length;
    if (ctx.quick && isWide(goal.m)) s += 5;
    if (ctx.quick) s -= 30 * Math.max(0, w.items.reduce((a, x) => a + x.m.events.length - (x.elided ? 1 : 0), 0) / F - 1.25);
  }
  s -= PROMISE * broken(ctx, w).length;
  const means = ctx.settings.modulation.means, ways = new Set(w.items.map((x) => x.m.means).filter(Boolean));
  if (Array.isArray(means)) s += 12 * means.filter((id) => ways.has(id)).length; else if (means) s += 2 * [...ways].filter((id) => id !== 'pivot').length;
  return s;
}

/** Does the piece rise and fall? It opens calmly, is fullest of colour before the last return, and a coda is calm again [D]. */
function curve(ctx, w) {
  const bars = w.phrases.at(-1).from + w.phrases.at(-1).bars, tension = w.phrases.map((p, i) => {
    const own = w.items.filter((x) => x.phrase === i), heat = own.reduce((a, x) => a + (x.m.idiom === 'chromatic' ? 1 : 0) + 0.15 * x.m.difficulty, 0) / own.length;
    return heat + (p.relation === w.home.relation ? 0 : ctx.settings.key.mode === 'major' && far(p.relation, 'major') ? 0.6 : 0.3);
  });
  const middle = tension.filter((_, i) => { const at = (w.phrases[i].from + w.phrases[i].bars) / bars; return at > 0.4 && at < 0.9; });
  return (middle.length ? 2.5 * (Math.max(...middle) - tension[0]) : 0) - (w.phrases.at(-1).close === 'coda' ? tension.at(-1) : 0);
}

function romanticPlans(ctx, form, F) {
  const { seed, bars, genre } = ctx.settings, plans = dramaticPlans(form, F, { coda: !ctx.rules.some((r) => r.whole || r.at === 'wait') && (ctx.rules.some((r) => r.at === 'coda') || bars >= 24 && (genre === 'waltz' || makeRng(seed, 'coda').next() <= (genre === 'mazurka' ? MAZURKA_SHARE : CODA_SHARE))), must: ctx.rules.some((r) => r.at === 'coda'), pedal: !ctx.rules.some((r) => r.at === 'wait') && makeRng(seed, 'home').next() <= PEDAL_SHARE });
  if (!ctx.quick || form.id === 'ground') return plans.length > 1 ? [...plans.slice(0, -1).map(freshClose), plans.at(-1)] : withFresh(plans[0]);
  // Quick pieces have long phrases, too long to come back by halves: for a coda the middle part of a song gives up four bars and the tune returns whole.
  if (form.id === 'rondo' && F === 32) return (plans[0].at(-1)[1].endsWith('c') ? ['a4f z4c', 'a4f a4f'] : ['a4f a4f', 'a4f z4c']).map(quickRondo); // the other one stays in reserve
  const plain = longPhrases(plans.at(-1), planOf(form, F / 2), parsePhrase), n = plain.length, whole = n > 3 && /^[a-z]+8f$/.test(plain[n - 1][1]) && /^[a-z]+8f@[nop]$/.test(plain[n - 2][1]);
  const joined = () => longPhrases(plans[0], null, parsePhrase).map(([l, x], i) => [l, i === n - 1 ? x.replace(/q(?=\d)/g, '') : x]);
  const late = !plans[0].at(-1)[1].endsWith('c') ? null : whole ? plain.map(([l, x], i) => [l, i === n - 2 ? x.replace('8', '4') : i === n - 1 ? `${x} z4c` : x]) : joined();
  return [...(late ? [late] : []), ...withFresh(plain)];
}
/** A quick rondo of 32 bars [D]: a short refrain, room for the couplets, and at the end a coda or the refrain twice. */
const quickRondo = (end) => [['A', 'a4f'], ['B', 'b8f@n'], ['A', 'a4f'], ['C', 'c8f@o'], ['A', end]];
const withFresh = (plan) => (String(freshClose(plan)) === String(plan) ? [plan] : [freshClose(plan), plan]);
/** What the last close may be: other colours over the same bass, and now and then one that is first denied. */
function closesFor(ctx, loosen) {
  const { settings, home, frame, weightOf } = ctx, fits = (m) => m.minVoices <= settings.texture.voices && m.difficulty <= Math.max(3, ctx.level) && (ctx.quick ? isWide(m) || isLight(m) || isShortLead(m) : m.layout !== 'full');
  const all = settings.closing === 'auto' && ctx.level > 2 ? movesFor(home.mode, frame, 'romantic').filter((m) => m.cadence && fits(m)) : [];
  ctx.colours = all.filter((m) => !PUT_OFF.includes(m.block) && (weightOf[m.block] || (m.idiom === 'chromatic' && ctx.style.closing.includes(m.block))) && !isTight(m));
  ctx.putOff = new Set(PUT_OFF.filter((id) => !weightOf[id]));
  if (loosen || makeRng(settings.seed, 'put off').next() >= PUT_OFF_SHARE) return;
  ctx.closing = [...ctx.closing.filter((o) => !ctx.putOff.has(o.m.block)), ...all.filter((m) => ctx.putOff.has(m.block)).map((m) => ({ m, w: 30, sel: false }))];
}

/** Best plans in this form, best first, in the shape of plan.js. */
export function formCandidates(settings, form, rng, options = {}) {
  const quick = byTheBar(settings), list = candidates(settings, form, rng, { ...options, quick, ...(quick ? { keep: 42 } : {}) });
  return quick && !list.length ? candidates(settings, form, rng, options) : list; // rather crowded bars than no form
}
function candidates(settings, form, rng, { tries = TRIES, keep = 24, loosen = 0, quick = false } = {}) {
  const ctx = context(settings, loosen ? 1 : 0, loosen, quick), rules = rulesFor(settings); if (ctx) {
    ctx.rules = rules;
    for (const r of rules) for (const id of r.not ?? (r.most ? r.any : [])) (ctx.barred ??= new Map()).set(id, Boolean(r.most)); // true: only where it is waited for
  }
  const F = settings && ctx?.F, still = form.id === 'ground', romantic = settings.language === 'romantic', plans = !ctx || !planOf(form, F) ? [] : romantic ? romanticPlans(ctx, form, F) : [planOf(form, F)];
  if (!plans.length) return [];
  if (romantic) closesFor(ctx, loosen);
  const extra = context(settings, 0, 2, quick)?.opening ?? []; // short phrases need short openings
  ctx.opening = [...ctx.opening, ...extra.filter((o) => !ctx.opening.some((q) => q.m.no === o.m.no)).map((o) => ({ ...o, w: o.w * 0.2 }))];
  if (settings.closing === 'auto' && inLanguage('cad_simple', settings.language ?? 'baroque')) // and sometimes the shortest close
    ctx.closing = [...ctx.closing, ...(context({ ...settings, closing: 'cad_simple' }, 0, 0, quick)?.closing ?? []).filter((o) => o.m.block === 'cad_simple' && !ctx.closing.some((q) => q.m.no === o.m.no)).map((o) => ({ ...o, w: 0.15 }))];
  const goal = rules.find((r) => r.at === 'goal')?.any, only = (list, of) => { const own = list.filter((o) => goal?.includes(of(o).block)); return own.length ? own : list; };
  ctx.closing = only(ctx.closing, (o) => o.m); if (ctx.colours) ctx.colours = only(ctx.colours, (m) => m);
  ctx.still = still; // a ground of four bars has no room for more: its short close comes four times and is the theme
  ctx.homeId = settings.key.mode === 'major' ? 'I' : 'i';
  const search = (sections, count, most, patience = 5) => {
    const found = new Map();
    // In minor one draw of keys holds for the search, or the plans with most colour would always win; if it finds nothing, others are tried.
    const keys = settings.language === 'romantic' && settings.key.mode === 'minor' && !Array.isArray(settings.modulation.means) ? chooseKeys(ctx, rng, sections) : null;
    for (let n = 0; n < count || (!found.size && n < patience * count); n++) {
      const w = build(ctx, rng, sections, still, n < count ? keys : null);
      if (!w) continue;
      const id = w.items.map((x) => `${x.m.id}${x.m.layout ?? ''}${x.m.alt}${x.key.relation}${x.elided}`).join();
      if (!found.has(id)) found.set(id, { w, score: score(ctx, w) });
    }
    return [...found.values()].sort((a, b) => b.score - a.score).slice(0, most).map(({ w, score: s }) => ({ score: s, unheard: broken(ctx, w).length, home: ctx.home, moves: w.items.map((x) => x.m), plan: toPlan(ctx, w, still, form) }));
  };
  if (plans.length < 2) return search(plans[0], tries, keep);
  // Romantic: the richer plan first; the plain one stays in reserve, so that a form is lost no more often than without it.
  ctx.afterthoughts = movesFor(ctx.home.mode, ctx.frame, settings.language).filter((m) => BLOCK_BY_ID[m.block].coda && m.minVoices <= settings.texture.voices).map((m) => ({ m, w: ctx.weightOf[m.block] ? 3 : 1, sel: false }));
  const lost = (c) => c.plan.dropped.filter((d) => !d.startsWith('relaxed')).length, plain = plans.pop(), rich = plans.map((p) => () => search(p, tries, keep, 2)).reduce((got, next) => (got.length ? got : next()), []);
  const whole = rich.some((c) => !lost(c)), worth = (c) => (c.plan.form.phrases.at(-1).close === 'coda' && !lost(c) ? { ...c, score: c.score + CODA_WORTH } : c); // what the player chose to practise weighs more than a coda
  return [...rich.map(worth), ...search(plain, whole ? tries / 4 : tries, keep)].sort((a, b) => lost(a) - lost(b));
}
