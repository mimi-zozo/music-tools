// The circle-of-fifths page. Learn mode shows the circle, the order of sharps and flats
// and the chord table, all following whichever key is picked. Quiz mode deals a key (or
// one chord of a key), takes typed answers, and lifts the cover only off the right ones.

import {
  KEYS, WEDGES, NUMERALS, BUILT_FROM, SHARP_ORDER, FLAT_ORDER,
  signatureText, sameChord, sameSignature,
} from './data.js';
import { circleSVG, outlinePath } from './circle.js';

const $ = (id) => document.getElementById(id);
const saved = (k) => { try { return localStorage.getItem(k); } catch (_) { return null; } };
const save = (k, v) => { try { localStorage.setItem(k, v); } catch (_) { /* no storage */ } };

/* ---------- learn: circle, order of sharps and flats, chord table ---------- */

/** Outline the key at circle position `pos` (0 = C, clockwise) everywhere it appears. */
function pick(pos) {
  const keys = WEDGES[pos];
  $('circle').querySelector('.cof-outline').setAttribute('d', outlinePath(pos));
  $('circle').querySelectorAll('.cof-wedge').forEach((w) => w.setAttribute('aria-pressed', +w.dataset.pos === pos));
  $('chords').querySelectorAll('tbody tr').forEach((tr) => tr.classList.toggle('on', +tr.dataset.pos === pos));
  $('orders').querySelectorAll('li').forEach((li) => {
    li.classList.toggle('on', keys.some((k) => k.kind === li.dataset.kind && +li.dataset.i < k.count));
  });
  $('picked').innerHTML = keys
    .map((k) => `<span><b>${k.name} major</b>${signatureText(k)}${k.count ? `: ${k.altered.join(' ')}` : ''}</span>`)
    .join(' &nbsp;·&nbsp; ');
}

const orderRow = (label, kind, letters, mark) =>
  `<div class="order"><span class="olabel">${label}</span><ol>${letters.map((l, i) => `<li data-kind="${kind}" data-i="${i}">${l}${mark}</li>`).join('')}</ol></div>`;

const tableRow = (k) =>
  `<tr data-pos="${k.pos}"><th scope="row">${k.name} <small>major</small></th><td class="sig">${signatureText(k)}</td>${k.chords.map((c) => `<td>${c}</td>`).join('')}</tr>`;

$('circle').innerHTML = circleSVG({ selected: 0, interactive: true });
$('orders').innerHTML = orderRow('Order of sharps', 'sharp', SHARP_ORDER, '♯') + orderRow('Order of flats', 'flat', FLAT_ORDER, '♭');
// C closes the table as well as opening it, the way the circle comes back round.
$('chords').innerHTML = `
  <thead>
    <tr class="band"><td colspan="2"></td><th colspan="7" scope="colgroup">Chords</th></tr>
    <tr class="cols"><th scope="col">Key</th><th scope="col">Sharps &amp; flats</th>${NUMERALS.map((n) => `<th scope="col">${n}</th>`).join('')}</tr>
  </thead>
  <tbody>${[...KEYS, KEYS[0]].map(tableRow).join('')}</tbody>
  <tfoot><tr><th colspan="2" scope="row">Scale degrees each chord is built with</th>${BUILT_FROM.map((b) => `<td>${b}</td>`).join('')}</tr></tfoot>`;

$('circle').addEventListener('click', (e) => {
  const w = e.target.closest('.cof-wedge');
  if (w) pick(+w.dataset.pos);
});
$('circle').addEventListener('keydown', (e) => {
  const w = e.target.closest('.cof-wedge');
  if (!w || (e.key !== 'Enter' && e.key !== ' ')) return;
  e.preventDefault();
  pick(+w.dataset.pos);
});
$('chords').addEventListener('click', (e) => {
  const tr = e.target.closest('tbody tr');
  if (tr) pick(+tr.dataset.pos);
});

pick(0);

/* ---------- quiz ---------- */

