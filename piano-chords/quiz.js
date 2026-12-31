// The quiz on the chord-scale page. A progression is played in the picked key and each of
// its chords is to be named by Roman numeral: the boxes are filled from left to right with
// the seven numerals of the scale, then checked together. A right chord is settled; a wrong
// one stays open to be written again, and can be tapped to hear what was written against
// what was played. "Tell me" shows the answer instead.
//
// The page lends this module its key: `pitches(mode, degree)` gives the notes of a chord in
// the picked key and `keyName(mode)` its name, so nothing here knows about keys.

import { ensureAudio, stopAll, tone } from '../shared/audio.js';
import { MAJ_RN, MIN_RN } from './data.js';
import { deal, origin, spell, MIN_LENGTH, MAX_LENGTH } from './progressions.js';

const $ = (id) => document.getElementById(id);
const saved = (k) => { try { return localStorage.getItem(k); } catch (_) { return null; } };
const save = (k, v) => { try { localStorage.setItem(k, v); } catch (_) { /* no storage */ } };

const STEP = 1;                      // seconds from one chord of the progression to the next
const REFERENCE = [0, 3, 4, 0];      // I–IV–V–I (i–iv–v–i in minor), to plant the tonic in the ear
const SPEAKER = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.6 6a8.6 8.6 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';

