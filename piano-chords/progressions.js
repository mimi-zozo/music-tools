// What the quiz asks: twenty much-used chord progressions, the usual moves from one chord
// to the next, and the dealer that turns the two into a question of a chosen length.
//
// Chords are scale degrees counted from 0 inside their own scale, so 0 4 5 3 is I–V–vi–IV in
// a major key. Only the seven triads of the scale are used: major, and natural minor as the
// page shows it (so v is minor and VII is the major chord a whole step under the tonic).

import { MAJ_RN, MIN_RN } from './data.js';

/** The progressions, written to read after "That is …". Fifteen major and five minor.
 *  The first is the most common four-chord loop in Hooktheory's count of about 1,300 songs;
 *  the rest are the ones lists of common progressions agree on, kept to chords of the scale.
 *  That leaves out the twelve-bar blues at full length (here as its eight-bar form and its
 *  turnaround), rock's borrowed ♭VII, and anything with a major V in minor. */
export const PROGRESSIONS = [
  { mode: 'major', name: 'the four-chord pop loop', degrees: [0, 4, 5, 3] },
  { mode: 'major', name: 'the pop loop starting on vi', degrees: [5, 3, 0, 4] },
  { mode: 'major', name: 'the ’50s progression', degrees: [0, 5, 3, 4] },
  { mode: 'major', name: 'the three-chord song', degrees: [0, 3, 4, 0] },
  { mode: 'major', name: 'the ii–V–I cadence', degrees: [1, 4, 0] },
  { mode: 'major', name: 'the I–vi–ii–V turnaround', degrees: [0, 5, 1, 4] },
  { mode: 'major', name: 'the circle progression', degrees: [5, 1, 4, 0] },
  { mode: 'major', name: 'the I–IV–vi–V pop loop', degrees: [0, 3, 5, 4] },
  { mode: 'major', name: 'the pop loop starting on IV', degrees: [3, 0, 4, 5] },
  { mode: 'major', name: 'the royal road progression', degrees: [3, 4, 2, 5] },
  { mode: 'major', name: 'the passamezzo moderno', degrees: [0, 3, 0, 4] },
  { mode: 'major', name: 'the Montgomery-Ward bridge', degrees: [0, 3, 1, 4] },
  { mode: 'major', name: 'the blues turnaround', degrees: [4, 3, 0] },
  { mode: 'major', name: 'the eight-bar blues', degrees: [0, 4, 3, 3, 0, 4, 0, 4] },
  { mode: 'major', name: 'Pachelbel’s Canon', degrees: [0, 4, 5, 2, 3, 0, 3, 4] },
  { mode: 'minor', name: 'the minor pop loop', degrees: [0, 5, 2, 6] },
  { mode: 'minor', name: 'the i–VII–VI–VII rock loop', degrees: [0, 6, 5, 6] },
  { mode: 'minor', name: 'the minor three-chord song', degrees: [0, 3, 4, 0] },
  { mode: 'minor', name: 'the Aeolian cadence', degrees: [0, 5, 6, 0] },
  { mode: 'minor', name: 'the circle of fifths in minor', degrees: [0, 3, 6, 2, 5, 1, 4, 0] },
];

/** Where each chord usually goes next, as [degree, weight] with a bigger weight for the more
 *  usual move. This is the chart harmony textbooks draw (Kostka and Payne's is the best
 *  known): the tonic may go anywhere; iii falls to vi or IV; vi to ii or IV; ii and IV lead
 *  to the dominant, V or vii°; and the dominant goes home, or deceptively to vi.
 *  Minor runs the same chart on its own chain, VII–III–VI–ii°–v–i. In natural minor VII also
 *  stands where the leading-tone chord would, so it can fall to the tonic as well. */
