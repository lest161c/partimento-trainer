// What a listener has to hear in a romantic combination, and where: its name is a promise. The planning of the form (src/engine/form-plan.js)
// puts plans that keep it first; tests/heard.test.js holds every seed to it.
import { meansOf } from './modulations.js';

/** A rule: one of `any` (blocks, or "means:x" for a way of changing the key) stands `at`
 *  start = the first block, first = in the first part, later = in a part after the first, middle = in no outer part, last = in the last part,
 *  goal = the last cadence, coda = after it, wait = directly before the last part (or, where the first part does not return, before the last phrase), or anywhere;
 *  `times` = in so many places (default 1), `most` = in no more, `bars` = at least so long. `not`: blocks that have no place in the piece; `whole`: the first part comes back whole, no coda takes the place of its end. */
const at = (any, place = 'any', more = {}) => ({ any: any.split('|'), at: place, ...more });
const round = (ids) => [at(ids, 'start'), at(ids, 'later')];
export const HEARD = {
  rom_first: round('rom_ctdim'),
  rom_cadences: [at('rom_aug6'), at('rom_neapolitan'), at('rom_thirteenth')],
  rom_chromatic: [at('rom_omnibus'), at('rom_mediant'), at('rom_ctdim|rom_dominants')],
  rom_song_plan: [...round('rom_round|rom_climb|rom_sigh6|rom_mediant'), at('rom_dominants|rom_neapolitan', 'middle')],
  rom_nocturne_plan: [...round('ped_tonic|rom_climb|rom_sigh6'), at('rom_mediant|rom_dominants'), at('rom_aug6|rom_neapolitan', 'goal')],
  rom_waltz_plan: [...round('rom_ctdim|rom_round|rom_sigh6'), at('rom_thirteenth', 'goal')],
  rom_mazurka_plan: [at('rom_ctdim|rom_round|rom_sigh6'), at('rom_dominants|rom_neapolitan')],
  rom_funeral: [...round('rom_ctdim|rom_round|rom_sigh6|ped_tonic'), at('rom_neapolitan', 'last')],
  rom_fantasia_plan: [at('rom_ctdim|rom_climb|rom_inner', 'start'), at('rom_ctdim|rom_climb|rom_inner', 'last'), at('rom_neapolitan|rom_dominants'), at('rom_aug6'), at('rom_thirteenth')],
  rom_minor_colour: [at('rom_minor_plagal', 'any', { times: 2 }), at('rom_minor_plagal', 'last')],
  rom_creeping: [at('rom_inner|rom_creep', 'start'), at('seq_chromatic|rom_omnibus', 'last')],
  rom_old_new: [at('sch_fonte|seq_romanesca', 'first'), at('rom_dominants|seq_fifths|seq_down3_up2', 'last')],
  rom_sighs: [at('rom_round|rom_sigh6|ro_down', 'start'), at('sus_43|sus_98|sus_76', 'any', { times: 2 }), at('cad_deceptive|cad_evaded')],
  rom_long_wait: [at('ped_dominant', 'wait', { bars: 3 }), at('ped_dominant', 'any', { most: 1 }), { not: ['ped_tonic', 'sch_quiescenza'] }],
  rom_coda: [at('sch_quiescenza', 'coda'), at('rom_dominants')],
  rom_far_keys: [at('means:mediant', 'any', { times: 1 }), ...round('rom_round|rom_climb|rom_sigh6')],
  rom_enharmonic: [at('means:aug6_long')],
  rom_openings: round('rom_round|rom_climb|rom_inner|rom_sigh6'),
  rom_dominant_colours: [at('rom_ninth|rom_dim_dominant'), at('rom_thirteenth|rom_supertonic')],
  rom_sixths: [at('rom_french'), at('rom_aug6')],
  rom_descent: [{ whole: true }, at('rom_creep', 'first'), at('rom_dim_chain', 'middle'), at('rom_creep', 'last')],
  rom_put_off: [at('rom_deceptive|rom_evaded', 'goal')],
  rom_lingering: [at('rom_sigh|rom_farewell', 'goal')],
  rom_from_afar: round('rom_away'),
  rom_epilogue: [at('rom_ninth'), at('rom_afterthought', 'coda')],
};
/** The rules that the chosen blocks can keep: somebody who takes a block away does not want to hear it. */
export const rulesFor = (settings) => (HEARD[settings?.idea] ?? []).map((r) => (!r.any ? r : { ...r, any: r.any.filter((id) => id.startsWith('means:') || settings.blocks.some((b) => b.id === id)) })).filter((r) => !r.any || r.any.length);

