// The built page in headless Chromium, opened from file://. Skipped when Chromium or the build is missing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseMusicXml } from '../../src/xml/read.js';
import { openPage, RUNS, wait } from './browser.mjs';

const file = process.env.PT_PAGE ?? fileURLToPath(new URL('../../dist/partimento-trainer.html', import.meta.url));
const chromium = (() => { try { execFileSync('chromium', ['--version'], { stdio: 'ignore' }); return true; } catch { return false; } })();
const skip = !chromium ? 'no chromium' : !existsSync(file) ? 'run npm run build first' : false;
const url = `file://${file}`;
const NOTES = 'document.querySelectorAll("#practice-page .sheet g.note").length';
const drawn = (p) => p.until(`document.body.dataset.page === "practice" && !document.body.classList.contains("busy") && ${NOTES} > 0`);
const set = (p, id, value) => p.eval(`(() => { const s = document.getElementById(${JSON.stringify(id)}); s.value = ${JSON.stringify(value)}; s.dispatchEvent(new Event(s.type === 'range' ? 'input' : 'change')); })()`);
/** Notes on the page against the exercise, for the given voices. */
const complete = (p, voices) => p.eval(`(() => { const e = partimento.practice.exercise, ids = ${JSON.stringify(voices)}.filter((v) => e.notes[v]).flatMap((v) => e.notes[v].filter((n) => n.pitch).map((n) => n.id));
  return JSON.stringify([ids.length, ids.filter((i) => document.getElementById(i)).length, ${NOTES}]); })()`).then(JSON.parse);

