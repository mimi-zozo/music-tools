// The thirteen major keys around the circle of fifths (F♯ and G♭ are both listed),
// spelled from the order of sharps and flats, with their seven diatonic triads.

/** The order in which sharps and flats join a key signature. */
export const SHARP_ORDER = ['F', 'C', 'G', 'D', 'A', 'E', 'B'];
export const FLAT_ORDER = ['B', 'E', 'A', 'D', 'G', 'C', 'F'];

/** Roman numerals of the diatonic triads, and the scale degrees each is built from. */
export const NUMERALS = ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'];
export const BUILT_FROM = ['1-3-5', '2-4-6', '3-5-7', '4-6-1', '5-7-2', '6-1-3', '7-2-4'];

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const SUFFIX = ['', 'm', 'm', '', '', 'm', '°'];

/** Tonic and accidental count (sharps positive, flats negative), in the order the chord table lists them. */
const SIGNATURES = [
  ['C', 0], ['G', 1], ['D', 2], ['A', 3], ['E', 4], ['B', 5], ['F♯', 6],
  ['G♭', -6], ['D♭', -5], ['A♭', -4], ['E♭', -3], ['B♭', -2], ['F', -1],
];

/** A key's scale is seven letters from the tonic; a letter is altered when it falls
 *  inside the first `n` of the sharp (or flat) order. */
function makeKey([name, n]) {
  const mark = n > 0 ? '♯' : '♭';
  const altered = (n > 0 ? SHARP_ORDER : FLAT_ORDER).slice(0, Math.abs(n));
  const start = LETTERS.indexOf(name[0]);
  const notes = LETTERS.map((_, i) => {
    const letter = LETTERS[(start + i) % 7];
    return altered.includes(letter) ? letter + mark : letter;
  });
  return {
    id: name.toLowerCase().replace('♯', 's').replace('♭', 'b'),
    name,
    count: Math.abs(n),
    kind: n > 0 ? 'sharp' : n < 0 ? 'flat' : 'none',
    /** Position on the circle: 0 at the top, clockwise in fifths. */
    pos: ((n % 12) + 12) % 12,
    /** True when the key's own name carries no accidental. */
    natural: name.length === 1,
    altered: altered.map((letter) => letter + mark),
    notes,
    chords: notes.map((note, i) => note + SUFFIX[i]),
  };
}

export const KEYS = SIGNATURES.map(makeKey);

/** The keys sitting on each of the circle's twelve wedges. The bottom wedge holds two,
 *  G♭ before F♯, the way the circle labels it. */
export const WEDGES = Array.from({ length: 12 }, (_, pos) =>
  KEYS.filter((k) => k.pos === pos).sort((a, b) => (a.kind === 'flat' ? 0 : 1) - (b.kind === 'flat' ? 0 : 1)));

/** "3 sharps", "1 flat", "no sharps or flats". */
export function signatureText(key) {
  if (key.count === 0) return 'no sharps or flats';
  return `${key.count} ${key.kind}${key.count === 1 ? '' : 's'}`;
}
