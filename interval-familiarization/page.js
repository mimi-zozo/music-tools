// Learn builds one card per interval: a button that plays the interval from the chosen
// root in the chosen style, then the song openers underneath, each played with its own
// rhythm. Quiz plays one interval at a time to be named by ear, with those same openers
// as its hint.

import { INTERVALS } from './data.js';
import { ensureAudio, stopAll, tone } from '../shared/audio.js';
import { NOTES } from '../shared/keys.js';

let ROOT = 60; // C4 until the picker says otherwise
// How an interval is played: its two notes rising ('asc') or falling ('desc') and then
// together, or only together ('harm'). The root is the lower note in every style.
const STYLES = ['asc', 'desc', 'harm'];
let STYLE = 'asc';
const mod12 = (n) => ((n % 12) + 12) % 12;
const nameOf = (midi) => NOTES[((midi % 12) + 12) % 12][0];
const $ = (id) => document.getElementById(id);
const saved = (k) => { try { return localStorage.getItem(k); } catch (_) { return null; } };
const save = (k, v) => { try { localStorage.setItem(k, v); } catch (_) { /* no storage */ } };

let timers = [];
let playingEl = null;

function reset() {
  timers.forEach(clearTimeout); timers = [];
  stopAll();
  if (playingEl) {
    playingEl.classList.remove('playing');
    playingEl.querySelectorAll('.d i.on').forEach((i) => i.classList.remove('on'));
    playingEl = null;
  }
}

/** Play a melody of [semitoneOffset, beats] from `start` at `bpm`; returns per-note timings in ms. */
function playMelody(start, bpm, notes) {
  const c = ensureAudio();
  const spb = 60 / bpm;
  const t0 = c.currentTime + 0.03;
  let at = 0;
  const times = [];
  for (const [off, beats] of notes) {
    const dur = beats * spb;
    tone(start + off, t0 + at, Math.max(0.08, dur * 0.85), 0.9);
    times.push({ at: at * 1000, len: dur * 1000 });
    at += dur;
  }
  return { times, total: Math.round((at + 0.5) * 1000) };
}

/** The interval itself: its two notes one after the other (unless the style is
 *  harmonic only), then both together. Returns ms until it has died away. */
function playInterval(semis) {
  const c = ensureAudio();
  const t0 = c.currentTime + 0.03;
  let together = 0;
  if (STYLE !== 'harm') {
    const [first, second] = STYLE === 'desc' ? [ROOT + semis, ROOT] : [ROOT, ROOT + semis];
    tone(first, t0, 0.55, 0.9);
    tone(second, t0 + 0.6, 0.55, 0.9);
    together = 1.25;
  }
  tone(ROOT, t0 + together, 1.1, 0.75);
  tone(ROOT + semis, t0 + together, 1.1, 0.75);
  return Math.round((together + 1.55) * 1000);
}

/** The two notes as the style plays them: "C → G", "G → C" or "C + G". */
function spell(semis) {
  const low = nameOf(ROOT), high = nameOf(ROOT + semis);
  return STYLE === 'desc' ? `${high} → ${low}` : STYLE === 'harm' ? `${low} + ${high}` : `${low} → ${high}`;
}

/** Shift an example so it starts on the chosen root's pitch class, moving as little as possible. */
function startFor(ex) {
  let d = mod12(ROOT - ex.start);
  if (d > 6) d -= 12;
  return ex.start + d;
}

/** Sound the interval and mark `el` as playing until it has died away. */
function hear(el, semis) {
  reset();
  playingEl = el; el.classList.add('playing');
  timers.push(setTimeout(reset, playInterval(semis)));
}

/** The interval's playable song openers (up to three), or a line saying there are none.
 *  Button ids are `${idPrefix}-ex0`, `-ex1`, … */
