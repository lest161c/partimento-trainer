// The schema puzzle in a real browser: drag, tap, keyboard, refusal, completion, small screen, and the two sounds.
import test from 'node:test';
import assert from 'node:assert/strict';
import { openPage, wait } from './browser.mjs';

const FILE = new URL('../../dist/partimento-trainer.html', import.meta.url).href;
const ready = (p) => p.until('document.querySelectorAll("#puzzle-page .place").length > 0 && document.querySelectorAll("#puzzle-page g.note").length > 0');
const J = async (p, code) => JSON.parse(await p.eval(`JSON.stringify(${code})`));
const T = 'partimento.puzzle.test', tile = (block) => `#puzzle-tray .tile:not([hidden])[data-block="${block}"]`, said = (p) => p.eval('document.getElementById("puzzle-say").textContent');
const middle = (p, sel) => J(p, `(() => { const b = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; })()`);
async function drag(p, from, to) {
  await p.eval(`document.querySelector(${JSON.stringify(from)}).scrollIntoView({ inline: 'center', block: 'nearest' })`);
  const a = await middle(p, from), b = await middle(p, to), send = (type, at) => p.send('Input.dispatchMouseEvent', { type, ...at, button: 'left', buttons: 1, clickCount: 1 });
  await send('mousePressed', a); for (const k of [0.2, 0.6, 1]) await send('mouseMoved', { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
  assert.ok(await p.eval('Boolean(document.querySelector(".tile.ghost"))'), 'the piece follows the pointer');
  await send('mouseReleased', b); await wait(400);
}
/** Draws a sound without playing it and measures it. */
const MEASURE = (kind) => `(async () => {
  const Real = window.AudioContext, off = new OfflineAudioContext(1, 44100 * 6, 44100);
  window.AudioContext = function () { return off; };
  const a = new ${T}.audio.constructor(); await a.start(); window.AudioContext = Real;
  if ('${kind}' === 'bowl') a.bowl(60); else a.knock();
  const d = (await off.startRendering()).getChannelData(0), rms = (x, y) => { let n = 0; for (let i = x * 44100 | 0; i < y * 44100; i++) n += d[i] * d[i]; return Math.sqrt(n / ((y - x) * 44100)); };
  let peak = 0; for (const v of d) peak = Math.max(peak, Math.abs(v));
  return JSON.stringify({ peak, early: rms(0.02, 0.1), half: rms(0.4, 0.5), late: rms(2, 2.5) });
})()`;

test('schema puzzle', { timeout: 240000 }, async (t) => {
  const p = await openPage(FILE, { width: 1366, height: 900 });
  try {
    await p.click('home-puzzle'); await ready(p);
    await p.eval(`(() => { const a = ${T}.audio; window.heard = []; for (const k of ['bowl', 'knock']) { const old = a[k].bind(a); a[k] = (...x) => { window.heard.push(k); old(...x); }; } })()`);
    await t.test('a wrong piece knocks and goes back, a right one lands', async () => {
      await drag(p, tile('seq_fifths'), '#place-0');
      assert.deepEqual(await J(p, 'heard'), ['knock']); assert.equal(await p.eval(`${T}.placed[0]`), null);
      assert.match(await said(p), /does not fit in bars 1 to 2\. There the bass goes 1 5 6 3 4 1/);
      assert.ok(await p.eval(`!document.querySelector(".ghost") && Boolean(document.querySelector(${JSON.stringify(tile('seq_fifths'))}))`));
      await drag(p, tile('seq_romanesca'), '#place-0');
      assert.deepEqual(await J(p, 'heard'), ['knock', 'bowl']); assert.equal(await p.eval(`${T}.placed[0]`), 'seq_romanesca');
      await p.shot('puzzle');
    });
    await t.test('let go beside the score: nothing happens', async () => {
      await drag(p, tile('cad_simple'), '#puzzle-title');
      assert.equal((await J(p, 'heard')).length, 2); assert.deepEqual(await J(p, `${T}.placed`), ['seq_romanesca', null, null]);
    });
    await t.test('choose and place without dragging; the end', async () => {
      await p.mouse(tile('seq_romanesca')); await p.mouse('#place-1');
      await p.eval(`document.querySelector(${JSON.stringify(tile('cad_simple'))}).focus()`); await p.press('Enter', 'Enter', '\r'); await p.eval('document.getElementById("place-2").focus()'); await p.press('Enter', 'Enter', '\r'); await wait(200);
      assert.deepEqual(await J(p, `${T}.placed`), ['seq_romanesca', 'seq_romanesca', 'cad_simple']);
      assert.match(await said(p), /Complete, with 1 knock on the wood\..*Romanesca/);
      const label = () => p.eval('document.getElementById("puzzle-listen").textContent');
      await p.click('puzzle-listen'); await wait(400); assert.equal(await label(), 'Stop'); await p.click('puzzle-listen'); assert.equal(await label(), 'Listen');
    });
    await t.test('every puzzle can be solved', async () => {
      for (const id of await J(p, '[...document.querySelectorAll("#puzzle-pick option")].map((o) => o.value)')) {
        await p.eval(`(() => { const s = document.getElementById('puzzle-pick'); s.value = '${id}'; s.dispatchEvent(new Event('change')); })()`);
        await p.until(`${T}.current.puzzle.id === '${id}' && document.querySelectorAll('.place').length > 0`); await wait(150);
        if (['twinkle', 'fenaroli-1', 'k545', 'eventide'].includes(id)) await p.shot(`puzzle-${id}`);
        for (const [i, s] of (await J(p, `${T}.current.slots.map((s) => s.block)`)).entries()) { await p.eval(`document.querySelector(${JSON.stringify(tile(s))}).click()`); await p.click(`place-${i}`); }
        await wait(60); assert.ok(await p.eval('document.getElementById("puzzle-page").classList.contains("done")'), id);
      }
      await p.click('tab-home'); assert.match(await p.eval('document.getElementById("home-puzzle").textContent'), /(\d+) of \1 solved/);
    });
    await t.test('small screens', async () => {
      await p.click('home-puzzle'); await ready(p);
      for (const w of [360, 768]) { await p.size(w, 740); await p.click('puzzle-again'); await wait(500); assert.ok(await p.eval('document.documentElement.scrollWidth <= document.documentElement.clientWidth'), `${w}`); if (w === 360) await p.shot('puzzle-small'); }
    });
    await t.test('the bowl rings long and soft, the knock is short and dry', async () => {
      const bowl = JSON.parse(await p.eval(MEASURE('bowl'))), knock = JSON.parse(await p.eval(MEASURE('knock')));
      t.diagnostic(JSON.stringify({ bowl, knock }));
      for (const x of [bowl, knock]) assert.ok(x.peak > 0.05 && x.peak < 0.95, `${x.peak}`);
      assert.ok(bowl.late > 0.1 * bowl.early, 'still ringing after two seconds'); assert.ok(knock.half < 0.06 * knock.early, 'silent after half a second');
    });
    assert.deepEqual(p.problems, []);
  } finally { await p.close(); }
});
