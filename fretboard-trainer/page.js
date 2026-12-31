// The fretboard trainer page: the settings, the neck they draw, and the questions asked on
// it. Two kinds of question, either or both switched on: name the note at a marked spot,
// or find a named note on a lit string.
//
// Practice has no clock: a wrong answer is marked and the question stays, and the right one
// moves on by itself after a moment. The game gives three lives and a few seconds a
// question: a wrong answer or the clock running out costs a life, shows the answer and
// moves on, until the lives are gone.

import { NOTES } from '../shared/keys.js';
import { ensureAudio, stopAll, tone } from '../shared/audio.js';
import { drawBoard } from './board.js';
import {
  FRET_CHOICES, QUESTION_TYPES, LIVES, SECONDS, MIN_STRINGS, MAX_STRINGS,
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
  mode: saved('fret-mode') === 'game' ? 'game' : 'practice',
  secs: SECONDS.includes(+saved('fret-secs')) ? +saved('fret-secs') : 5,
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

// Strings: "+" puts one more under the lowest, "−" takes the lowest away.
function showStrings() {
  const count = settings.strings.length;
  const add = $('addstring');
  const drop = $('dropstring');
  const held = document.activeElement;
  $('stringcount').textContent = count;
  add.disabled = count >= MAX_STRINGS;
  drop.disabled = count <= MIN_STRINGS;
  if (held === add && add.disabled) drop.focus();   // keep the keyboard on the control
  if (held === drop && drop.disabled) add.focus();
}
$('addstring').addEventListener('click', () => {
  if (settings.strings.length >= MAX_STRINGS) return;
  settings.strings.unshift(lowerString(settings.strings));
  stringsChanged(1);
});
$('dropstring').addEventListener('click', () => {
  if (settings.strings.length <= MIN_STRINGS) return;
  settings.strings.shift();
  stringsChanged(-1);
});
showStrings();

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

choice('modes', 'mode', settings.mode, (v) => {
  settings.mode = v;
  save('fret-mode', v);
  modeChanged();
});
choice('secs', 'secs', settings.secs, (v) => {
  settings.secs = +v;
  save('fret-secs', v);
  settingsChanged();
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
    fret: tapFret,
  });
}

/** `shift`: how far the strings moved in the list, so a question can follow its string. */
function stringsChanged(shift = 0) {
  save('fret-strings', packStrings(settings.strings));
  showStrings();
  settingsChanged(shift);
}

/** Redraw the neck for the new settings. In practice the question in hand stays if it still
 *  can be asked; a game goes back to its start, since the rules have changed under it. */
function settingsChanged(shift = 0) {
  draw();
  if (game) { readyGame(); return; }
  const kept = done ? null : refit(question, settings, shift);
  if (!kept) { ask(); return; }
  question = kept;
  show();
}

/* ---------- questions ---------- */

let question = null;   // what is being asked: see deal() in data.js
let done = false;      // the question is over (answered, or lost in a game); the next is on its way
let missed = false;    // a wrong answer has been given to this question
let asked = 0;
let firstTry = 0;
let advance = null;    // the timer to the next question
let game = null;       // { state: 'ready' | 'playing' | 'over', lives, score } while the game is on
let clock = null;      // the timer that ends a game question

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
    board.bring(question.s, question.fret, !game);   // no gliding on the clock
    $('eyebrow').textContent = 'Name the note';
    $('prompt').textContent = 'Which note is this?';
  } else {
    board.target(question.s);
    $('eyebrow').textContent = `Find the note · ${stringOrdinal(strings, question.s)} string`;
    $('prompt').textContent = `Find ${bothNames(question.pc)} on the ${stringLabel(strings, question.s)}`;
  }
  say('', '');
  status();
}

/** The counts beside the question: the practice tally, or the game's lives, score and button. */
function status() {
  $('tally').hidden = !!game;
  $('lives').hidden = $('score').hidden = $('timer').hidden = $('secsfield').hidden = !game;
  $('go').hidden = !game || game.state === 'playing';
  if (!game) {
    $('tally').textContent = asked ? `${firstTry} of ${asked} right first time` : '';
    return;
  }
  [...$('lives').children].forEach((heart, i) => heart.classList.toggle('lost', i >= game.lives));
  $('lives').setAttribute('aria-label', `${game.lives} ${game.lives === 1 ? 'life' : 'lives'} left`);
  $('score').textContent = `Score ${game.score}`;
  $('go').textContent = game.state === 'over' ? 'Play again' : 'Start';
}

function ask() {
  clearTimeout(advance);
  question = deal(settings, question);
  done = false;
  missed = false;
  show();
  if (game) startClock();
}

/** The question is over: nothing on the neck or among the names can be pressed. */
function close() {
  done = true;
  stopClock();
  noteButtons.forEach((b) => { b.disabled = true; });
  board.rest(question.s);
}

