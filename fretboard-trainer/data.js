// The fretboard trainer's rules, kept apart from the page so they can be read (and run) on
// their own: the strings and their tunings, and what a string sounds at a fret.
//
// Strings are listed lowest first. Each one remembers the pitch it started at (`ref`) next
// to the pitch it is tuned to now (`midi`), so retuning always lands within a tritone of
// where the string began and never drifts off by octaves.

import { NOTES } from '../shared/keys.js';

export const STANDARD = [40, 45, 50, 55, 59, 64]; // E2 A2 D3 G3 B3 E4
export const MIN_STRINGS = 4;
export const MAX_STRINGS = 9;
export const FRET_CHOICES = [12, 24];
export const SINGLE_INLAYS = [3, 5, 7, 9, 15, 17, 19, 21];
export const DOUBLE_INLAYS = [12, 24];

export const mod12 = (n) => ((n % 12) + 12) % 12;
/** "F♯" for any pitch or pitch class. */
export const sharpName = (n) => NOTES[mod12(n)][0];
/** "F♯ / G♭": both spellings where there are two. */
export const bothNames = (n) => NOTES[mod12(n)].join(' / ');

export const standardStrings = () => STANDARD.map((midi) => ({ ref: midi, midi }));

/** The pitch of class `pc` nearest to `ref`. A tritone away goes down, as slack tunings do. */
export function nearest(ref, pc) {
  let up = mod12(pc - ref);
  if (up >= 6) up -= 12;
  return ref + up;
}

/** One more string under the lowest, a fourth below where that one started: B, F♯ and C♯
 *  under standard tuning, which is how seven-, eight- and nine-string guitars are strung. */
export function lowerString(strings) {
  const ref = strings[0].ref - 5;
  return { ref, midi: ref };
}

/** Strings to and from the text kept in storage. Anything that is not a plausible set of
 *  strings reads back as null, so a damaged save falls back to standard tuning. */
export const packStrings = (strings) => JSON.stringify(strings.map((s) => [s.ref, s.midi]));
export function unpackStrings(text) {
  let rows;
  try { rows = JSON.parse(text); } catch (_) { return null; }
  if (!Array.isArray(rows) || rows.length < MIN_STRINGS || rows.length > MAX_STRINGS) return null;
  const ok = rows.every((r) => Array.isArray(r) && r.length === 2 && r.every(Number.isInteger)
    && r[0] >= 12 && r[0] <= 96 && Math.abs(r[1] - r[0]) <= 6);
  return ok ? rows.map(([ref, midi]) => ({ ref, midi })) : null;
}
