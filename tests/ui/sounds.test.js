// Every sound in a real browser, rendered faster than time: it is there, at a sensible loudness, in tune, and it stops.
import test from 'node:test';
import assert from 'node:assert/strict';
import { openPage } from './browser.mjs';
import { SOUNDS } from '../../src/ui/audio.js';
import { RECORDED } from '../../src/ui/sounds/index.js';

const FILE = new URL('../../dist/partimento-trainer.html', import.meta.url).href;

test('every sound is heard, in tune, not too loud, and ends', async () => {
  const p = await openPage(FILE);
  try {
    const out = JSON.parse(await p.eval(`(async () => {
      const Audio = window.partimento.practice.player.audio.constructor, out = {};
      const real = window.AudioContext, rate = 32000;
      for (const id of ${JSON.stringify(SOUNDS.map((s) => s.id))}) {
        window.AudioContext = function () { return new OfflineAudioContext(2, rate * 9, rate); };
        const a = new Audio(); a.sound = id; await a.start(); window.AudioContext = real;
        const recorded = a.ready.has(id);
        a.note(57, 0.1, 1.5, 'B');                                     // alone, for the pitch
        for (const [m, v] of [[45, 'B'], [57, 'T'], [64, 'A'], [73, 'S']]) a.note(m, 3, 1.5, v);  // a full chord
        const data = (await a.ctx.startRendering()).getChannelData(0), part = (x, y) => data.subarray(x * rate, y * rate);
        const rms = (d) => Math.sqrt(d.reduce((s, x) => s + x * x, 0) / d.length), peak = data.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
        const d = part(0.4, 1.0); let best = [0, 0]; const corr = [];
        for (let lag = 60; lag < 330; lag++) { let s = 0; for (let i = 0; i + lag < d.length; i++) s += d[i] * d[i + lag]; corr[lag] = s / (d.length - lag); if (corr[lag] > best[1]) best = [lag, corr[lag]]; }
        const first = Object.keys(corr).map(Number).find((l) => corr[l] > 0.9 * best[1] && corr[l] >= (corr[l - 1] ?? 0) && corr[l] >= (corr[l + 1] ?? 0));
        out[id] = { recorded, hertz: rate / first, one: rms(part(0.15, 1)), chord: rms(part(3.05, 4.3)), peak, tail: rms(part(7.5, 9)), silent: rms(part(0, 0.09)) };
      }
      return JSON.stringify(out); })()`));
    if (process.env.SHOW) console.log(out);
    for (const { id } of SOUNDS) {
      const o = out[id], want = id === 'recorders' ? 440 : 220;
      assert.equal(o.recorded, id in RECORDED, `${id} is unpacked`);
      assert.ok(Math.abs(1200 * Math.log2(o.hertz / want)) < 30, `${id}: ${o.hertz} Hz`);
      assert.ok(o.one > 0.008 && o.chord > 0.02 && o.chord < 0.4, `${id}: loudness ${o.one} ${o.chord}`);
      assert.ok(o.peak < 1, `${id}: peak ${o.peak}`); assert.ok(o.tail < 0.002, `${id} goes on: ${o.tail}`); assert.ok(o.silent < 1e-4, `${id} starts too early`);
    }
    assert.deepEqual(p.problems, []);
  } finally { await p.close(); }
});
