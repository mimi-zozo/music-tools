// Draws the neck as a grid of buttons: one row per string, highest at the top the way
// tablature is written, one column per fret, nut on the left. The column left of the nut
// holds each string's tuning and stays in view when a long neck scrolls sideways. Under the
// lowest string a "+" adds another one below it, and a "−" takes the lowest away again.
// Frets are switched off until a question lights up a string to be tapped.

import { NOTES } from '../shared/keys.js';
import { MIN_STRINGS, MAX_STRINGS, SINGLE_INLAYS, DOUBLE_INLAYS, mod12, sharpName, stringOrdinal } from './data.js';

const make = (tag, className, text) => {
  const n = document.createElement(tag);
  if (className) n.className = className;
  if (text != null) n.textContent = text;
  return n;
};

/** Fill `root` with the neck for `strings` (lowest first) and `frets`. `on.tune(s, pc)`,
 *  `on.add()` and `on.remove()` report what was asked for; the page changes the strings and
 *  draws again. `on.fret(s, fret)` reports a tap on a live fret. Returns handles for marking
 *  the neck and for putting focus back after a redraw. */
export function drawBoard(root, strings, frets, on) {
  const count = strings.length;
  root.replaceChildren();
  root.style.setProperty('--frets', frets);
  root.style.setProperty('--strings', count);

  // the wood, then the inlay dots, under everything else
  const neck = make('div', 'neck');
  neck.style.gridRow = `1 / span ${count}`;
  root.appendChild(neck);
  for (let f = 1; f <= frets; f++) {
    const double = DOUBLE_INLAYS.includes(f);
    if (!double && !SINGLE_INLAYS.includes(f)) continue;
    const inlay = make('div', double ? 'inlay double' : 'inlay');
    inlay.style.gridColumn = f + 1;
    inlay.style.gridRow = `1 / span ${count}`;
    root.appendChild(inlay);
  }

  const selects = [];
  const rows = [];
  const cells = [];    // cells[s][fret]
  for (let s = count - 1; s >= 0; s--) {   // highest string first, so it takes the top row
    const gridRow = count - s;
    const row = make('div', 'row');
    row.style.setProperty('--th', `${Math.min(4.2, 1.1 + (count - 1 - s) * 0.38).toFixed(2)}px`);   // thicker toward the lowest

    // tuning: the note name, with a native picker laid invisibly over it
    const tunecell = make('div', 'tunecell');
    tunecell.style.gridRow = gridRow;
    const tune = make('label', 'tune');
    tune.appendChild(make('span', '', sharpName(strings[s].midi)));
    const select = make('select');
    select.setAttribute('aria-label', `Tuning of the ${stringOrdinal(strings, s)} string${s === 0 ? ' (lowest)' : ''}`);
    NOTES.forEach((names, pc) => {
      const o = make('option', '', names.join(' / '));
      o.value = pc;
      select.appendChild(o);
    });
    select.value = mod12(strings[s].midi);
    select.addEventListener('change', () => on.tune(s, +select.value));
    tune.appendChild(select);
    tunecell.appendChild(tune);
    row.appendChild(tunecell);
    selects[s] = select;
    rows[s] = row;
    cells[s] = [];

    for (let f = 1; f <= frets; f++) {
      const cell = make('button', 'cell');
      cell.type = 'button';
      cell.disabled = true;
      cell.style.gridRow = gridRow;
      cell.style.gridColumn = f + 1;
      cell.setAttribute('aria-label', `${stringOrdinal(strings, s)} string, fret ${f}`);
      cell.addEventListener('click', () => on.fret(s, f));
      row.appendChild(cell);
      cells[s][f] = cell;
    }
    root.appendChild(row);
  }

  // under the lowest string: add or remove a string, then the fret numbers
  const tools = make('div', 'stringtools');
  tools.style.gridRow = count + 1;
  const add = make('button', '', '+');
  add.type = 'button'; add.id = 'addstring';
  add.title = 'Add a lower string';
  add.setAttribute('aria-label', 'Add a lower string');
  add.disabled = count >= MAX_STRINGS;
  add.addEventListener('click', () => on.add());
  const drop = make('button', '', '−');
  drop.type = 'button'; drop.id = 'dropstring';
  drop.title = 'Remove the lowest string';
  drop.setAttribute('aria-label', 'Remove the lowest string');
  drop.disabled = count <= MIN_STRINGS;
  drop.addEventListener('click', () => on.remove());
  tools.append(add, drop);
  root.appendChild(tools);
  for (let f = 1; f <= frets; f++) {
    const marked = SINGLE_INLAYS.includes(f) || DOUBLE_INLAYS.includes(f);
    const no = make('div', 'fretno', marked ? f : '');
    no.style.gridRow = count + 1;
    no.style.gridColumn = f + 1;
    root.appendChild(no);
  }

  const wrap = root.parentElement;   // the box the neck scrolls sideways in
  return {
    /** Take every mark off the neck and switch every fret off. */
    clear() {
      root.querySelectorAll('.dot').forEach((d) => d.remove());
      rows.forEach((r) => r.classList.remove('target'));
      cells.forEach((r) => r.forEach((c) => { c.disabled = true; }));
    },
    /** A round marker on a fret: 'ask' for the spot in question, 'ok' or 'bad' for answers. */
    dot(s, fret, kind, text) {
      const cell = cells[s][fret];
      cell.querySelector('.dot')?.remove();
      cell.appendChild(make('span', `dot ${kind}`, text));
    },
    /** Light up one string and make its frets tappable. */
    target(s) {
      rows[s].classList.add('target');
      cells[s].forEach((c) => { c.disabled = false; });
    },
    /** Switch one string's frets off again, leaving its marks. */
    rest(s) { cells[s].forEach((c) => { c.disabled = true; }); },
    /** Scroll a long neck sideways until this fret shows, clear of the tuning column:
     *  gliding there, or at once when `glide` is false or motion is to be kept down. */
    bring(s, fret, glide = true) {
      if (wrap.scrollWidth <= wrap.clientWidth) return;
      const w = wrap.getBoundingClientRect();
      const c = cells[s][fret].getBoundingClientRect();
      const left = rows[s].firstElementChild.getBoundingClientRect().right;   // right edge of the tunings
      if (c.left >= left && c.right <= w.right) return;
      const calm = !glide || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      wrap.scrollTo({ left: wrap.scrollLeft + (c.left + c.right) / 2 - (left + w.right) / 2, behavior: calm ? 'auto' : 'smooth' });
    },
    focusTune: (s) => selects[s] && selects[s].focus(),
    /** Focus "+" or "−", whichever of the two is still usable, preferring the one named. */
    focusTool: (which) => {
      const [first, second] = which === 'add' ? [add, drop] : [drop, add];
      (first.disabled ? second : first).focus();
    },
  };
}
