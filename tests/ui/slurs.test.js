// The phrase slurs of a romantic tune leave the labels above the staff alone: on the page, on a phone, in print, in both languages. Needs a build.
import test from 'node:test';
import assert from 'node:assert/strict';
import { openPage, wait } from './browser.mjs';
import { makeHash } from '../../src/ui/storage.js';
import { COMBINATION_BY_ID, figurationOf } from '../../src/shared/combinations.js';
import { settingsOf } from '../../tools/research/texture.mjs';

const FILE = new URL('../../dist/partimento-trainer.html', import.meta.url).href, PIECES = [['rom_song_plan', 202], ['rom_sighs', 201], ['rom_waltz_plan', 203], ['rom_lingering', 203]];
const link = (id, seed) => { const settings = settingsOf(id, seed); return FILE + makeHash({ settings, view: { figuration: figurationOf(COMBINATION_BY_ID[id], {}), realisation: 'full' }, shown: { settings, tonic: null, voicing: 0 }, open: true }); };
/** Names of the labels that a slur runs through. */
const struck = (slurs, labels) => `(() => {
  const boxes = [...document.querySelectorAll('${labels}')].map((e) => ({ text: e.textContent, b: e.getBoundingClientRect() })).filter((x) => x.b.width > 2), hit = new Set(); let seen = 0;
  for (const path of document.querySelectorAll('${slurs}')) { seen++; const m = path.getScreenCTM(), n = path.getTotalLength(); for (let i = 0; i <= 60; i++) { const p = path.getPointAtLength(n * i / 60).matrixTransform(m); for (const { text, b } of boxes) if (p.x > b.left && p.x < b.right && p.y > b.top && p.y < b.bottom) hit.add(text); } }
  return JSON.stringify({ seen, labels: boxes.length, hit: [...hit] }); })()`;

for (const language of ['en-US', 'de-DE']) test(`slurs and labels do not meet: ${language}`, { timeout: 200000 }, async () => {
  for (const [id, seed] of PIECES) {
    const p = await openPage(link(id, seed), { width: 1366, height: 900, language });
    try {
      await p.until('document.body.dataset.page === "practice" && !document.body.classList.contains("busy") && document.querySelectorAll("#practice-page .sheet g.slur").length > 0');
      for (const width of [1366, 390]) {
        await p.size(width, 900); await wait(700);
        const r = JSON.parse(await p.eval(struck('#practice-page .sheet g.slur path', '#practice-page .span > span, #practice-page .area-label')));
        assert.ok(r.seen > 2 && r.labels > 3, `${id}: ${r.seen} slurs, ${r.labels} labels`); assert.deepEqual(r.hit, [], `${id} ${seed}, ${width} px`);
        if (process.env.SHOTS) await p.shot(`slurs-${id}-${language.slice(0, 2)}-${width}`, true);
      }
      await p.size(1366, 900); await wait(500);
      await p.eval('window.print = () => { const e = document.createElement("div"); e.id = "kept"; e.innerHTML = document.getElementById("print-sheet").innerHTML; e.style.cssText = "position:absolute;left:0;top:0;width:1000px;z-index:99;background:#fff"; document.body.append(e); }'); await p.click('print'); await p.until('Boolean(document.getElementById("kept"))');
      const r = JSON.parse(await p.eval(struck('#kept g.slur path', '#kept g.dir text, #kept g.tempo text')));
      assert.ok(r.seen > 2 && r.labels > 1, `${id} in print: ${r.seen} slurs, ${r.labels} labels`); assert.deepEqual(r.hit, [], `${id} ${seed} in print`);
      if (process.env.SHOTS) { await p.eval('document.body.style.height = document.getElementById("kept").scrollHeight + "px"'); await p.shot(`slurs-${id}-${language.slice(0, 2)}-print`, true); }
      assert.deepEqual(p.problems, []);
    } finally { await p.close(); }
  }
});
