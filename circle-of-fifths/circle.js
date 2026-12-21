// Draws the circle of fifths as an SVG string: major keys on the outer cog, their
// relative minors and vii° chords inside, key-signature tabs around the rim.
// Angles are in degrees, 0 at the top, clockwise; one wedge is 30° wide.

import { WEDGES, signatureText } from './data.js';

const R_HUB = 62;          // centre disc
const R_DIM = 122;         // outer edge of the diminished ring
const R_MIN = 206;         // outer edge of the minor ring
const R_RIM = [300, 284];  // the rim alternates between two radii, which makes the cog
const TAB = 54;            // depth of a key-signature tab
const TAB_HALF = 10.5;     // its half-width, in degrees

const rim = (p) => R_RIM[(((p % 12) + 12) % 12) % 2];
const xy = (r, deg) => { const a = (deg * Math.PI) / 180; return [r * Math.sin(a), -r * Math.cos(a)]; };
const pt = (r, deg) => xy(r, deg).map((n) => n.toFixed(1)).join(' ');
/** Arc from the current point round to `deg` at radius `r`. */
const arc = (r, deg, clockwise = true) => `A${r} ${r} 0 0 ${clockwise ? 1 : 0} ${pt(r, deg)}`;
/** Closed slice of a ring between two radii and two angles. */
const sector = (r0, r1, a0, a1) => `M${pt(r0, a0)}L${pt(r1, a0)}${arc(r1, a1)}L${pt(r0, a1)}${arc(r0, a0, false)}Z`;

/** The cog: each wedge's rim, stepped to its neighbour's radius. */
function cogPath() {
  let d = `M${pt(rim(0), -15)}`;
  for (let p = 0; p < 12; p++) d += `${arc(rim(p), p * 30 + 15)}L${pt(rim(p + 1), p * 30 + 15)}`;
  return `${d}Z`;
}

/** Outline round the seven chords of the key at position `p`: the major wedge and its two
 *  neighbours (IV, I, V), their relative minors (ii, vi, iii) and the key's own vii°. */
export function outlinePath(p) {
  const [a0, a1, a2, a3] = [-45, -15, 15, 45].map((d) => p * 30 + d);
  return `M${pt(rim(p - 1), a0)}${arc(rim(p - 1), a1)}L${pt(rim(p), a1)}${arc(rim(p), a2)}L${pt(rim(p + 1), a2)}${arc(rim(p + 1), a3)}`
    + `L${pt(R_DIM, a3)}${arc(R_DIM, a2, false)}L${pt(R_HUB, a2)}${arc(R_HUB, a1, false)}L${pt(R_DIM, a1)}${arc(R_DIM, a0, false)}Z`;
}

/** tspans for [text, fontSize, raise] parts; `raise` lifts a part above the baseline. */
function spans(parts) {
  let at = 0;
  return parts.map(([t, size, raise = 0]) => {
    const dy = at - raise;
    at = raise;
    return `<tspan${size ? ` font-size="${size}"` : ''}${dy ? ` dy="${dy}"` : ''}>${t}</tspan>`;
  }).join('');
}

/** A note or chord name: letter full size, accidental raised and smaller, suffix smaller. */
function nameParts(name, size) {
  const [, letter, acc, suffix] = /^(.)([♯♭]?)(.*)$/.exec(name);
  const small = Math.round(size * 0.6);
  const parts = [[letter, size]];
  if (acc) parts.push([acc, small, Math.round(size * 0.3)]);
  if (suffix) parts.push([suffix, small]);
  return parts;
}

/** The letters a key's signature alters, in order. The last is the one this key adds to
 *  its neighbour's signature, and gets its own colour; the ones carried over stay plain. */
const tabLetters = (key) => key.altered
  .map((note, i) => (i === key.altered.length - 1 ? `<tspan class="cof-tabnew">${note[0]}</tspan>` : note[0]))
  .join('');

const text = (cls, r, deg, dy, size, body) => {
  const [x, y] = xy(r, deg);
  return `<text class="${cls}" x="${x.toFixed(1)}" y="${(y + dy).toFixed(1)}" font-size="${size}">${body}</text>`;
};

/** A curved arrow along radius `r` from one angle to another. */
function arrow(r, from, to) {
  const cw = to > from;
  const [x, y] = xy(r, to);
  const a = (to * Math.PI) / 180;
  const s = cw ? 1 : -1;
  const [tx, ty] = [s * Math.cos(a), s * Math.sin(a)]; // direction of travel at the tip
  const [nx, ny] = [Math.sin(a), -Math.cos(a)];        // outward
  const head = [[x + tx * 10, y + ty * 10], [x + nx * 5, y + ny * 5], [x - nx * 5, y - ny * 5]];
  return `<path class="cof-arrow" d="M${pt(r, from)}${arc(r, to, cw)}"/>`
    + `<polygon class="cof-arrowhead" points="${head.map((q) => q.map((n) => n.toFixed(1)).join(',')).join(' ')}"/>`;
}

