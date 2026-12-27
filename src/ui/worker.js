// Composes in the background so that the page stays usable during the search.
import { generateWithVoicings } from '../generate.js';
self.onmessage = ({ data }) => {
  try { self.postMessage({ id: data.id, result: generateWithVoicings(data.settings) }); } catch (e) { self.postMessage({ id: data.id, error: { message: String(e?.message ?? e), code: e?.code } }); }
};
