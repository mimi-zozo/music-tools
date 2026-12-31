// The fretboard trainer's rules, kept apart from the page so they can be read (and run) on
// their own: the strings and their tunings, what a string sounds at a fret, and how
// questions are dealt.
//
// Strings are listed lowest first. Each one remembers the pitch it started at (`ref`) next
// to the pitch it is tuned to now (`midi`), so retuning always lands within a tritone of
// where the string began and never drifts off by octaves.

import { NOTES } from '../shared/keys.js';

export const STANDARD = [40, 45, 50, 55, 59, 64]; // E2 A2 D3 G3 B3 E4
export const MIN_STRINGS = 4;
export const MAX_STRINGS = 9;
export const FRET_CHOICES = [12, 24];
/** The two kinds of question: name the note at a marked spot, or find a named note on a string. */
export const QUESTION_TYPES = ['name', 'find'];
/** The game: this many lives, and one of these many seconds to answer each question. */
export const LIVES = 3;
export const SECONDS = [3, 5, 10];
export const SINGLE_INLAYS = [3, 5, 7, 9, 15, 17, 19, 21];
export const DOUBLE_INLAYS = [12, 24];

export const mod12 = (n) => ((n % 12) + 12) % 12;
/** "F♯" for any pitch or pitch class. */
export const sharpName = (n) => NOTES[mod12(n)][0];
/** "F♯ / G♭": both spellings where there are two. */
export const bothNames = (n) => NOTES[mod12(n)].join(' / ');

export const standardStrings = () => STANDARD.map((midi) => ({ ref: midi, midi }));

const ORDINALS = ['', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th'];
/** Guitarists count strings from the highest: on six strings the low E is the 6th. */
export const stringOrdinal = (strings, s) => ORDINALS[strings.length - s];

/** A string's open note as it is written on the string beside the nut. The highest string goes
 *  in lower case, the way standard tuning is written EADGBe, whatever it is tuned to: that way
 *  it does not change case when another string is retuned. */
export function tuningName(strings, s) {
  const name = sharpName(strings[s].midi);
  return s === strings.length - 1 ? name.toLowerCase() : name;
}

/** What to call string `s` in a question: "A string"; "low E string" and "high E string" when
 *  two strings share a note; "4th string (D)" when more than two do. */
export function stringLabel(strings, s) {
  const name = sharpName(strings[s].midi);
  const alike = strings.map((x, i) => i).filter((i) => mod12(strings[i].midi) === mod12(strings[s].midi));
  if (alike.length === 1) return `${name} string`;
  if (alike.length === 2) return `${s === alike[0] ? 'low' : 'high'} ${name} string`;
  return `${stringOrdinal(strings, s)} string (${name})`;
}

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

/* ---------- questions ---------- */

/** What string `s` sounds at `fret`. */
export const midiAt = (strings, s, fret) => strings[s].midi + fret;

/** The frets, from 1 up to `frets`, where string `s` sounds pitch class `pc`. */
export function fretsFor(strings, s, pc, frets) {
  const out = [];
  for (let f = 1; f <= frets; f++) if (mod12(strings[s].midi + f) === mod12(pc)) out.push(f);
  return out;
}

const sameQuestion = (a, b) => a.type === b.type && a.s === b.s && (a.type === 'name' ? a.fret === b.fret : a.pc === b.pc);

/** Deal a question of one of the `types` switched on, never the one just asked.
 *    name: { type, s, fret, pc }  a spot on string s to be named; pc is the answer
 *    find: { type, s, pc }        pitch class pc to be found on string s
 *  Open strings are never asked: the tunings beside the nut already show them. */
export function deal({ strings, frets, types }, prev = null, rnd = Math.random) {
  const upTo = (n) => Math.floor(rnd() * n);
  for (;;) {
    const type = types[upTo(types.length)];
    const s = upTo(strings.length);
    const q = type === 'name' ? { type, s, fret: 1 + upTo(frets) } : { type, s, pc: upTo(12) };
    if (type === 'name') q.pc = mod12(strings[s].midi + q.fret);
    if (!prev || !sameQuestion(q, prev)) return q;
  }
}

/** The same question after the settings change, or null if it can no longer be asked: its
 *  kind was switched off, its string is gone, or its fret is past the end of the neck.
 *  `shift` is how far every string moved in the list (+1 after one is added underneath, -1
 *  after the lowest is removed). A spot keeps its place and takes its new note. */
export function refit(q, { strings, frets, types }, shift = 0) {
  if (!q || !types.includes(q.type)) return null;
  const s = q.s + shift;
  if (s < 0 || s >= strings.length) return null;
  if (q.type === 'find') return { ...q, s };
  return q.fret <= frets ? { ...q, s, pc: mod12(strings[s].midi + q.fret) } : null;
}
