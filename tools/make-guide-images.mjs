// node tools/make-guide-images.mjs: the pictures of docs/GUIDE.md, taken from the built page. Letters mark the parts that the text explains.
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { openPage, wait } from '../tests/ui/browser.mjs';

const root = fileURLToPath(new URL('../', import.meta.url)), out = `${root}docs/images/`, url = `file://${root}dist/partimento-trainer.html`;
mkdirSync(out, { recursive: true });
const drawn = (p) => p.until('document.body.dataset.page==="practice" && !document.body.classList.contains("busy") && document.querySelectorAll(".sheet g.note").length>0');
const set = (p, id, value) => p.eval(`(() => { const s = document.getElementById('${id}'); s.value = '${value}'; s.dispatchEvent(new Event('change')); })()`);
const open = async (p, book, id) => { await p.click('tab-pieces'); await p.click(`book-${book}`); await p.click(`piece-${id}`); await drawn(p); await wait(500); };
/** marks: {A: selector}; the letter stands at the upper left corner of the first match, or at [selector, dx, dy]. */
const mark = (p, marks) => p.eval(`(() => { for (const [k, m] of Object.entries(${JSON.stringify(marks)})) { const [sel, dx, dy] = [m].flat(), e = document.querySelector(sel); if (!e) throw new Error('nothing for ' + k + ' ' + sel); const b = e.getBoundingClientRect(), d = document.createElement('div'); d.className = 'guide-mark'; d.textContent = k;
  d.style.cssText = 'position:fixed;z-index:99;width:26px;height:26px;border-radius:4px;background:#f2c230;color:#1b1500;font:700 16px/26px sans-serif;text-align:center;box-shadow:0 1px 4px #0008;left:' + Math.max(2, Math.min(innerWidth - 28, b.left - 11 + (dx ?? 0))) + 'px;top:' + Math.max(2, b.top - 11 + (dy ?? 0)) + 'px'; (document.querySelector(':popover-open') ?? document.body).append(d); } })()`);
const unmark = (p) => p.eval('document.querySelectorAll(".guide-mark").forEach((x) => x.remove())');
async function take(p, name, sel, pad = 0) {
  const clip = sel ? JSON.parse(await p.eval(`(() => { const b = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return JSON.stringify({ x: Math.max(0, b.x - ${pad}), y: Math.max(0, b.y - ${pad}), width: b.width + ${2 * pad}, height: b.height + ${2 * pad}, scale: 1 }); })()`)) : undefined;
  const r = await p.send('Page.captureScreenshot', { format: 'png', ...(clip ? { clip } : {}) });
  writeFileSync(`${out}${name}.png`, Buffer.from(r.data, 'base64'));
}

