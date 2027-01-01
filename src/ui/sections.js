// The order of the Compose page: sections in groups, each can be folded; beside them the list of all sections, which follows the reader, and the search.
// It arranges what controls.js has built and knows nothing about music; what is set in a section comes from section-status.js.
import { el } from './dom.js';
import { allWords, sourceLabel, sourceText } from './language.js';
import { elsewhere, entriesOf, search, sift } from './settings-search.js';
import { untouched } from './lang/translate.js';

const STORE = 'partimento-trainer/sections';
/** What a musician decides first stands open. The rest says in one line what is set. */
const OPEN = ['language', 'genre', 'key', 'time'];
const NARROW = '(max-width: 960px)'; // there the list becomes a bar; the same width as in sections.css

/** @param {{id: string, title: string, parts: HTMLElement[]}[]} groups sections as `part` in controls.js makes them */
export function sectionedPage(groups) {
  let kept = {}; try { kept = JSON.parse(localStorage.getItem(STORE)) ?? {}; } catch { /* then the usual ones are open */ }
  let found = null, before = 0; // while searching: the sections open for it, and where the reader was
  const all = [], top = () => document.querySelector('.top'), narrow = matchMedia(NARROW), calm = matchMedia('(prefers-reduced-motion: reduce)');
  const isOpen = (x) => (found ? found.has(x.id) : kept[x.id] ?? OPEN.includes(x.id));
  function open(x, on) {
    if (found) found[on ? 'add' : 'delete'](x.id);
    else { if (on === OPEN.includes(x.id)) delete kept[x.id]; else kept[x.id] = on; try { localStorage.setItem(STORE, JSON.stringify(kept)); } catch { /* lasts for this visit */ } }
    draw();
  }

  // Sections
  function adopt(root, group) {
    const heading = root.querySelector('h3'), id = heading.id.slice(5), title = heading.textContent, intro = root.querySelector('header p'), body = root.querySelector('.part-body');
    const fold = el('button', { type: 'button', class: 'fold', id: `fold-${id}`, 'aria-controls': `body-${id}`, onclick: () => open(x, !isOpen(x)) }, el('span', { text: title }));
    const status = el('p', { class: 'part-status', id: `status-${id}` }), warning = el('p', { class: 'part-warning issue' });
    heading.replaceChildren(fold); heading.after(status, warning); body.id = `body-${id}`; root.id = `section-${id}`; intro?.classList.add('part-intro');
    for (const h of body.querySelectorAll('h3')) h.setAttribute('aria-level', 4);
    body.addEventListener('beforematch', () => open(x, true)); // the browser's own search found something in here
    const count = el('span', { class: 'hits' }), mark = el('span', { class: 'side-mark', hidden: true }, el('span', { class: 'unseen', text: 'Has a warning' }));
    const link = el('button', { type: 'button', id: `to-${id}`, onclick: () => go(x) }, el('span', { text: title }), mark, count);
    const x = { id, title, intro: intro?.textContent ?? '', root, body, fold, status, warning, link, count, mark, group };
    all.push(x); return x;
  }
  const blocks = groups.map((g) => { const list = g.parts.map((p) => adopt(p, g.id)); return { ...g, list, root: el('div', { class: 'part-group', id: `group-${g.id}` }, el('h2', { text: g.title }), g.parts) }; });

  // The list, with the search above it
  const field = el('input', { type: 'search', id: 'settings-search', placeholder: 'Search', 'aria-label': 'Search the options', autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'search', onfocus: () => unroll(false), oninput: () => { unroll(false); look(field.value); }, onkeydown: (e) => { if (e.key === 'Enter' && !e.ctrlKey) { e.preventDefault(); enter(); } } });
  const now = el('span', { class: 'now-section' });
  const menu = el('button', { type: 'button', id: 'sections-menu', 'aria-expanded': 'false', 'aria-controls': 'sections-list', onclick: () => unroll(menu.getAttribute('aria-expanded') !== 'true') }, el('span', { class: 'unseen', text: 'Sections of this page:' }), now);
  const everything = el('button', { type: 'button', class: 'quiet', id: 'fold-all', onclick: () => { const on = !all.every(isOpen), x = current; for (const y of all) open(y, on); if (menu.checkVisibility()) { unroll(false); menu.focus({ preventScroll: true }); } if (x) stay(x, 'instant'); } });
  const list = el('div', { class: 'side-list', id: 'sections-list' }, blocks.map((g) => el('div', { class: 'side-group', role: 'group', 'aria-labelledby': `side-${g.id}` }, el('p', { id: `side-${g.id}`, text: g.title }), g.list.map((x) => x.link))), everything);
  const side = el('nav', { class: 'side', id: 'sections', 'aria-label': 'Sections of this page' }, menu, el('div', { class: 'side-search' }, field), list);
  const said = el('p', { role: 'status', id: 'settings-found' }), others = el('p', { class: 'others', id: 'settings-elsewhere', hidden: true });
  const clear = el('button', { type: 'button', id: 'search-clear', text: 'Show everything', onclick: () => { forget(); field.focus({ preventScroll: true }); } });
  const sieve = el('div', { class: 'sieve', id: 'sieve', hidden: true }, el('div', {}, said, others), clear);
  const later = el('div', { class: 'part-group', id: 'found-later', hidden: true }, el('p', { class: 'help', text: 'Found only in descriptions:' }));
  const lead = el('header', { class: 'page-lead' }, el('h1', { text: 'Compose' }), el('p', { text: 'Everything is set so that it goes together: you can press Compose at once. Change only what you want to practise.' }));
  const column = el('div', { class: 'sections' }, lead, sieve, blocks.map((g) => g.root), later), root = el('main', { class: 'settings paged', id: 'settings-page' }, side, column);
  function unroll(on) { menu.setAttribute('aria-expanded', on); side.classList.toggle('unrolled', on); if (on) reach(); }
  document.addEventListener('pointerdown', (e) => { if (!side.contains(e.target)) unroll(false); });
  side.addEventListener('focusout', (e) => { if (e.relatedTarget && !side.contains(e.relatedTarget)) unroll(false); });

  function draw() {
    for (const x of all) {
      const on = isOpen(x); x.fold.setAttribute('aria-expanded', on); x.root.classList.toggle('folded', !on);
      if (on) x.body.removeAttribute('hidden'); else x.body.setAttribute('hidden', 'until-found'); // folded texts stay within reach of the browser's own search
    }
    const text = all.every(isOpen) ? 'Fold all' : 'Unfold all'; if (everything.said !== text) everything.textContent = everything.said = text; // what stands on the page may be German
    everything.hidden = Boolean(found); follow();
  }

  // Which section is being read
  let current = null, target = null, goal = 0, away = 0, asked = 0;
  const cover = () => top().offsetHeight + (narrow.matches ? side.offsetHeight : 0), bar = () => document.querySelector('.compose-bar')?.offsetHeight ?? 0;
  /** The line at which one reads lies near the top. Over the last screen it sinks to the bottom, so that the last short sections have their turn as well. */
  function reading() {
    const above = cover(), height = innerHeight - above - bar(), most = document.documentElement.scrollHeight - innerHeight, rest = Math.min(height, most);
    const sunk = rest > 0 ? Math.max(0, 1 - (most - scrollY) / rest) : 0, line = above + 60 + sunk * (height - 60);
    const shown = all.filter((x) => x.root.offsetParent).map((x) => ({ x, at: x.root.getBoundingClientRect().top })).sort((a, b) => a.at - b.at); return (shown.findLast((s) => s.at <= line) ?? shown[0])?.x; // by place: a search changes the order
  }
  function follow() { if (!asked) asked = requestAnimationFrame(() => { asked = 0; if (!root.hidden) mark(target ?? reading()); }); }
  function mark(x) {
    if (!x || x === current) return;
    current?.link.removeAttribute('aria-current'); current = x; x.link.setAttribute('aria-current', 'true'); now.textContent = x.title; reach();
  }
  /** Keeps the present one in view in a list that is higher than its place. */
  function reach() {
    const box = narrow.matches ? list : side, a = current?.link.getBoundingClientRect(), b = box.getBoundingClientRect(), edge = narrow.matches ? b.top + 30 : field.getBoundingClientRect().bottom + 30; if (!a) return; // the search field lies over the list
    if (a.top < edge) box.scrollTop -= edge - a.top; else if (a.bottom > b.bottom - 20) box.scrollTop += a.bottom - b.bottom + 20;
  }
  /** What was asked for stays the present one until the reader moves on: once it is reached, or if the page moves away from it. */
  const travel = () => { const left = Math.abs(scrollY - goal); if (left > away + 2) target = null; else away = left; };
  addEventListener('scroll', () => { if (root.hidden) return; if (target) travel(); follow(); }, { passive: true });
  for (const kind of ['wheel', 'touchmove']) addEventListener(kind, () => { if (!root.hidden && target) { target = null; follow(); } }, { passive: true });

  /** Brings a section to the top, where it is the present one. */
  function stay(x, behavior) {
    target = x; mark(x);
    goal = Math.min(document.documentElement.scrollHeight - innerHeight, Math.max(0, x.root.getBoundingClientRect().top + scrollY - cover() - 8)); away = Math.abs(scrollY - goal);
    scrollTo({ top: goal, behavior });
  }
  function go(x) {
    if (found && !found.has(x.id)) forget(false);
    if (!isOpen(x)) open(x, true);
    unroll(false); stay(x, calm.matches ? 'instant' : 'smooth');
    x.fold.focus({ preventScroll: true });
  }

  // Search
  const words = { source: sourceText, label: sourceLabel, all: allWords };
  const reset = () => { for (const n of column.querySelectorAll('.sifted')) n.classList.remove('sifted'); for (const n of column.querySelectorAll('.in-list')) n.remove(); };
  /** In a field the reader sees which of its options was meant. */
  function inList(unit, query) {
    const box = unit.node.querySelector('select'); if (!box) return;
    const names = [...box.options].filter((o) => !o.disabled).map((o) => o.textContent && sourceText(o.firstChild)).filter((t) => t && search(query, [{ text: allWords(t).join(' | ') }]).length);
    if (names.length) unit.node.append(el('small', { class: 'in-list', text: `In this list: ${names.length > 4 ? `${names.slice(0, 3).join(', ')} and ${names.length - 3} more` : names.join(', ')}` }));
  }
  let first = null;
  /** Sections that the search had put at the end return to their groups. */
  const home = () => { if (later.querySelector('.part')) for (const g of blocks) g.root.append(...g.parts); };
  function look(query, again = false) {
    if (!query.trim()) return forget();
    if (!found) before = scrollY;
    reset();
    const hits = search(query, entriesOf(all, words)), hidden = (h) => !h.whole && Boolean(h.node.closest('.part-body [hidden]'));
    const seen = hits.filter((h) => !hidden(h)), single = seen.filter((h) => !h.group), away = new Map();
    if (!again || !found) found = new Set(seen.map((h) => h.id)); else for (const h of seen) if (all.find((x) => x.id === h.id).root.hidden) found.add(h.id); // what the reader folds meanwhile stays folded
    for (const h of hits) if (hidden(h) && !h.group) for (const e of elsewhere(h.node)) away.set(e.press, { ...e, n: (away.get(e.press)?.n ?? 0) + 1 });
    for (const x of all) {
      const mine = seen.filter((h) => h.id === x.id), whole = mine.some((h) => h.whole); x.root.hidden = !mine.length;
      x.link.classList.toggle('none', !mine.length); x.count.textContent = mine.length ? String(single.filter((h) => h.id === x.id).length) : '';
      if (mine.length && !whole) { sift(x.body, new Set(mine.map((h) => h.node))); for (const h of mine) inList(h, query); }
    }
    if (!again) { home(); later.append(...all.filter((x) => { const mine = seen.filter((h) => h.id === x.id); return mine.length && mine.every((h) => h.rank < 3); }).map((x) => x.root)); } // names first
    later.hidden = !later.querySelector('.part:not([hidden])'); for (const g of blocks) g.root.hidden = ![...g.root.querySelectorAll('.part')].some((r) => !r.hidden);
    first = single[0] ?? null; lead.hidden = true; sieve.hidden = false; root.classList.add('searching');
    const text = seen.length ? `Found: ${single.length}. Everything else is hidden.` : away.size ? `Not among the present options: "${untouched(query.trim())}".` : `Nothing found for "${untouched(query.trim())}". Try a shorter word.`;
    if (said.said !== text) said.textContent = said.said = text;
    others.hidden = !away.size;
    others.replaceChildren(el('span', { text: 'Found elsewhere, press to change to it:' }), ...[...away.values()].map((e) => el('button', { type: 'button', class: 'quiet', text: `${e.label}: ${e.n}`, onclick: () => { document.getElementById(e.press).click(); field.focus({ preventScroll: true }); } })));
    draw(); if (!again) scrollTo(0, 0);
  }
  /** Everything is there again. What the reader was working on stays where it is on the screen, otherwise the page goes back to where the search began. */
  function forget(back = true) {
    field.value = ''; if (!found) return;
    const at = document.activeElement, own = column.contains(at) && !sieve.contains(at) ? at : null, was = own?.getBoundingClientRect().top;
    if (own) { const x = all.find((y) => y.body.contains(own)); if (x) { found = null; open(x, true); } }
    found = null; first = null; reset();
    for (const x of all) { x.root.hidden = false; x.count.textContent = ''; x.link.classList.remove('none'); }
    home(); later.hidden = true; for (const g of blocks) g.root.hidden = false;
    lead.hidden = false; sieve.hidden = true; root.classList.remove('searching'); draw();
    if (own && own !== document.activeElement) own.focus({ preventScroll: true }); // moving a section takes the focus away
    if (back) scrollTo({ top: own ? scrollY + own.getBoundingClientRect().top - was : before, behavior: 'instant' });
  }
  function enter() {
    if (!first) return;
    const x = all.find((y) => y.id === first.id); unroll(false);
    (first.whole ? x.fold : first.node.querySelector('input:not(:disabled), select:not(:disabled), [tabindex="0"]') ?? first.node.closest('button') ?? x.fold).focus();
  }
  root.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (menu.getAttribute('aria-expanded') === 'true') { e.preventDefault(); unroll(false); menu.focus(); } else if (found) { e.preventDefault(); forget(); }
  });

  // How much of the window the bars cover: for the list, for jumps and for the focus when it moves with the Tab key
  const measure = () => {
    if (root.hidden) return;
    const s = document.documentElement.style; s.setProperty('--top', `${top().offsetHeight}px`); s.setProperty('--covered', `${cover()}px`); s.setProperty('--bar', `${bar()}px`); reach(); follow();
  };
  new ResizeObserver(measure).observe(root); addEventListener('resize', measure);
  queueMicrotask(() => { const b = document.querySelector('.compose-bar'); if (b) new ResizeObserver(measure).observe(b); });
  draw();
  return {
    root,
    /** A piece was composed: the next visit begins with the whole page. */
    composed: () => forget(false),
    go: (id) => go(all.find((y) => y.id === id)),
    /** Asked for from elsewhere in the program: a search that is still on would hide it. */
    open: (id) => { forget(false); const x = all.find((y) => y.id === id); if (!isOpen(x)) open(x, true); },
    /** @param {Object<string,string>} lines what is set, by section */
    status(lines) { for (const x of all) if (x.said !== lines[x.id]) { x.said = lines[x.id]; x.status.textContent = lines[x.id] ?? ''; } },
    /** Warnings also stand beside the heading of a folded section and in the list. @param {{severity: string, control: string, message: string}[]} issues @param {(control: string) => HTMLElement|undefined} place where the message stands */
    warn(issues, place) {
      const told = new Map();
      for (const i of issues) if (i.severity !== 'info') { const at = place(i.control) ?? document.getElementById(i.control), x = at && all.find((y) => y.body.contains(at)); if (x) told.set(x, [...(told.get(x) ?? []), `${i.message}.`]); }
      for (const x of all) { const text = told.get(x)?.join(' ') ?? ''; x.mark.hidden = !text; if (x.warned !== text) { x.warned = text; x.warning.textContent = text; } }
      if (found) look(field.value, true); // another choice may have shown or hidden options
    },
  };
}
