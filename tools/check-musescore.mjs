// node tools/check-musescore.mjs [path of MuseScore]: writes ten exports, converts them with MuseScore, compares the notes it read.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { generate } from '../src/generate.js';
import { toMusicXml } from '../src/xml/index.js';
import { COMBINATIONS, combinationSettings, modesOf } from '../src/shared/combinations.js';

const app = process.argv[2] ?? `${homedir()}/.local/bin/MuseScore-Studio-4.5.2.251141401-x86_64.AppImage`;
const out = fileURLToPath(new URL('../runs/ms/', import.meta.url));
mkdirSync(out, { recursive: true });
const keys = [['Eb', 'major'], ['C', 'major'], ['F#', 'minor'], ['Ab', 'major'], ['G', 'major'], ['D', 'minor'], ['C#', 'minor'], ['B', 'major']];
const jobs = COMBINATIONS.filter((_, i) => i % 10 === 0).map((x, i) => { const [tonic, mode] = keys.slice(i).concat(keys).find(([, m]) => modesOf(x).includes(m)); return { name: x.id, view: {}, settings: combinationSettings(x.id, { seed: 40 + i, keep: { tonic, mode } }) }; });
jobs.push({ name: 'two_parts_bass_only', view: { realisation: 'none' }, settings: { seed: 60, metre: '3/4', key: { tonic: 'G', mode: 'minor' }, texture: { voices: 2 } } },
  { name: 'six_eight_guide_sparse', view: { realisation: 'guide', figures: 'sparse' }, settings: { seed: 61, metre: '6/8', bars: 24, style: 'siciliana', key: { tonic: 'E', mode: 'minor' }, texture: { voices: 3 } } });
/** Sorted list of sounding pitches and the number of figures. */
const read = (xml) => {
  const all = [...xml.matchAll(/<note[ >][\s\S]*?<\/note>/g)].map((m) => m[0]).filter((n) => n.includes('<pitch>'));
  const of = (n, tag) => new RegExp(`<${tag}>([^<]*)`).exec(n)?.[1] ?? '';
  return { notes: all.map((n) => `${of(n, 'staff') || 1}${of(n, 'step')}${of(n, 'alter') || 0}${of(n, 'octave')}${of(n, 'type')}`).sort().join(' '), count: all.length, figures: (xml.match(/<figured-bass/g) ?? []).length, bars: (xml.match(/<measure /g) ?? []).length };
};
let bad = 0;
for (const { name, view, settings } of jobs) {
  const { exercise, report } = generate(settings), file = `${out}${name}.musicxml`, back = `${out}${name}.back.musicxml`;
  writeFileSync(file, toMusicXml(exercise, view));
  for (const to of [back, `${out}${name}.pdf`]) execFileSync(app, ['-o', to, file], { env: { ...process.env, QT_QPA_PLATFORM: 'offscreen' }, stdio: 'ignore', timeout: 240000 });
  const a = read(readFileSync(file, 'utf8')), b = read(readFileSync(back, 'utf8')), same = a.notes === b.notes && a.bars === b.bars;
  if (!same) bad++;
  console.log(`${same ? 'same' : 'DIFFERENT'}  ${name}: ${exercise.title}, ${report.warnings} warnings, bars ${a.bars}/${b.bars}, notes ${a.count}/${b.count}, figures ${a.figures}/${b.figures}`);
}
process.exitCode = bad ? 1 : 0;
