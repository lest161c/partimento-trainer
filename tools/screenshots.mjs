// node tools/screenshots.mjs: pictures of the built page in runs/, both themes, laptop, tablet and phone.
import { fileURLToPath } from 'node:url';
import { openPage, wait } from '../tests/ui/browser.mjs';

const url = `file://${fileURLToPath(new URL('../dist/partimento-trainer.html', import.meta.url))}`;
const sizes = [['laptop-light', 1366, 768, false], ['laptop-dark', 1366, 768, true], ['tablet-light', 820, 1180, false, true], ['tablet-dark', 1180, 820, true, true], ['phone-light', 390, 844, false, true], ['phone-sideways', 844, 390, false, true]];
for (const [name, width, height, dark, touch = false] of sizes) {
  const p = await openPage(url, { width, height, dark, touch });
  try {
    await p.eval(`(() => { const s = document.getElementById('preset'); s.value = 'galant_schemata'; s.dispatchEvent(new Event('change')); const n = document.getElementById('seed'); n.value = '7'; n.dispatchEvent(new Event('change')); })()`);
    await wait(300); await p.shot(`shot-${name}-settings`, true);
    await p.click('generate');
    await p.until('document.body.dataset.page === "practice" && !document.body.classList.contains("busy") && document.querySelectorAll(".sheet g.note").length > 0');
    await p.click('practice-view-realisation-full'); await wait(1200);
    await p.eval('document.querySelectorAll(".map-blocks button")[2].click()'); await p.press('ArrowRight'); await wait(400);
    await p.shot(`shot-${name}-practice`);
    if (p.problems.length) console.log(name, p.problems);
  } finally { await p.close(); }
}
