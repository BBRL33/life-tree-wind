# How Dodona shapes a melody

## Three passages to try

In **Home → New tree → Browse examples**, open a story and follow the melody in the score. Bar numbers below start at one and include the introduction.

| Story | Bars | Listen for |
| --- | --- | --- |
| The Room of Soft Clocks | 9–16 | In bar 11 the fast piano line starts E–D–C–D, then E–C–D–E. The two groups share an ending and change the way they get there. |
| Above the Rain | 7–14 | The violin restates the opening. In bar 9 it moves from C up to D and back to C, leaving the piano room to make the harmony move. |
| The Last Train | 7–14 | Listen to the offbeat against the walking bass. The lead moves through the middle of the passage and leaves space after the final B. |

## How the research informed the composer

### Remembering a tune

The [Open Music Theory chapter on phrase archetypes](https://viva.pressbooks.pub/openmusictheory/chapter/phrase-archetypes-unique-forms/) describes repeating a basic idea, shortening it into fragments and distinguishing a local chord resolution from the end of a phrase. Dodona uses those ideas at two scales. The two-bar refrain keeps its rhythm and the opening call returns literally on the home chord. When the opening has enough notes, its first two beats can also recur at a new pitch, reverse direction at a story turn or lead into a new idea after a tonic arrival. A local dominant can resolve into continued motion. A stronger ending can settle into a long note and a breath.

### Choosing the next few pitches together

[Schellenberg and colleagues](https://pubmed.ncbi.nlm.nih.gov/12500861/) studied expectations of pitch proximity and changes of direction. [Open Music Theory on embellishing tones](https://viva.pressbooks.pub/openmusictheory/chapter/embellishing-tones/) describes how a passing note or neighbor connects to the notes on either side. Both ideas require context beyond the current chord.

In `dist/music.js`, `phraseLines` follows the lead across instrument changes in sounding pitch. `singLine` compares candidate pitches using the previous two notes. For each possible pair it keeps the best route to that pair, then traces the best complete line backward. A strong beat favors the chord. A short note between beats can step away and resolve. A leap has a better chance when the next note brings the line back by step. The opening contour and a story climax can outweigh that preference. The exact weights are musical choices for Dodona.

Explicit note edits, the main opening call and tuned leaves stay fixed. Physical pipe tuning is calculated before the performance pass. The new phrase planner applies to story scores with a composition plan. Older hand-built designs retain their original melody path.

### Giving the soloist room

The broken-chord part plays fewer attacks under a busy line or a returning theme. Under a quieter opening it can introduce the rhythm of the verse. Jazz piano uses the [guide tones described by Robert Hutchinson](https://musictheory.pugetsound.edu/mt21c/JazzChordVoicings.html). With the root in the bass, the piano tries compact inversions that keep the third and seventh close to their previous pitches. A sixth may replace the seventh. The pianist can use a ninth in place of the fifth when the scale permits it. The search penalizes semitone collisions with sustained melody notes.

### Performing a phrase

[Research on phrase boundaries](https://pubmed.ncbi.nlm.nih.gov/27379872/) supports allowing extra time at the end of a musical thought. An additional swell crosses story blocks and tapers over the last few beats of the period. The tempo change is smaller for groove-driven ensembles.

[Friberg and Sundström](https://online.ucpress.edu/mp/article-abstract/19/3/333/61900/Swing-Ratios-and-Ensemble-Timing-in-Jazz) observed that jazz swing varies with tempo. Dodona uses a modest range around a 2-to-1 ratio at 104 BPM. The chosen curve is an arrangement decision. The base tempo sets the offbeat delay so small expressive tempo changes do not constantly change the groove. MIDI, the score cursor and the wind controller use `performed` to place events. The controller still rounds to its hardware grid.

## Checking the examples

The stories in `dist/examples.js` contain the source text and musical choices. Dodona builds a fresh score, encodes MIDI, then uses the bundled sampled instruments for playback and WAV export. Woods rebuilds each score in its shared key and tempo. No separate library of song recordings needs to be synced. A WAV or MIDI file downloaded before this change keeps its original performance.

Measured across 116 example scores and 5,422 bars, comparing V5 commit `f9f3d4b` with the December 22 music revision.

| Lead movement | Earlier | Revised |
| --- | ---: | ---: |
| Connected intervals | 18,865 | 19,750 |
| Steps of one or two semitones | 26.9% | 49.7% |
| Jumps of five or more semitones | 28.1% | 14.1% |
| Jumps of eight or more semitones | 3.8% | 1.8% |
| Jumps of five or more followed by a step back, where another interval follows | 11.7% | 38.1% |

These measurements describe the lead in concert pitch, following the first pitch of each melody event. A half-note rest starts a new line. Repetitions count as intervals and do not count as steps. The comparison uses each example's own key and ensemble. All 116 lead sequences and MIDI files changed. All 116 chord sequences stayed the same. The numbers help catch regressions. Listening remains the test of whether a passage works.

- `node tests/examples-analysis.cjs` compares pasted text with the library, parses the notation, and checks melodic motion, returns, rhythm variety and piano hand assignments.
- `node tests/music-and-diary.cjs` checks musical form, manually edited notes, pipe pitches, swing, bar lengths and playback timing.
- `node tests/narrative-and-woods.cjs` checks that every example wood plays each tree in its shared key and tempo.
- `node tests/shell.cjs` checks asset versions and the score cursor. `node tests/player.cjs` checks loading, cancellation and fallback playback.
