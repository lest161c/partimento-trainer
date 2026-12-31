// Is the form there that the exercise claims? SPEC-FORMS.md. Judges the sounding notes: closes, keys, and what comes back.
import { FORM_BY_ID } from '../../shared/forms.js';
import { isKeyCadence } from '../../shared/catalogue.js';
import { cmp, sub, toNumber } from '../../shared/fraction.js';
import { dia, midi, pcDegree } from '../../shared/pitch.js';
import { endOf } from '../context.js';

export function form_sections(cx) {
  const { ex } = cx, wish = ex.settings.form, say = (text, p, severity = 'error') => cx.report('form_sections', severity, text, p?.start ?? [0, 1], p?.end ?? ex.length, [], [], null);
  const name = FORM_BY_ID[wish?.id]?.label ?? wish?.scheme;
  if (!ex.form) {
    if (wish && !['free', 'auto'].includes(wish.id)) say(`"${name}" was chosen but ${ex.plan.dropped.includes(`form:${wish.id}`) ? 'did not fit' : 'is missing'}`, null, ex.plan.dropped.includes(`form:${wish.id}`) || !ex.plan.items.length ? 'warning' : 'error'); // a piece from the shelf has no plan any more
    return;
  }
  const { sections: S, phrases: P, id } = ex.form;
  if (wish && !['auto', id].includes(wish.id)) say(`The form is ${id}, not ${wish.id}`);
  for (const list of [S, P]) list.forEach((p, i) => { if (cmp(p.start, i ? list[i - 1].end : [0, 1]) !== 0) say('The parts do not follow each other', p); });
  if (cmp(P.at(-1).end, ex.length) !== 0) say('The form does not fill the piece');
  P.forEach((p, i) => {
    const rest = sub(p.end, cx.frameBar), goal = ex.harmonies.find((h) => cmp(h.start, rest) === 0), what = `Phrase ${i + 1}`;
    if (!goal) { say(`${what} does not come to rest in its last bar`, p); return; }
    const closing = ex.blocks.filter((b) => !b.id.startsWith('mod_') && cmp(b.end, p.end) === 0 && cmp(b.start, rest) < 0).at(-1), key = closing?.key ?? goal.key, bass = pcDegree(key, cx.pitchAt('B', goal.start));
    if (p.close === 'full' && !(closing && isKeyCadence(closing.id, closing.variant) && bass === '1')) say(`${what} should close with a cadence`, p);
    if (p.close === 'half' && bass !== '5') say(`${what} should stay open on the dominant`, p);
    if (p.close === 'coda') {
      const own = ex.blocks.filter((b) => cmp(b.start, p.start) >= 0);
      if (i < P.length - 1 || !own.length || own.some((b) => b.role !== 'coda') || !['1'].includes(bass)) say(`${what} should be a coda over the tonic after the last cadence`, p);
    }
    if (p.like === null) return;
    // the bass again, step by step, and with it the top voice
    const own = heard(cx, p), old = heard(cx, P[p.like]);
    const turns = [p, P[p.like]].some((q) => ex.blocks.some((b) => b.id.startsWith('mod_') && cmp(b.start, q.start) > 0 && cmp(b.end, q.end) <= 0)); // the way out begins in the bar where the head ends
    let n = 0;
    while (n < own.length && n < old.length && own[n].bass === old[n].bass && own[n].at === old[n].at) n++;
    const upTo = n < own.length ? own[n].at : toNumber(sub(p.end, p.start)), size = toNumber(sub(p.end, p.start)), bar = toNumber(cx.frameBar);
    // Romantic: before the last close of the piece the preparation may enter in the middle of the second bar, so that the dominant gets a bar of its own.
    const closes = ex.settings.language === 'romantic' && size > 3 * bar && P.findLast((q) => q.close !== 'coda') === p && p.close === 'full';
    if (p.whole ? upTo < size - bar - 1e-6 : upTo < Math.min(size / 2, 2 * bar) - (turns ? bar : closes ? bar / 2 : 0) - 1e-6) { say(`${what} should bring back phrase ${p.like + 1}, but its bass is another one`, p); return; }
    if (id === 'ground') {
      if (own.length > 3 && own.every((x, k) => x.midi === old[k]?.midi)) say(`Variation ${i + 1} has the same top voice as the theme`, p, 'info');
      return;
    }
    const pairs = own.slice(0, n).map((x, k) => [x, old[k]]).filter(([a, b]) => a.top !== null && b.top !== null), same = pairs.filter(([a, b]) => a.over === b.over).length;
    if (pairs.length > 2 && same < 0.6 * pairs.length) say(`${what} brings back the bass of phrase ${p.like + 1}, but hardly its melody`, p, 'warning');
  });
}
/** Harmonies of a phrase up to its last chord: place, bass as a degree, top voice. The first bar may still carry the link before it. */
function heard(cx, p) {
  const key = cx.ex.blocks.find((b) => !b.id.startsWith('mod_') && cmp(b.start, p.start) >= 0 && cmp(b.end, p.end) <= 0)?.key;
  return cx.ex.harmonies.filter((h) => cmp(h.start, p.start) >= 0 && cmp(endOf(h), p.end) <= 0 && cmp(h.start, sub(p.end, cx.frameBar)) <= 0).map((h) => {
    const b = cx.pitchAt('B', h.start), s = cx.pitchAt('S', h.start);
    return { at: toNumber(sub(h.start, p.start)), bass: b && key && pcDegree(key, b).slice(-1), // the step only: a raised 7 in minor is the 7 of major
      top: s && pcDegree(key ?? h.key, s), over: s && b && (dia(s) - dia(b) + 70) % 7, midi: s && midi(s) };
  });
}
