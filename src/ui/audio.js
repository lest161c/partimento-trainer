// Two computed sounds (a plucked string and a small organ) and eight recorded instruments. The recordings lie in the page as text (tools/build.mjs)
// and are unpacked when they are first chosen; until then, or if that fails, the computed sound plays.
import { RECORDED } from './sounds/index.js';
const hertz = (m) => 440 * 2 ** ((m - 69) / 12);
/** program = the nearest General MIDI instrument, for exported files. */
export const SOUNDS = [
  { id: 'plucked', label: 'Plucked string (computed)', program: 6 }, { id: 'organ', label: 'Small organ (computed)', program: 19 },
  { id: 'harpsichord', label: 'Harpsichord', program: 6 }, { id: 'lute', label: 'Harpsichord, lute stop', program: 6 }, { id: 'piano', label: 'Piano', program: 0 }, { id: 'harp', label: 'Harp', program: 46 },
  { id: 'chamber', label: 'Chamber organ', program: 19 }, { id: 'pipes', label: 'Pipe organ, soft', program: 19 }, { id: 'recorders', label: 'Recorders (an octave up)', program: 74 }, { id: 'strings', label: 'Strings', program: 48 },
];
const FALLBACK = { chamber: 'organ', pipes: 'organ', recorders: 'organ', strings: 'organ' };
const CLICK = 0.1; // every recording starts with a click at this time: decoders shift the beginning by different amounts
const SHIFT = { recorders: 12 };

export class Audio {
  constructor() { this.ctx = null; this.chosen = 'plucked'; this.live = new Set(); this.takes = new Map(); this.ready = new Map(); }
  get sound() { return this.chosen; }
  set sound(id) { if (id === this.chosen) return; this.chosen = id; this.unpack(id); }
  /** Decodes one instrument, once. */
  unpack(id) {
    if (!this.ctx || !RECORDED[id]) return Promise.resolve();
    if (!this.takes.has(id)) this.takes.set(id, (async () => {
      const text = globalThis.document?.getElementById(`sound-${id}`)?.textContent.trim();
      if (!text) return;
      const buffer = await this.ctx.decodeAudioData(Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer), data = buffer.getChannelData(0);
      let peak = 0;
      for (let i = 0; i < buffer.sampleRate * 0.18; i++) if (Math.abs(data[i]) > Math.abs(data[peak])) peak = i;
      this.ready.set(id, { buffer, late: peak / buffer.sampleRate - CLICK });
    })().catch((e) => console.warn(`The sound "${id}" could not be unpacked, a computed one plays instead.`, e)));
    return this.takes.get(id);
  }
  /** Must be called from a user action, else browsers keep the context silent. */
  async start() {
    if (!this.ctx) {
      const Ctx = globalThis.AudioContext;
      if (!Ctx) return;
      const ctx = this.ctx = new Ctx({ latencyHint: 'interactive' });
      const wave = (parts) => ctx.createPeriodicWave(new Float32Array(parts.length), Float32Array.from(parts));
      this.waves = {
        // A string plucked at about 1/7 of its length: the seventh partial is missing.
        plucked: wave([0, ...Array.from({ length: 24 }, (_, i) => Math.sin(((i + 1) * Math.PI) / 7) / (i + 1) ** 1.25)]),
        // Principal 8' and 4' with a little 2 2/3' and 2'.
        organ: wave([0, 1, 0.55, 0.16, 0.24, 0.03, 0.08, 0, 0.05]),
      };
      this.out = ctx.createDynamicsCompressor();
      this.out.threshold.value = -14; this.out.ratio.value = 3;
      this.master = ctx.createGain(); this.master.gain.value = 0.8;
      this.master.connect(this.out).connect(ctx.destination);
      this.room();
    }
    if (this.ctx.state === 'suspended' && !this.ctx.startRendering) await this.ctx.resume();
    await Promise.race([this.unpack(this.sound), new Promise((r) => { setTimeout(r, 1500); })]);
  }
  /** A short, quiet, computed reverberation, so that the tone does not stop dead. */
  room() {
    const { ctx } = this, n = Math.round(ctx.sampleRate * 1.1), buffer = ctx.createBuffer(2, n, ctx.sampleRate);
    let r = 1;
    for (let c = 0; c < 2; c++) {
      const data = buffer.getChannelData(c);
      for (let i = 0; i < n; i++) { r = (Math.imul(r, 48271) >>> 0) % 2147483647; data[i] = ((r / 2147483647) * 2 - 1) * (1 - i / n) ** 4; }
    }
    const conv = ctx.createConvolver(), wet = ctx.createGain();
    conv.buffer = buffer; wet.gain.value = 0.16;
    this.master.connect(conv).connect(wet).connect(this.out);
  }
  now() { return this.ctx ? this.ctx.currentTime : performance.now() / 1000; }
  /** Time between scheduling and hearing, for drawing in step with the sound. */
  latency() { return this.ctx?.outputLatency || 0; }