export function initQuiz({ pitches, keyName }) {
  /* ---------- settings, remembered between visits ---------- */
  let mode = saved('piano-quiz-scale') === 'minor' ? 'minor' : 'major';
  let length = Math.min(MAX_LENGTH, Math.max(MIN_LENGTH, Math.round(+saved('piano-quiz-length')) || 4));

  /* ---------- the question in hand ---------- */
  let q = null;        // { mode, degrees, from, how }: see deal() in progressions.js
  let written = [];    // the degree written in each box, or null
  let right = [];      // boxes a check has settled as right
  let wrong = [];      // boxes the last check found wrong and that have not been rewritten
  let at = 0;          // the box being written
  let missed = false;  // a check found a wrong chord, or the answer was asked for
  let told = false;    // the answer was asked for
  let over = false;    // every chord is settled, one way or the other
  let asked = 0;
  let firstTry = 0;
  let slots = [];      // { slot, box } per chord
  let timers = [];

  const numerals = () => (mode === 'major' ? MAJ_RN : MIN_RN);

  /* ---------- sound ---------- */

  function quiet() {
    timers.forEach(clearTimeout);
    timers = [];
    stopAll();
    light(-1);
    $('reference').classList.remove('sounding');
  }

  /** Mark the chord that is sounding. */
  function light(i) { slots.forEach((s, k) => s.slot.classList.toggle('sounding', k === i)); }

  /** One chord: the triad, lightly spread, over its root an octave down. */
  function chord(midis, t, dur) {
    tone(midis[0] - 12, t, dur + 0.1, 0.4);
    midis.forEach((m, i) => tone(m, t + i * 0.012, dur, 0.75));
  }

  function playAll() {
    quiet();
    const t0 = ensureAudio().currentTime + 0.05;
    const last = q.degrees.length - 1;
    q.degrees.forEach((d, i) => {
      chord(pitches(mode, d), t0 + i * STEP, i === last ? 1.5 : STEP * 0.88);
      timers.push(setTimeout(() => light(i), i * STEP * 1000 + 50));
    });
    timers.push(setTimeout(() => light(-1), (last * STEP + 1.7) * 1000));
  }

  /** One chord on its own, lighting box `i`: the chord that was played there, or one that was written. */
  function playOne(i, degree) {
    quiet();
    chord(pitches(mode, degree), ensureAudio().currentTime + 0.03, 1.3);
    light(i);
    timers.push(setTimeout(() => light(-1), 1450));
  }

  function playReference() {
    quiet();
    const t0 = ensureAudio().currentTime + 0.05;
    REFERENCE.forEach((d, i) => chord(pitches(mode, d), t0 + i * 0.62, i === REFERENCE.length - 1 ? 1.3 : 0.54));
    $('reference').classList.add('sounding');
    timers.push(setTimeout(() => $('reference').classList.remove('sounding'), 3300));
  }

  /* ---------- drawing ---------- */

  function say(text, kind) {
    const v = $('verdict');
    v.textContent = text;
    v.className = 'verdict' + (kind ? ` ${kind}` : '');
  }

  /** One box per chord, with a speaker under it that plays that chord alone. */
  function build() {
    $('boxes').replaceChildren();
    slots = q.degrees.map((degree, i) => {
      const slot = document.createElement('div');
      slot.className = 'slot';
      const box = document.createElement('button');
      box.type = 'button'; box.className = 'box'; box.id = `box-${i}`;
      box.addEventListener('click', () => tapBox(i));
      const speaker = document.createElement('button');
      speaker.type = 'button'; speaker.className = 'spk'; speaker.id = `spk-${i}`;
      speaker.innerHTML = SPEAKER;
      speaker.setAttribute('aria-label', `Play chord ${i + 1}`);
      speaker.addEventListener('click', () => playOne(i, degree));
      slot.append(box, speaker);
      $('boxes').appendChild(slot);
      return { slot, box };
    });
  }

  /** The seven numerals of the scale, each with the key that writes it. */
  function buildPalette() {
    $('palette').replaceChildren(...numerals().map((rn, d) => {
      const b = document.createElement('button');
      b.type = 'button'; b.id = `pick-${d}`;
      b.innerHTML = `<kbd>${d + 1}</kbd><span>${rn}</span>`;
      b.setAttribute('aria-label', rn);
      b.addEventListener('click', () => write(d));
      return b;
    }));
  }

  /** Bring everything on the card into line with the state above. */
  function paint() {
    const count = q.degrees.length;
    slots.forEach(({ box }, i) => {
      const text = written[i] === null ? '?' : numerals()[written[i]];
      box.textContent = text;
      box.className = 'box' + (told ? ' told' : right[i] ? ' right' : wrong[i] ? ' wrong' : '') + (!over && i === at ? ' current' : '');
      box.setAttribute('aria-label', `Chord ${i + 1}: ${written[i] === null ? 'not named yet' : text}${told ? '' : right[i] ? ', right' : wrong[i] ? ', wrong' : ''}`);
    });
    if (over) {
      $('qprompt').textContent = told ? 'Answer shown' : 'All named';
    } else {
      // "Name chord 2 of 4", the 2 coloured like the ring round the box in hand
      const now = document.createElement('span');
      now.className = wrong[at] ? 'now wrong' : 'now';
      now.textContent = at + 1;
      $('qprompt').replaceChildren('Name chord ', now, ` of ${count}`);
    }
    $('qkey').textContent = keyName(mode);
    $('score').textContent = asked ? `${firstTry} of ${asked} right first time` : '';
    $('check').hidden = over;
    $('check').disabled = written.includes(null);
    $('next').hidden = !over;
    $('tell').disabled = over;
    $('erase').disabled = over || !written.some((d, i) => d !== null && !right[i]);
    [...$('palette').children].forEach((b) => { b.disabled = over; });
    $('q-length').textContent = length;
    $('q-less').disabled = length <= MIN_LENGTH;
    $('q-more').disabled = length >= MAX_LENGTH;
    [...$('q-scale').children].forEach((b) => b.setAttribute('aria-pressed', b.dataset.scale === mode));
  }

  /* ---------- answering ---------- */

  function ask() {
    quiet();
    q = deal(mode, length, q);
    const blank = () => q.degrees.map(() => false);
    written = q.degrees.map(() => null);
    right = blank();
    wrong = blank();
    at = 0;
    missed = false;
    told = false;
    over = false;
    build();
    say('', '');
    paint();
  }

  /** Write a numeral into the box in hand and move to the next box still open. */
  function write(degree) {
    if (over) return;
    written[at] = degree;
    wrong[at] = false;
    const next = written.findIndex((d, i) => i > at && !right[i]);
    if (next >= 0) at = next;
    paint();
  }

  /** Take back the chord in hand, or the open one before it. */
  function erase() {
    if (over) return;
    if (written[at] === null || right[at]) {
      let back = at - 1;
      while (back >= 0 && (right[back] || written[back] === null)) back -= 1;
      if (back < 0) return;
      at = back;
    }
    written[at] = null;
    wrong[at] = false;
    paint();
  }

  /** A box was tapped. An open box becomes the one being written; if it is marked wrong it
   *  also plays what was written there, to set against the speaker under it. A settled box
   *  plays its chord. */
  function tapBox(i) {
    if (over || right[i]) { playOne(i, q.degrees[i]); return; }
    at = i;
    if (wrong[i] && written[i] !== null) playOne(i, written[i]);
    paint();
  }

  function finish() {
    over = true;
    asked += 1;
    if (!missed) firstTry += 1;
    const answer = spell(mode, q.degrees);
    if (told) say(`It was ${answer}: ${origin(q)}.`, '');
    else say(`Right: ${answer}. That is ${origin(q)}.`, 'ok');
    paint();
    $('next').focus();
  }

  function check() {
    if (over || written.includes(null)) return;
    q.degrees.forEach((degree, i) => {
      if (right[i]) return;
      if (written[i] === degree) right[i] = true;
      else wrong[i] = true;
    });
    if (right.every(Boolean)) { finish(); return; }
    missed = true;
    at = wrong.indexOf(true);
    const count = right.filter(Boolean).length;
    say(`${count} of ${right.length} right. Tap a red chord to hear what you wrote; the speaker under it plays what was played.`, 'bad');
    paint();
    // restart the flash on boxes that were already red
    slots.forEach(({ box }, i) => { if (wrong[i]) { box.style.animation = 'none'; void box.offsetWidth; box.style.animation = ''; } });
  }

  function tell() {
    if (over) return;
    missed = true;
    told = true;
    written = [...q.degrees];
    wrong = q.degrees.map(() => false);
    finish();
  }

  /* ---------- wiring ---------- */

  $('replay').addEventListener('click', playAll);
  $('reference').addEventListener('click', playReference);
  $('tell').addEventListener('click', tell);
  $('erase').addEventListener('click', erase);
  $('check').addEventListener('click', check);
  // Next is a tap, so the new progression can sound straight away.
  $('next').addEventListener('click', () => { ask(); $('replay').focus(); playAll(); });

  const setLength = (n) => {
    length = Math.min(MAX_LENGTH, Math.max(MIN_LENGTH, n));
    save('piano-quiz-length', length);
    ask();
  };
  $('q-less').addEventListener('click', () => setLength(length - 1));
  $('q-more').addEventListener('click', () => setLength(length + 1));
  $('q-scale').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || b.dataset.scale === mode) return;
    mode = b.dataset.scale;
    save('piano-quiz-scale', mode);
    buildPalette();
    ask();
  });

  // Keys, as in the exercise this is modelled on: 1 to 7 write a chord, Backspace takes one
  // back, Enter checks and then moves on. Enter does that even with a button of the card in
  // focus (Space still presses the button); controls outside the card keep their own Enter.
  document.addEventListener('keydown', (e) => {
    if ($('quizview').hidden || !q || e.metaKey || e.ctrlKey || e.altKey) return;
    const el = e.target instanceof Element ? e.target : null;
    if (el && el.closest('input, select, textarea')) return;
    if (e.key >= '1' && e.key <= '7') { e.preventDefault(); write(+e.key - 1); return; }
    if (e.key === 'Backspace') { e.preventDefault(); erase(); return; }
    if (e.key !== 'Enter') return;
    if (el && el.closest('button, a') && !el.closest('#quizcard')) return;
    e.preventDefault();
    if (over) $('next').click(); else check();
  });

  buildPalette();

  return {
    /** The quiz comes into view: deal a first question if there is none yet. */
    open() { if (q) paint(); else ask(); },
    /** The quiz goes out of view. */
    close() { quiet(); },
    /** Another key was picked: the same progression, now in that key. */
    keyChanged() { if (!q) return; quiet(); paint(); },
  };
}
