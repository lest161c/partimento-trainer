// Runs `generate` in a worker made from the script embedded in the page; without workers it runs here.
import { generateWithVoicings } from '../generate.js';

let worker = null, count = 0;
const waiting = new Map();
const fail = (e) => Object.assign(new Error(e.message), { code: e.code });
function start() {
  const source = document.getElementById('worker-source')?.textContent;
  if (!source?.trim() || typeof Worker === 'undefined') return null;
  try {
    const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
    const w = new Worker(url);
    w.onmessage = ({ data }) => {
      const p = waiting.get(data.id); waiting.delete(data.id);
      if (data.error) p?.reject(fail(data.error)); else p?.resolve(data.result);
    };
    w.onerror = () => { // blocked by the browser: compose on the page instead
      worker = null;
      for (const p of waiting.values()) p.here();
      waiting.clear();
    };
    return w;
  } catch { return null; }
}
/** Ends a running search; its promise is rejected with the code CANCELLED. */
export function cancelComposing() {
  if (!worker || !waiting.size) return;
  worker.terminate(); worker = null;
  for (const p of waiting.values()) p.reject(fail({ message: 'Cancelled', code: 'CANCELLED' }));
  waiting.clear();
}
/** @returns {Promise<{exercise: object, report: object, issues: object[], attempts: number}>} */
export function composeExercise(settings) {
  return new Promise((resolve, reject) => {
    const here = () => setTimeout(() => { try { resolve(generateWithVoicings(settings)); } catch (e) { reject(e); } }, 20);
    worker ??= start();
    if (!worker) return here();
    const id = ++count;
    waiting.set(id, { resolve, reject, here });
    worker.postMessage({ id, settings });
  });
}
