// node tools/build-site.mjs: the folder site/ for GitHub Pages: the trainer as index.html and the guide as a page. Needs `npm run build`.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url)), site = `${root}site/`;
rmSync(site, { recursive: true, force: true }); mkdirSync(`${site}guide`, { recursive: true });
cpSync(`${root}dist/partimento-trainer.html`, `${site}index.html`); cpSync(`${root}src/ui/icon.svg`, `${site}guide/icon.svg`); cpSync(`${root}docs/images`, `${site}guide/images`, { recursive: true });

// Only the Markdown that the guide uses: headings, paragraphs, lists, tables, pictures, links, bold, code.
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'), id = (s) => s.toLowerCase().replace(/[^a-z0-9 -]/g, '').trim().replace(/ /g, '-');
const inline = (s) => esc(s).replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1" loading="lazy">').replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>');
export function toHtml(md) {
  return md.trim().split(/\n{2,}/).map((part) => {
    const lines = part.split('\n'), h = /^(#{1,3}) (.*)$/.exec(part);
    if (h) return `<h${h[1].length} id="${id(h[2])}">${inline(h[2])}</h${h[1].length}>`;
    if (lines.every((l) => l.startsWith('|'))) { const rows = lines.filter((_, i) => i !== 1).map((l) => l.split('|').slice(1, -1).map((c) => c.trim())); return `<div class="table"><table>${rows.map((r, i) => `<tr>${r.map((c) => (i ? `<td>${inline(c)}</td>` : `<th>${inline(c)}</th>`)).join('')}</tr>`).join('')}</table></div>`; }
    if (lines.every((l) => /^- /.test(l))) return `<ul>${lines.map((l) => `<li>${inline(l.slice(2))}</li>`).join('')}</ul>`;
    if (lines.every((l) => /^\d+\. /.test(l))) return `<ol>${lines.map((l) => `<li>${inline(l.replace(/^\d+\. /, ''))}</li>`).join('')}</ol>`;
    return `<p>${inline(lines.join(' '))}</p>`;
  }).join('\n');
}
const guide = readFileSync(`${root}docs/GUIDE.md`, 'utf8').replaceAll('](../README.md', '](https://github.com/lest161c/partimento-trainer/blob/main/README.md').replaceAll('](https://lest161c.github.io/partimento-trainer/)', '](../)');
writeFileSync(`${site}guide/index.html`, `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light dark"><title>Guide to Practica Partimenti, the partimento trainer</title><link rel="icon" type="image/svg+xml" href="icon.svg">
<style>:root{color-scheme:light dark}body{margin:0 auto;max-width:980px;padding:28px 20px 90px;background:light-dark(#fbfcfb,#1a2220);color:light-dark(#14201e,#e4ebe8);font:17px/1.55 "Avenir Next","Segoe UI","Noto Sans",Roboto,sans-serif}h1,h2,h3{font-family:Charter,"Palatino Linotype",Palatino,Georgia,serif;line-height:1.2;text-wrap:balance}h2{margin:2.2em 0 .5em}p,li{max-width:72ch}li{margin:.3em 0}a{color:light-dark(#0b5862,#63c3cc)}img{display:block;max-width:100%;height:auto;border:1px solid light-dark(#c3cecb,#34423f);border-radius:5px;margin:1em 0}td img{margin:0}.table{overflow-x:auto}table{border-collapse:collapse}td,th{text-align:left;vertical-align:top;padding:8px 14px 8px 0;border-bottom:1px solid light-dark(#c3cecb,#34423f)}code{font-size:.92em}</style></head>
<body><p><a href="../">Open the trainer</a></p>
${toHtml(guide)}
</body></html>`);
writeFileSync(`${site}.nojekyll`, '');
console.log('site/');