async function home() {
  const p = await openPage(url, { width: 1280, height: 860 });
  try {
    await wait(300); await mark(p, { A: '.home-lead', B: '#home-keys', C: '#home-octave', D: '#home-melody', E: '#home-pieces', F: '#home-figures', G: '#home-shelf' }); await take(p, 'home'); await unmark(p);
    await p.click('home-language-romantic'); await p.click('home-keys'); await wait(900); await p.eval('scrollTo(0, document.getElementById("home-panel").getBoundingClientRect().top + scrollY - 70)'); await wait(300); await take(p, 'keys');
    await p.click('home-octave'); await wait(300); await p.eval('scrollTo(0, document.getElementById("octave-table").getBoundingClientRect().top + scrollY - 130)'); await wait(300); await take(p, 'octave');
    await p.click('octave-scale-minor'); await p.click('compare-beethoven'); await drawn(p); await wait(500); for (let i = 0; i < 4; i++) await p.click('step-next'); await wait(500); await take(p, 'setting');
    await open(p, 'melody', 'melody-st-anne'); await wait(4500); await take(p, 'melody');
  } finally { await p.close(); }
}
async function settings() {
  const p = await openPage(url, { width: 1280, height: 860 });
  try {
    await p.click('tab-pieces'); await p.click('book-combi'); await p.eval('scrollTo(0, 300)'); await wait(300); await take(p, 'recipes'); await p.click('tab-settings'); await set(p, 'seed', '7'); await wait(300);
    await mark(p, { A: '#settings-search', B: ['#to-language', -14, 4], C: ['#fold-language', -18, 6], D: ['#fold-genre', -18, 6], E: '#generate' }); await take(p, 'settings');
    await unmark(p); if (await p.eval('document.getElementById("body-form").hidden')) await p.click('fold-form'); await p.eval('scrollTo(0, document.getElementById("part-form").getBoundingClientRect().top + scrollY - 90)'); await wait(300); await take(p, 'forms');
    if (await p.eval('document.getElementById("body-blocks").hidden')) await p.click('fold-blocks'); await p.eval('scrollTo(0, document.getElementById("blocks-none").getBoundingClientRect().top + scrollY - 90)'); await wait(300); await take(p, 'blocks');
  } finally { await p.close(); }
}
async function library() {
  const p = await openPage(url, { width: 1280, height: 860 });
  try {
    await p.click('tab-practice'); await drawn(p);
    await p.eval('document.getElementById("save-menu").showPopover()'); await p.eval('document.getElementById("save-name").value = "Morning study"; document.getElementById("save-tags").value = "warm-up, cadences"'); await wait(300); await take(p, 'save', '#save-menu', 12);
    await p.click('save-new'); await wait(4600); await p.click('tab-pieces'); await p.click('book-fenaroli-1'); await p.click('learned-1-1'); await p.click('learned-1-2'); await wait(400);
    await mark(p, { A: '#library-search', B: '#library-tags', C: '#book-fenaroli-1', D: '#book-own', E: '#piece-1-1', F: ['#learned-1-1', -14, 8] }); await take(p, 'library'); await unmark(p);
    await p.eval(`(() => { const s = document.getElementById('library-search'); s.value = 'minor #romanesca'; s.dispatchEvent(new Event('input')); })()`); await wait(400); await take(p, 'search');
  } finally { await p.close(); }
}
async function practice() {
  const p = await openPage(url, { width: 1366, height: 900 });
  try {
    await open(p, 'fenaroli-1', '1-3'); await p.click('practice-view-realisation-full'); await wait(500); for (let i = 0; i < 7; i++) await p.click('step-next'); await wait(500);
    await mark(p, { A: '.head-actions', B: ['.area-label', -16, 0], C: ['.span.drilled', 96, -14], D: ['.sheet .harm', -22, 6], E: ['.sheet .verse', -22, 6], F: '.map', G: '.now', H: '.piano', I: '.transport', J: '#practice-view-realisation', K: '#picture' }); await take(p, 'practice'); await unmark(p);
    await p.eval('document.getElementById("view-menu").showPopover()'); await wait(300); await take(p, 'view-menu', '#view-menu', 10); await p.eval('document.getElementById("view-menu").hidePopover()');
    await p.eval('document.querySelector(".map-blocks button.drilled").click()'); await wait(400); await take(p, 'loop', '.dock');
  } finally { await p.close(); }
}
async function figures() {
  const p = await openPage(url, { width: 1366, height: 900 });
  try {
    await open(p, 'fenaroli-1', '1-1'); await p.click('practice-view-realisation-full'); await wait(400);
    const line = async (name) => { await wait(500); const r = JSON.parse(await p.eval('(() => { const b = document.querySelector(".score-frame").getBoundingClientRect(); return JSON.stringify({ x: b.x, y: b.y, width: b.width, height: 330 }); })()')); const s = await p.send('Page.captureScreenshot', { format: 'png', clip: { ...r, scale: 0.8 } }); writeFileSync(`${out}figure-${name}.png`, Buffer.from(s.data, 'base64')); };
    await line('plain'); for (const k of ['arp_wave', 'alberti', 'lh_wide', 'trill', 'mixed']) { await p.click('figure-none'); await p.click(`figure-${k}`); await p.click('figure-amount-all'); await line(k); }
    await set(p, 'figure-manner', 'galant'); await line('manner'); await p.eval('document.getElementById("figure-menu").showPopover()'); await wait(300); await take(p, 'figure-menu', '#figure-menu', 10);
  } finally { await p.close(); }
}
async function pictures() {
  const p = await openPage(url, { width: 1366, height: 900 });
  try {
    await open(p, 'fenaroli-2', '2-3'); await p.click('practice-view-realisation-full'); await p.click('picture'); await wait(700); for (let i = 0; i < 26; i++) await p.click('step-next'); await wait(700); await take(p, 'picture-beside');
    for (const k of ['tonnetz', 'fifths', 'clock', 'steps', 'lines']) { await set(p, 'picture-kind', k); await wait(200); await take(p, `picture-${k}`, '#pictures'); }
  } finally { await p.close(); }
}
async function dances() {
  const p = await openPage(url, { width: 1366, height: 900 });
  try {
    const dance = async (language, genre) => { await p.click('tab-settings'); await p.click(`language-${language}`); await p.click(`genre-${genre}`); await p.eval("partimento.state.settings.key = { tonic: 'G', mode: 'major' }"); await set(p, 'seed', '12'); await p.click('generate'); await drawn(p); await wait(4800); };
    await dance('baroque', 'minuet'); await take(p, 'form');
    await dance('romantic', 'waltz'); await p.click('practice-view-realisation-full'); await wait(500); await take(p, 'figure-waltz', '.score-frame');
  } finally { await p.close(); }
}
async function motet() {
  const p = await openPage(url, { width: 1366, height: 900 });
  try {
    await p.click('tab-settings'); await p.click('language-renaissance'); await p.click('genre-motet'); await p.eval("partimento.state.settings.key = { tonic: 'D', mode: 'minor' }");
    await set(p, 'church-mode', 'dorian'); await set(p, 'manner', 'palestrina'); await set(p, 'seed', '12'); await p.click('generate'); await drawn(p); await wait(4800); await take(p, 'motet');
  } finally { await p.close(); }
}
async function phone() {
  const p = await openPage(url, { width: 390, height: 844, touch: true });
  try { await open(p, 'handel', 'handel-4'); await p.click('picture'); await wait(900); await take(p, 'phone'); } finally { await p.close(); }
}
const parts = { settings, library, home, practice, figures, pictures, phone, dances, motet }, wanted = process.argv.slice(2).filter((n) => parts[n]); // names: only these parts
if (wanted.length) for (const n of wanted) await parts[n]();
else { await Promise.all([settings(), library(), home()]); await Promise.all([practice(), figures()]); await Promise.all([pictures(), phone(), dances(), motet()]); }
