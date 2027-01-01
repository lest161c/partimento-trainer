// Plays a timeline against the audio clock. Positions are in quarter notes; the screen reads `position()` in each frame.
import { buildTimeline, secondsPerQuarter, sounding } from './timeline.js';
import { METRES } from '../shared/constants.js';
import { toNumber } from '../shared/fraction.js';
import { loudness, pacing } from '../shared/expression.js';

const STEADY = pacing(null);

const AHEAD = 0.2, TICK = 40;

export class Player {
  /** @param {{audio: object, onState?: (s:string)=>void, onEnd?: ()=>void, audible?: (voice:string, quarter:number)=>boolean}} o */
  constructor({ audio, onState = () => {}, onEnd = () => {}, audible = () => true }) {
    Object.assign(this, { audio, onState, onEnd, audible, state: 'stopped', q: 0, speed: 1, loop: null, countIn: true, metronome: false });
  }
  load(exercise) {
    this.stop();
    this.spq = secondsPerQuarter(exercise); this.balance = exercise.balance ?? {}; this.loud = loudness(exercise.expression); this.bend = pacing(exercise.expression); this.pace = STEADY;
    this.length = toNumber(exercise.length);
    const m = METRES[exercise.metre];
    this.beat = toNumber(m.beat); this.bar = toNumber(m.bar);
    const span = new Map(sounding(exercise).map((a) => [a.id, a]));
    // Only sounding events are scheduled; everything visible is derived from the position.
    this.events = buildTimeline(exercise, { metronome: true }).filter((e) => e.type === 'noteOn' || e.type === 'beat')
      .map((e) => ({ ...e, q: e.t / this.spq, end: e.type === 'noteOn' ? span.get(e.note).end : 0 }));
    this.held = (q) => [...span.values()].filter((a) => a.start < q - 1e-6 && a.end > q + 1e-6);
  }
  set(state) { if (state !== this.state) { this.state = state; this.onState(state); } }
  range() { return this.loop ? [this.loop.from, this.loop.to] : [0, this.length]; }
  get running() { return this.state === 'playing' || this.state === 'counting'; }

  async play() {
    if (this.running) return;
    this.starting = Symbol('start');
    const mine = this.starting;
    await this.audio.start();
    if (mine !== this.starting) return; // stopped while the sound was being switched on
    const [from, to] = this.range();
    if (this.q < from - 1e-6 || this.q >= to - 1e-6) this.q = from;
    let t = this.audio.now() + 0.08;
    this.segments = [];
    if (this.countIn) {
      const n = Math.round(this.bar / this.beat), step = (this.beat * this.spq) / this.speed;
      this.counted = { from: t, step, n };
      for (let i = 0; i < n; i++) this.audio.click(t + i * step, i === 0);
      t += n * step;
    } else this.counted = null;
    this.begin(this.q, t);
    this.set(this.countIn ? 'counting' : 'playing');
    this.timer = setInterval(() => this.schedule(), TICK);
    this.schedule();
  }
  /** From quarter q at clock time t onwards. */
  begin(q, t) {
    // Whoever practises a passage or plays to the click wants an even beat.
    this.pace = this.loop || this.metronome ? STEADY : this.bend;
    this.anchor = { q, t };
    this.segments.push({ q, t, speed: this.speed, pace: this.pace });
    this.next = this.events.findIndex((e) => e.q >= q - 1e-6);
    if (this.next < 0) this.next = this.events.length;
    for (const a of this.held(q)) this.sound(a, q, t);
  }
  time(q) { return this.anchor.t + ((this.pace.to(q) - this.pace.to(this.anchor.q)) * this.spq) / this.speed; }
  sound(a, q, t) {
    const until = Math.min(a.end, this.range()[1]);
    if (this.audible(a.voice, q)) this.audio.note(a.midi, t, ((this.pace.to(until) - this.pace.to(q)) * this.spq) / this.speed, a.voice === 'L' ? 'B' : a.voice, (this.balance[a.voice] ?? 1) * this.loud(a.start ?? q)); // L: the lowest line of a motet, played as its bass
  }
  schedule() {
    if (!this.running) return;
    const horizon = this.audio.now() + AHEAD;
    for (let guard = 0; guard < 2000; guard++) {
      const [from, to] = this.range();
      const e = this.events[this.next], stop = !e || e.q >= to - 1e-6;
      const t = this.time(stop ? to : e.q);
      if (t > horizon) break;
      if (!stop) { if (e.type === 'noteOn') this.sound(e, e.q, t); else if (this.metronome) this.audio.click(t, e.strong); this.next++; continue; }
      if (this.repeat) { this.begin(from, t); continue; }
      if (this.audio.now() >= t + 0.05) this.finish();
      break;
    }
    if (this.state === 'counting' && this.audio.now() >= this.segments[0].t) this.set('playing');
  }
  /** Position heard now, in quarters. */
  position() {
    if (!this.running) return this.q;
    const now = this.audio.now() - this.audio.latency();
    while (this.segments.length > 1 && this.segments[1].t <= now) this.segments.shift();
    const s = this.segments[0];
    return Math.min(this.range()[1] - 1e-4, Math.max(s.q, s.pace.back(s.pace.to(s.q) + ((now - s.t) * s.speed) / this.spq)));
  }
  /** Number to show during the count-in, or 0. */
  countNumber() {
    if (this.state !== 'counting') return 0;
    return Math.min(this.counted.n, Math.max(1, Math.floor((this.audio.now() - this.counted.from) / this.counted.step) + 1));
  }
  halt() { this.starting = null; clearInterval(this.timer); this.audio.silence(); }
  finish() { this.halt(); this.q = this.range()[0]; this.set('stopped'); this.onEnd(); }
  pause() { if (!this.running) return; this.q = this.position(); this.halt(); this.set('paused'); }
  stop() { this.halt(); this.q = this.loop ? this.loop.from : 0; this.set('stopped'); }
  toggle() { return this.running ? this.pause() : this.play(); }
  seek(q) {
    const running = this.state === 'playing' || this.state === 'counting';
    this.q = Math.max(0, Math.min(q, this.length - 1e-3));
    if (running) this.restart(); else if (this.state === 'stopped' && q > 0) this.set('paused');
  }
  /** Applies a changed speed, loop or voice choice from the current position without a new count-in. */
  restart() {
    if (!this.running) return;
    if (this.state === 'counting') { this.halt(); this.state = 'paused'; this.play(); return; } // count in again
    this.audio.silence();
    const [from, to] = this.range();
    if (this.q < from - 1e-6 || this.q >= to - 1e-6) this.q = from;
    this.segments = [];
    this.begin(this.q, this.audio.now() + 0.03);
    this.set('playing');
  }
  refresh() { if (this.state === 'playing') { this.q = this.position(); this.restart(); } }
  setSpeed(v) { const q = this.position(); this.speed = v; if (this.running) { this.q = q; this.restart(); } }
}
