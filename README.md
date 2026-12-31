# Music theory tools

Six small interactive pages, live at <https://mimi-zozo.github.io/music-tools/>. They are for hearing music theory rather than just reading it. Everything runs in the browser with the Web Audio API; there is no build step and no backend.

**Scotty West's slide rule** (`music-slide-rule/`)
A digital version of the paper musical slide rule. Drag the key ruler and every mode, scale and chord re-spells itself under fixed interval windows. Tap a scale to hear it climb, tap a chord to hear it ring. Covers the seven major modes, the seven harmonic-minor modes, pentatonics, melodic minor, whole-tone and diminished scales, and 23 chord types.

**Piano chord scales** (`piano-chords/`)
Two modes. *Learn*: pick a major key and see its seven diatonic chords on a keyboard, the scale with its whole/half-step pattern, the relative minor with its chords, and what each scale degree is called and does.

*Quiz* plays a chord progression in the picked key, two to eight chords long, in major or the relative minor, and asks for each chord's Roman numeral. The boxes are filled left to right (keys 1 to 7) and checked together (Enter). A right chord settles; a wrong one turns red and stays open to be named again. The speaker under each box plays the chord that belongs there, and nothing else on the card makes a sound for a chord. *Play reference* sounds I–IV–V–I to plant the tonic, and *Tell me* shows the answer.

The questions come from twenty much-used progressions, kept to the seven triads of the scale (natural minor), in `progressions.js`. One of the right length is asked whole, a longer one gives a run of its chords, and a shorter one is carried on by the chord-flow chart from harmony textbooks, so neighbouring chords always make a usual move.

**Guitar interval shapes** (`guitar-intervals/`)
The two-point intervallic function shapes (3, 5, 7, their flats, the blueprint and chromatic completions, octaves), drawn as horizontal fretboards with the nut on the left: the 48 main shapes, each function orbiting one root, and the optional extras. Pick a root note and every shape transposes to it, with the fret window, numbers and markers recomputed (shapes that would fall below the nut move up an octave). Tap a shape to hear the root and then the interval sounded above it.

**Intervals by ear** (`interval-familiarization/`)
Two modes. *Learn* shows the twelve intervals inside an octave, each playable from any root, with the opening notes (and rhythm) of tunes that begin with that interval. Three note symbols in the bar, beside the Learn / Quiz switch, pick how an interval is played: its two notes ascending and then together, descending and then together, or only together (harmonic). Public-domain and traditional tunes only; short original practice phrases fill the gaps, with the well-known recordings named in text. Add your own openers in `data.js` as semitone offsets and beat lengths.

*Quiz* plays a random interval from the chosen root in the chosen style, to be picked from the twelve names. A wrong pick plays the interval that was picked and is struck out, and can be pressed again to hear it as often as wanted; the question stays. The right pick spells the interval and offers the next, with a count of those answered right first time. The intervals of the major scale are named in gold, as on their cards. A hint button uncovers the song openers that begin with the interval without naming it; the minor and major 7th have no transcribed tune, so their hint lists the named recordings instead. The song openers always ascend, whichever play style is chosen. Open the page at `#quiz` to land in the quiz.

**Circle of fifths** (`circle-of-fifths/`)
Two modes. *Learn* draws the circle as an SVG: major keys on the outer cog, relative minors and vii° chords inside, key signatures on tabs around the rim, with the one sharp or flat each key adds picked out in colour. Under it, the order of sharps and flats; beside them (below, in a narrow window), a table of the seven diatonic chords in all thirteen major keys (F♯ and G♭ both listed). Pick a key on the circle or in the table and the outline wraps its seven chords.

*Quiz* deals a major key: pick which of the seven notes its signature alters and whether they are sharps or flats, then type its seven chords into a row of boxes that sits over a row of covered answers. Reveal (or Enter) uncovers only the answers that are right; the wrong ones stay covered and flash red until they are fixed. Chords are typed as `A`, `Amin`, `Adim`, with `#` and `b` for accidentals, in any capitalisation, and must be spelled the way the key spells them (E♯° in F♯ major, not F°). Two settings: *All keys* adds the six keys with an accidental in their name to the seven without, and *Random* asks for one chord at a random degree instead (IV of A, iii of C). A hint button shows the circle. Open the page at `#quiz` to land in the quiz.

**Fretboard trainer** (`fretboard-trainer/`)
A horizontal neck for learning where the notes are: nut on the left, lowest string at the bottom, 12 or 24 frets. Left of the nut each string runs on through the open position with its open note sitting on it (the highest string in lower case, as in EADGBe); tap the note to pick another. A Strings stepper beside the fret switch adds a string a fourth below the lowest (B, F♯ and C♯ under standard tuning) or takes the lowest away, from four strings up to nine. The neck always fits its card when there is room for its narrowest frets, and scrolls sideways only on a screen too narrow for that.

Two kinds of question, either or both switched on. *Name the note* marks a spot and offers the twelve note names. *Find the note* lights a string ("Find F♯ / G♭ on the A string") to be tapped; on 24 frets either octave counts. Open strings are never asked, since the tunings already show them. *Practice* is untimed: a wrong answer sounds and is marked (a wrong fret with the note it really is) and the question stays, while the right one moves on by itself. *Game* gives three lives and 3, 5 or 10 seconds a question: a wrong answer or the clock running out costs a life and shows the answer.

## Layout

```
index.html                  landing page
serve.py                    local server with browser caching off
shared/
  audio.js                  the synth both tools use
  keys.js                   the twelve keys and chromatic note names
music-slide-rule/
  index.html                markup and styles
  data.js                   the rows printed on the slide rule
  sheet.js                  sheet layout, sliding, dragging, playback
piano-chords/
  index.html                markup and styles
  data.js                   chord qualities and degree names
  keyboard.js               SVG keyboard renderer
  progressions.js           the quiz's twenty progressions, the chord-flow chart, dealing questions
  quiz.js                   the chord-progression quiz
  page.js                   rendering, playback and the switch to the quiz
guitar-intervals/
  index.html                markup and styles
  data.js                   every shape as string/fret pairs, plus the section layout
  page.js                   horizontal fretboard renderer and playback
interval-familiarization/
  index.html                markup and styles
  data.js                   the intervals and their song openers
  page.js                   cards, quiz and rhythmic playback
circle-of-fifths/
  index.html                markup and styles
  data.js                   the thirteen keys, their signatures and chords; answer checking
  circle.js                 SVG circle-of-fifths renderer
  page.js                   learn view, quiz and the switch between them
fretboard-trainer/
  index.html                markup and styles
  data.js                   tunings, what a string sounds at a fret, dealing questions
  board.js                  the neck as a grid of buttons, with tunings and marks
  page.js                   settings, questions and the game
```

## Running locally

The pages use ES modules, so they need to be served over HTTP rather than opened from the file system:

```
python3 serve.py
```

then open <http://localhost:8000/>. Give a number for another port: `python3 serve.py 8080`.

`serve.py` is `python3 -m http.server` with browser caching switched off. With the plain server a browser keeps old copies of the scripts, and a reload after an edit can show the new page running old code, such as a new button that does nothing. If a page ever looks half-updated, a hard reload (Cmd+Shift+R) clears it.

## Credits

The slide rule is modelled on Scotty West's paper design from [Absolutely Understand Guitar](https://www.absolutelyunderstandguitar.com).
