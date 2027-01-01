// Makes one self-contained file: dist/partimento-trainer.html. SPEC section 15.
import { build } from 'esbuild';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PREVIEW_FILE, previewSource } from './make-previews.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (p) => readFileSync(root + p, 'utf8');
const previews = previewSource();
if (previews !== readFileSync(PREVIEW_FILE, 'utf8')) writeFileSync(PREVIEW_FILE, previews);

const bundle = async (entry) => (await build({ entryPoints: [root + entry], bundle: true, format: 'iife', minify: true, charset: 'utf8', target: 'es2023', write: false, legalComments: 'none' })).outputFiles[0].text;
/** Text inside a script element must not close it. */
const inScript = (code) => code.replaceAll('</script', '<\\/script').replaceAll('<!--', '<\\!--');
const picture = (name) => `data:image/svg+xml,${encodeURIComponent(read(`src/ui/${name}.svg`)).replace(/%20/g, ' ').replace(/%3D/g, '=').replace(/%3A/g, ':').replace(/%2F/g, '/').replace(/%2C/g, ',').replace(/%22/g, "'")}`;
const sheet = async (name) => (await build({ entryPoints: [`${root}src/ui/${name}.css`], minify: true, charset: 'utf8', write: false })).outputFiles[0].text;
const css = (await sheet('style') + await sheet('sections')).replace(/"?PICTURE-(INITIAL|ICON)"?/g, (_, name) => `"${picture(name.toLowerCase())}"`);
const sounds = readdirSync(root + 'src/ui/sounds').filter((f) => f.endsWith('.mp3')).sort().map((f) => `<script type="text/plain" id="sound-${f.slice(0, -4)}">${readFileSync(`${root}src/ui/sounds/${f}`).toString('base64')}</script>`).join('\n');
const parts = {
  CSS: css, ICON: picture('icon'), WORKER: inScript(await bundle('src/ui/worker.js')), APP: inScript(await bundle('src/ui/main.js')),
  SOUNDS: sounds, VEROVIO: inScript(readFileSync(new URL(import.meta.resolve('verovio')), 'utf8')),
};
// One pass with a function: the inserted code contains "$" and could contain a marker.
const html = read('src/ui/index.html').replace(/<!--(CSS|ICON|WORKER|APP|VEROVIO|SOUNDS)-->/g, (_, name) => parts[name]);
mkdirSync(root + 'dist', { recursive: true });
writeFileSync(root + 'dist/partimento-trainer.html', html);
console.log(`dist/partimento-trainer.html, ${(html.length / 1e6).toFixed(1)} MB`);
