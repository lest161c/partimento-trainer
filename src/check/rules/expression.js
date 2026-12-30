// Can the marks of expression be printed and played? Only romantic pieces have any (SPEC-FORMS.md).
import { cmp } from '../../shared/fraction.js';

const DYNAMICS = ['pp', 'p', 'mp', 'mf', 'f', 'ff'];
export function expression(cx) {
  const { ex } = cx, x = ex.expression, say = (text, at = [0, 1]) => cx.report('expression', 'error', text, at, ex.length, [], [], null);
  if (!x) return;
  if (ex.settings.language !== 'romantic') say('Only a romantic piece has marks of expression');
  const within = (t) => cmp(t, [0, 1]) >= 0 && cmp(t, ex.length) <= 0;
  if (!x.dynamics.length || cmp(x.dynamics[0].at, [0, 1]) !== 0) say('The piece begins without a dynamic');
  for (const m of [...x.dynamics, ...x.words, ...x.accents]) if (!within(m.at) || cmp(m.at, ex.length) === 0) say('A mark stands outside the piece', m.at);
  x.dynamics.forEach((d, i) => { if (!DYNAMICS.includes(d.mark) || (i && cmp(x.dynamics[i - 1].at, d.at) >= 0)) say('Two dynamics at once, or an unknown one', d.at); });
  for (const list of [x.hairpins, x.slowing]) list.forEach((h, i) => {
    if (!within(h.from) || !within(h.to) || cmp(h.from, h.to) >= 0) say('A hairpin or a slowing has no length or leaves the piece', h.from);
    if (i && cmp(list[i - 1].to, h.from) > 0) say('Two hairpins or slowings overlap', h.from);
  });
  for (const h of x.hairpins) if (x.dynamics.some((d) => cmp(d.at, h.from) > 0 && cmp(d.at, h.to) < 0)) say('A dynamic stands inside a hairpin', h.from);
  for (const a of x.accents) if (!ex.notes.S?.some((n) => n.pitch && !n.tieStop && cmp(n.start, a.at) === 0)) say('An accent has no note', a.at);
}
