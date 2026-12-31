// The fretboard trainer page: the settings, and the neck they draw.

import { drawBoard } from './board.js';
import { FRET_CHOICES, MIN_STRINGS, MAX_STRINGS, standardStrings, nearest, lowerString, packStrings, unpackStrings } from './data.js';

const $ = (id) => document.getElementById(id);
const saved = (k) => { try { return localStorage.getItem(k); } catch (_) { return null; } };
const save = (k, v) => { try { localStorage.setItem(k, v); } catch (_) { /* no storage */ } };

/* ---------- settings, remembered between visits ---------- */

const settings = {
  frets: FRET_CHOICES.includes(+saved('fret-frets')) ? +saved('fret-frets') : 12,
  strings: unpackStrings(saved('fret-strings')) || standardStrings(),   // lowest first
};

/** A row of buttons of which exactly one is pressed. */
function choice(groupId, attr, current, pick) {
  const buttons = [...$(groupId).querySelectorAll('button')];
  const show = (value) => buttons.forEach((b) => b.setAttribute('aria-pressed', b.dataset[attr] === String(value)));
  buttons.forEach((b) => b.addEventListener('click', () => { show(b.dataset[attr]); pick(b.dataset[attr]); }));
  show(current);
}

choice('frets', 'frets', settings.frets, (v) => {
  settings.frets = +v;
  save('fret-frets', v);
  draw();
});

/* ---------- the neck ---------- */

let board = null;

function draw() {
  board = drawBoard($('board'), settings.strings, settings.frets, {
    tune(s, pc) {
      settings.strings[s].midi = nearest(settings.strings[s].ref, pc);
      stringsChanged();
      board.focusTune(s);
    },
    add() {
      if (settings.strings.length >= MAX_STRINGS) return;
      settings.strings.unshift(lowerString(settings.strings));
      stringsChanged();
      board.focusTool('add');
    },
    remove() {
      if (settings.strings.length <= MIN_STRINGS) return;
      settings.strings.shift();
      stringsChanged();
      board.focusTool('remove');
    },
  });
}

function stringsChanged() {
  save('fret-strings', packStrings(settings.strings));
  draw();
}

draw();