/** Does the name of a rule mean this block? "means:aug6" is any change of key of that kind, "means:aug6_long" only its long form. */
const names = (id, block, variant) => (!id.startsWith('means:') ? block === id : /^mod_/.test(block) && (meansOf(variant) === id.slice(6) || variant.includes(`/${id.slice(6)}`)));
/** The rules that a row of blocks breaks. `items`: [{ id, variant, bars, section, phrase }], `goal`: index of the last cadence, `sections`: their letters. */
export function unheard(rules, { items, goal, sections }) {
  const last = sections.length - 1, coda = items.slice(goal + 1), returns = last > 0 && sections[last][0] === sections[0][0];
  const is = (r, x) => r.any.some((id) => names(id, x.id, x.variant)) && (!r.bars || x.bars >= r.bars);
  const wait = items.findLastIndex((x, i) => i < goal && (returns ? x.section < last : x.phrase < items[goal].phrase));
  const place = { start: (x, i) => i === 0, first: (x) => x.section === 0, later: (x) => x.section > 0, middle: (x) => x.section > 0 && x.section < last, last: (x) => x.section === last, goal: (x, i) => i === goal, coda: (x) => coda.includes(x), wait: (x, i) => i === wait, any: () => true };
  return rules.filter((r) => {
    if (r.whole) return coda.length > 0;
    if (r.not) return items.some((x) => r.not.includes(x.id));
    const n = items.filter((x, i) => is(r, x) && place[r.at](x, i)).length;
    return r.most ? n > r.most : n < (r.times ?? 1);
  });
}
/** For the phrase that is being written: does a rule want this block here? (move, number of moves before it in the phrase, does it end the phrase?) */
export function wantedAt(rules, { i, goal, section, sections, coda }) {
  const last = sections.length - 1, here = { first: section === 0, later: section > 0, middle: section > 0 && section < last, last: section === last, coda, any: true };
  const own = rules.filter((r) => r.any && !r.most && (here[r.at] || (r.at === 'start' && i === 0) || (r.at === 'goal' && i === goal) || r.at === 'wait'));
  return (m, n, ends) => own.some((r) => r.any.some((id) => names(id, m.block, m.variant)) && (!r.bars || m.bars >= r.bars) && (r.at !== 'start' || n === 0) && (!['goal', 'wait'].includes(r.at) || ends));
}
/** The same for a finished exercise: in words, or an empty list. */
export function missing(ex) {
  const from = (b) => b.start[0] / b.start[1], within = (list, t) => list.findLastIndex((s) => from(s) <= t + 1e-9), { sections, phrases } = ex.form ?? { sections: [{ letter: 'A', start: [0, 1] }], phrases: [{ start: [0, 1] }] };
  const frame = (ex.metre === '12/8' ? 6 : ex.metre === '6/8' || ex.metre === '3/4' ? 3 : 4);
  const items = ex.blocks.map((b) => { const t = from(b), at0 = t + (ex.blocks[b.index - 1] && from(b) < ex.blocks[b.index - 1].end[0] / ex.blocks[b.index - 1].end[1] - 1e-9 ? 1e-6 : 0); return { id: b.id, variant: b.variant, bars: (b.end[0] / b.end[1] - t) / frame, phrase: b.phrase ?? within(phrases, at0 + 1e-6), section: b.section ?? within(sections, at0 + 1e-6) }; });
  return unheard(rulesFor(ex.settings), { items, goal: ex.blocks.findLastIndex((b) => b.role === 'closing'), sections: sections.map((s) => s.letter) }).map((r) => (r.whole ? 'no coda' : r.not ? `no ${r.not.join(' or ')}` : `${r.any.join(' or ')} at ${r.at}${r.most ? ` at most ${r.most}` : r.times ? ` ${r.times} times` : ''}${r.bars ? ` for ${r.bars} bars` : ''}`));
}
