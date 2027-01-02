// The practice view: score, form map, keyboard, transport.
import { METRES } from '../shared/constants.js';
import { relationLabel } from '../shared/modulations.js';
import { BLOCK_BY_ID, hintOf } from '../shared/catalogue.js';
import { degreePc } from '../shared/pitch.js';
import { parseTonic } from '../shared/settings.js';
import { OCTAVES, OCTAVE_BY_ID } from '../library/octaves.js';
import { WAYS, octaveId } from '../library/octave.js';
import { check as judge } from '../check/index.js';
import { toMusicXml as writeXml } from '../xml/index.js';
import { frac, mul } from '../shared/fraction.js';
import { byId, download, el, radios, select, setRadio } from './dom.js';
import { analysisPanel, outlineText } from './analysis.js';
import { formMap, blockTitle, tellsChords } from './form-map.js';
import { piano } from './piano.js';
import { Player } from './player.js';
import { Audio, SOUNDS } from './audio.js';
import { Score, printPages } from './score.js';
import { blockHint, indexExercise } from './position.js';
import { transposeExercise, readableTonics } from './transpose.js';
import { toMidi } from './midi.js';
import { viewControls } from './view-controls.js';
import { PICTURES, picturePanel } from './pictures.js';
import { figurationName, figureMenu, nextFiguration, paintedLine } from './figure-menu.js';
import { figurate } from '../figuration/index.js';
import { FORM_BY_ID } from '../shared/forms.js';
import { GENRE_BY_ID } from '../shared/genres.js';
import { chordPcs } from '../shared/chord.js';
import { isMotet } from '../shared/motet.js';
import { modeDegree } from '../xml/degrees.js';
import { DETAILS, sonataLine, withLayers } from '../shared/sonata.js';
import { motetChoice, motetLine, ornamentMotet, overLowest, withLowest } from './motet.js';
import { shownText } from './language.js';
import { nextSaved, titleOf } from './folders.js';
import { blockName, degreeText, figureRows, keyOfPiece, keyText, listText, nextTonic, pcText, tonicText } from './text.js';