/** The question is answered: count it and move on after a moment. */
function right(text) {
  close();
  if (game) {
    game.score += 1;
  } else {
    asked += 1;
    if (!missed) firstTry += 1;
  }
  say(text, 'ok');
  status();
  advance = setTimeout(ask, game ? 700 : 1000);
}

/** In a game a wrong answer, or the clock running out, costs a life and ends the question:
 *  the answer is shown, then the next question follows, or the end of the game. */
function lose(text) {
  const { strings, frets } = settings;
  close();
  game.lives -= 1;
  if (question.type === 'name') {
    board.dot(question.s, question.fret, 'ok', sharpName(question.pc));
    noteButtons[question.pc].classList.add('right');
  } else {
    fretsFor(strings, question.s, question.pc, frets).forEach((f) => board.dot(question.s, f, 'ok', sharpName(question.pc)));
  }
  say(text, 'bad');
  status();
  advance = setTimeout(game.lives > 0 ? ask : endGame, 1500);
}

/** "It is F♯ / G♭." for a spot, "F♯ / G♭ is at fret 2." (or "frets 2 and 14") for a note to find. */
function answer() {
  const name = bothNames(question.pc);
  if (question.type === 'name') return `It is ${name}.`;
  const at = fretsFor(settings.strings, question.s, question.pc, settings.frets);
  return `${name} is at fret${at.length > 1 ? 's' : ''} ${at.join(' and ')}.`;
}

/** A note name was picked for the marked spot. A wrong name sounds, near the spot's own pitch,
 *  and is struck out; it can be pressed again to hear it. */
function pickName(pc, b) {
  if (!question || question.type !== 'name' || done) return;
  const spot = midiAt(settings.strings, question.s, question.fret);
  if (pc !== question.pc) {
    missed = true;
    b.classList.add('wrong');
    sound(nearest(spot, pc));
    if (game) lose(`Not ${bothNames(pc)}. ${answer()}`);
    else say(`Not ${bothNames(pc)}. Try again.`, 'bad');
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
  if (!question || question.type !== 'find' || done || s !== question.s) return;
  const midi = midiAt(settings.strings, s, fret);
  sound(midi);
  if (mod12(midi) !== question.pc) {
    missed = true;
    board.dot(s, fret, 'bad', sharpName(midi));
    if (game) lose(`That is ${bothNames(midi)}. ${answer()}`);
    else say(`That is ${bothNames(midi)}. Try again.`, 'bad');
    return;
  }
  fretsFor(settings.strings, s, question.pc, settings.frets).forEach((f) => board.dot(s, f, 'ok', sharpName(midi)));
  right(`Yes, ${bothNames(midi)} at fret ${fret}.`);
}

/* ---------- the game: three lives, a few seconds a question ---------- */

/** Start the bar draining and the clock that ends the question when it is empty. */
function startClock() {
  const bar = $('timer').firstElementChild;
  bar.style.transition = 'none';
  bar.style.width = '100%';
  void bar.offsetWidth;   // let the full bar land before it starts to drain
  bar.style.transition = `width ${settings.secs}s linear`;
  bar.style.width = '0%';
  clock = setTimeout(() => lose(`Time’s up. ${answer()}`), settings.secs * 1000);
}

/** Stop the clock, if it is running, and leave the bar where it has got to. */
function stopClock() {
  if (clock === null) return;
  clearTimeout(clock);
  clock = null;
  const bar = $('timer').firstElementChild;
  const width = getComputedStyle(bar).width;
  bar.style.transition = 'none';
  bar.style.width = width;
}

/** The game, waiting for Start: a clear neck and a full set of lives. */
function readyGame() {
  clearTimeout(advance);
  stopClock();
  game = { state: 'ready', lives: LIVES, score: 0 };
  question = null;
  done = false;
  board.clear();
  $('answers').hidden = !settings.types.includes('name');
  noteButtons.forEach((b) => { b.disabled = true; b.classList.remove('wrong', 'right'); });
  $('timer').firstElementChild.style.width = '100%';
  $('eyebrow').textContent = 'Game';
  $('prompt').textContent = `${LIVES} lives, ${settings.secs} seconds a note`;
  say('', '');
  status();
}

function startGame() {
  game = { state: 'playing', lives: LIVES, score: 0 };
  ask();
  // On a small screen the neck can sit below the settings. The clock is already running, so
  // jump the question, the neck and the note names into view rather than leave them to be found.
  const card = $('card').getBoundingClientRect();
  if (card.top < 0 || card.bottom > window.innerHeight) $('card').scrollIntoView({ block: 'start' });
}

/** Out of lives. The last answer stays on the neck under the score. */
function endGame() {
  game.state = 'over';
  $('eyebrow').textContent = 'Game over';
  $('prompt').textContent = `You got ${game.score} right`;
  status();
  $('go').focus();
}

$('go').addEventListener('click', startGame);

function modeChanged() {
  if (settings.mode === 'game') { readyGame(); return; }
  clearTimeout(advance);
  stopClock();
  game = null;
  ask();
}

draw();
if (settings.mode === 'game') readyGame(); else ask();