const DEGREES = [0, 1, 2, 3, 4, 5, 6];
const opts = { all: saved('cof-all') === '1', random: saved('cof-random') === '1' };
let bag = [];     // questions not yet asked this round
let card = null;  // { key, degrees }: all seven degrees, or a single one in random mode
let parts = [];   // the answers on the card: { input, ans, answer, right(), lock(), done }

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function say(text, ok = false) {
  $('status').textContent = text;
  $('status').classList.toggle('ok', ok);
}

/** Put a covered answer box back to its covered state. */
function cover(el) {
  el.className = 'ans';
  el.textContent = '';
  return el;
}

/** Deal the next question: a shuffled round of every question the settings allow, and
 *  never the same key twice running, so one answer can't be counted up from the last. */
function deal(focus = false) {
  const fresh = (c) => !card || c.key !== card.key;
  if (!bag.some(fresh)) {
    // A new round goes underneath anything left over, which then comes up next.
    const keys = opts.all ? KEYS : KEYS.filter((k) => k.natural);
    bag = shuffle(opts.random
      ? keys.flatMap((key) => DEGREES.map((d) => ({ key, degrees: [d] })))
      : keys.map((key) => ({ key, degrees: DEGREES }))).concat(bag);
  }
  [card] = bag.splice(bag.findLastIndex(fresh), 1);
  renderCard();
  if (focus) parts[0].input.focus();
}

function renderCard() {
  const { key, degrees } = card;
  const single = degrees.length === 1;
  $('eyebrow').textContent = single ? 'Chord' : 'Key';
  $('prompt').innerHTML = single ? `<span class="num">${NUMERALS[degrees[0]]}</span> of ${key.name} major` : `${key.name} major`;
  $('chordlabel').textContent = single ? 'Which chord is it?' : 'The seven chords, in ascending order';
  $('next').textContent = single ? 'New chord' : 'New key';
  $('sigq').hidden = single;
  parts = [];

  if (!single) {
    // The key signature: tick the notes it alters, then say whether they are sharps or flats.
    const notes = [...document.querySelectorAll('input[name="note"]')];
    const kinds = [...document.querySelectorAll('input[name="kind"]')];
    const choices = [...notes, ...kinds];
    choices.forEach((c) => { c.checked = false; c.disabled = false; });
    $('sigin').classList.remove('ok');
    parts.push({
      input: notes[0],
      ans: cover($('sig-ans')),
      answer: signatureText(key) + (key.count ? `: ${key.altered.join(' ')}` : ''),
      right: () => sameSignature(key, notes.filter((c) => c.checked).map((c) => c.value), kinds.find((r) => r.checked)?.value ?? null),
      lock() { choices.forEach((c) => { c.disabled = true; }); $('sigin').classList.add('ok'); },
    });
  }

  // Rows of the same columns: degree numbers (the prompt already names a single chord's
  // degree), typed answers, covered answers.
  const grid = $('grid');
  grid.style.setProperty('--cols', degrees.length);
  grid.classList.toggle('single', single);
  grid.innerHTML = (single ? '' : degrees.map((d) => `<span class="deg">${d + 1}</span>`).join(''))
    + degrees.map((d) => `<input class="box" type="text" aria-label="${single ? `The ${NUMERALS[d]} chord of ${key.name} major` : `Chord on degree ${d + 1}`}" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="go">`).join('')
    + degrees.map(() => '<div class="ans"></div>').join('');
  const inputs = grid.querySelectorAll('.box');
  const covers = grid.querySelectorAll('.ans');
  degrees.forEach((d, i) => {
    const input = inputs[i];
    parts.push({
      input,
      ans: covers[i],
      answer: key.chords[d],
      right: () => sameChord(input.value, key.chords[d]),
      lock() { input.readOnly = true; input.classList.add('ok'); },
    });
  });
  say('Enter reveals too.');
}

/** Uncover the answers that are right; the rest stay covered and flash. Once
 *  everything is uncovered, the same action deals the next question. */
