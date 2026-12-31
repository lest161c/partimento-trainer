// Plan -> list of harmonies ("events") with time, key, ownership and the wanted top voice. Times in ticks: 12 per slot.
import { findMove } from './library.js';
import { METRES } from '../shared/constants.js';
import { standaloneLabel } from '../shared/catalogue.js';
import { degreePc, pcKey } from '../shared/pitch.js';
import { languageOf } from '../shared/languages.js';
import { rng } from '../shared/random.js';
export const TICKS = 12;

// Second regular top line for sequences ("another hand position"); per event a degree, minor uses #7 where it says 7!.
const LINES = {
  'seq_fifths/sevenths': '1 6 6 5 5 4 4 3', 'seq_fifths/broad': '1 6 6 5 5 4 4 3', 'seq_fifths/triads': '5 6 4 5 3 4 2 3',
  'seq_down3_up2/six_five': '3 3 2 2 1 1 7! 1', 'seq_down3_up2/ninths': '3 3 2 2 2 1 1 1 7! 7! 1',
  'seq_step56/to5': '3 3 4 4 5 5 6 6 7!', 'seq_step56/to8': '3 3 4 4 5 5 6 6 7 7 1 1 2 2 3',
  'seq_step76/to5': '3 3 2 2 1 1 7!', 'seq_step76/to1': '3 3 2 2 1 1 7 7 6 6 5 5 4 4 3',
  'seq_romanesca/triads': '3 2 1 7 6 5 6 5 5',
};

/** @returns {{events: object[], blocks: object[], solo: null|{notes: [string, number][], ticks: number}}}
 *  event: {bass, held, dir, tones, key, slots, tick, ticks, block, voicesMax, top, topFixed, topAfter, hint, melody, solo, joined} */