function openers(iv, idPrefix) {
  const exs = document.createElement('div');
  exs.className = 'exs';
  iv.examples.slice(0, 3).forEach((ex, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'ex'; b.id = `${idPrefix}-ex${i}`;
    const bars = ex.notes.map(([off, beats]) => `<i style="height:${Math.round(8 + Math.min(18, (off + 4) * 1.2))}px;width:${Math.round(4 + beats * 4)}px"></i>`).join('');
    b.innerHTML = `<span class="pl">▶</span><span class="t">${ex.title}<span>${ex.by}</span></span><span class="d" aria-hidden="true">${bars}</span>`;
    b.addEventListener('click', () => {
      reset();
      playingEl = b; b.classList.add('playing');
      const { times, total } = playMelody(startFor(ex), ex.bpm, ex.notes);
      const is = b.querySelectorAll('.d i');
      times.forEach((t, k) => {
        timers.push(setTimeout(() => is[k].classList.add('on'), t.at));
        timers.push(setTimeout(() => is[k].classList.remove('on'), t.at + t.len));
      });
      timers.push(setTimeout(reset, total));
    });
    exs.appendChild(b);
  });
  if (!iv.examples.length) {
    const none = document.createElement('p');
    none.className = 'none';
    none.textContent = 'No public-domain tune opens with this one.';
    exs.appendChild(none);
  }
  return exs;
}

/** The recordings that open with the interval but are only named, as YouTube searches. */
function named(iv) {
  const box = document.createElement('div');
  box.className = 'also';
  const lab = document.createElement('div');
  lab.className = 'alsolab';
  lab.textContent = iv.examples.length ? 'Also opens with it' : 'Opens with it (not transcribed here)';
  box.appendChild(lab);
  const ul = document.createElement('ul');
  iv.alsoIn.slice(0, 3).forEach((song) => {
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.href = `https://www.youtube.com/results?search_query=${encodeURIComponent(song.replace(/\s*\([^)]*note[^)]*\)/i, ''))}`;
    a.target = '_blank'; a.rel = 'noopener';
    a.innerHTML = `<span>${song}</span><b aria-hidden="true">↗</b>`;
    a.title = `Search YouTube for ${song}`;
    li.appendChild(a);
    ul.appendChild(li);
  });
  box.appendChild(ul);
  return box;
}

function card(iv) {
  const art = document.createElement('article');
  art.className = 'iv' + (iv.major ? ' major' : '');
  art.id = iv.id;

  const h = document.createElement('h2');
  h.innerHTML = `${iv.name}<small>${iv.semis} semitone${iv.semis === 1 ? '' : 's'}</small>`;
  art.appendChild(h);

  const b = document.createElement('button');
  b.type = 'button'; b.className = 'hear'; b.id = `hear-${iv.id}`;
  b.innerHTML = `<span>▶ Hear the ${iv.name.toLowerCase()}</span><span class="n">${spell(iv.semis)}</span>`;
  b.addEventListener('click', () => hear(b, iv.semis));
  art.appendChild(b);

  art.appendChild(openers(iv, iv.id));
  if (iv.alsoIn && iv.alsoIn.length) art.appendChild(named(iv));
  return art;
}

const grid = $('grid');
function build() { reset(); grid.replaceChildren(); INTERVALS.forEach((iv) => grid.appendChild(card(iv))); }

// ---- quiz ----
// One interval at a time, dealt at random and played from the chosen root in the chosen
// style. A wrong pick sounds the interval that was picked and is struck out, and can be
// pressed again to hear it; the question stays. The right pick names the interval and
// offers the next. The score counts the questions answered right first time.
let question = null;   // the interval being asked
let solved = false;
let missed = false;    // a wrong pick has been made on this question
let asked = 0;
let firstTry = 0;

function say(text, kind) {
  const v = $('verdict');
  v.textContent = text;
  v.className = 'verdict' + (kind ? ` ${kind}` : '');
}

function showHint(open) {
  $('hint').setAttribute('aria-expanded', open);
  $('hintbox').hidden = !open;
}

/** Everything in the quiz card that depends on the root, the style or the score. */
function renderQuiz() {
  $('qnotes').textContent = solved ? spell(question.semis) : `root ${nameOf(ROOT)}`;
  $('score').textContent = asked ? `${firstTry} of ${asked} right first time` : '';
  $('next').hidden = !solved;
  if (solved) say(`Yes, the ${question.name.toLowerCase()}: ${spell(question.semis)}.`, 'ok');
}

