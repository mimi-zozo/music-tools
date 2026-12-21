// The circle-of-fifths page: the circle, the order of sharps and flats and the chord
// table, all following whichever key is picked.

import { KEYS, WEDGES, NUMERALS, BUILT_FROM, SHARP_ORDER, FLAT_ORDER, signatureText } from './data.js';
import { circleSVG, outlinePath } from './circle.js';

const $ = (id) => document.getElementById(id);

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
