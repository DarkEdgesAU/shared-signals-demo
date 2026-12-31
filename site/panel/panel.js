// A panel of cards: each opens to what was said, field by field, and explained. It can be filtered by kind, opened all at once, and copied or downloaded as a picture.
// Everything is put in as text.
//
//   const shown = panel(element, { title, kinds: { id: { name, icon } }, note, time, file, nothing, cleared });
//   shown.add({ key, kind, group: { id, title }, from, title, then, small, badges: [{ text, tone }], parts: [{ title, value | text, checks, tone }] });
//   shown.replace(cards)   the same cards again stay open
//   shown.name(title)
//
// `nothing` is said when there are no cards, and `cleared` when a person has cleared them.
// `note(name)` explains a field: { text, marked }. `time(name, value)` puts a time in words. The colour of a kind is the page's: .kind--{id} { --kind: … }.
import { picture } from './image.js';

const SVG = 'http://www.w3.org/2000/svg';
export function make(name, className, text) {
  const made = document.createElement(name);
  if (className) made.className = className;
  if (text !== undefined) made.textContent = text;
  return made;
}
/** A circle, as part of a path. */
export const round = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;

export function panel(host, { title, kinds, note = () => undefined, time = () => undefined, file, nothing, cleared = nothing }) {
  const heading = make('h2', 'panel__title', title);
  const expand = button('Expand all');
  const copy = button('Copy image');
  const download = button('Download image');
  const clear = button('Clear');
  const filters = make('ul', 'panel__kinds');
  filters.setAttribute('aria-label', 'Show only cards about');
  const box = make('div', 'panel__cards');
  const none = make('p', 'panel__none');
  box.append(none);
  const bar = make('header', 'panel__bar');
  const actions = make('div', 'panel__actions');
  actions.append(expand, copy, download, clear);
  bar.append(heading, actions, filters);
  host.classList.add('panel');
  host.append(bar, box);

  function button(text) {
    const made = make('button', 'panel__button', text);
    made.type = 'button';
    return made;
  }
  function icon(kind) {
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('class', 'card__icon');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(SVG, 'path');
    path.setAttribute('d', kinds[kind].icon);
    svg.append(path);
    return svg;
  }

  /** JSON, a line for each field, explained, and with what matters most marked. */
  function write(out, value, { indent = '', name, end = '' } = {}) {
    const about = name === undefined ? undefined : note(name, value);
    const line = (...parts) => {
      const made = make('span', about?.marked ? 'line line--key' : 'line');
      made.append(...parts);
      if (about?.text) made.append(make('span', 'line__note', ` \u2190 ${about.text}`));
      made.append('\n');
      out.append(made);
    };
    const label = name === undefined ? [] : [make('span', 'line__name', JSON.stringify(name)), ': '];
    if (value === null || typeof value !== 'object') {
      const words = time(name, value);
      return line(indent, ...label, make('span', 'line__value', JSON.stringify(value) + (words ? ` (${words})` : '')), end);
    }
    const [open, close] = Array.isArray(value) ? '[]' : '{}';
    const entries = Object.entries(value);
    if (!entries.length) return line(indent, ...label, open + close, end);
    line(indent, ...label, open);
    entries.forEach(([key, one], i) => write(out, one, { indent: `${indent}  `, ...(Array.isArray(value) ? {} : { name: key }), end: i < entries.length - 1 ? ',' : '' }));
    out.append(make('span', 'line', `${indent}${close}${end}\n`));
  }
  function part({ title: what, value, text, checks = [] }) {
    const made = make('section', 'card__part');
    made.append(make('h4', 'card__heading', what));
    if (text) made.append(make('p', 'card__words', text));
    if (value !== undefined) {
      const code = make('pre', 'card__code');
      write(code, value);
      made.append(code);
    }
    if (checks.length) {
      const list = make('ul', 'card__checks');
      list.append(...checks.map((one) => make('li', '', one)));
      made.append(list);
    }
    return made;
  }
  function card({ key, kind, from, title: what, then, small, badges = [], at, parts }) {
    const made = make('details', `card kind--${kind}`);
    const summary = make('summary', 'card__summary');
    const text = make('span', 'card__text');
    text.append(make('span', 'card__small', from), make('span', 'card__title', what));
    if (then) text.append(make('span', 'card__then', then));
    if (small) text.append(make('span', 'card__small', small));
    const side = make('span', 'card__side');
    side.append(...badges.map((one) => make('span', `badge badge--${one.tone ?? 'plain'}`, one.text)));
    if (at) side.append(make('span', 'card__small', at));
    summary.append(icon(kind), text, side);
    const inside = make('div', parts.length > 1 ? 'card__inside card__inside--two' : 'card__inside');
    inside.append(...parts.map(part));
    made.append(summary, inside);
    const item = make('li');
    Object.assign(item.dataset, { kind, key: key ?? '' });
    item.append(made);
    return item;
  }

  const items = () => [...box.querySelectorAll('li[data-kind]')];
  const seen = () => items().filter((one) => !one.hidden).map((one) => one.firstChild);
  const chosen = new Set();
  let wiped = false;
  let before;
  function filter() {
    for (const item of items()) item.hidden = chosen.size > 0 && !chosen.has(item.dataset.kind);
    for (const group of box.querySelectorAll('.group')) group.hidden = !group.querySelector('li[data-kind]:not([hidden])');
    none.hidden = seen().length > 0;
    none.textContent = items().length ? 'No cards of that kind yet. Press the marked names above again to see all.' : wiped ? cleared : nothing;
    clear.disabled = !items().length;
    const all = seen().length > 0 && seen().every((one) => one.open);
    expand.textContent = all ? 'Close all' : 'Expand all';
  }
  const atEnd = () => box.scrollHeight - box.scrollTop - box.clientHeight < 80;
  function put(one) {
    let group = box.lastElementChild;
    if (group.dataset.group !== one.group.id) {
      group = make('section', 'group');
      group.dataset.group = one.group.id;
      group.append(make('h3', 'group__title', one.group.title), make('ol', 'group__list'));
      box.append(group);
    }
    const item = card(one);
    group.lastChild.append(item);
    return item.firstChild;
  }
  let opened = false;
  // Also when one is opened by hand, so that the button says what it will do.
  box.addEventListener('toggle', filter, true);
  expand.addEventListener('click', () => { opened = expand.textContent === 'Expand all'; seen().forEach((one) => { one.open = opened; }); filter(); });
  /** As it was at first: no cards, all kinds, and the next ones closed. */
  clear.addEventListener('click', () => {
    box.querySelectorAll('.group').forEach((one) => one.remove());
    chosen.clear();
    filters.classList.remove('panel__kinds--some');
    filters.querySelectorAll('.kind').forEach((one) => one.setAttribute('aria-pressed', 'false'));
    opened = false;
    wiped = true;
    filter();
  });

  for (const [kind, { name }] of Object.entries(kinds)) {
    const choose = make('button', `kind kind--${kind}`);
    choose.type = 'button';
    choose.setAttribute('aria-pressed', 'false');
    choose.append(icon(kind), make('span', '', name));
    choose.addEventListener('click', () => {
      if (!chosen.size) before = { top: box.scrollTop, end: atEnd() };
      if (!chosen.delete(kind)) chosen.add(kind);
      choose.setAttribute('aria-pressed', String(chosen.has(kind)));
      filters.classList.toggle('panel__kinds--some', chosen.size > 0);
      filter();
      box.scrollTop = chosen.size ? 0 : before.end ? box.scrollHeight : before.top;
    });
    const item = make('li');
    item.append(choose);
    filters.append(item);
  }

  async function pictured(small) {
    const sheet = make('div', 'sheet');
    sheet.setAttribute('aria-hidden', 'true');
    sheet.append(make('h2', 'panel__title', heading.textContent), ...[...box.querySelectorAll('.group')].map((one) => one.cloneNode(true)));
    sheet.querySelectorAll('details:not([open]) .card__inside').forEach((one) => one.remove());
    host.append(sheet);
    try { return await picture(sheet, small); } finally { sheet.remove(); }
  }
  async function doing(pressed, done, work) {
    const label = pressed.textContent;
    pressed.disabled = true;
    try { await work(); pressed.textContent = done; } catch (error) { console.error(error); pressed.textContent = 'It did not work'; }
    setTimeout(() => { pressed.textContent = label; pressed.disabled = false; }, 2000);
  }
  // The picture is given as a promise: a browser lets a page copy only straight after a click, and drawing takes a moment.
  copy.addEventListener('click', () => void doing(copy, 'Copied', () => navigator.clipboard.write([new ClipboardItem({ 'image/png': pictured() })])));
  download.addEventListener('click', () => void doing(download, 'Downloaded', async () => {
    const link = make('a');
    link.href = URL.createObjectURL(await pictured(true));
    link.download = `${file}.png`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  }));
  filter();

  return {
    /** Follows the cards down, unless the person has scrolled away from the end. */
    add(one) {
      wiped = false;
      const following = atEnd();
      put(one).open = opened;
      filter();
      if (following) box.scrollTop = box.scrollHeight;
    },
    replace(cards) {
      wiped = false;
      const open = new Set(items().filter((one) => one.firstChild.open).map((one) => one.dataset.key));
      const top = box.scrollTop;
      box.querySelectorAll('.group').forEach((one) => one.remove());
      for (const one of cards) put(one).open = open.has(one.key);
      filter();
      box.scrollTop = top;
    },
    name(text) { heading.textContent = text; },
    actions,
  };
}