function reveal() {
  if (parts.every((p) => p.done)) { deal(true); return; }
  const misses = [];
  for (const p of parts) {
    if (p.done) continue;
    if (p.right()) {
      p.done = true;
      p.ans.textContent = p.answer;
      p.ans.className = 'ans open'; // also ends a flash still running from the last try
      p.lock();
    } else {
      p.ans.classList.remove('wrong');
      void p.ans.offsetWidth; // restart the flash if it is still running
      p.ans.classList.add('wrong');
      misses.push(p);
    }
  }
  if (!misses.length) {
    say(`All correct. Enter for ${parts.length === 1 ? 'another chord' : 'another key'}.`, true);
    $('next').focus();
    return;
  }
  say(parts.length === 1
    ? 'Not that one. It stays covered until you get it.'
    : `${parts.length - misses.length} of ${parts.length} right. The red ones stay covered until you fix them.`);
  misses[0].input.focus();
  if (misses[0].input.type === 'text') misses[0].input.select();
}

$('card').addEventListener('submit', (e) => { e.preventDefault(); reveal(); });
$('card').addEventListener('animationend', (e) => e.target.classList.remove('wrong'));
$('next').addEventListener('click', () => deal(true));

// Settings never change the key in play; only a new deal does. All keys leaves the card
// as it is and widens or narrows what the next deal draws from. Random has to redraw
// the card, because its shape changes, but asks about the same key.
$('opt-all').checked = opts.all;
$('opt-all').addEventListener('change', (e) => {
  opts.all = e.target.checked;
  save('cof-all', opts.all ? '1' : '0');
  bag = [];
});
$('opt-random').checked = opts.random;
$('opt-random').addEventListener('change', (e) => {
  opts.random = e.target.checked;
  save('cof-random', opts.random ? '1' : '0');
  bag = [];
  card = { key: card.key, degrees: opts.random ? [Math.floor(Math.random() * DEGREES.length)] : DEGREES };
  renderCard();
});

/* ---------- quiz hint: the circle in a popover, on hover, focus or tap ---------- */

const hint = $('hint');
const pop = $('hintpop');
let pinned = false; // a tap or click keeps it open until the next one
pop.innerHTML = circleSVG();

function showHint() {
  pop.hidden = false;
  const b = hint.getBoundingClientRect();
  const w = pop.offsetWidth;
  const h = pop.offsetHeight;
  const left = Math.max(12, Math.min(b.right - w, document.documentElement.clientWidth - w - 12));
  // Under the button if it fits there, else over it, else wherever shows the whole circle.
  // (The popover ignores the pointer, so lying across the button doesn't break hovering.)
  const below = b.bottom + 8;
  const above = b.top - 8 - h;
  const top = below + h <= window.innerHeight ? below : above >= 8 ? above : Math.max(8, window.innerHeight - h - 8);
  pop.style.left = `${left + window.scrollX}px`;
  pop.style.top = `${top + window.scrollY}px`;
  hint.setAttribute('aria-expanded', 'true');
}
function hideHint() {
  pop.hidden = true;
  pinned = false;
  hint.setAttribute('aria-expanded', 'false');
}
hint.addEventListener('mouseenter', showHint);
hint.addEventListener('mouseleave', () => { if (!pinned) hideHint(); });
hint.addEventListener('focus', showHint);
hint.addEventListener('blur', () => { if (!pinned) hideHint(); });
hint.addEventListener('click', () => {
  if (pinned) { hideHint(); return; }
  pinned = true;
  showHint();
});
document.addEventListener('click', (e) => { if (pinned && !hint.contains(e.target)) hideHint(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hideHint(); });

/* ---------- mode ---------- */

function setMode(mode) {
  const quiz = mode === 'quiz';
  $('learn').hidden = quiz;
  $('quiz').hidden = !quiz;
  $('settings').hidden = !quiz;
  $('mode-learn').setAttribute('aria-pressed', !quiz);
  $('mode-quiz').setAttribute('aria-pressed', quiz);
  hideHint();
  save('cof-mode', mode);
}
$('mode-learn').addEventListener('click', () => setMode('learn'));
$('mode-quiz').addEventListener('click', () => setMode('quiz'));

deal();
// #quiz or #learn in the address wins over the mode used last time.
setMode(['#quiz', '#learn'].includes(location.hash) ? location.hash.slice(1) : saved('cof-mode') === 'quiz' ? 'quiz' : 'learn');
