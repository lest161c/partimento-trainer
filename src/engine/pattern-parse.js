// Pattern notation, see SPEC section 3.
//   event  = [+|-] bass '(' tone ' ' tone ... ')'     bass = degree token or '~' (bass held, harmony changes)
//   tone   = [^|_] degree ['*' | '?']                 '*' = guide (top voice), '?' = may be omitted
//   '+'/'-' before the bass and '^'/'_' before the guide force the direction up/down; otherwise nearest, ties down.
export function parseEvents(text) {
  const re = /([+-]?)(~|[#b]?[1-7])\(([^)]*)\)/g;
  const out = [];
  let bass = null;
  const rest = text.replace(re, (_, dir, b, tones) => {
    const held = b === '~';
    if (!held) bass = b;
    if (bass === null) throw new Error(`pattern starts with ~: ${text}`);
    const ts = tones.trim().split(/\s+/).map((t) => {
      const m = /^([\^_]?)([#b]?[1-7])([*?]?)$/.exec(t);
      if (!m) throw new Error(`bad tone ${t} in ${text}`);
      return { degree: m[2], guide: m[3] === '*', optional: m[3] === '?', dir: m[1] === '^' ? 1 : m[1] === '_' ? -1 : 0 };
    });
    out.push({ bass, held, dir: dir === '+' ? 1 : dir === '-' ? -1 : 0, tones: ts });
    return '';
  });
  if (rest.trim()) throw new Error(`unparsed "${rest.trim()}" in ${text}`);
  return out;
}
/** 'auto' minor: degree 7 becomes #7 everywhere, all other tokens are unchanged. */
export const autoMinor = (text) => text.replace(/([#b]?)7/g, (m, a) => (a ? m : '#7'));
/** Event text for a mode, or null when the variant does not exist in that mode. */
export function eventsText(variant, mode) {
  if (mode === 'major') return variant.major ?? null;
  return variant.minor === 'auto' ? autoMinor(variant.major) : variant.minor ?? null;
}
export const parseSlots = (s) => s.trim().split(/\s+/).map(Number);