function pick(iv, b) {
  if (iv !== question) {
    // Every press of a wrong answer plays it, so it can be compared with the question, also
    // once it is struck out and once the question is solved. Only the marking stops then.
    if (!solved) {
      missed = true;
      b.classList.add('wrong');
      say(`Not the ${iv.name.toLowerCase()}, which sounds like that. Play the interval again to compare.`, 'bad');
    }
    hear(b, iv.semis);
    return;
  }
  if (solved) return;
  solved = true;
  asked += 1;
  if (!missed) firstTry += 1;
  if (playingEl && playingEl !== $('qplay')) reset();   // a wrong pick may still be sounding
  b.classList.add('right');
  // The struck-out answers stay live to be heard again; the rest are done with.
  answerButtons.forEach((x) => { x.disabled = !x.classList.contains('wrong'); });
  renderQuiz();
  $('next').focus();
}

const answerButtons = INTERVALS.map((iv) => {
  const b = document.createElement('button');
  b.type = 'button'; b.id = `ans-${iv.id}`; b.textContent = iv.name;
  if (iv.major) b.className = 'major';   // named in gold, like its card
  b.addEventListener('click', () => pick(iv, b));
  $('answers').appendChild(b);
  return b;
});

/** A new interval, never the one just asked. The hint is filled now and stays shut until asked
 *  for: the interval's playable openers, or its named recordings when it has none. */
function deal() {
  let iv;
  do { iv = INTERVALS[Math.floor(Math.random() * INTERVALS.length)]; } while (iv === question);
  question = iv; solved = false; missed = false;
  answerButtons.forEach((b) => { b.disabled = false; b.classList.remove('wrong', 'right'); });
  say('', '');
  showHint(false);
  const box = $('hintbox');
  box.replaceChildren(openers(iv, 'hint'));
  if (!iv.examples.length) box.appendChild(named(iv));
  renderQuiz();
}

$('qplay').addEventListener('click', () => hear($('qplay'), question.semis));
$('hint').addEventListener('click', () => showHint($('hintbox').hidden));
// Next is a tap, so the new interval can sound straight away.
$('next').addEventListener('click', () => { deal(); $('qplay').focus(); hear($('qplay'), question.semis); });

/** After the root or the style changes: the cards are rebuilt, the quiz keeps its question. */
function refresh() { build(); renderQuiz(); }

// ---- root picker ----
const savedRoot = saved('ear-root');
if (savedRoot !== null && !Number.isNaN(+savedRoot)) ROOT = 60 + mod12(+savedRoot);
const picker = $('picker');
const buttons = [];
NOTES.forEach((names, pc) => {
  const b = document.createElement('button');
  b.type = 'button'; b.id = `root-${pc}`;
  b.innerHTML = names.length > 1 ? `${names[0]}<small>${names[1]}</small>` : names[0];
  b.addEventListener('click', () => {
    ROOT = 60 + pc;
    save('ear-root', pc);
    buttons.forEach((x, i) => x.setAttribute('aria-pressed', i === pc));
    refresh();
  });
  picker.appendChild(b); buttons.push(b);
});
buttons.forEach((x, i) => x.setAttribute('aria-pressed', i === mod12(ROOT)));

// ---- play style ----
if (STYLES.includes(saved('ear-style'))) STYLE = saved('ear-style');
const styleButtons = [...document.querySelectorAll('#styles button')];
styleButtons.forEach((b) => {
  b.setAttribute('aria-pressed', b.dataset.style === STYLE);
  b.addEventListener('click', () => {
    STYLE = b.dataset.style;
    save('ear-style', STYLE);
    styleButtons.forEach((x) => x.setAttribute('aria-pressed', x === b));
    refresh();
  });
});

// ---- mode ----
function setMode(mode) {
  const quiz = mode === 'quiz';
  reset();
  grid.hidden = quiz;
  $('quizview').hidden = !quiz;
  $('mode-learn').setAttribute('aria-pressed', !quiz);
  $('mode-quiz').setAttribute('aria-pressed', quiz);
  save('ear-mode', mode);
}
$('mode-learn').addEventListener('click', () => setMode('learn'));
$('mode-quiz').addEventListener('click', () => setMode('quiz'));

build();
deal();
// #quiz or #learn in the address wins over the mode used last time. Neither is the id of
// an element, so the page does not jump down under the sticky bar when it opens.
setMode(['#quiz', '#learn'].includes(location.hash) ? location.hash.slice(1) : saved('ear-mode') === 'quiz' ? 'quiz' : 'learn');
