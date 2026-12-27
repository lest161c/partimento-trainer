// Sound without samples: a plucked string and a small organ, both built from a few partials.
const hertz = (m) => 440 * 2 ** ((m - 69) / 12);
export const SOUNDS = [{ id: 'plucked', label: 'Plucked' }, { id: 'organ', label: 'Organ' }];

export class Audio {
  constructor() { this.ctx = null; this.sound = 'plucked'; this.live = new Set(); }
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
    if (this.ctx.state === 'suspended') await this.ctx.resume();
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

  note(midi, when, duration, voice) {
    if (!this.ctx) return;
    const { ctx } = this, organ = this.sound === 'organ', f = hertz(midi);
    const t = Math.max(when, ctx.currentTime), level = (voice === 'B' ? 0.3 : 0.17) * (organ ? 0.62 : 1);
    const osc = ctx.createOscillator(), amp = ctx.createGain(), tone = ctx.createBiquadFilter();
    osc.setPeriodicWave(this.waves[this.sound] ?? this.waves.plucked); osc.frequency.value = f;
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