test('page: presets, view, playback, transposition, link', { skip, timeout: 240000 }, async (t) => {
  const p = await openPage(url);
  try {
    for (const preset of ['octave_cadences', 'galant_schemata', 'siciliana_minor']) {
      await t.test(`preset ${preset}`, async () => {
        await p.click('tab-settings'); await set(p, 'preset', preset); await set(p, 'seed', '5'); await p.click('generate'); await drawn(p);
        await p.click('practice-view-realisation-full'); await wait(700);
        const [want, found, all] = await complete(p, ['S', 'A', 'T', 'B']);
        assert.equal(found, want); assert.equal(all, want);
        assert.equal(await p.eval('partimento.practice.exercise.settings.seed'), 5);
      });
    }
    await t.test('hidden realisation shows the bass only, uncovering brings the rest', async () => {
      await p.click('practice-view-realisation-none'); await wait(500);
      const [want, , all] = await complete(p, ['B']); assert.equal(all, want);
      await p.click('reveal'); await wait(500);
      const [full, found] = await complete(p, ['S', 'A', 'B']); assert.equal(found, full);
      await p.click('reveal'); await wait(300);
    });
    await t.test('playback moves, lights notes and pauses', async () => {
      await p.click('practice-play-countin'); await p.click('play'); await p.until('partimento.practice.player.position() > 2', 15000);
      assert.ok(await p.eval('document.querySelectorAll(".sheet .note.on").length') >= 1);
      assert.equal(await p.eval('document.querySelector(".cursor").hidden'), false);
      assert.ok(await p.eval('document.querySelectorAll(".piano .bass").length') >= 1);
      await p.press(' ', 'Space', ' '); assert.equal(await p.eval('partimento.practice.player.state'), 'paused');
    });
    await t.test('stepping, looping a block and transposing', async () => {
      await p.press('Home'); await p.press('ArrowRight'); await p.press('ArrowRight');
      assert.ok(await p.eval('partimento.practice.player.position()') > 0);
      await p.eval('document.querySelectorAll(".map-blocks button")[1].click()');
      assert.match(await p.eval('document.getElementById("loop").textContent'), /^Loop \d/);
      const before = await p.eval('partimento.practice.exercise.key.tonic.step');
      await p.click('next-key'); await wait(500);
      assert.notEqual(await p.eval('partimento.practice.exercise.key.tonic.step'), before);
    });
    await t.test('other upper voices over the same bass', async () => {
      const bass = await p.eval('JSON.stringify(partimento.practice.exercise.notes.B)'), top = await p.eval('JSON.stringify(partimento.practice.exercise.notes.S)');
      assert.ok(await p.eval('document.getElementById("voicing").options.length') > 1);
      await set(p, 'voicing', '1'); await wait(500);
      assert.equal(await p.eval('JSON.stringify(partimento.practice.exercise.notes.B)'), bass);
      assert.notEqual(await p.eval('JSON.stringify([partimento.practice.exercise.notes.S, partimento.practice.exercise.notes.A])'), top);
      await set(p, 'voicing', '0'); await wait(500);
      assert.equal(await p.eval('JSON.stringify(partimento.practice.exercise.notes.S)'), top);
    });
    await t.test('the loop returns to its start', async () => {
      await p.eval('partimento.state.view.play.speed = 1.5'); await set(p, 'loop-from', '3'); await set(p, 'loop-to', '3');
      const len = await p.eval('Number(partimento.practice.exercise.length[0] / partimento.practice.exercise.length[1] / partimento.practice.exercise.bars)');
      await p.click('play'); await p.until(`partimento.practice.player.position() > ${2.7 * len}`, 20000); await p.until(`partimento.practice.player.position() < ${2.4 * len}`, 20000);
      assert.ok(await p.eval('partimento.practice.player.position()') >= 2 * len - 0.01);
      await p.click('stop');
    });
    await t.test('MusicXML and MIDI are saved', async () => {
      const dir = `${RUNS}downloads-${process.pid}/`; mkdirSync(dir, { recursive: true });
      await p.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dir });
      await p.click('download-musicxml'); await wait(1500); await p.click('download-midi');
      const files = () => readdirSync(dir).filter((f) => !f.endsWith('.crdownload'));
      for (let i = 0; i < 100 && files().length < 2; i++) await wait(100);
      const xml = readFileSync(dir + files().find((f) => f.endsWith('.musicxml')), 'utf8'), midi = readFileSync(dir + files().find((f) => f.endsWith('.mid')));
      rmSync(dir, { recursive: true });
      assert.equal(parseMusicXml(xml).notes.length > 0 || Object.keys(parseMusicXml(xml).notes).length > 0, true);
      assert.equal(midi.subarray(0, 4).toString(), 'MThd');
    });
    await t.test('a shared link gives the same exercise in the same key', async () => {
      const [notes, hash] = JSON.parse(await p.eval('JSON.stringify([partimento.practice.exercise.notes, location.hash])'));
      await p.goto('about:blank'); await p.goto(url + hash); await drawn(p);
      assert.deepEqual(JSON.parse(await p.eval('JSON.stringify(partimento.practice.exercise.notes)')), notes);
    });
    await t.test('choices that do not fit are explained and kept', async () => {
      await p.click('tab-settings');
      await p.eval('document.getElementById("bars-8").click(); document.getElementById("mode-major").click()');
      await p.click('blocks-all-cadence');
      assert.match(await p.eval('document.querySelector("#part-blocks").closest("section").textContent'), /8 bars have room for up to 2 blocks/);
      assert.equal(await p.eval('document.querySelectorAll(".card.out").length'), 0);
      assert.equal(await p.eval('document.getElementById("issues").textContent'), '');
      assert.ok(await p.eval('document.getElementById("block-cad_evaded").checked'));
      await p.click('mod-enabled'); await p.click('blocks-none');
      assert.ok(await p.eval('document.getElementById("block-cad_phrygian").disabled'));
      assert.match(await p.eval('document.getElementById("state-cad_phrygian").textContent'), /only in minor/);
    });
    assert.deepEqual(p.problems, []);
    assert.deepEqual(p.requests.filter((r) => /^https?:/.test(r)), []);
  } finally { await p.close(); }
});