/** @param {{state: object, onView: () => void, onShown: (tonic: string|null, voicing: number) => void, onNew: () => void, onShare: () => void, onRenew: () => void}} o */
export function practicePage({ state, onView, onShown, onNew, onShare, onRenew, onDrill, onSave, onOpen }) {
  const view = () => state.view;
  // `plain` is the exercise in its key; `exercise` is what stands on the page: the same with the chosen figuration.
  let original = null, base = null, plain = null, named = null, versions = [], report = null, index = null, exercise = null, loop = null, uncovered = false, played = new Set(), current = null, stepped = false, drawing = 0;

  const audio = new Audio();
  const player = new Player({ audio,
    // Hidden notes are not played either: a covered bar belongs to the student.
    audible: (voice, q) => (motet() ? hearsMotet(voice, q) : isMelody() ? (voice === 'S' ? view().play.bass || view().play.realisation : view().play.realisation && visibleVoices().includes(voice) && !veiled(index.barAt(q))) : voice === 'B' ? view().play.bass : view().play.realisation && !veiled(index.barAt(q))),
    onState: (s) => { transport(); if (s === 'stopped') { stepped = false; paint(true); } if (s === 'counting' || s === 'playing') frame(); } });

  const kind = () => exercise?.piece?.kind ?? null, isMelody = () => kind() === 'melody', imported = () => kind() === 'import', given = () => (isMelody() ? 'S' : motet() && effective().realisation !== 'full' ? 'L' : 'B');
  const motet = () => Boolean(exercise?.lowest && exercise.motet), figureNow = () => (motet() ? motetChoice(view().figuration) : view().figuration); // figures chosen for another piece stay chosen, but rest here
  /** A motet sounds with all its voices, or with its lowest line alone: when only that is shown, when the voices are off, in a covered bar. */
  function hearsMotet(voice, q) {
    const all = view().play.realisation && effective().realisation !== 'none' && !veiled(index.barAt(q));
    return voice === 'L' ? view().play.bass && !all : voice === 'B' ? view().play.bass && all : all;
  }
  // What the reader sees: the chosen view, or everything while uncovered.
  const covering = () => !isMelody() && view().play.reveal === 'bar'; // a melody hides its other voices as a whole
  const effective = () => ({
    realisation: uncovered || (covering() && view().realisation === 'none') ? 'full' : view().realisation,
    figures: uncovered && !isMelody() ? 'full' : isMelody() && !uncovered && view().realisation === 'none' ? 'none' : view().figures,
  });
  const veiled = (bar) => covering() && !uncovered && !played.has(bar);
  const visibleVoices = () => ({ none: [given()], guide: ['S', motet() ? 'L' : 'B'], full: ['S', 'A', 'T', 'B'] })[effective().realisation];
  /** What a covered bar leaves open: the given voice; in a motet with all voices the whole lower staff. */
  const openVoice = (v) => v === given() || (motet() && effective().realisation === 'full' && exercise.voices.find((x) => x.id === v)?.staff === 2);

  const button = (id, text, onclick, extra = {}) => el('button', { type: 'button', id, onclick, ...extra }, text);
  const shape = (d) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = `<path d="${d}"/>`; return s; };
  const PLAY = 'M7 4.5v15l12-7.5z', PAUSE = 'M7 5h3.6v14H7zM13.4 5H17v14h-3.6z';

  // Head
  const title = el('h1', { id: 'exercise-title' }), sub = el('p', { class: 'exercise-sub' });
  const composer = select('octave-composer', OCTAVES.map((o) => [o.id, o.name]), () => reopen()), scaleMode = select('octave-mode', [['major', 'Major'], ['minor', 'Minor']], () => reopen()), scaleWay = select('octave-way', WAYS.map((w) => [w.id, w.label]), () => reopen());
  const reopen = () => onOpen(octaveId(composer.value, scaleMode.value, scaleWay.value), { tonic: exercise.key.mode === scaleMode.value ? exercise.settings.key.tonic : null, voicing: +voicing.value === 1 ? 1 : 0 });
  const named4 = (id, text, control) => el('label', { class: 'inline', for: id }, el('span', { class: 'unseen', text }), control);
  const octaveBar = el('div', { class: 'octave-bar', id: 'octave-bar', role: 'group', 'aria-label': 'Rule of the octave', hidden: true }, named4('octave-composer', 'Composer', composer), named4('octave-mode', 'Mode', scaleMode), named4('octave-way', 'Direction', scaleWay));
  const voicingLabel = el('span', { text: 'Voicing ' });
  const tonic = select('transpose', [], (v) => transposeTo(v));
  const voicing = select('voicing', [], (v) => choose(v));
  const choose = (v) => { const before = base; base = versions[+v].exercise; use(moved(), before.metre === base.metre && before.bars === base.bars); tell(); };
  const detail = radios('detail', DETAILS.map((d) => [d.id, d.label]), (id) => { const k = versions.findIndex((x) => x.exercise.sonata?.detail === id); if (k >= 0) { voicing.value = k; choose(k); } }, { label: 'How much is written out', className: 'segments detail' });
  DETAILS.forEach((d, i) => { detail.children[i].title = d.hint; });
  const exportMenu = el('div', { id: 'export-menu', popover: 'auto', class: 'pop' },
    button('download-musicxml', 'MusicXML, all voices', () => save('full')), button('download-musicxml-guide', 'MusicXML, bass and top voice', () => save('guide')), button('download-musicxml-none', 'MusicXML, bass only', () => save('none')),
    button('download-midi', 'MIDI, all voices', () => save('mid')), button('print', 'Print what is shown', () => print()), button('share', 'Copy a link to this exercise', onShare),
    el('p', { class: 'help', text: 'Figures, degrees and names are saved as you see them now.' }));
  const changed = el('p', { class: 'changed', id: 'changed', role: 'status', hidden: true }, 'The settings have changed since this exercise was made. ', button('renew', 'Compose with them', onRenew, { class: 'quiet' }));
  const newButton = button('new-variant', 'New variant', onNew, { title: 'Same settings, new music (N)' });
  const drill = button('drill-patterns', 'Drill patterns', () => onDrill(loop?.block === null || !loop ? null : index.blocks[loop.block].id || null), { hidden: true, title: 'Compose an exercise from the patterns of this piece, or from the looped one' });
  const figures = figureMenu({ view, exercise: () => exercise, barAt: (q) => index.barAt(q), onChange: () => onView(), motet }), figureButton = button('figuration', 'Figuration', undefined, { popovertarget: 'figure-menu', title: 'Broken chords, dance rhythms and ornaments, one or several (F: drills the next one alone)' });
  // Saving
  const saveName = el('input', { type: 'text', id: 'save-name', maxlength: 80, autocomplete: 'off' }), saveTags = el('input', { type: 'text', id: 'save-tags', maxlength: 200, autocomplete: 'off', placeholder: 'for example: warm-up, minor' });
  const saveComposer = el('input', { type: 'text', id: 'save-composer', maxlength: 80, autocomplete: 'off' }), composerField = el('div', { class: 'field' }, el('label', { for: 'save-composer', text: 'Composer' }), saveComposer);
  const keep = (fresh) => { saveMenu.hidePopover(); onSave({ name: saveName.value, tags: saveTags.value, composer: saveComposer.value, fresh }); };
  const saveAgain = button('save-again', 'Save changes', () => keep(false), { class: 'primary', hidden: true }), saveNew = button('save-new', 'Save on my shelf', () => keep(true), { class: 'primary' });
  const saveMenu = el('form', { id: 'save-menu', popover: 'auto', class: 'pop', onsubmit: (e) => { e.preventDefault(); keep(!named); }, ontoggle: (e) => { if (e.newState !== 'open') return; saveName.value = named?.name ?? title.textContent; saveTags.value = (named?.tags ?? []).join(', '); saveComposer.value = named?.composer ?? ''; composerField.hidden = !imported(); saveAgain.hidden = !named; saveNew.textContent = named ? 'Save as a new piece' : 'Save on my shelf'; saveNew.classList.toggle('primary', !named); saveName.select(); } },
    el('div', { class: 'field' }, el('label', { for: 'save-name', text: 'Name' }), saveName), composerField, el('div', { class: 'field' }, el('label', { for: 'save-tags', text: 'Tags, with commas between them' }), saveTags), el('div', { class: 'row' }, saveAgain, saveNew),
    el('p', { class: 'help', text: 'Kept in this browser with its key, upper voices and figuration. Under Library you find it again, and can save the whole shelf to a file.' }));
  const head = el('div', { class: 'practice-head' }, el('div', {}, title, sub, changed), el('div', { class: 'head-actions' }, octaveBar, detail,
    newButton, drill, button('next-key', 'Next key', () => transposeTo(nextReadable()), { title: 'Same music, a fifth higher in the circle (K)' }),
    el('label', { class: 'inline', for: 'transpose', title: 'Transpose to another key' }, el('span', { class: 'unseen', text: 'Transpose to' }), tonic),
    el('label', { class: 'inline', for: 'voicing', title: 'Other upper voices over the same bass' }, voicingLabel, voicing), figureButton,
    button('save-piece', 'Save', undefined, { popovertarget: 'save-menu', title: 'Keep this piece on your shelf (S)' }), button('export', 'Export', undefined, { popovertarget: 'export-menu' })));

  // Score
  const score = new Score({ onBar: (bar) => { goBar(bar); player.play(); } });
  const verdict = el('details', { class: 'verdict', id: 'report' });
  const analysis = analysisPanel({ onLoop: (a, b) => { setLoop(a, b); if (!player.running) goBar(a); } });
  const pane = el('div', { class: 'score-pane', tabindex: 0, role: 'region', 'aria-label': 'Score' }, score.page, analysis.root, verdict);
  const pictures = picturePanel({ onChoose: (id) => { view().picture = id; if (id !== 'none') favourite = id; onView(); } });
  let favourite = 'tonnetz';
  const pictureButton = button('picture', 'Picture', () => { view().picture = view().picture === 'none' ? favourite : 'none'; onView(); }, { 'aria-pressed': 'false', title: 'Tonnetz, circle of fifths and other pictures (P: the next one)' });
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
    el('p', { class: 'help', text: 'Keys: Space play, arrows step by chord, Home start, L loop, R uncover, N new variant, K next key, F drill the next figuration, P next picture, S save. After a click with the mouse Space plays as well.' }));
  const dock = el('div', { class: 'dock' }, map.root, el('div', { class: 'dock-now' }, now, keys.root),
    el('div', { class: 'transport' }, el('div', { class: 'buttons' }, stopButton, back, playButton, next), loopButton, el('label', { class: 'tempo' }, speed, bpm),
      el('div', { class: 'realisation' }, el('span', { class: 'field-label', text: 'Realisation' }), controls.realisation(), reveal), pictureButton, button('view-options', 'View, sound', undefined, { popovertarget: 'view-menu' })));
  const root = el('main', { class: 'practice', id: 'practice-page', hidden: true }, head, el('div', { class: 'score-frame' }, pane, count, pictures.root), dock, exportMenu, loopMenu, viewMenu, figures.root, saveMenu);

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
    keys.show(active ? s.notes.filter((n) => n.voice === given() || (voices.includes(n.voice) && (!hidden || openVoice(n.voice)))) : []);
    if (view().picture !== 'none') paintPicture(s, voices, active);
    const n = player.countNumber(); count.hidden = !n; count.textContent = n || '';
    const id = `${s.harmony?.id}|${s.block?.index}|${s.bar}|${active}|${uncovered}|${view().figures}`;
    if (force || id !== paint.id) { paint.id = id; describe(s); }
  }
  /** The pictures may tell the chord where the figures tell it, or where all voices are shown; a covered bar tells nothing but its bass. */
  function paintPicture(s, voices, active) {
    const h = s.harmony, may = (n) => n.voice === given() || (voices.includes(n.voice) && (openVoice(n.voice) || !veiled(index.barAt(n.q0))));
    const open = Boolean(h) && !veiled(s.bar) && (effective().figures !== 'none' || voices.length > 2), heard = s.notes.filter(may);
    const own = heard.map((n) => n.pitch), bass = h ? degreePc(h.key, h.bass) : null;
    pictures.show({ q: s.q, bar: s.bar, i: h ? index.harmonies.indexOf(h) : -1, key: s.key?.key ?? null, open, pcs: open ? chordPcs(h) : own, sounding: active ? own : [], bass: bass ?? heard.find((n) => n.voice === given())?.pitch ?? null, may });
  }
  function describe(s) {
    const h = s.harmony, solo = !h && s.notes[0];
    nowKey.textContent = s.key ? keyText(s.key.key) + (s.key.passing ? ', in passing' : s.key.relation.toUpperCase() === 'I' ? '' : `, ${relationLabel(s.key.relation)} of ${keyText(index.keys[0].key)}`) : '';
    const closed = isMelody() && effective().realisation !== 'full'; root.classList.toggle('ways-closed', closed); // the chords are the solution
    nowBlock.textContent = s.block && !(closed && tellsChords(s.block)) ? blockTitle(exercise, s.block) : ''; nowHint.textContent = isMelody() && effective().realisation !== 'full' ? (hintOf(s.block?.id) ?? '').replace(/^Opening$/, '') : (!veiled(s.bar) && effective().figures !== 'none' && h?.note) || (kind() === 'octave' ? exercise.piece.how ?? OCTAVE_BY_ID[exercise.piece.rule].about : blockHint(exercise, s.block));
    const withheld = effective().figures === 'none' , silent = isMelody() && visibleVoices().length < 2;
    // A plain triad has no figure. It is shown as a pale 5 3, so that the empty place is not mistaken for a gap.
    const rows = !h || withheld ? [] : figureRows(h.figures);
    figure.replaceChildren(...(rows.length ? rows : h && !withheld && !h.held ? ['5', '3'] : ['']).map((r) => el('span', { text: r })));
    figure.classList.toggle('implied', !rows.length); figure.setAttribute('aria-label', withheld ? 'Figure hidden' : `Figure ${rows.join(' ') || '5 3, not written'}`);
    degree.replaceChildren(...(silent ? [] : h ? [el('b', { text: pcText(degreePc(h.key, h.bass)) }), el('span', { 'aria-label': `degree ${degreeText(modeDegree(h.key.church, h.bass))}` }, 'degree ', el('span', { class: 'ringed', text: degreeText(modeDegree(h.key.church, h.bass)) }))] : solo ? [el('b', { text: 'Solo' })] : []));
    if (!view().degrees && h && !silent) degree.lastChild?.remove(); // the name of the note stays
  }

  /** What the score shows. A melody alone stands above an empty bass staff: the place for the reader's own bass. */
  function sheet(realisation) {
    if (motet()) return [realisation === 'full' ? exercise : overLowest(exercise), realisation];
    if (!isMelody() || realisation !== 'none') return [exercise, realisation];
    const bar = METRES[exercise.metre].bar, rests = Array.from({ length: exercise.bars }, (_, i) => ({ id: `B${i + 1}`, start: mul(bar, frac(i)), dur: bar, pitch: null, tieStart: false, tieStop: false, harmony: null, role: 'rest' }));
    return [{ ...exercise, notes: { ...exercise.notes, B: rests } }, 'guide'];
  }
  const toMusicXml = (ex, realisation, options) => writeXml(ex, { ...options, realisation, movingClef: motet() && realisation !== 'full' });
  let job = 0;
  /** Draws the score again; the music does not change. */
  async function draw() {
    if (!exercise || root.hidden) return;
    const mine = ++job;
    try {
      score.page.classList.toggle('one-staff', effective().realisation === 'none' && !isMelody()); score.page.classList.toggle('melody', isMelody()); score.page.classList.toggle('motet', motet());
      const xml = toMusicXml(...sheet(effective().realisation), { figures: effective().figures, degrees: view().degrees, degreeStyle: 'circled', blockLabels: false, keyLabels: false, sharedStems: true });
      await score.render(xml, index, { size: view().size, width: pane.clientWidth - 24 });
    } catch (e) { if (mine === job) score.sheet.textContent = `The score could not be drawn. ${e.message}`; console.error(e); return; }
    if (mine !== job) return;
    paint(true);
  }
  function findings() {
    const list = report?.findings ?? [], tell = (n, w) => `${n || 'no'} ${w}${n === 1 ? '' : 's'}`;
    verdict.replaceChildren(el('summary', { text: exercise.piece?.original ? 'The original parts, not checked' : exercise.piece?.own ? `${exercise.piece.own}'s own bass and chords, not checked` : exercise.piece?.printed ? exercise.piece.bwv ? `J. S. Bach, BWV ${exercise.piece.bwv}: not checked` : 'Setting from the hymn book, not checked' : exercise.piece ? `Suggested ${isMelody() ? 'lower' : 'upper'} voices: ${tell(report.warnings, 'step')} against the rules` : `Checked${exercise.figuration ? ' before the figuration' : ''}: ${tell(report.errors, 'error')}, ${tell(report.warnings, 'warning')}` }),
      list.length ? el('ul', {}, list.map((f) => el('li', { class: f.severity }, el('button', { type: 'button', class: 'quiet', onclick: () => score.mark(f.notes) }, el('b', { text: f.severity }), ` ${f.message}`)))) : el('p', { text: exercise.piece?.original ? 'These are the parts of the score itself. The program does not judge them.' : exercise.piece?.own ? 'Bass and chords come from the score. Alto and tenor are ours: the piano writes them as arpeggios and full chords.' : exercise.piece?.printed ? exercise.piece.bwv ? exercise.piece.ours ?? 'All four voices are Bach\'s. Where he and the rules of this program differ, trust Bach.' : 'The rules of this checker are stricter than hymn books are.' : 'Every rule of counterpoint, figuring and form that the checker knows is met.' }));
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
  function uncover(on = !uncovered) {
    uncovered = on; reveal.setAttribute('aria-pressed', on); reveal.textContent = on ? 'Cover' : 'Uncover';
    if (view().figuration.model && view().figuration.patterns.length) use(plain, true); else draw(); // the rest of the figuration is written out as well
  }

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
    if (!keep) uncovered = false;
    plain = ex; const figure = { ...view().figuration, ...(ex.piece?.kind === 'melody' ? { patterns: [] } : {}), model: view().figuration.model && !uncovered };
    exercise = ex.motet ? ornamentMotet(ex, figure) : figurate(ex, figure); figured = figuredBy();
    index = indexExercise(withLowest(exercise)); report = ex === original.exercise ? original.report : ex.piece ? versions[+voicing.value].report ?? original.report : ex === base ? judge(ex) : afterMoving(judge(ex)); keys.fit(index.notes);
    player.load(withLowest(exercise)); map.load(index); analysis.load(index); pictures.load(index);
    if (!keep) { loop = null; uncovered = false; played = new Set(); reveal.setAttribute('aria-pressed', 'false'); reveal.textContent = 'Uncover'; current = null; }
    if (keep && state0 !== 'stopped') { player.q = q; player.set('paused'); }
    const key = keyOfPiece(ex), own = ex.piece?.kind;
    tonic.replaceChildren(...readableTonics(base).concat(ex.settings.key.tonic).filter((t, i, a) => a.indexOf(t) === i).map((t) => el('option', { value: t, text: keyText({ ...key, tonic: parseTonic(t) }) }))); tonic.value = ex.settings.key.tonic;
    if (own === 'import') title.replaceChildren(el('span', { translate: 'no', text: ex.title }), `, ${keyText(key)}`); // the reader's own words
    else title.textContent = ex.piece ? `${ex.title}, ${keyText(key)}` : named?.name && !named.name.startsWith(keyText(key)) ? `${named.name}, ${keyText(key)}` : ex.motet ? `${GENRE_BY_ID.motet.label} in ${keyText(key)}` : GENRE_BY_ID[ex.settings.genre] ? `${GENRE_BY_ID[ex.settings.genre].label} in ${keyText(key)}` : keyText(key);
    title.classList.toggle('long', own === 'import' && title.textContent.length > 40);
    newButton.textContent = ex.piece ? { octave: 'Next composer', melody: 'Next melody' }[own] ?? 'Next piece' : 'New variant'; newButton.title = ex.piece ? { octave: 'The same scale by the next composer (N)', melody: 'The next melody (N)', import: 'The next piece in the same folder (N)' }[own] ?? 'The next piece of the collection (N)' : 'Same settings, new music (N)'; newButton.hidden = own === 'import' && !(named && nextSaved(named)); drill.hidden = !ex.piece || (own === 'import' ? !ex.blocks.some((b) => b.drilled && BLOCK_BY_ID[b.id]) : Boolean(own)); figureButton.hidden = own === 'melody'; figureButton.disabled = Boolean(ex.piece?.original); octaveBar.hidden = own !== 'octave'; voicingLabel.parentElement.hidden = Boolean(ex.motet || ex.sonata); // the voices of a motet are the piece itself
    detail.hidden = !ex.sonata || versions.length < DETAILS.length; if (ex.sonata) setRadio(detail, ex.sonata.detail);
    voicingLabel.textContent = own === 'melody' ? 'Harmony ' : own === 'octave' ? 'Played as ' : 'Voicing ';
    root.querySelectorAll('#practice-view-realisation .segment')[1].querySelector('.segment-text').textContent = own === 'melody' ? 'With bass' : 'Top voice';
    root.querySelectorAll('#practice-view-realisation .segment')[0].title = ex.motet ? 'Only the lowest sounding voice, with figures: the part of the organist' : '';
    if (own === 'octave') { composer.value = ex.piece.rule; scaleMode.value = ex.piece.mode; scaleWay.value = ex.piece.way; }
    byId('download-musicxml-none').textContent = own === 'melody' ? 'MusicXML, melody only' : ex.motet ? 'MusicXML, lowest voice only' : 'MusicXML, bass only'; byId('download-musicxml-guide').textContent = own === 'melody' ? 'MusicXML, melody and bass' : ex.motet ? 'MusicXML, lowest and top voice' : 'MusicXML, bass and top voice';
    const drills = [...new Set(ex.blocks.filter((b) => b.drilled && BLOCK_BY_ID[b.id]).map((b) => blockName(BLOCK_BY_ID[b.id])))];
    sub.classList.toggle('chorale', own === 'import' || Boolean(ex.motet?.tune?.chorale)); // title and origin of a chorale are never cut off, nor where imported figures come from
    sub.textContent = ex.motet ? motetLine(ex) : ex.sonata ? sonataLine(ex) : own === 'import' ? importedLine(ex) : own === 'octave' ? ex.piece.setting ? `${ex.piece.setting}, ${ex.tempo.words}. ${OCTAVE_BY_ID[ex.piece.rule].kind === 'written' ? 'The chords follow the source, the setting is ours' : 'Our reading of the style, not a rule by the composer'}` : OCTAVE_BY_ID[ex.piece.rule].kind === 'written' ? 'Chords: from the source. Upper voices: suggestion' : 'Our reading of the style, not a rule by the composer' : own === 'melody' ? `${ex.piece.work ? `${ex.piece.by}, ${ex.piece.work}. ` : ''}${ex.bars} bars of ${ex.metre}${outlineText(ex)}. Harmonise the melody. ${original.exercise.piece.bwv ? `${original.exercise.piece.ours ? 'Bass and figures are Bach\'s, alto and tenor a suggestion' : 'The solution is Bach\'s'}, BWV ${original.exercise.piece.bwv}` : 'This is not partimento'}` : ex.piece ? `${ex.bars} bars of ${ex.metre}${outlineText(ex)}. ${ex.piece.figured ? 'Upper voices: suggestion' : 'Figures, upper voices: suggestion'}` : `${ex.bars} bars of ${ex.metre}${ex.form ? `, ${ex.form.id === 'custom' ? `form ${ex.form.sections.map((s) => s.letter).join('')}` : `${FORM_BY_ID[ex.form.id].label.toLowerCase()} ${ex.form.sections.length < 7 ? ex.form.sections.map((s) => s.letter).join(' ') : ''}`.trim()}` : ''}. Drills ${listText(drills)}${advice()}`;
    if (own !== 'melody' && !ex.piece?.original && figureNow().patterns.length) sub.textContent = `${paintedLine(figureNow(), exercise.figuration)}. ${sub.textContent}`;
    sub.title = sub.textContent;
    from.max = to.max = ex.bars;
    findings(); apply(); draw();
  }
  /** Where the notes of an imported piece come from. */
  const importedLine = (ex) => `${ex.bars} ${ex.bars === 1 ? 'bar' : 'bars'} of ${ex.metre}${ex.piece.firstBar > 1 ? `, from bar ${ex.piece.firstBar} of the score` : ''}${outlineText(ex)}. ${{ printed: 'Figures as printed', parts: 'Figures read from the other parts', octave: 'Figures by the rule of the octave' }[ex.piece.given]}. ${ex.piece.original ? 'The original parts' : 'Upper voices: suggestion'}`;
  /** A wish for other keys that this length could not meet. */
  function advice() {
    const s = original.exercise.settings, n = new Set(original.exercise.keys.slice(1).map((k) => k.relation)).size - (original.exercise.keys.length > 1 ? 1 : 0);
    if (!s.modulation.enabled) return '';
    if (n < 1) return '. It stays in one key: these blocks leave no room for another';
    return s.modulation.count !== 'auto' && n < s.modulation.count ? `. It visits ${n} related key${n > 1 ? 's' : ''}, not ${s.modulation.count}: there was no room for more` : '';
  }
  const tell = () => onShown(exercise.settings.key.tonic === original.exercise.settings.key.tonic ? null : exercise.settings.key.tonic, +voicing.value);
  /** The chosen upper voices in the chosen key. */
  const moved = (t = exercise.settings.key.tonic) => (t === base.settings.key.tonic ? base : transposeExercise(base, parseTonic(t), original.exercise));
  function offerVersions() {
    versions = [{ label: original.label ? original.label : original.exercise.piece ? 'As suggested' : 'As composed', exercise: original.exercise, report: original.report }, ...(original.voicings ?? [])];
    voicing.replaceChildren(...versions.map((v, i) => el('option', { value: i, text: v.label }))); voicing.value = '0'; voicing.disabled = versions.length < 2;
  }
  /** The next key in the circle of fifths in which these keys can still be written. */
  function nextReadable() {
    const { mode } = exercise.key, names = [...tonic.options].map((o) => o.value);
    let t = nextTonic(exercise.settings.key.tonic, mode);
    for (let i = 0; i < 12 && !names.includes(t); i++) t = nextTonic(t, mode);
    return t;
  }
  function transposeTo(t) {
    if (!exercise || t === exercise.settings.key.tonic) return;
    use(moved(t), true);
    tell();
  }
  /** Has the choice of the figuration changed since the page was drawn? */
  const figuredBy = () => JSON.stringify([view().figuration, view().figuration.model && uncovered]);
  let figured = '';
  let applied = '';
  /** Brings every part into line with the view settings. */
  function apply() {
    const v = view();
    controls.sync(); figures.sync(); pictures.choose(v.picture); pictureButton.setAttribute('aria-pressed', v.picture !== 'none');
    figureButton.textContent = figurationName(figureNow()); figureButton.setAttribute('aria-pressed', figureNow().patterns.length > 0);
    speed.value = v.play.speed; bpm.textContent = exercise ? `${Math.round(exercise.tempo.bpm * v.play.speed)} per minute` : ''; speed.setAttribute('aria-valuetext', bpm.textContent);
    size.value = v.size; loopOn.checked = v.play.loop; loopButton.setAttribute('aria-pressed', v.play.loop);
    loopButton.textContent = v.play.loop ? (loop ? (loop.a === loop.b ? `Loop ${loop.a}` : `Loop ${loop.a} to ${loop.b}`) : 'Loop all') : 'Loop';
    if (document.activeElement !== from) from.value = loop?.a ?? 1; if (document.activeElement !== to) to.value = loop?.b ?? index?.bars ?? 1;
    root.classList.toggle('no-blocks', !v.blockLabels); root.classList.toggle('no-keys', !v.keyLabels); root.classList.toggle('no-piano', !v.keyboard); root.classList.toggle('no-now', !v.now);
    audio.sound = v.sound; player.countIn = v.play.countIn; player.metronome = v.play.metronome; player.repeat = v.play.loop;
    if (!index) return;
    const range = v.play.loop && loop ? { from: (loop.a - 1) * index.barLength, to: Math.min(index.length, loop.b * index.barLength) } : null;
    const heard = JSON.stringify([range, v.play.loop, v.play.bass, v.play.realisation, v.play.reveal, v.play.metronome, v.sound, ...(motet() ? [effective().realisation] : [])]);
    if (heard !== applied) { applied = heard; const q = player.position(); player.loop = range; if (player.running) { player.q = q; player.refresh(); } }
    if (player.speed !== v.play.speed) player.setSpeed(v.play.speed);
    map.setLoop(range, range ? loop.block : null);
    paint(true);
  }
  const drawn = () => JSON.stringify([view().realisation, view().figures, view().degrees, view().size, view().play.reveal]);
  let last = '';

  const name = () => exercise.piece ? `${exercise.id}` : `partimento-${exercise.title.replace(/^Exercise in /, '').replace(' in ', '-').replaceAll(' ', '-')}-${original.exercise.settings.seed}`;
  const xmlFor = (realisation, extra = {}) => toMusicXml(...sheet(realisation), { figures: isMelody() && realisation === 'none' ? 'none' : isMelody() ? view().figures : effective().figures, degrees: view().degrees, degreeStyle: 'circled', blockLabels: view().blockLabels, keyLabels: view().keyLabels, say: (text) => (imported() && text === exercise.title ? text : shownText(text)), ...extra });
  function save(kind) {
    exportMenu.hidePopover();
    if (kind === 'mid') download(`${name()}.mid`, toMidi(exercise, { speed: view().play.speed, program: SOUNDS.find((x) => x.id === view().sound)?.program }), 'audio/midi');
    else download(`${name()}-${{ full: 'all-voices', guide: 'top-voice', none: 'bass' }[kind]}.musicxml`, xmlFor(kind), 'application/vnd.recordare.musicxml+xml');
  }
  async function print() {
    exportMenu.hidePopover?.();
    const pages = await printPages(xmlFor(effective().realisation, { sharedStems: true })), sheet = byId('print-sheet');
    sheet.classList.toggle('motet', motet()); sheet.replaceChildren(el('h1', { text: imported() ? exercise.title : shownText(exercise.title), translate: imported() ? 'no' : null }), el('p', { text: exercise.piece ? sub.textContent : `${sub.textContent}. ${shownText(`Seed ${original.exercise.settings.seed}`)}` }), ...pages.map((p) => { const d = el('div', { class: 'print-page' }); d.innerHTML = p; return d; }));
    window.print();
    sheet.replaceChildren();
    draw();
  }
  let resizing = 0, width = 0;
  // The upright scroll bar always has its place (style.css), so this width changes only with the window or the panels.
  new ResizeObserver(() => { if (pane.clientWidth === width || root.hidden) return; width = pane.clientWidth; clearTimeout(resizing); resizing = setTimeout(draw, 150); }).observe(pane);
  transport();

  return {
    root, player,
    /** @param {{exercise: object, report: object}} result @param {{tonic: string|null, voicing: number}} shown key to move to and upper voices to choose at once */
    load(result, { tonic: tonicName = null, voicing: number = 0, saved = null } = {}) {
      original = result; named = saved; last = drawn();
      offerVersions();
      if (!versions[number]) number = 0;
      base = versions[number].exercise; voicing.value = number;
      use(moved(tonicName && readableTonics(base).includes(tonicName) ? tonicName : base.settings.key.tonic));
    },
    get exercise() { return exercise; },
    /** For the shelf: the music in its first key with the chosen upper voices, without the figuration. */
    get plain() { return base; },
    /** A slow movement with all its levels of detail, or null. */
    get layers() { return withLayers(versions); },
    named(entry) {
      named = entry; if (!plain) return;
      if (imported()) for (const v of versions) v.exercise.title = titleOf(entry);
      use(imported() ? { ...plain, title: titleOf(entry) } : plain, true);
    },
    get advice() { return original ? advice() : ''; },
    stale(on) { changed.hidden = !on; },
    changed() { if (exercise && figuredBy() !== figured) { use(plain, true); last = drawn(); return; } apply(); if (exercise && drawn() !== last) { last = drawn(); if (covering()) played = new Set(); draw(); } },
    visible(on) { root.hidden = !on; if (on) { width = pane.clientWidth; draw(); } else player.pause(); },
    key(e) {
      if (!exercise) return;
      const act = { ' ': () => player.toggle(), ArrowRight: () => step(1), ArrowLeft: () => step(-1), Home: () => { player.stop(); paint(true); }, l: () => { view().play.loop = !view().play.loop; onView(); }, r: () => uncover(), n: onNew,
        f: () => { if (exercise.piece?.original) return; view().figuration = nextFiguration(view().figuration, e.shiftKey ? -1 : 1, motet()); onView(); }, s: () => saveMenu.showPopover(),
        p: () => { const ids = PICTURES.map((x) => x.id); view().picture = ids[ids.indexOf(view().picture) + 1] ?? 'none'; onView(); },
        k: () => transposeTo(nextReadable()) }[e.key.length === 1 ? e.key.toLowerCase() : e.key];
      if (act) { e.preventDefault(); act(); }
    },
  };
}