/**
 * The whole circle.
 * @param {object} [opts]
 * @param {number|null} [opts.selected] wedge (0 = C, clockwise) whose chords get the outline
 * @param {boolean} [opts.interactive] make each wedge a focusable button carrying `data-pos`
 */
export function circleSVG({ selected = null, interactive = false } = {}) {
  let tabs = '';
  let hits = '';
  let spokes = '';
  let labels = '';

  WEDGES.forEach((keys, p) => {
    const mid = p * 30;
    const two = keys.length > 1;

    // key-signature tab outside the rim (C has nothing to show)
    if (keys[0].count) {
      const depth = two ? TAB + 12 : TAB;
      const r = rim(p) + depth / 2 + 1;
      tabs += `<path class="cof-tab" d="${sector(rim(p) - 4, rim(p) + depth, mid - TAB_HALF, mid + TAB_HALF)}"/>`;
      if (two) {
        keys.forEach((k, i) => {
          const count = `<tspan class="cof-tabcount" font-size="15">${k.count}${k.kind === 'flat' ? '♭' : '♯'}</tspan>`;
          tabs += text('cof-tabletters', r, mid, i ? 13 : -6, 12.5, `${count} ${tabLetters(k)}`);
        });
      } else {
        const k = keys[0];
        tabs += text('cof-tabcount', r, mid, -1, 16, `${k.count}${k.kind === 'flat' ? '♭' : '♯'}`);
        tabs += text('cof-tabletters', r, mid, 14, 11.5, tabLetters(k));
      }
    }

    // the wedge itself
    const label = keys.map((k) => `${k.name} major, ${signatureText(k)}`).join('; ');
    const attrs = interactive
      ? ` role="button" tabindex="0" aria-pressed="${p === selected}" aria-label="${label}"`
      : '';
    hits += `<g class="cof-wedge" data-pos="${p}"${attrs}><path class="cof-hit" d="${sector(R_HUB, rim(p), mid - 15, mid + 15)}"/></g>`;
    spokes += `<path class="cof-spoke" d="M${pt(R_HUB, mid + 15)}L${pt(Math.min(rim(p), rim(p + 1)), mid + 15)}"/>`;

    // major, relative minor (vi) and diminished (vii°) names, innermost last
    const rMaj = (R_MIN + rim(p)) / 2;
    const rMin = (R_DIM + R_MIN) / 2;
    const rDim = (R_HUB + R_DIM) / 2;
    if (two) {
      const joined = keys.flatMap((k, i) => (i ? [['/', 30], ...nameParts(k.name, 30)] : nameParts(k.name, 30)));
      labels += text('cof-maj', rMaj, mid, 10, 30, spans(joined));
      keys.forEach((k, i) => {
        labels += text('cof-min', rMin, mid, i ? 20 : -3, 19, spans(nameParts(k.chords[5].toLowerCase(), 19)));
        labels += text('cof-dim', rDim, mid, i ? 14 : 0, 12, k.chords[6].toLowerCase());
      });
    } else {
      const k = keys[0];
      labels += text('cof-maj', rMaj, mid, 16, 46, spans(nameParts(k.name, 46)));
      labels += text('cof-min', rMin, mid, 8, 28, spans(nameParts(k.chords[5].toLowerCase(), 28)));
      labels += text('cof-dim', rDim, mid, 5, 14.5, k.chords[6].toLowerCase());
    }
  });

  const direction = arrow(352, -4, -17) + arrow(352, 4, 17)
    + text('cof-dir', 326, -10.5, 4, 13, 'Fourths') + text('cof-dir', 326, 10.5, 4, 13, 'Fifths');
  // caption riding on the first flat tab, turned to follow it
  const [cx, cy] = xy(rim(11) + TAB + 13, -30);
  const caption = `<text class="cof-caption" x="${cx.toFixed(1)}" y="${cy.toFixed(1)}" font-size="10.5" transform="rotate(-30 ${cx.toFixed(1)} ${cy.toFixed(1)})">Key signature</text>`;

  return `<svg class="cof" viewBox="-372 -376 744 762" ${interactive ? 'role="group"' : 'role="img"'} aria-label="Circle of fifths">`
    + `<g>${tabs}</g>`
    + `<path class="cof-disc" d="${cogPath()}"/>`
    + `<g>${hits}</g>`
    + `<g>${spokes}</g>`
    + `<circle class="cof-ring" r="${R_MIN}"/><circle class="cof-ring" r="${R_DIM}"/>`
    + `<circle class="cof-hub" r="${R_HUB}"/>`
    + `<text class="cof-hubtext" x="0" y="5" font-size="14">Circle of Fifths</text>`
    + `<g>${labels}</g>`
    + `<g>${direction}${caption}</g>`
    + `<path class="cof-outline" d="${selected === null ? '' : outlinePath(selected)}"/>`
    + '</svg>';
}