  note(midi, when, duration, voice, share = 1) {
    if (!this.ctx) return;
    if (this.ready.has(this.sound)) { this.recorded(midi, when, duration, voice, share); return; }
    const { ctx } = this, kind = FALLBACK[this.sound] ?? (this.sound === 'organ' ? 'organ' : 'plucked'), organ = kind === 'organ', f = hertz(midi);
    const t = Math.max(when, ctx.currentTime), level = share * (voice === 'B' ? 0.3 : 0.17) * (organ ? 0.62 : 1);
    const osc = ctx.createOscillator(), amp = ctx.createGain(), tone = ctx.createBiquadFilter();
    osc.setPeriodicWave(this.waves[kind]); osc.frequency.value = f;
    tone.type = 'lowpass'; tone.Q.value = 0.3;
    const g = amp.gain, end = t + duration;
    let stop;
    if (organ) {
      tone.frequency.value = 5200;
      g.setValueAtTime(0, t); g.linearRampToValueAtTime(level, t + 0.03);
      g.setValueAtTime(level, Math.max(t + 0.03, end - 0.03)); g.linearRampToValueAtTime(0, stop = Math.max(t + 0.06, end + 0.05));
    } else {
      const ring = Math.min(3.2, 0.7 + 260 / f); // low strings ring longer
      tone.frequency.setValueAtTime(Math.min(9000, 2200 + f * 7), t); tone.frequency.setTargetAtTime(700 + f * 2, t, ring / 3);
      g.setValueAtTime(0, t); g.linearRampToValueAtTime(level, t + 0.004); g.setTargetAtTime(0, t + 0.004, ring / 2.2);
      g.setTargetAtTime(0, Math.max(t + 0.05, end), 0.06); stop = end + 0.5;
    }
    osc.connect(tone).connect(amp).connect(this.master);
    osc.start(t); osc.stop(stop);
    const item = { osc, amp };
    this.live.add(item);
    osc.onended = () => { this.live.delete(item); amp.disconnect(); };
  }
  recorded(midi, when, duration, voice, share = 1) {
    const { ctx } = this, { buffer, late } = this.ready.get(this.sound), { level, notes } = RECORDED[this.sound], pitch = midi + (SHIFT[this.sound] ?? 0);
    const take = notes.reduce((a, b) => (Math.abs(b.midi - pitch) < Math.abs(a.midi - pitch) ? b : a)), rate = 2 ** ((pitch - take.midi) / 12);
    const t = Math.max(when, ctx.currentTime), osc = ctx.createBufferSource(), amp = ctx.createGain(), g = amp.gain, loud = share * level * (voice === 'B' ? 0.72 : 0.5);
    osc.buffer = buffer; osc.playbackRate.value = rate;
    const from = take.at + late, end = t + duration, attack = take.loop ? 0.02 : 0.003, release = take.loop ? 0.05 : 0.09;
    g.setValueAtTime(0, t); g.linearRampToValueAtTime(loud, t + attack); g.setValueAtTime(loud, Math.max(t + attack, end - 0.02)); g.setTargetAtTime(0, Math.max(t + attack, end - 0.02), release);
    let stop = end + release * 7;
    if (take.loop) { osc.loop = true; osc.loopStart = from + take.loop[0]; osc.loopEnd = from + take.loop[1]; } else stop = Math.min(stop, t + take.long / rate);
    osc.connect(amp).connect(this.master); osc.start(t, from); osc.stop(stop);
    const item = { osc, amp };
    this.live.add(item);
    osc.onended = () => { this.live.delete(item); amp.disconnect(); };
  }
  click(when, strong) {
    if (!this.ctx) return;
    const { ctx } = this, t = Math.max(when, ctx.currentTime), osc = ctx.createOscillator(), amp = ctx.createGain();
    osc.type = 'triangle'; osc.frequency.value = strong ? 1568 : 1047;
    amp.gain.setValueAtTime(strong ? 0.22 : 0.12, t); amp.gain.exponentialRampToValueAtTime(0.0008, t + 0.06);
    osc.connect(amp).connect(this.master); osc.start(t); osc.stop(t + 0.08);
    const item = { osc, amp };
    this.live.add(item);
    osc.onended = () => { this.live.delete(item); amp.disconnect(); };
  }
  /** One damped sine wave: a partial of a bowl or of a block of wood. */
  partial(f, t, level, rise, fall) {
    const { ctx } = this, osc = ctx.createOscillator(), amp = ctx.createGain();
    osc.frequency.value = f;
    amp.gain.setValueAtTime(0, t); amp.gain.linearRampToValueAtTime(level, t + rise); amp.gain.setTargetAtTime(0, t + rise, fall);
    osc.connect(amp).connect(this.master); osc.start(t); osc.stop(t + rise + fall * 7);
    const item = { osc, amp };
    this.live.add(item);
    osc.onended = () => { this.live.delete(item); amp.disconnect(); };
  }
  /** A singing bowl touched with a felt mallet. Its partials are not harmonic, and each is a pair that beats slowly. `midi` = the lowest one. */
  bowl(midi, share = 1) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + 0.01, f = hertz(midi);
    for (const [ratio, level, fall, beat] of [[1, 0.2, 1.5, 0.7], [2.74, 0.085, 0.95, 1.1], [5.2, 0.026, 0.45, 1.6], [8.3, 0.007, 0.2, 2.1]]) for (const side of [-0.5, 0.5]) this.partial(f * ratio + side * beat, t, level * share * (side < 0 ? 1 : 0.6), 0.018, fall);
  }
  /** Knuckles on a wooden table: low, dry, over at once. */
  knock() {
    if (!this.ctx) return;
    const { ctx } = this, t = ctx.currentTime + 0.01;
    for (const [f, level, fall] of [[196, 0.34, 0.032], [418, 0.2, 0.019], [735, 0.07, 0.01]]) this.partial(f, t, level, 0.002, fall);
    const n = Math.round(ctx.sampleRate * 0.02), noise = ctx.createBufferSource(), band = ctx.createBiquadFilter(), amp = ctx.createGain();
    noise.buffer = ctx.createBuffer(1, n, ctx.sampleRate);
    const data = noise.buffer.getChannelData(0); let r = 7;
    for (let i = 0; i < n; i++) { r = (r * 48271) % 2147483647; data[i] = ((r / 2147483647) * 2 - 1) * (1 - i / n) ** 3; }
    band.type = 'bandpass'; band.frequency.value = 620; band.Q.value = 0.9; amp.gain.value = 0.22;
    noise.connect(band).connect(amp).connect(this.master); noise.start(t); noise.onended = () => amp.disconnect();
  }
  /** Ends everything that sounds or is scheduled. */
  silence() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (const { osc, amp } of this.live) {
      amp.gain.cancelScheduledValues(t); amp.gain.setTargetAtTime(0, t, 0.015);
      try { osc.stop(t + 0.1); } catch { /* already stopped */ }
    }
    this.live.clear();
  }
}
