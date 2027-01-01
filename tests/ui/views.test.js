// The score stands still, the pictures tell only what may be seen, and figurations reach the page.
import test from 'node:test';
import assert from 'node:assert/strict';
import { openPage, wait } from './browser.mjs';

const FILE = new URL('../../dist/partimento-trainer.html', import.meta.url).href;
const drawn = (p) => p.until('document.body.dataset.page==="practice" && !document.body.classList.contains("busy") && document.querySelectorAll(".sheet g.note").length>0');
const choose = (p, id, value) => p.eval(`(() => { const s = document.getElementById('${id}'); s.value = '${value}'; s.dispatchEvent(new Event('change')); })()`);
const open = async (p, id) => { await p.click('tab-pieces'); await p.click(`book-${id.startsWith('handel') ? 'handel' : `fenaroli-${id[0]}`}`); await p.click(`piece-${id}`); await drawn(p); };

test('nothing laid over the score calls up a scroll bar: its width never changes while a piece plays', async () => {
  const p = await openPage(FILE, { width: 1366, height: 768 });
  try {
    for (const id of ['handel-11', 'handel-18', '2-10', '4-33', '1-9']) { // these stuck out by up to 34 px
      await open(p, id); await wait(300); await p.eval('window.partimento.state.view.play.countIn = false'); await p.click('play');
      const r = JSON.parse(await p.eval(`(async () => { const e = document.querySelector('.score-pane'), wide = new Set(), over = new Set(); let draws = 0; const m = new MutationObserver(() => draws++); m.observe(document.querySelector('.sheet'), { childList: true });
        for (const end = performance.now() + 1200; performance.now() < end;) { wide.add(e.clientWidth); over.add(e.scrollWidth - e.clientWidth); await new Promise((f) => setTimeout(f, 16)); } m.disconnect(); return JSON.stringify({ wide: [...wide], over: [...over], left: e.scrollLeft, draws }); })()`));
      assert.equal(r.wide.length, 1, `${id}: ${r.wide}`); assert.deepEqual(r.over, [0], id); assert.equal(r.left, 0); assert.equal(r.draws, 0, `${id} was drawn again`);
      await p.click('stop');
    }
    assert.deepEqual(p.problems, []);
  } finally { await p.close(); }
});

test('five pictures follow the chord, and a hidden chord stays hidden', async () => {
  const p = await openPage(FILE, { width: 1366, height: 850 });
  try {
    await open(p, '1-3'); await p.click('picture'); await wait(300);
    const lit = () => p.eval('document.querySelectorAll("#pictures .on").length'), chord = () => p.eval('document.getElementById("picture-chord").textContent');
    assert.ok(await lit() >= 3); assert.match(await chord(), /^A in A major/);
    await p.click('step-next'); await p.click('step-next'); assert.match(await chord(), /^E in A major/);
    for (const kind of ['tonnetz', 'fifths', 'clock', 'steps']) { await choose(p, 'picture-kind', kind); assert.ok(await lit() > 0, kind); }
    await choose(p, 'picture-kind', 'tonnetz');
    await p.click('practice-view-realisation-none'); await p.click('practice-view-figures-none'); await wait(400);
    assert.equal(await lit(), 1, 'only the bass is left'); assert.equal(await chord(), 'A major');
    await choose(p, 'picture-kind', 'lines'); assert.equal(await p.eval('document.querySelectorAll("#pictures .roll:not(.low)").length'), 0);
    await p.click('practice-play-reveal'); await p.click('practice-view-figures-full'); await p.click('practice-view-realisation-full'); await wait(400); await choose(p, 'picture-kind', 'clock');
    assert.equal(await lit(), 1, 'a covered bar shows its bass alone');
    await p.click('picture-close'); assert.equal(await p.eval('document.getElementById("pictures").hidden'), true);
    assert.deepEqual(p.problems, []);
  } finally { await p.close(); }
});

test('figurations change the score, two model bars leave the rest to the reader, and small screens hold everything', async () => {
  const p = await openPage(FILE, { width: 1366, height: 850 });
  try {
    await open(p, '1-3'); await p.click('practice-view-realisation-full'); await wait(400);
    const count = (v) => p.eval(`window.partimento.practice.exercise.notes.${v}.length`), upper = await count('S'), bass = await count('B');
    await p.click('figure-arp_up'); await p.click('figure-amount-all'); await wait(400); const all = await count('S'); assert.ok(all > upper * 2);
    await p.eval('document.querySelector("#figure-model, label:has(#figure-model) input").click()'); await wait(400);
    const model = await count('S'); assert.ok(model < all && model > upper); await p.click('reveal'); await wait(400); assert.equal(await count('S'), all);
    await p.click('figure-arp_up'); await p.click('figure-octaves'); await p.click('figure-amount-all'); await wait(300); assert.ok(await count('B') > bass);
    assert.match(await p.eval('document.querySelector(".exercise-sub").textContent'), /^Broken octaves/);
    for (const [id, full] of [['nocturne', async () => await count('B') > bass * 2], ['inner_arpeggio', async () => true]]) { await p.click('figure-none'); await p.click(`figure-${id}`); await p.click('figure-amount-all'); await wait(300); assert.ok(await full(), id); } // figures add up: one at a time
    assert.ok(await p.eval('["A", "T"].reduce((n, v) => n + (window.partimento.practice.exercise.notes[v]?.length ?? 0), 0)') > upper * 2);
    await p.click('figure-none'); await wait(400); assert.equal(await count('B'), bass);
    await p.click('picture'); assert.match(await p.eval('document.querySelector(".sheet .verse").textContent'), /①/);
    for (const [w, h] of [[390, 844], [844, 390], [1024, 768]]) { await p.size(w, h); await wait(500); assert.ok(await p.eval('document.documentElement.scrollWidth - document.documentElement.clientWidth') <= 0, `${w} px`); await p.shot(`views-${w}`); }
    assert.deepEqual(p.problems, []);
  } finally { await p.close(); }
});