export const FLOW = {
  major: [
    [[3, 3], [4, 3], [5, 3], [1, 2], [2, 2], [6, 1]],   // I    → IV V vi ii iii vii°
    [[4, 4], [6, 1]],                                   // ii   → V vii°
    [[5, 3], [3, 2]],                                   // iii  → vi IV
    [[4, 4], [0, 2], [1, 2], [6, 1]],                   // IV   → V I ii vii°
    [[0, 4], [5, 2]],                                   // V    → I vi
    [[1, 3], [3, 3]],                                   // vi   → ii IV
    [[0, 4], [4, 1]],                                   // vii° → I V
  ],
  minor: [
    [[3, 3], [4, 3], [5, 3], [6, 3], [2, 2], [1, 1]],   // i    → iv v VI VII III ii°
    [[4, 4], [6, 1]],                                   // ii°  → v VII
    [[5, 3], [3, 2]],                                   // III  → VI iv
    [[4, 4], [0, 2], [6, 2], [1, 1]],                   // iv   → v i VII ii°
    [[0, 4], [5, 2]],                                   // v    → i VI
    [[3, 3], [1, 1]],                                   // VI   → iv ii°
    [[2, 3], [0, 3]],                                   // VII  → III i
  ],
};

/** A carried-on progression comes to rest on the tonic or the dominant when it can. */
const RESTS = [0, 4];

export const MIN_LENGTH = 2;
export const MAX_LENGTH = 8;

/** "I–V–vi–IV" for a list of degrees in a mode. */
export const spell = (mode, degrees) => degrees.map((d) => (mode === 'major' ? MAJ_RN : MIN_RN)[d]).join('–');

function weighted(pairs, rnd) {
  let at = rnd() * pairs.reduce((sum, [, w]) => sum + w, 0);
  for (const [value, w] of pairs) { at -= w; if (at < 0) return value; }
  return pairs[pairs.length - 1][0];
}

/** Carry `start` on to `length` chords by the usual moves. Several walks are tried and the
 *  first that ends on a rest is kept; if none does, the last walk stands. */
function carryOn(mode, start, length, rnd) {
  let walk;
  for (let tries = 0; tries < 40; tries++) {
    walk = [...start];
    while (walk.length < length) walk.push(weighted(FLOW[mode][walk[walk.length - 1]], rnd));
    if (RESTS.includes(walk[walk.length - 1])) break;
  }
  return walk;
}

/** Deal a question: `length` chords in `mode`, never the same chords as `prev`.
 *  A progression is picked from the twenty. One of the right length is asked whole ('whole');
 *  a longer one gives a run of `length` chords in a row from it ('part'); a shorter one is
 *  carried on by the usual moves ('carried'). Returns { mode, degrees, from, how }, `from`
 *  being the progression it was made from. A question always has at least two different chords. */
export function deal(mode, length, prev = null, rnd = Math.random) {
  const pool = PROGRESSIONS.filter((p) => p.mode === mode);
  for (let tries = 0; ; tries++) {
    const from = pool[Math.floor(rnd() * pool.length)];
    const have = from.degrees.length;
    let degrees;
    let how;
    if (have === length) {
      degrees = [...from.degrees];
      how = 'whole';
    } else if (have > length) {
      const at = Math.floor(rnd() * (have - length + 1));
      degrees = from.degrees.slice(at, at + length);
      how = 'part';
    } else {
      degrees = carryOn(mode, from.degrees, length, rnd);
      how = 'carried';
    }
    const varied = new Set(degrees).size > 1;
    const fresh = !prev || prev.mode !== mode || degrees.join() !== prev.degrees.join();
    if ((varied && fresh) || tries > 200) return { mode, degrees, from, how };
  }
}

/** What a question was made from, to follow "That is …" or "It was …". */
export function origin(q) {
  const full = spell(q.mode, q.from.degrees);
  if (q.how === 'whole') return q.from.name;
  if (q.how === 'part') return `part of ${q.from.name} (${full})`;
  return `${q.from.name} (${full}), carried on by the usual chord moves`;
}
