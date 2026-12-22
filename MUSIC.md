# How Dodona shapes a melody

## Four passages to try

In **Home → New tree → Browse examples**, open a story and follow the melody in the score. Bar numbers below start at one and include the introduction.

| Story | Bars | Listen for |
| --- | --- | --- |
| The Room of Soft Clocks | 21–28 | In bars 22 and 23 the piano plays two quarters, two eighths and a quarter. The second statement changes register and turns back up at the end. Listen for the same rhythm returning in bar 31. |
| Above the Rain | 7–14 | After the opening returns, the violin waits an eighth note in bars 9 and 10. The same rhythm moves to another part of the violin's range. The opening and this answer share a bar at 40. |
| The Last Train | 45–52 | Follow the bass under the returning theme. In bars 51 and 52 the lead climbs C♯–E–F♯–A♯–B. The semitone into the last B is the destination of the whole climb. |
| The Second Moon | 15–22 | A return of the opening in bar 15 leads to a changed version of the second idea in bar 17. Listen for its first half repeated in bar 18. |

## Composing a second idea

Each score has two kinds of continuity. The opening comes back recognizably. A contrasting idea, called B here, changes over a longer stretch of music. The chord sequence, bar count and pitches of the physical pipes stay fixed during this work. These decisions happen inside the composer, without a library of prewritten songs or a lookup by story title.

### From prose to musical time

[Bruce Hayes's study of textsetting](https://brucehayes.org/Textsetting/) describes competing pressures from stress, syllable density and phrase boundaries. Dodona is instrumental. It borrows the idea of balancing constraints, using short connecting words, word length and punctuation as rough timing cues. The opening clause can invite a pickup, a broader statement or continuous motion. The score tries legal ways to divide the bar across the notes of the opening gesture. A pickup leaves the downbeat to the ensemble and borrows one eighth from a longer note.

The research on [accent salience in tonal music](https://pmc.ncbi.nlm.nih.gov/articles/PMC6449458/) connects melodic emphasis with the size and position of a leap. Dodona gives a longer note a better chance at the landing of a fourth or fifth. This duration preference is a compositional decision. The word grouping is a heuristic, particularly for languages with different stress and word-boundary conventions.

### Form, repetition and surprise

[Mark Richards's corpus study of film themes](https://www.mtosmt.org/issues/mto.16.22.1/mto.16.22.1.richards.html) distinguishes themes built from statements and responses, repeated mottoes and more continuous development. Dodona has four arrangements of its own. Dialogue alternates the foreground with a supporting player. Ostinato lets the accompaniment repeat B's rhythm. Arch gives greater weight to middle returns. Continuous writing allows a longer absence before the opening returns.

[Gold and colleagues](https://pubmed.ncbi.nlm.nih.gov/31636112/) found that predictability, uncertainty and liking had a nonlinear relationship in their experiments. A useful design question is how much a listener can anticipate when the next return arrives. Dodona compares complete schedules, rewarding entries near a repeated image in the text and allowing gaps around new material. It protects edits, tuned notes and the approach to the climax. The spacing preferences are artistic choices. The engine does not estimate a listener's pleasure.

### Developing variation and counterpoint

[Keith Salley discusses how a later gesture can recall an earlier one through changes in pitch and duration](https://mtosmt.org/issues/mto.15.21.4/mto.15.21.4.salley.html). In Dodona the widest interval of the opening points B in the opposite direction. Its rhythm comes from the prose around a contrasting event. Later the composer can turn its intervals upside down, take just the head of the phrase, fit two copies into one bar, or stretch a fragment to fill the bar. A later phrase can join the opening and B. The melody planner adapts these shapes to the chord and the player's range. Inversion is a target contour, so the realized notes can differ from an exact interval inversion.

[David Huron's account of voice leading and auditory streams](https://www.musanim.com/articles/Huron.ToneAndVoice.2001.pdf) links the separation of voices to onset timing, register and pitch movement. An answering instrument tries several entry times and favors spaces in the lead. The pitch search discourages crossing and moving together in perfect fifths or octaves. The piano reduction still checks the notes assigned to each hand.

### Approaching a fixed last pitch

[Kyle Hutchinson and Matthew Poon](https://www.mtosmt.org/ojs/index.php/mto/article/view/842) analyze how the upper voice helps define a cadence. The previous composer often led to scale degree two regardless of which note the final pipe would sound. Dodona now searches from the end of the reprise to the actual final pitch in its sounding octave. Where the last note is free, a transformed ending can delay the tonic by holding the second degree over the change of bass.

## Comparing the two V5 performances

The baseline is commit `bb0a679`. The same 116 stories supply 5,422 bars. All 116 lead sequences and MIDI performances changed. All chord sequences and 153 physical leaf pitches matched. The four arrangements share the existing meter and story-block lengths. Stories with similar arcs can still have the same large-scale proportions.

| Measure | Earlier | Revised |
| --- | ---: | ---: |
| Different opening melodies over two bars, ignoring transposition | 116 | 116 |
| Different opening rhythms over two bars | 74 | 93 |
| Different schedules for returning to the opening | 16 | 34 |
| Songs sharing the most common schedule | 63 | 19 |
| Different rhythms over the last four bars | 45 | 84 |
| Final approaches wider than a perfect fifth | 50 | 0 |
| Average rhythmic overlap with the nearest other piece | 19.8% | 16.6% |
| Highest rhythmic overlap between two pieces | 40.0% | 36.5% |

Run `node tools/music-audit.cjs` for the current library. Supply a path to a trusted checkout as an argument to measure that version. The script takes all two-bar windows with at least five melody attacks and keeps the distinct patterns of durations and rests for each piece. It divides the number of shared patterns by the number in the union, then finds each piece's closest match. This measure ignores pitch, timbre and the order of windows. It cannot establish authorship, guarantee uniqueness for unseen texts or decide whether a listener prefers the result.

The audit also generates music directly from 60 stories outside the gallery, once from short retellings and again from longer ones. Even a single event now gets a phrased opening. Each set produced 60 different lead melodies and 59 different openings. The short readings of *The Last Leaf* and *The Overcoat* share their first two bars. The longer readings of *The Nightingale and the Rose* and *Bei Ying* do too. This comparison keeps rests, durations and the first pitch of each lead attack, measured relative to the first sounding note in the piece.

## Foundations of the melody planner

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

The earlier melody-planning study compared V5 commits `f9f3d4b` and `bb0a679`. These historical figures describe the first revision, before adding the second idea.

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
