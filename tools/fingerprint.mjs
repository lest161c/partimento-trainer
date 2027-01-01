// node tools/fingerprint.mjs [n]: one hash per harmonic language over n random settings and every genre. Work on one language must leave the others as they are.
import { createHash } from 'node:crypto';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { generate } from '../src/generate.js';
import { LANGUAGES } from '../src/shared/languages.js';
import { genresFor, genreSettings } from '../src/shared/genres.js';
import { randomSettings } from '../tests/engine/verify.js';

if (isMainThread) {
  await Promise.all(Object.keys(LANGUAGES).map((language) => new Promise((done, fail) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { language, n: Number(process.argv[2] ?? 25) } });
    w.on('message', (h) => console.log(`${language.padEnd(14)} ${h}`)); w.on('error', fail); w.on('exit', done);
  })));
} else {
  const { language, n } = workerData, hash = createHash('sha256');
  const all = [...Array.from({ length: n }, (_, i) => randomSettings(i, language)), ...genresFor(language).map((g) => genreSettings(g.id, { seed: 3 }))];
  for (const s of all) { let notes; try { notes = generate(s).exercise.notes; } catch (e) { if (e.code !== 'NO_SOLUTION') throw e; notes = 'none'; } hash.update(JSON.stringify(notes)); }
  parentPort.postMessage(hash.digest('hex').slice(0, 16));
}
