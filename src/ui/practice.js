// The practice view: score, form map, keyboard, transport.
import { TONICS } from '../shared/constants.js';
import { BLOCK_BY_ID } from '../shared/catalogue.js';
import { degreePc } from '../shared/pitch.js';
import { parseTonic } from '../shared/settings.js';
import { check as judge } from '../check/index.js';
import { toMusicXml } from '../xml/index.js';
import { byId, download, el, select } from './dom.js';
import { formMap, blockTitle } from './form-map.js';
import { piano } from './piano.js';
import { Player } from './player.js';
import { Audio } from './audio.js';
import { Score, printPages } from './score.js';
import { blockHint, indexExercise } from './position.js';
import { transposeExercise } from './transpose.js';
import { toMidi } from './midi.js';
import { viewControls } from './view-controls.js';
import { blockName, degreeText, figureRows, keyText, listText, nextTonic, pcText, tonicText } from './text.js';

/** @param {{state: object, onView: () => void, onShown: (tonic: string|null, voicing: number) => void, onNew: () => void, onShare: () => void, onRenew: () => void}} o */
export function practicePage({ state, onView, onShown, onNew, onShare, onRenew }) {
  const view = () => state.view;
  let original = null, base = null, versions = [], report = null, index = null, exercise = null, loop = null, uncovered = false, played = new Set(), current = null, stepped = false, drawing = 0;

  const audio = new Audio();
  const player = new Player({ audio,
    // Hidden notes are not played either: a covered bar belongs to the student.
    audible: (voice, q) => (voice === 'B' ? view().play.bass : view().play.realisation && !veiled(index.barAt(q))),
    onState: (s) => { transport(); if (s === 'stopped') { stepped = false; paint(true); } if (s === 'counting' || s === 'playing') frame(); } });

  // What the reader sees: the chosen view, or everything while uncovered.
  const covering = () => view().play.reveal === 'bar';
  const effective = () => ({
    realisation: uncovered || (covering() && view().realisation === 'none') ? 'full' : view().realisation,
    figures: uncovered ? 'full' : view().figures,
  });
  const veiled = (bar) => covering() && !uncovered && !played.has(bar);
  const visibleVoices = () => ({ none: ['B'], guide: ['S', 'B'], full: ['S', 'A', 'T', 'B'] })[effective().realisation];

  const button = (id, text, onclick, extra = {}) => el('button', { type: 'button', id, onclick, ...extra }, text);
  const shape = (d) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = `<path d="${d}"/>`; return s; };
  const PLAY = 'M7 4.5v15l12-7.5z', PAUSE = 'M7 5h3.6v14H7zM13.4 5H17v14h-3.6z';

  // Head
  const title = el('h1', { id: 'exercise-title' }), sub = el('p', { class: 'exercise-sub' });
  const tonic = select('transpose', [], (v) => transposeTo(v));
  const voicing = select('voicing', [], (v) => { base = versions[+v].exercise; use(moved(), true); tell(); });
  const exportMenu = el('div', { id: 'export-menu', popover: 'auto', class: 'pop' },
    button('download-musicxml', 'MusicXML, all voices', () => save('full')), button('download-musicxml-guide', 'MusicXML, bass and top voice', () => save('guide')), button('download-musicxml-none', 'MusicXML, bass only', () => save('none')),
    button('download-midi', 'MIDI, all voices', () => save('mid')), button('print', 'Print what is shown', () => print()), button('share', 'Copy a link to this exercise', onShare),
    el('p', { class: 'help', text: 'Figures, degrees and names are saved as you see them now.' }));
  const changed = el('p', { class: 'changed', id: 'changed', role: 'status', hidden: true }, 'The settings have changed since this exercise was made. ', button('renew', 'Compose with them', onRenew, { class: 'quiet' }));
  const head = el('div', { class: 'practice-head' }, el('div', {}, title, sub, changed), el('div', { class: 'head-actions' },
    button('new-variant', 'New variant', onNew, { title: 'Same settings, new music (N)' }), button('next-key', 'Next key', () => transposeTo(nextTonic(exercise.settings.key.tonic, exercise.key.mode)), { title: 'Same music, a fifth higher in the circle (K)' }),
    el('label', { class: 'inline', for: 'transpose' }, 'Transpose to ', tonic),
    el('label', { class: 'inline', for: 'voicing', title: 'Other upper voices over the same bass' }, 'Upper voices ', voicing), button('export', 'Export', undefined, { popovertarget: 'export-menu' })));

  // Score
  const score = new Score({ onBar: (bar) => { goBar(bar); player.play(); } });
  const verdict = el('details', { class: 'verdict', id: 'report' });
  const pane = el('div', { class: 'score-pane', tabindex: 0, role: 'region', 'aria-label': 'Score' }, score.page, verdict);
  const count = el('div', { class: 'count', 'aria-hidden': 'true', hidden: true });

  // Dock
  const map = formMap({ onBar: goBar, onRange: (a, b) => setLoop(a, b), onBlock: (n) => {
    if (loop?.block === n) return setLoop(null);
    const b = index.blocks[n];
    setLoop(index.barAt(b.q0), index.barAt(b.q1 - 0.01), n); if (!player.running) goBar(index.barAt(b.q0));
  } });
  const keys = piano();
  const figure = el('div', { class: 'now-figure', id: 'now-figure' }), degree = el('div', { class: 'now-degree', id: 'now-degree' });
  const nowKey = el('p', { class: 'now-key', id: 'now-key' }), nowBlock = el('p', { class: 'now-block', id: 'now-block' }), nowHint = el('p', { class: 'now-hint', id: 'now-hint' });
  const now = el('div', { class: 'now', role: 'group', 'aria-label': 'Now' }, el('div', { class: 'now-chord' }, figure, degree), el('div', { class: 'now-text' }, nowKey, nowBlock, nowHint));
  const playButton = button('play', '', () => player.toggle(), { class: 'primary round', title: 'Play or pause (Space)' });
  const stopButton = button('stop', '', () => { player.stop(); }, { class: 'round', 'aria-label': 'Stop and return to the start', title: 'Stop (Home)' });
  const back = button('step-back', '', () => step(-1), { class: 'round', 'aria-label': 'Previous chord', title: 'Previous chord (left arrow)' }), next = button('step-next', '', () => step(1), { class: 'round', 'aria-label': 'Next chord', title: 'Next chord (right arrow)' });
  stopButton.append(shape('M6 6h12v12H6z')); back.append(shape('M7 5h2.6v14H7zM19 5v14l-8.5-7z')); next.append(shape('M14.4 5H17v14h-2.6zM5 5v14l8.5-7z'));
  const speed = el('input', { type: 'range', id: 'play-speed', min: 0.4, max: 1.5, step: 0.05, 'aria-label': 'Tempo', oninput: (e) => { view().play.speed = +e.target.value; onView(); } });
  const bpm = el('output', { for: 'play-speed' });
  const reveal = button('reveal', 'Uncover', () => uncover(), { 'aria-pressed': 'false', title: 'Show or hide the full realisation (R)' });
  const from = el('input', { type: 'number', id: 'loop-from', min: 1, inputmode: 'numeric', onchange: () => fields() }), to = el('input', { type: 'number', id: 'loop-to', min: 1, inputmode: 'numeric', onchange: () => fields() });
  const loopOn = el('input', { type: 'checkbox', id: 'play-loop', onchange: (e) => { view().play.loop = e.target.checked; onView(); } });
  const loopMenu = el('div', { id: 'loop-menu', popover: 'auto', class: 'pop' }, el('label', { class: 'check' }, loopOn, el('span', { text: 'Repeat' })),
    el('div', { class: 'row' }, el('div', { class: 'field' }, el('label', { for: 'loop-from', text: 'From bar' }), from), el('div', { class: 'field' }, el('label', { for: 'loop-to', text: 'to bar' }), to)),
    button('loop-block', 'The current block', () => { const n = index.blocks.indexOf(current?.block ?? index.blocks[0]), b = index.blocks[n]; setLoop(index.barAt(b.q0), index.barAt(b.q1 - 0.01), n); }), button('loop-clear', 'The whole exercise', () => setLoop(null)),
    el('p', { class: 'help', text: 'You can also press a block in the form line, or drag across its bar numbers.' }));
  const loopButton = button('loop', 'Loop', undefined, { popovertarget: 'loop-menu' });
  const controls = viewControls({ view, onChange: onView, prefix: 'practice-' });
  const size = el('input', { type: 'range', id: 'score-size', min: 0.6, max: 1.6, step: 0.1, onchange: (e) => { view().size = +e.target.value; onView(); } });
  const viewMenu = el('div', { id: 'view-menu', popover: 'auto', class: 'pop wide' }, el('div', { class: 'pop-columns' },
    el('div', {}, el('h2', { text: 'Shown' }), controls.display, el('div', { class: 'field' }, el('label', { for: 'score-size', text: 'Size of the score' }), size)), el('div', {}, el('h2', { text: 'Sound' }), controls.playback)),
    el('p', { class: 'help', text: 'Keys: Space play, arrows step by chord, Home start, L loop, R uncover, N new variant, K next key. After a click with the mouse Space plays as well.' }));
  const dock = el('div', { class: 'dock' }, map.root, el('div', { class: 'dock-now' }, now, keys.root),
    el('div', { class: 'transport' }, el('div', { class: 'buttons' }, stopButton, back, playButton, next), loopButton, el('label', { class: 'tempo' }, speed, bpm),
      el('div', { class: 'realisation' }, el('span', { class: 'field-label', text: 'Realisation' }), controls.realisation(), reveal), button('view-options', 'View, sound', undefined, { popovertarget: 'view-menu' })));
  const root = el('main', { class: 'practice', id: 'practice-page', hidden: true }, head, el('div', { class: 'score-frame' }, pane, count), dock, exportMenu, loopMenu, viewMenu);

  function transport() {
    playButton.replaceChildren(shape(player.running ? PAUSE : PLAY)); playButton.setAttribute('aria-label', player.running ? 'Pause' : 'Play');
    root.dataset.player = player.state;
  }
  function frame() { cancelAnimationFrame(drawing); if (!player.running) return; paint(); drawing = requestAnimationFrame(frame); }
  function paint(force = false) {
    if (!index) return;
    const q = player.position(), s = index.at(q), before = current;
    if (player.state === 'playing' && before && before.bar !== s.bar && !played.has(before.bar) && covering()) { played.add(before.bar); }
    current = s;
    const active = player.state !== 'stopped' || stepped, arrive = active;
    score.show(s, { arrive, veiled, follow: player.running || stepped || force, cursor: active });
    map.show(s, arrive);
    const voices = visibleVoices(), hidden = veiled(s.bar);
    keys.show(active ? s.notes.filter((n) => n.voice === 'B' || (voices.includes(n.voice) && !hidden)) : []);
    const n = player.countNumber(); count.hidden = !n; count.textContent = n || '';
    const id = `${s.harmony?.id}|${s.block?.index}|${s.bar}|${active}|${uncovered}|${view().figures}`;
    if (force || id !== paint.id) { paint.id = id; describe(s); }
  }
  function describe(s) {
    const h = s.harmony, solo = !h && s.notes[0];
    nowKey.textContent = s.key ? keyText(s.key.key) + (s.key.relation.toUpperCase() === 'I' ? '' : `, ${s.key.relation} of ${keyText(index.keys[0].key)}`) : '';
    nowBlock.textContent = s.block ? blockTitle(exercise, s.block) : ''; nowHint.textContent = blockHint(exercise, s.block);
    const withheld = effective().figures === 'none';
    // A plain triad has no figure. It is shown as a pale 5 3, so that the empty place is not mistaken for a gap.
    const rows = !h || withheld ? [] : figureRows(h.figures);
    figure.replaceChildren(...(rows.length ? rows : h && !withheld && !h.held ? ['5', '3'] : ['']).map((r) => el('span', { text: r })));
    figure.classList.toggle('implied', !rows.length); figure.setAttribute('aria-label', withheld ? 'Figure hidden' : `Figure ${rows.join(' ') || '5 3, not written'}`);
    degree.replaceChildren(...(h ? [el('b', { text: pcText(degreePc(h.key, h.bass)) }), el('span', { text: `degree ${degreeText(h.bass)}` })] : solo ? [el('b', { text: 'Solo' })] : []));
    if (!view().degrees && h) degree.lastChild?.remove();
  }

  let job = 0;
  /** Draws the score again; the music does not change. */
  async function draw() {
    if (!exercise || root.hidden) return;
    const mine = ++job;
    try {
      score.page.classList.toggle('one-staff', effective().realisation === 'none');
      const xml = toMusicXml(exercise, { ...effective(), degrees: view().degrees, blockLabels: false, keyLabels: false, sharedStems: true });
      await score.render(xml, index, { size: view().size, width: pane.clientWidth - 24 });
    } catch (e) { if (mine === job) score.sheet.textContent = `The score could not be drawn. ${e.message}`; console.error(e); return; }
    if (mine !== job) return;
    paint(true);
  }
  function findings() {
    const list = report?.findings ?? [], tell = (n, w) => `${n || 'no'} ${w}${n === 1 ? '' : 's'}`;
    verdict.replaceChildren(el('summary', { text: `Checked: ${tell(report.errors, 'error')}, ${tell(report.warnings, 'warning')}` }),
      list.length ? el('ul', {}, list.map((f) => el('li', { class: f.severity }, el('button', { type: 'button', class: 'quiet', onclick: () => score.mark(f.notes) }, el('b', { text: f.severity }), ` ${f.message}`)))) : el('p', { text: 'Every rule of counterpoint, figuring and form that the checker knows is met.' }));
  }

  function setLoop(a, b, block = null) {
    loop = a === null ? null : { a, b, block };
    view().play.loop = loop ? true : view().play.loop && a !== null;
    onView();
  }
  function fields() {
    const a = Math.min(index.bars, Math.max(1, Math.round(+from.value) || 1)), b = Math.min(index.bars, Math.max(a, Math.round(+to.value) || a));
    setLoop(a, b);
  }
  function goBar(bar) { player.seek((bar - 1) * index.barLength); if (!player.running) { stepped = true; paint(true); } }
  async function step(dir) {
    if (player.running) player.pause();
    const q = !stepped && player.state === 'stopped' ? 0 : index.step(player.position(), dir);
    stepped = true; player.q = q; player.set('paused');
    if (covering() && dir > 0 && current && index.barAt(q) !== current.bar) played.add(current.bar);
    paint(true);
    await audio.start(); audio.silence();
    const s = index.at(q);
    for (const n of s.notes) if (player.audible(n.voice, q)) audio.note(n.midi, audio.now() + 0.02, 1.2, n.voice);
  }
  function uncover(on = !uncovered) { uncovered = on; reveal.setAttribute('aria-pressed', on); reveal.textContent = on ? 'Cover' : 'Uncover'; draw(); }

  /** Ranges were chosen for the first key. After transposition a few notes may lie outside: said once, and not called a mistake. */
  function afterMoving(r) {
    const out = r.findings.filter((f) => f.rule === 'range');
    if (!out.length) return r;
    const notes = [...new Set(out.flatMap((f) => f.notes))], rest = r.findings.filter((f) => f.rule !== 'range');
    const one = { ...out[0], severity: 'warning', message: `After transposing, ${notes.length} note${notes.length > 1 ? 's lie' : ' lies'} outside the usual range of the voice`, notes };
    const errors = rest.filter((f) => f.severity === 'error').length;
    return { ...r, ok: !errors, errors, warnings: rest.filter((f) => f.severity === 'warning').length + 1, findings: [one, ...rest] };
  }
  function use(ex, keep = false) {
    const q = keep ? player.position() : 0, state0 = player.state;
    exercise = ex; index = indexExercise(ex); report = ex === original.exercise ? original.report : ex === base ? judge(ex) : afterMoving(judge(ex)); keys.fit(index.notes);
    player.load(ex); map.load(index);
    if (!keep) { loop = null; uncovered = false; played = new Set(); reveal.setAttribute('aria-pressed', 'false'); reveal.textContent = 'Uncover'; current = null; }
    if (keep && state0 !== 'stopped') { player.q = q; player.set('paused'); }
    const mode = ex.key.mode;
    tonic.replaceChildren(...TONICS[mode].map((t) => el('option', { value: t, text: `${tonicText(t)} ${mode}` }))); tonic.value = ex.settings.key.tonic;
    title.textContent = keyText(ex.key);
    const drills = [...new Set(ex.blocks.filter((b) => b.drilled && BLOCK_BY_ID[b.id]).map((b) => blockName(BLOCK_BY_ID[b.id])))];
    sub.textContent = `${ex.bars} bars of ${ex.metre}. Drills ${listText(drills)}${advice()}`; sub.title = sub.textContent;
    from.max = to.max = ex.bars;
    findings(); apply(); draw();
  }
  /** A wish for other keys that this length could not meet. */
  function advice() {
    const s = original.exercise.settings, n = new Set(original.exercise.keys.slice(1).map((k) => k.relation)).size - (original.exercise.keys.length > 1 ? 1 : 0);
    if (!s.modulation.enabled) return '';
    if (n < 1) return '. It stays in one key: these blocks leave no room for another';
    return s.modulation.count !== 'auto' && n < s.modulation.count ? `. It visits ${n} related key${n > 1 ? 's' : ''}, not ${s.modulation.count}: there was no room for more` : '';
  }
  const tell = () => onShown(exercise.settings.key.tonic === original.exercise.settings.key.tonic ? null : exercise.settings.key.tonic, +voicing.value);
  /** The chosen upper voices in the chosen key. */
  const moved = (t = exercise.settings.key.tonic) => (t === base.settings.key.tonic ? base : transposeExercise(base, parseTonic(t)));
  function offerVersions() {
    versions = [{ label: 'As composed', exercise: original.exercise }, ...(original.voicings ?? [])];
    voicing.replaceChildren(...versions.map((v, i) => el('option', { value: i, text: v.label }))); voicing.value = '0'; voicing.disabled = versions.length < 2;
  }
  function transposeTo(t) {
    if (!exercise || t === exercise.settings.key.tonic) return;
    use(moved(t), true);
    tell();
  }
  let applied = '';
  /** Brings every part into line with the view settings. */
  function apply() {
    const v = view();
    controls.sync();
    speed.value = v.play.speed; bpm.textContent = exercise ? `${Math.round(exercise.tempo.bpm * v.play.speed)} per minute` : ''; speed.setAttribute('aria-valuetext', bpm.textContent);
    size.value = v.size; loopOn.checked = v.play.loop; loopButton.setAttribute('aria-pressed', v.play.loop);
    loopButton.textContent = v.play.loop ? (loop ? (loop.a === loop.b ? `Loop ${loop.a}` : `Loop ${loop.a} to ${loop.b}`) : 'Loop all') : 'Loop';
    if (document.activeElement !== from) from.value = loop?.a ?? 1; if (document.activeElement !== to) to.value = loop?.b ?? index?.bars ?? 1;
    root.classList.toggle('no-blocks', !v.blockLabels); root.classList.toggle('no-keys', !v.keyLabels); root.classList.toggle('no-piano', !v.keyboard); root.classList.toggle('no-now', !v.now);
    audio.sound = v.sound; player.countIn = v.play.countIn; player.metronome = v.play.metronome; player.repeat = v.play.loop;
    if (!index) return;
    const range = v.play.loop && loop ? { from: (loop.a - 1) * index.barLength, to: Math.min(index.length, loop.b * index.barLength) } : null;
    const heard = JSON.stringify([range, v.play.loop, v.play.bass, v.play.realisation, v.play.reveal, v.play.metronome, v.sound]);
    if (heard !== applied) { applied = heard; const q = player.position(); player.loop = range; if (player.running) { player.q = q; player.refresh(); } }
    if (player.speed !== v.play.speed) player.setSpeed(v.play.speed);
    map.setLoop(range, range ? loop.block : null);
    paint(true);
  }
  const drawn = () => JSON.stringify([view().realisation, view().figures, view().degrees, view().size, view().play.reveal]);
  let last = '';

  const name = () => `partimento-${exercise.title.replace(/^Exercise in /, '').replaceAll(' ', '-')}-${original.exercise.settings.seed}`;
  const xmlFor = (realisation, extra = {}) => toMusicXml(exercise, { realisation, figures: effective().figures, degrees: view().degrees, blockLabels: view().blockLabels, keyLabels: view().keyLabels, ...extra });
  function save(kind) {
    exportMenu.hidePopover();
    if (kind === 'mid') download(`${name()}.mid`, toMidi(exercise, { speed: view().play.speed }), 'audio/midi');
    else download(`${name()}-${{ full: 'all-voices', guide: 'top-voice', none: 'bass' }[kind]}.musicxml`, xmlFor(kind), 'application/vnd.recordare.musicxml+xml');
  }
  async function print() {
    exportMenu.hidePopover?.();
    const pages = await printPages(xmlFor(effective().realisation, { sharedStems: true })), sheet = byId('print-sheet');
    sheet.replaceChildren(el('h1', { text: exercise.title }), el('p', { text: `${sub.textContent}. Seed ${original.exercise.settings.seed}` }), ...pages.map((p) => { const d = el('div', { class: 'print-page' }); d.innerHTML = p; return d; }));
    window.print();
    sheet.replaceChildren();
    draw();
  }
  let resizing = 0, width = 0;
  new ResizeObserver(() => { if (pane.clientWidth === width || root.hidden) return; width = pane.clientWidth; clearTimeout(resizing); resizing = setTimeout(draw, 150); }).observe(pane);
  transport();

  return {
    root, player,
    /** @param {{exercise: object, report: object}} result @param {{tonic: string|null, voicing: number}} shown key to move to and upper voices to choose at once */
    load(result, { tonic: tonicName = null, voicing: number = 0 } = {}) {
      original = result; last = drawn();
      offerVersions();
      if (!versions[number]) number = 0;
      base = versions[number].exercise; voicing.value = number;
      use(moved(tonicName && TONICS[base.key.mode].includes(tonicName) ? tonicName : base.settings.key.tonic));
    },
    get exercise() { return exercise; },
    get advice() { return original ? advice() : ''; },
    stale(on) { changed.hidden = !on; },
    changed() { apply(); if (exercise && drawn() !== last) { last = drawn(); if (covering()) played = new Set(); draw(); } },
    visible(on) { root.hidden = !on; if (on) { width = pane.clientWidth; draw(); } else player.pause(); },
    key(e) {
      if (!exercise) return;
      const act = { ' ': () => player.toggle(), ArrowRight: () => step(1), ArrowLeft: () => step(-1), Home: () => { player.stop(); paint(true); }, l: () => { view().play.loop = !view().play.loop; onView(); }, r: () => uncover(), n: onNew,
        k: () => transposeTo(nextTonic(exercise.settings.key.tonic, exercise.key.mode)) }[e.key.length === 1 ? e.key.toLowerCase() : e.key];
      if (act) { e.preventDefault(); act(); }
    },
  };
}
