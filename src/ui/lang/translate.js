// Turns the English of the interface into another language. The program is written in English throughout; a language is one file of
// words, rules and note names (see de.js). A text is looked up whole, then by rule, then sentence by sentence, then as a list of names.
/** "A major chord" is no key. */
const KEY = /\b([A-G])(♭|♯|-flat|-sharp|b|#)? (major|minor|Dorian|Phrygian|Lydian|Mixolydian|Aeolian|Ionian)\b(?! (?:chord|third|sixth|scale|key|triad|seventh|cadence|clausula|half))/g;
/** A note or the root of a chord; only looked for where a rule says that there is one. */
const NOTE = /\b([A-G])(♭♭|bb|##|\u{1D12B}|\u{1D12A}|♭|♯|b|#)?(?=m\b|m\d|maj|sus|ø|[^A-Za-z♭♯#]|$)/gu;
const SIGN = { '-flat': '♭', b: '♭', '-sharp': '♯', '#': '♯', '♭♭': '\u{1D12B}', bb: '\u{1D12B}', '##': '\u{1D12A}' };
const HOLE = /\{k\}|#/g;
const QUOTED = /^"([^"]+)"$/;
const MARK = /\b[A-G](?:♭|♯|-flat|-sharp|b|#)? (?:major|minor|Dorian|Phrygian|Lydian|Mixolydian|Aeolian|Ionian)\b(?! (?:chord|third|sixth|scale|key|triad|seventh|cadence|clausula|half))|\d+(?:\/\d+)?/g;
/** "12 bars in G major" -> "# bars in {k}"; the parts taken out go back in the same order. */
export const maskOf = (text) => text.replace(MARK, (m) => (/^\d/.test(m) ? '#' : '{k}'));

/** The reader's own words inside a sentence (a title, a name) between two invisible signs, which Unicode has for foreign text: they stay as they are. */
export const untouched = (text) => `\u2068${text}\u2069`;
const OWN = /\u2068[^\u2068\u2069]*\u2069/g;

/** @param {{words:Object<string,string>, same:string[], rules:[RegExp,string][], key:(step:string, sign:string, mode:string)=>string, and:string, or:string, quote:(text:string)=>string}} lang */
export function translator(lang) {
  const exact = new Map([...lang.same.map((x) => [x, x]), ...Object.entries(lang.words)]), loose = new Map([...exact].map(([k, v]) => [k.toLowerCase(), v]));
  const keys = (text) => text.replace(KEY, (_, step, sign = '', mode) => lang.key(step, SIGN[sign] ?? sign, mode)), notes = (text) => text.replace(NOTE, (_, step, sign = '') => lang.note(step, SIGN[sign] ?? sign));
  const known = new Map();
  /** One phrase from the word list, or null. */
  function phrase(text) {
    const mask = maskOf(text); let found = exact.get(mask);
    if (found === undefined) {
      found = loose.get(mask.toLowerCase());
      if (found === undefined) return null;
      // English writes a name small in the middle of a sentence; the other language then does so with its adjectives.
      if (/^[a-z]/.test(mask) && lang.small?.test(found)) found = found[0].toLowerCase() + found.slice(1);
      else if (/^[A-Z]/.test(mask)) found = found[0].toUpperCase() + found.slice(1);
    }
    const parts = text.match(MARK) ?? []; let i = 0;
    return found.replace(HOLE, (hole) => (parts[i] === undefined ? hole : keys(parts[i++])));
  }
  /** Nothing to translate: signs, form letters, degrees in Roman numerals. */
  const silent = (text) => !/[A-Za-z]{2}/.test(text) || /^[A-Z]{2,6}$/.test(text) || /^[♭♯ivIV°ø+–…., \d/]+$/.test(text), rest = (text) => text.replace(KEY, '');
  /** Names joined by commas, "and", "or", brackets. The longest known run wins, because some names contain a comma themselves. */
  function list(text, missing) {
    const said = []; // a quoted name is one bit, whatever stands in it
    const bits = text.replace(/"[^"]*"/g, (q) => `\uE000${said.push(q) - 1}\uE001`).split(/(, | and | or |; |: | \(|\) |\)$|^\(| · |\. (?=[A-Z(\uE000])|\.$)/)
      .map((b) => b.replace(/\uE000(\d+)\uE001/g, (_, i) => said[i]));
    if (bits.length < 2) return null;
    let out = '', hit = false;
    for (let i = 0; i < bits.length;) {
      let to = 0, found = null;
      if (i % 2 === 0 && bits[i]) for (let j = bits.length - (bits.length % 2 ? 1 : 2); j >= i; j -= 2) { if (i === 0 && j >= bits.length - 1 && bits.length > 1) continue; const f = phrase(bits.slice(i, j + 1).join('')); if (f !== null) { found = f; to = j + 1; break; } }
      if (found !== null) { out += found; hit = true; i = to; continue; }
      if (i % 2) out += bits[i].replace(' and ', ` ${lang.and} `).replace(' or ', ` ${lang.or} `);
      else if (QUOTED.test(bits[i]) || lang.rules.some(([r]) => r.test(bits[i]))) { out += turn(bits[i], missing); hit = true; }
      else { const k = keys(bits[i]); if (k !== bits[i]) hit = true; if (!silent(rest(bits[i]))) missing.push(bits[i]); out += k; }
      i++;
    }
    return hit ? out : null;
  }
  function turn(text, missing) {
    if (!text) return text;
    const whole = phrase(text); if (whole !== null) return whole;
    const lead = /^[.,;:] +/.exec(text)?.[0]; if (lead) return lead + turn(text.slice(lead.length), missing);
    const end = /[.:!?…,]$/.exec(text)?.[0];
    if (end) { const f = phrase(text.slice(0, -1)); if (f !== null) return f + end; if (end === ',') return turn(text.slice(0, -1), missing) + end; }
    // Several ways to take the text apart: the one that leaves least in English counts, the first of them if they are equal.
    let best = null;
    const attempt = (way) => { const left = [], out = way(left); if (out !== null && (!best || left.length < best.left.length)) best = { out, left }; return best?.left.length === 0; };
    const ways = [];
    const quoted = QUOTED.exec(text); if (quoted) ways.push((m) => lang.quote(turn(quoted[1], m)));
    const sentences = text.split(/(?<=[a-zIV°\d)"♭♯][.!?]"?) +(?=[A-Z"(\d])/);
    if (sentences.length > 1) ways.push((m) => sentences.map((s) => turn(s, m)).join(' '));
    for (const [rule, to] of lang.rules) { const m = rule.exec(text); if (m) ways.push((left) => to.replace(/([$&])(\d)/g, (_, kind, n) => (m[n] === undefined ? '' : kind === '&' ? notes(m[n]) : turn(m[n], left)))); }
    ways.push((m) => list(text, m));
    ways.some(attempt);
    if (best) { missing.push(...best.left); return best.out; }
    const k = keys(text); if (!silent(rest(text))) missing.push(text);
    return k;
  }
  /** The text in the other language; what is not known stays as it is. `missing` collects it. */
  return function say(text, missing = null) {
    if (text.includes('\u2068')) { // one letter of the private range stands for each of them meanwhile
      const own = []; const out = say(text.replace(OWN, (m) => (own.length < 200 ? String.fromCharCode(0xe100 + own.push(m) - 1) : m)).replaceAll('\u2068', ''), missing);
      return out.replace(/[\ue100-\ue1c7]/g, (c) => own[c.charCodeAt(0) - 0xe100] ?? c);
    }
    if (missing) return turn(text, missing);
    if (!known.has(text)) { if (known.size > 20000) known.clear(); known.set(text, turn(text, [])); }
    return known.get(text);
  };
}
