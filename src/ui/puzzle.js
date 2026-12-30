// The schema puzzle: drag a pattern onto the bars where it belongs. A fitting piece drops in with a singing bowl, any other gets a knock on wood.
// Works with mouse, finger (pointer events) and keyboard: choose a piece, then a place.
import { PUZZLES, buildPuzzle } from '../library/puzzles.js';
import { BLOCK_BY_ID, standaloneLabel } from '../shared/catalogue.js';
import { midi } from '../shared/pitch.js';
import { toMusicXml } from '../xml/index.js';
import { Audio } from './audio.js';
import { blockPicture } from './block-picture.js';
import { el, select } from './dom.js';
import { Player } from './player.js';
import { indexExercise } from './position.js';
import { Score } from './score.js';
import { degreeText, keyText } from './text.js';

const STORE = 'partimento-trainer/puzzles/v1';
const NAMES = { ro_up: 'Rising scale', ro_down: 'Falling scale' }, nameOf = (id) => NAMES[id] ?? standaloneLabel(id);
const HINTS = { // what to look for in a tune, where the catalogue speaks of the bass
  melody: { cad_simple: 'Tune: 2 falls to 1', cad_compound: 'Tune: 3 2 1', cad_half: 'Tune rests on 2, 5 or 7' },
  bass: { ro_up: 'Only steps upwards', ro_down: 'Only steps downwards', cad_simple: '5 to 1, no 4 over the 5', cad_compound: 'Over the 5 first 4, then 3', cad_double: 'Four chords over one 5' },
};
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** @param {{state: object}} o */
export function puzzlePage({ state }) {
  const audio = new Audio();
  let solved = new Set(), current = null, held = null, index = null, placed = [], used = new Set(), knocks = 0, ticket = 0, visible = false, drag = null;
  try { solved = new Set(JSON.parse(localStorage.getItem(STORE) ?? '[]')); } catch { /* starts afresh */ }

  const score = new Score({ onBar: () => {} }), places = el('div', { class: 'puzzle-places' });
  score.page.append(places);
  const pane = el('div', { class: 'puzzle-score one-staff', role: 'region', 'aria-label': 'Score with free places' }, score.page);
  const title = el('h1', { id: 'puzzle-title' }), sub = el('p', { class: 'help', id: 'puzzle-sub' }), say = el('p', { class: 'puzzle-say', id: 'puzzle-say', role: 'status' }), tray = el('div', { class: 'puzzle-tray', id: 'puzzle-tray', role: 'group', 'aria-label': 'Pieces' });
  const pick = select('puzzle-pick', [], (id) => open(id), { 'aria-label': 'Choose a puzzle' });
  const listen = el('button', { type: 'button', id: 'puzzle-listen', text: 'Listen', onclick: () => { if (player.running) player.stop(); else { player.q = 0; player.play(); } } });
  const next = el('button', { type: 'button', id: 'puzzle-next', text: 'Next puzzle', onclick: () => open(PUZZLES[(PUZZLES.indexOf(current.puzzle) + 1) % PUZZLES.length].id) });
  const again = el('button', { type: 'button', id: 'puzzle-again', text: 'Start again', onclick: () => open(current.puzzle.id) });
  const root = el('main', { class: 'puzzle', id: 'puzzle-page', hidden: true },
    el('div', { class: 'puzzle-head' }, el('div', {}, title, sub), el('div', { class: 'puzzle-buttons' }, pick, listen, again, next)), pane, el('div', { class: 'puzzle-foot' }, say, tray));

  const player = new Player({ audio, onState: (s) => { const on = s === 'playing' || s === 'counting'; listen.textContent = on ? 'Stop' : 'Listen'; if (on) requestAnimationFrame(follow); else score.cursor.hidden = true; } });
  player.countIn = false;
  function follow() { if (!player.running || !visible) return; score.show(index.at(player.position()), { arrive: false, veiled: () => false, follow: false, cursor: true }); requestAnimationFrame(follow); }

  const barsOf = (s) => { const a = index.barAt(s.q0), b = index.barAt(s.q1 - 0.01); return a === b ? `bar ${a}` : `bars ${a} to ${b}`; };
  const line = () => (current.puzzle.kind === 'bass' ? 'the bass' : 'the tune'), hintOf = (id) => HINTS[current.puzzle.kind][id] ?? BLOCK_BY_ID[id].hint;
  /** What stands there, in degrees without repetitions. */
  const runOf = (s) => { const run = s.degrees.map((d) => degreeText(d.degree)).filter((d, i, all) => d !== all[i - 1]); return run.length > 9 ? `${run.slice(0, 9).join(' ')} …` : run.join(' '); };

  function drawPlaces() {
    places.replaceChildren(...current.slots.flatMap((s, i) => score.pieces(s.q0, s.q1).map(({ s: system, left, right }, k) => {
      const id = placed[i], where = `Place ${i + 1}, ${barsOf(s)}`;
      return el('button', { type: 'button', class: `place${id ? ' filled' : ''}`, id: k ? null : `place-${i}`, 'data-slot': i, tabindex: k ? -1 : null, 'aria-hidden': k ? 'true' : null, disabled: Boolean(id), 'aria-label': id ? `${where}: ${nameOf(id)}` : `${where}, free`,
        style: `left:${left}px;width:${Math.max(26, right - left)}px;top:${system.ceiling - 26}px;height:${system.bottom - system.ceiling + 76}px`, onclick: () => { if (held !== null) drop(held, i); else tell(`${where} is free. There ${line()} goes ${runOf(s)}. Choose a piece for it.`); } },
      el('span', { class: 'place-name', text: k ? '' : id ? nameOf(id) : `${i + 1}` }));
    })));
  }
  function drawTray() {
    tray.replaceChildren(...current.tray.map((id, n) => el('button', { type: 'button', class: 'tile', id: `tile-${n}`, 'data-tile': n, 'data-block': id, hidden: used.has(n), 'aria-pressed': String(held === n), onclick: () => { if (!drag?.moved) hold(held === n ? null : n); }, onpointerdown: grab },
      el('b', { text: nameOf(id) }), blockPicture(BLOCK_BY_ID[id], current.shown.key.mode), el('small', { text: hintOf(id) }))));
  }
  const tell = (text) => { say.textContent = text; };
  function hold(n) {
    held = n; root.classList.toggle('holding', n !== null);
    for (const t of tray.children) t.setAttribute('aria-pressed', String(+t.dataset.tile === n));
    if (n !== null) tell(`${nameOf(current.tray[n])}: now choose its place in the score.`);
  }

  async function drop(n, i) {
    const id = current.tray[n], slot = current.slots[i], mine = current, parts = () => places.querySelectorAll(`[data-slot="${i}"]`);
    if (placed[i] !== null) return;
    player.stop();
    const start = audio.start(); // inside the user's action, or the browser keeps it silent
    hold(null);
    if (id !== slot.block) {
      knocks++;
      for (const p of parts()) { p.classList.remove('refused'); void p.offsetWidth; p.classList.add('refused'); }
      tell(`${nameOf(id)} does not fit in ${barsOf(slot)}. There ${line()} goes ${runOf(slot)}. The piece asks for: ${hintOf(id)}.`);
      await start; audio.knock();
      return;
    }
    placed[i] = id; used.add(n);
    drawPlaces(); drawTray();
    for (const p of parts()) p.classList.add('landed');
    const left = placed.filter((x) => x === null).length;
    if (left) tell(`${nameOf(id)} fits in ${barsOf(slot)}. ${left} ${left === 1 ? 'place is' : 'places are'} still free.`); else finish();
    await start;
    if (mine === current) audio.bowl(53 + ((midi({ ...current.shown.key.tonic, octave: 4 }) - 53) % 12), left ? 0.8 : 1); // the tonic, between F3 and E4
  }
  function finish() {
    solved.add(current.puzzle.id);
    try { localStorage.setItem(STORE, JSON.stringify([...solved])); } catch { /* only for this visit */ }
    root.classList.add('done'); drawPick();
    tell(`${knocks ? `Complete, with ${knocks} ${knocks === 1 ? 'knock' : 'knocks'} on the wood.` : 'Complete, and not a single knock.'} ${current.puzzle.about} Press "Listen" to hear it with all voices.`);
    next.focus({ preventScroll: true });
  }

  // Dragging: the piece follows the pointer; only a real movement counts, a tap still chooses the piece.
  const EVENTS = () => [['pointermove', move], ['pointerup', release], ['pointercancel', cancel]];
  function grab(e) {
    if (e.button || !e.isPrimary) return;
    const tile = e.currentTarget, box = tile.getBoundingClientRect();
    drag = { n: +tile.dataset.tile, tile, x: e.clientX, y: e.clientY, dx: e.clientX - box.left, dy: e.clientY - box.top, moved: false, ghost: null, over: null, id: e.pointerId };
    tile.setPointerCapture(e.pointerId);
    for (const [name, f] of EVENTS()) tile.addEventListener(name, f);
  }
  function move(e) {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.moved) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 7) return;
      drag.moved = true; hold(null); root.classList.add('holding');
      const g = drag.ghost = drag.tile.cloneNode(true); g.removeAttribute('id'); g.className = 'tile ghost'; g.setAttribute('aria-hidden', 'true'); g.style.width = `${drag.tile.offsetWidth}px`;
      document.body.append(g); drag.tile.classList.add('lifted');
    }
    drag.ghost.style.transform = `translate(${e.clientX - drag.dx}px,${e.clientY - drag.dy}px)`;
    const y = e.clientY, foot = tray.parentElement.getBoundingClientRect().top;
    if (y < 110) window.scrollBy(0, -12); else if (y > foot - 50 && y < foot) window.scrollBy(0, 12);
    drag.over = placeAt(e.clientX, e.clientY);
    for (const p of places.children) p.classList.toggle('aimed', +p.dataset.slot === drag.over);
  }
  /** The free place under the pointer, or a very near one. */
  function placeAt(x, y) {
    let best = null, near = 28;
    for (const p of places.querySelectorAll('.place:not(.filled)')) { const b = p.getBoundingClientRect(), d = Math.hypot(Math.max(b.left - x, 0, x - b.right), Math.max(b.top - y, 0, y - b.bottom)); if (d < near) { near = d; best = +p.dataset.slot; } }
    return best;
  }
  /** Ends the drag. A piece that was not accepted glides back to the tray. */
  function letGo(accepted) {
    const { tile, ghost } = drag;
    for (const [name, f] of EVENTS()) tile.removeEventListener(name, f);
    tile.classList.remove('lifted'); root.classList.remove('holding'); for (const p of places.children) p.classList.remove('aimed');
    if (!ghost) return;
    if (accepted || still()) { ghost.remove(); return; }
    const b = tile.getBoundingClientRect();
    ghost.classList.add('returning'); ghost.style.transform = `translate(${b.left}px,${b.top}px)`; setTimeout(() => ghost.remove(), 260);
  }
  function release() {
    if (!drag) return;
    const { moved, over, n } = drag, mine = drag;
    letGo(over !== null && current.tray[n] === current.slots[over].block);
    if (moved && over !== null) drop(n, over);
    setTimeout(() => { if (drag === mine) drag = null; }, 0); // the click that follows a drag chooses nothing
  }
  function cancel() { if (drag) { letGo(false); drag = null; } }

  function drawPick() {
    pick.replaceChildren(...[['bass', 'Basses'], ['melody', 'Melodies']].map(([kind, label]) => el('optgroup', { label }, PUZZLES.filter((p) => p.kind === kind).map((p) => el('option', { value: p.id, text: `${solved.has(p.id) ? '✓ ' : ''}${p.by}: ${p.title}` })))));
    pick.value = current.puzzle.id;
  }
  async function draw() {
    const mine = ++ticket;
    await score.render(toMusicXml(current.shown, { realisation: 'none', treble: current.puzzle.kind === 'melody', degreeStyle: 'circled', blockLabels: false, keyLabels: false }), index, { size: innerWidth < 700 ? 0.8 : 1, width: pane.clientWidth - 26 });
    if (mine === ticket) drawPlaces();
  }
  async function open(id) {
    player.stop();
    current = buildPuzzle(id); index = indexExercise(current.shown); placed = current.slots.map(() => null); used = new Set(); knocks = 0; held = null;
    root.classList.remove('done', 'holding');
    const p = current.puzzle, n = p.slots.length;
    title.textContent = `${p.by}: ${p.title}`; sub.textContent = `${keyText(current.shown.key)}, ${current.shown.metre}. Level ${p.level}. ${p.kind === 'bass' ? 'A bass' : 'A melody'} with ${n} free ${n === 1 ? 'place' : 'places'}. ${p.source}.`;
    player.load(current.heard); drawPick(); drawTray(); places.replaceChildren();
    tell(`Drag each piece onto the bars where it belongs. Some pieces belong nowhere. The circles show the scale degrees of ${line()}.`);
    await draw();
  }
  let width = 0;
  new ResizeObserver(() => { if (visible && current && Math.abs(pane.clientWidth - width) > 1) { width = pane.clientWidth; draw(); } }).observe(pane);
  document.addEventListener('keydown', (e) => { if (visible && e.key === 'Escape' && held !== null) hold(null); });
  return {
    root,
    show(on) {
      visible = on; root.hidden = !on;
      if (!on) { player.stop(); audio.silence(); return; }
      audio.sound = state.view.sound; width = pane.clientWidth;
      if (current) draw(); else open((PUZZLES.find((p) => !solved.has(p.id)) ?? PUZZLES[0]).id);
    },
    count: () => [PUZZLES.filter((p) => solved.has(p.id)).length, PUZZLES.length],
    get test() { return { current, placed, audio, knocks }; },
  };
}
