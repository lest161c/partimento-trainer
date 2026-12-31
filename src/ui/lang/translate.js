// Turns the English of the interface into another language. The program is written in English throughout; a language is one file of
// words, rules and note names (see de.js). A text is looked up whole, then by rule, then sentence by sentence, then as a list of names.
/** "A major chord" is no key. */
const KEY = /\b([A-G])(♭|♯|-flat|-sharp)? (major|minor)\b(?! (?:chord|third|sixth|scale|key|triad|seventh))/g;
const HOLE = /\{k\}|#/g;
const MARK = /\b[A-G](?:♭|♯|-flat|-sharp)? (?:major|minor)\b(?! (?:chord|third|sixth|scale|key|triad|seventh))|\d+(?:\/\d+)?/g;
/** "12 bars in G major" -> "# bars in {k}"; the parts taken out go back in the same order. */
export const maskOf = (text) => text.replace(MARK, (m) => (/^\d/.test(m) ? '#' : '{k}'));

/** @param {{words:Object<string,string>, same:string[], rules:[RegExp,string][], key:(step:string, sign:string, mode:string)=>string, and:string, or:string}} lang */
export function translator(lang) {
  const exact = new Map([...lang.same.map((x) => [x, x]), ...Object.entries(lang.words)]), loose = new Map([...exact].map(([k, v]) => [k.toLowerCase(), v]));
  const keys = (text) => text.replace(KEY, (_, step, sign = '', mode) => lang.key(step, { '-flat': '♭', '-sharp': '♯' }[sign] ?? sign, mode));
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
  const silent = (text) => !/[A-Za-z]{2}/.test(text) || /^[A-Z]{2,6}$/.test(text) || /^[♭♯ivIV° ]+$/.test(text);
  /** Names joined by commas, "and", "or", brackets. The longest known run wins, because some names contain a comma themselves. */
  function list(text, missing) {
    const bits = text.split(/(, | and | or |; |: | \(|\) |\)$|^\(| · |\. (?=[A-Z(])|\.$)/);
    if (bits.length < 2) return null;
    let out = '', hit = false;
    for (let i = 0; i < bits.length;) {
      let to = 0, found = null;
      if (i % 2 === 0 && bits[i]) for (let j = bits.length - (bits.length % 2 ? 1 : 2); j >= i; j -= 2) { if (i === 0 && j >= bits.length - 1 && bits.length > 1) continue; const f = phrase(bits.slice(i, j + 1).join('')); if (f !== null) { found = f; to = j + 1; break; } }
      if (found !== null) { out += found; hit = true; i = to; continue; }
      if (i % 2) out += bits[i].replace(' and ', ` ${lang.and} `).replace(' or ', ` ${lang.or} `);
      else if (lang.rules.some(([r]) => r.test(bits[i]))) { out += turn(bits[i], missing); hit = true; }
      else { const k = keys(bits[i]); if (k !== bits[i]) hit = true; else if (!silent(bits[i])) missing.push(bits[i]); out += k; }
      i++;
    }
    return hit ? out : null;
  }
  function turn(text, missing) {
    if (!text) return text;
    const whole = phrase(text); if (whole !== null) return whole;
    const lead = /^[.,;:] +/.exec(text)?.[0]; if (lead) return lead + turn(text.slice(lead.length), missing);
    const end = /[.:!?…,]$/.exec(text)?.[0];
    if (end) { const f = phrase(text.slice(0, -1)); if (f !== null) return f + end; }
    for (const [rule, to] of lang.rules) {
      const m = rule.exec(text);
      if (m) return to.replace(/\$(\d)/g, (_, n) => (m[n] === undefined ? '' : turn(m[n], missing)));
    }
    const sentences = text.split(/(?<=[a-z\d)"♭♯][.!?]"?) +(?=[A-Z"(\d])/);
    if (sentences.length > 1) return sentences.map((s) => turn(s, missing)).join(' ');
    const names = list(text, missing); if (names !== null) return names;
    const k = keys(text); if (k === text && !silent(text)) missing.push(text);
    return k;
  }
  /** The text in the other language; what is not known stays as it is. `missing` collects it. */
  return (text, missing = null) => {
    if (missing) return turn(text, missing);
    if (!known.has(text)) { if (known.size > 20000) known.clear(); known.set(text, turn(text, [])); }
    return known.get(text);
  };
}
