// Display and playback choices. The same set is used on the settings page and in the practice view, so ids carry a prefix there.
import { el, select, radios, setRadio, check } from './dom.js';
import { SOUNDS } from './audio.js';
import { PICTURES } from './pictures.js';
import { figurationLine, mannerSelect } from './figure-menu.js';

/** @param {{view: () => object, onChange: () => void, prefix?: string, language?: () => string}} o */
export function viewControls({ view, onChange, prefix = '', language = () => 'baroque' }) {
  const id = (x) => prefix + x, set = (fn) => { fn(view()); onChange(); }, syncs = [];
  const flag = (name, text, get, put) => { const c = check(id(name), text, (v) => set((s) => put(s, v))); syncs.push((s) => { c.firstChild.checked = get(s); }); return c; };
  const own = (name, text, k) => flag(name, text, (s) => s[k], (s, v) => { s[k] = v; });
  const play = (name, text, k) => flag(name, text, (s) => s.play[k], (s, v) => { s.play[k] = v; });
  const choice = (name, label, options, get, put) => { const r = radios(id(name), options, (v) => set((s) => put(s, v)), { label }); syncs.push((s) => setRadio(r, get(s))); return r; };
  const line = (label, control) => el('div', { class: 'field' }, el('span', { class: 'field-label', text: label }), control);

  const sound = select(id('view-sound'), SOUNDS.map((s) => [s.id, s.label]), (v) => set((s) => { s.sound = v; }));
  syncs.push((s) => { sound.value = s.sound; });
  const picture = select(id('view-picture'), [['none', 'None'], ...PICTURES.map((p) => [p.id, p.label])], (v) => set((s) => { s.picture = v; }));
  syncs.push((s) => { picture.value = s.picture; });
  /** A manner only; single figures are ticked in the menu of the practice page. */
  const figuration = () => {
    const list = mannerSelect(id('view-figuration'), { language, choice: () => view().figuration, onPick: (c) => set((s) => { s.figuration = c; }) }), note = el('p', { class: 'help', id: id('view-figuration-note') });
    syncs.push((s) => { list.sync(); note.textContent = `${figurationLine(s.figuration)} Single figures are chosen on the practice page, under "Figuration".`; });
    return el('div', { class: 'field' }, el('label', { for: id('view-figuration'), text: 'Figurations and ornaments in the manner of' }), list.root, note);
  };
  const realisation = () => choice('view-realisation', 'Realisation', [['none', 'Hidden'], ['guide', 'Top voice'], ['full', 'Shown']], (s) => s.realisation, (s, v) => { s.realisation = v; });
  return {
    realisation, figuration,
    display: [
      line('Figures', choice('view-figures', 'Figures', [['full', 'All'], ['sparse', 'Only new'], ['none', 'None']], (s) => s.figures, (s, v) => { s.figures = v; })),
      el('div', { class: 'checks' }, own('view-degrees', 'Scale degrees', 'degrees'), own('view-blocks', 'Block names', 'blockLabels'), own('view-keys', 'Key areas', 'keyLabels'), own('view-keyboard', 'Keyboard', 'keyboard'), own('view-now', 'Current figure, large', 'now')),
      el('div', { class: 'field' }, el('label', { for: id('view-picture'), text: 'Picture of the harmony' }), picture),
    ],
    playback: [
      el('div', { class: 'checks' }, play('play-bass', 'Play the bass', 'bass'), play('play-realisation', 'Play the realisation', 'realisation'), play('play-countin', 'Count-in', 'countIn'), play('play-metronome', 'Metronome', 'metronome'),
        flag('play-reveal', 'Uncover each bar only after it has been played once', (s) => s.play.reveal === 'bar', (s, v) => { s.play.reveal = v ? 'bar' : 'off'; })),
      el('div', { class: 'field' }, el('label', { for: id('view-sound'), text: 'Sound' }), sound),
    ],
    sync() { for (const f of syncs) f(view()); },
  };
}
