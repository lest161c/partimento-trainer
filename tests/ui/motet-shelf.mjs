// Puts the example motet on the reader's shelf and opens it, as a saved piece is opened: so the page can be tried without the composer.
import { readFileSync } from 'node:fs';
import { wait } from './browser.mjs';

export const example = () => JSON.parse(readFileSync(new URL('../fixtures/example-motet.json', import.meta.url)));
export const DRAWN = 'document.body.dataset.page === "practice" && !document.body.classList.contains("busy") && document.querySelectorAll("#practice-page .sheet g.note").length > 0';
export async function openExample(p) {
  const { plan, ...music } = example(), entry = { id: 'example', name: 'Example', tags: [], saved: 1, piece: null, data: `j:${Buffer.from(JSON.stringify(music)).toString('base64')}`, settings: music.settings, tonic: null, voicing: 0, figuration: { kind: 'none' }, about: {} };
  await p.eval(`localStorage.setItem('partimento-trainer/pieces/v1', ${JSON.stringify(JSON.stringify([entry]))})`);
  await p.click('tab-pieces'); await p.click('book-own'); await p.click('piece-example'); await p.until(DRAWN); await wait(700);
}