test('a manner ticks its palette, figures are added and taken away, F drills one, and all of it survives a reload', async () => {
  const p = await openPage(FILE, { width: 1366, height: 850 });
  const ticked = () => p.eval('[...document.querySelectorAll("#figure-menu .figure-item input:checked")].map((x) => x.id.slice(7)).sort()'), choice = () => p.eval('partimento.state.view.figuration');
  const button = () => p.eval('document.getElementById("figuration").textContent'), sub = () => p.eval('document.querySelector(".exercise-sub").textContent'), notes = () => p.eval('(() => { let h = 0; for (const c of JSON.stringify(partimento.practice.exercise.notes)) h = (h * 31 + c.charCodeAt(0)) | 0; return h; })()'); // a short sum of all notes
  try {
    await open(p, '1-3'); await p.click('practice-view-realisation-full'); await wait(300); const plain = await notes();
    assert.equal(await p.eval('document.querySelector("#figure-manner optgroup").label'), 'Baroque and galant', 'the language of the piece comes first');
    assert.ok(await p.eval('document.getElementById("figure-amount-few").disabled'), 'nothing chosen, nothing to set');
    await choose(p, 'figure-manner', 'galant'); await wait(300);
    const palette = (await choice()).patterns; assert.ok(palette.length > 4); assert.deepEqual(await ticked(), [...palette].sort());
    assert.notEqual(await notes(), plain); assert.match(await button(), /galant/); assert.match(await sub(), /^Quantz and C\. P\. E\. Bach: galant \(/); assert.match(await p.eval('document.getElementById("figure-manner-about").textContent'), /Source: J\. J\. Quantz/);
    // only what really appears is named, with its bars
    const painted = await p.eval('partimento.practice.exercise.figuration.patterns'), left = await p.eval('document.querySelector("#figure-places .figures-left")?.textContent ?? ""'), unused = palette.filter((id) => !painted.includes(id));
    assert.equal(/^Not used in this piece: ./.test(left), unused.length > 0, 'a chosen figure without a place is named'); assert.equal(left ? left.split(', ').length : 0, unused.length);
    assert.equal(await p.eval('document.querySelectorAll("#figure-places li:not(.figures-left)").length'), painted.length); assert.ok(painted.every((x) => palette.includes(x)));
    await p.click('figure-alberti'); await p.click('figure-arp_down'); await wait(300);
    assert.equal((await choice()).manner, 'galant'); assert.deepEqual(await ticked(), [...palette.filter((x) => x !== 'alberti'), 'arp_down'].sort()); assert.equal(await p.eval('document.getElementById("figure-manner").value'), 'galant');
    await p.click('figure-amount-few'); await p.click('figure-pace-slow'); await p.click('figure-again'); await wait(400);
    const mine = await choice(), sounding = await notes(); assert.deepEqual([mine.amount, mine.pace, mine.turn], ['few', 'slow', 1]);
    await p.eval('location.reload()'); await wait(800); await drawn(p);
    assert.deepEqual(await choice(), mine); assert.equal(await notes(), sounding); assert.deepEqual(await ticked(), [...mine.patterns].sort());
    // a mixture of one's own
    await p.click('figure-none'); await wait(200); assert.deepEqual(await ticked(), []); assert.equal(await notes(), plain); assert.equal(await button(), 'Figuration');
    await p.click('figure-trill'); assert.equal(await button(), 'Trill'); await p.click('figure-turn'); await p.click('figure-passing'); await wait(300);
    assert.equal(await button(), '3 figurations'); assert.equal(await p.eval('document.getElementById("figure-manner").value'), 'own'); assert.equal((await choice()).amount, 'some', 'a new mixture does not cover everything');
    // the drill
    await p.press('f'); await wait(300); assert.deepEqual(await choice(), { manner: 'own', patterns: ['arp_up'], amount: 'all', pace: 'slow', model: false, turn: 0 });
    await p.press('f'); await wait(300); assert.deepEqual((await choice()).patterns, ['arp_down']);
    // the keyboard alone: into the menu, a figure ticked with Space, the menu stays open
    await p.eval('document.getElementById("figure-menu").showPopover(); document.getElementById("figure-turn").focus()'); assert.match(await p.eval('document.getElementById("figure-hint").textContent'), /^Turn: /);
    await p.press(' ', 'Space', ' '); await wait(300); assert.deepEqual((await choice()).patterns, ['arp_down', 'turn']); assert.ok(await p.eval('document.getElementById("figure-menu").matches(":popover-open") && document.activeElement.id === "figure-turn"'));
    await p.size(390, 844); assert.ok(await p.eval('(() => { const m = document.getElementById("figure-menu"), b = m.getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth && m.scrollWidth <= m.clientWidth; })()'), 'the menu fits a phone');
    assert.deepEqual(p.problems, []);
  } finally { await p.close(); }
});