export function expandPlan(plan, settings, seed = 0) {
  const { frame } = METRES[settings.metre], spb = frame === 'd' ? 4 : 3;
  const random = rng(settings.seed, 'skeleton', seed), { preparedOnly } = languageOf(settings);
  const events = [], blocks = [], heard = new Map(), chosen = [], place = [];
  let slot = 0, solo = null;
  plan.items.forEach((item, index) => {
    const m = findMove(item, frame);
    const id = `${m.block}/${m.variant}`, isMod = item.block.startsWith('mod_');
    const old = item.elided ? events.pop() : null;
    if (old) slot -= old.slots;
    const start = slot;
    if (m.solo) { solo = { notes: m.solo, ticks: spb * TICKS }; slot += spb; }
    // which position: first statement as notated or free, later ones another one
    const again = item.copyOf !== undefined && item.variation === undefined ? chosen[item.copyOf] : null; // a return takes the same position
    const nth = heard.get(item.block) ?? 0;
    heard.set(item.block, nth + 1);
    // in three parts only this line sings the 5 of every 6/5
    const line = again ? again.line : !m.fixed && m.block.startsWith('seq_') && LINES[id] && ((id === 'seq_down3_up2/six_five' && settings.texture.voices < 4) || (nth + random.int(2)) % 2)
      ? LINES[id].split(' ').map((d) => (d === '7!' ? (item.key.mode === 'minor' ? '#7' : '7') : d)) : null;
    const triad = ['1', '3', '5'];
    const hint = again ? again.hint : isMod || m.fixed || m.block.startsWith('seq_') ? null : triad[(nth + random.int(3)) % 3];
    chosen.push({ line, hint }); place.push([]);
    m.events.forEach((e, i) => {
      const guide = line ? line[i] : e.tones.find((t) => t.guide).degree;
      const ev = {
        bass: e.bass, held: e.held, dir: e.dir, guideDir: line ? 0 : m.melody && i ? -1 : e.tones.find((t) => t.guide).dir, guideHard: Boolean(m.melody && i),
        tones: e.tones.map((t) => ({ degree: t.degree, optional: t.optional })),
        key: item.key, slots: m.slots[i], tick: slot * TICKS, ticks: m.slots[i] * TICKS, block: index, source: item.block, variant: m.variant,
        voicesMax: m.maxVoices, top: guide, topFixed: m.fixed, line: Boolean(line) || m.block.startsWith('seq_'), topFirst: null,
        hint: i === 0 ? hint : null, melody: m.melody?.[i]?.length > 1 ? m.melody[i] : null, solo: m.solo ? i : -1, soloLength: m.solo?.length ?? 0, first: i === 0,
        lastOfBlock: i === m.events.length - 1, topMust: null, recall: Boolean(item.recall),
        // a sequence keeps its model: the top voice may only be changed on its first and last chord
        strict: m.block.startsWith('seq_') && i > 0 && i < m.events.length - 1,
        parallel: e.parallel, idiom: m.idiom, preparedOnly, plain: Boolean(e.plain),
        whole: e.tones.length <= 3 && (m.idiom === 'chromatic' ? isMod || (settings.texture.voices === 4 && e.tones.some((t) => /^(b|#[^67])/.test(t.degree))) : isMod && m.means === 'risingfour' && e.bass === '#4' && settings.language === 'romantic'), // what makes the change, and an altered chord, must be heard complete
      };
      if (i === 0 && old) {
        ev.voicesMax = Math.max(ev.voicesMax, old.voicesMax, 4);
        ev.whole = ev.whole || (old.whole && e.tones.length <= 3);
        ev.dir = old.dir; ev.guideDir = old.guideDir; ev.parallel = old.parallel;
        const before = old.topMust ?? (old.topFixed ? pcKey(degreePc(old.key, old.top)) : null);
        const now = ev.topFixed ? pcKey(degreePc(ev.key, ev.top)) : null;
        if (before && now && before !== now) ev.topFirst = before; // split top voice
        else if (before && !now) { ev.topMust = before; }
        if (old.wish) ev.wish = old.wish;
        ev.joined = old.block; ev.joinedSource = old.source; ev.joinedKey = old.key;
      }
      if (i === 0 && old && index) place[index - 1][place[index - 1].length - 1] = events.length;
      place[index].push(events.length);
      events.push(ev);
      slot += m.slots[i];
    });
    // the first related key is confirmed with its own 1 on top, if the hand allows it
    if (item.role === 'confirm' && !plan.items.slice(0, index).some((x) => x.role === 'confirm')) events.at(-1).wish = pcKey(degreePc(item.key, '1'));
    if (item.goalTop && item.role !== 'closing' && events.at(-1).tones.some((t) => t.degree === '1')) { events.at(-1).topMust = pcKey(degreePc(item.key, '1')); }
    if (item.role === 'closing') events.at(-1).topMust = pcKey(degreePc(item.key, '1'));
    if (index === 0 && !m.fixed) {
      const pos = settings.texture.position;
      if (pos !== 'auto') { events[0].topMust = pcKey(degreePc(item.key, triad[pos - 1])); events[0].top = triad[pos - 1]; }
    }
    blocks.push({ index, id: item.block, variant: item.variant, role: item.role, start, end: slot, key: item.key, relation: item.relation,
      drilled: settings.blocks.some((b) => b.id === item.block), answerOf: m.solo ? index : null, label: item.recall ? 'Subject in the bass' : standaloneLabel(item.block, item.variant), solo: Boolean(m.solo), ...(item.copyOf !== undefined ? { copyOf: item.copyOf } : {}), ...(item.variation !== undefined ? { variation: item.variation } : {}) });
  });
  // which chord repeats which
  plan.items.forEach((item, index) => { if (item.copyOf !== undefined) place[index].forEach((at, i) => { const from = place[item.copyOf][i]; if (from < at && events[at].slots === events[from].slots) events[at].like = events[from].like ?? from; }); });
  return { events, blocks, solo, slots: slot };
}
