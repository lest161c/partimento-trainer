// node tools/make-samples.mjs: nine varied exercises as MusicXML with their settings, in examples/.
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { generate } from '../src/generate.js';
import { normaliseSettings } from '../src/shared/settings.js';
import { toMusicXml } from '../src/xml/index.js';

const blocks = (...ids) => ids.map((id) => ({ id, weight: 2 }));
const both = (targets, count = 'auto') => ({ enabled: true, targets, count });
export const SAMPLES = [
  { name: '1-octave-and-cadences-g-major', settings: { seed: 6, key: { tonic: 'G', mode: 'major' }, style: 'strict', metre: '4/4', bars: 16, difficulty: 1, texture: { voices: 3 }, modulation: both(['V', 'vi']), blocks: blocks('ro_up', 'ro_down', 'cad_simple', 'cad_compound') } },
  { name: '2-galant-schemata-b-flat-major', settings: { seed: 3, key: { tonic: 'Bb', mode: 'major' }, style: 'galant', metre: '4/4', bars: 24, difficulty: 3, texture: { voices: 3 }, modulation: both(['V', 'vi', 'ii']), blocks: blocks('sch_romanesca', 'sch_prinner', 'sch_fonte', 'sch_monte') } },
  { name: '3-suspensions-chorale-d-minor', settings: { seed: 3, key: { tonic: 'D', mode: 'minor' }, style: 'chorale', metre: '3/4', bars: 24, difficulty: 3, texture: { voices: 4 }, modulation: both(['III', 'v']), blocks: blocks('sus_43', 'sus_76', 'sus_98') } },
  { name: '4-imitation-and-sequences-a-minor', settings: { seed: 3, key: { tonic: 'A', mode: 'minor' }, style: 'learned', metre: '2/2', bars: 24, difficulty: 4, texture: { voices: 3 }, modulation: both(['III', 'iv']), blocks: blocks('imitation', 'seq_fifths', 'seq_step76', 'cad_double') } },
  { name: '5-siciliana-e-minor', settings: { seed: 5, key: { tonic: 'E', mode: 'minor' }, style: 'siciliana', metre: '12/8', bars: 12, difficulty: 3, texture: { voices: 3 }, modulation: both(['III']), blocks: blocks('cad_phrygian', 'ro_down', 'cad_compound') } },
  { name: '6-toccata-over-pedals-e-flat-major', settings: { seed: 7, key: { tonic: 'Eb', mode: 'major' }, style: 'toccata', metre: '4/4', bars: 16, difficulty: 3, texture: { voices: 4 }, modulation: both(['V']), blocks: blocks('ped_tonic', 'ped_dominant', 'ro_down') } },
  { name: '7-renaissance-clausulae-g-minor', settings: { seed: 4, language: 'renaissance', key: { tonic: 'G', mode: 'minor' }, style: 'ren_motet', metre: '2/2', bars: 16, difficulty: 2, texture: { voices: 4 }, modulation: both(['III']), blocks: blocks('ren_fauxbourdon', 'ren_tenor', 'ren_basis', 'ren_plagal') } },
  { name: '8-romantic-omnibus-and-mediants-a-flat-major', settings: { seed: 2, language: 'romantic', key: { tonic: 'Ab', mode: 'major' }, style: 'rom_nocturne', metre: '12/8', bars: 16, difficulty: 4, texture: { voices: 4 }, modulation: both(['vi']), blocks: blocks('rom_omnibus', 'rom_mediant', 'rom_ctdim', 'rom_aug6') } },
  { name: '9-impressionist-parallel-chords-d-flat-major', settings: { seed: 2, language: 'impressionist', key: { tonic: 'Db', mode: 'major' }, style: 'imp_prelude', metre: '3/4', bars: 16, difficulty: 3, texture: { voices: 4 }, modulation: both(['vi']), blocks: blocks('imp_triads', 'imp_ninths', 'imp_pedal', 'imp_whole_tone') } },
];
export function sample({ settings }) {
  const { exercise, report } = generate(settings);
  return { xml: toMusicXml(exercise), settings: `${JSON.stringify(normaliseSettings(settings).settings, null, 2)}\n`, exercise, report };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = fileURLToPath(new URL('../examples/', import.meta.url));
  mkdirSync(out, { recursive: true });
  for (const s of SAMPLES) {
    const r = sample(s);
    writeFileSync(`${out}${s.name}.musicxml`, r.xml); writeFileSync(`${out}${s.name}.settings.json`, r.settings);
    console.log(`${s.name}: ${r.exercise.keys.map((k) => k.relation).join(' ')}, ${r.report.errors} errors, ${r.report.warnings} warnings, ${r.exercise.blocks.map((b) => b.label).join(' | ')}`);
    for (const f of r.report.findings) if (f.severity === 'warning') console.log(`   ${f.message}`);
  }
}
