// Deterministic random numbers. Never use Math.random or Date in src/engine or src/check.
export function hash32(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}
/** Independent stream per label: rng(seed, 'plan', attempt). */
export function rng(seed, ...labels) {
  let a = hash32([seed >>> 0, ...labels].join('|'));
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (n) => Math.floor(next() * n),
    pick: (list) => list[Math.floor(next() * list.length)],
    /** items: [{weight, ...}] with weight >= 0 and a positive sum */
    weighted: (items) => {
      let r = next() * items.reduce((s, x) => s + x.weight, 0);
      for (const x of items) if ((r -= x.weight) < 0) return x;
      return items[items.length - 1];
    },
  };
}
