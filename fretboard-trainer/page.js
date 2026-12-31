// The fretboard trainer page: the settings, the neck they draw, and the questions asked on
// it. Two kinds of question, either or both switched on: name the note at a marked spot,
// or find a named note on a lit string. A wrong answer is marked and the question stays;
// the right one moves on by itself after a moment.

import { NOTES } from '../shared/keys.js';
import { ensureAudio, stopAll, tone } from '../shared/audio.js';
import { drawBoard } from './board.js';
import {
  FRET_CHOICES, QUESTION_TYPES, MIN_STRINGS, MAX_STRINGS,
  standardStrings, nearest, lowerString, packStrings, unpackStrings,
  mod12, sharpName, bothNames, stringOrdinal, stringLabel, midiAt, fretsFor, deal, refit,
} from './data.js';

const $ = (id) => document.getElementById(id);
const saved = (k) => { try { return localStorage.getItem(k); } catch (_) { return null; } };
const save = (k, v) => { try { localStorage.setItem(k, v); } catch (_) { /* no storage */ } };

/* ---------- settings, remembered between visits ---------- */

const savedTypes = (saved('fret-types') || '').split(',').filter((t) => QUESTION_TYPES.includes(t));
const settings = {
  frets: FRET_CHOICES.includes(+saved('fret-frets')) ? +saved('fret-frets') : 12,
  strings: unpackStrings(saved('fret-strings')) || standardStrings(),   // lowest first
  types: savedTypes.length ? QUESTION_TYPES.filter((t) => savedTypes.includes(t)) : [...QUESTION_TYPES],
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
  settingsChanged();
});

// The two kinds of question are switched on and off separately; the last one on stays on.
const typeButtons = [...$('types').querySelectorAll('button')];
const showTypes = () => typeButtons.forEach((b) => b.setAttribute('aria-pressed', settings.types.includes(b.dataset.type)));
typeButtons.forEach((b) => b.addEventListener('click', () => {
  const on = settings.types.includes(b.dataset.type);
  if (on && settings.types.length === 1) return;
  settings.types = QUESTION_TYPES.filter((t) => (t === b.dataset.type ? !on : settings.types.includes(t)));
  save('fret-types', settings.types.join(','));
  showTypes();
  settingsChanged();
}));
showTypes();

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
      stringsChanged(1);
      board.focusTool('add');
    },
    remove() {
      if (settings.strings.length <= MIN_STRINGS) return;
      settings.strings.shift();
      stringsChanged(-1);
      board.focusTool('remove');
    },
    fret: tapFret,
  });
}

/** `shift`: how far the strings moved in the list, so a question can follow its string. */
function stringsChanged(shift = 0) {
  save('fret-strings', packStrings(settings.strings));
  settingsChanged(shift);
}

/** Redraw the neck for the new settings. The question in hand stays if it still can be asked. */
function settingsChanged(shift = 0) {
  draw();
  const kept = done ? null : refit(question, settings, shift);
  if (!kept) { ask(); return; }
  question = kept;
  show();
}

/* ---------- questions ---------- */

let question = null;   // what is being asked: see deal() in data.js
let done = false;      // answered right; the next question is on its way
let missed = false;    // a wrong answer has been given to this question
let asked = 0;
let firstTry = 0;
let advance = null;    // the timer to the next question

function sound(midi) {
  stopAll();
  tone(midi, ensureAudio().currentTime + 0.02, 0.7, 0.9);
}

function say(text, kind) {
  const v = $('verdict');
  v.textContent = text;
  v.className = 'verdict' + (kind ? ` ${kind}` : '');
}

const noteButtons = NOTES.map((names, pc) => {
  const b = document.createElement('button');
  b.type = 'button'; b.id = `note-${pc}`;
  b.innerHTML = names.length > 1 ? `${names[0]}<small>${names[1]}</small>` : names[0];
  b.setAttribute('aria-label', names.join(' or '));
  b.addEventListener('click', () => pickName(pc, b));
  $('answers').appendChild(b);
  return b;
});

/** Put the question in hand onto the neck, as it looks before any answer. */
function show() {
  const { strings } = settings;
  const naming = question.type === 'name';
  board.clear();
  $('answers').hidden = !settings.types.includes('name');
  noteButtons.forEach((b) => { b.disabled = !naming; b.classList.remove('wrong', 'right'); });
  if (naming) {
    board.dot(question.s, question.fret, 'ask', '?');
    board.bring(question.s, question.fret);
    $('eyebrow').textContent = 'Name the note';
    $('prompt').textContent = 'Which note is this?';
  } else {
    board.target(question.s);
    $('eyebrow').textContent = `Find the note · ${stringOrdinal(strings, question.s)} string`;
    $('prompt').textContent = `Find ${bothNames(question.pc)} on the ${stringLabel(strings, question.s)}`;
  }
  say('', '');
  $('tally').textContent = asked ? `${firstTry} of ${asked} right first time` : '';
}

function ask() {
  clearTimeout(advance);
  question = deal(settings, question);
  done = false;
  missed = false;
  show();
}

/** The question is answered: count it and move on after a moment. */
function right(text) {
  done = true;
  asked += 1;
  if (!missed) firstTry += 1;
  noteButtons.forEach((b) => { b.disabled = true; });
  board.rest(question.s);
  say(text, 'ok');
  $('tally').textContent = `${firstTry} of ${asked} right first time`;
  advance = setTimeout(ask, 1000);
}

/** A note name was picked for the marked spot. A wrong name sounds, near the spot's own pitch,
 *  and is struck out; it can be pressed again to hear it. */
function pickName(pc, b) {
  if (question.type !== 'name' || done) return;
  const spot = midiAt(settings.strings, question.s, question.fret);
  if (pc !== question.pc) {
    missed = true;
    b.classList.add('wrong');
    sound(nearest(spot, pc));
    say(`Not ${bothNames(pc)}. Try again.`, 'bad');
    return;
  }
  b.classList.add('right');
  board.dot(question.s, question.fret, 'ok', sharpName(pc));
  sound(spot);
  right(`Yes, ${bothNames(pc)}.`);
}

/** A fret was tapped on the lit string. Every tap sounds; a wrong fret is marked with the note
 *  it really is, the right one with every place the note falls on that string. */
function tapFret(s, fret) {
  if (question.type !== 'find' || done || s !== question.s) return;
  const midi = midiAt(settings.strings, s, fret);
  sound(midi);
  if (mod12(midi) !== question.pc) {
    missed = true;
    board.dot(s, fret, 'bad', sharpName(midi));
    say(`That is ${bothNames(midi)}. Try again.`, 'bad');
    return;
  }
  fretsFor(settings.strings, s, question.pc, settings.frets).forEach((f) => board.dot(s, f, 'ok', sharpName(midi)));
  right(`Yes, ${bothNames(midi)} at fret ${fret}.`);
}

draw();
ask();
