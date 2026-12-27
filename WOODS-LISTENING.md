# Listen together in Dodona

## Play together · December 26, 2026

Choose **Together · One composition** for a single score and a single playback clock. With connections in place, the selected tree leads and its connected group plays. With no connections, every tree with a story joins in. A lone tree keeps its original song. **Download composition** saves the exact MIDI that is playing.

Each tree contributes its lead instrument and phrases drawn from the current editor score. Two melodies sound together, trading the foreground every few bars over one piano accompaniment. Returning players can develop phrases from their story’s turning point. The ending opens out to include the entire group. The shared key and tempo controls apply to this performance.

The composer compares the words in story moments, recurring images, and the descriptions on connections. It looks for shared phrases, distinctive words and related subjects, including some English and Chinese terms. The strongest matches can generate up to three new themes. Each draws interval sizes from one story, melodic direction from the other and rhythm from the shared detail. This is a local text heuristic. It can miss paraphrases or find a resemblance that is coincidental.

In **Two sides of the water**, the violin and English horn open together. Around 22 seconds in, the stories’ shared image of headphones inspires a new theme. Watch the tree pins and the listening card to follow the performers.

Use **In sequence · Original songs** to hear whole performances one after another, or **In sequence · Shared tuning** for the same order with common settings. The older design notes below describe these two modes.

Run `node tests/woods-together.cjs` to check simultaneous MIDI tracks across the 17 example woods, story matches, the closing chord, the playback clock, and the 12-tree limit.

## Sequential playback · December 24, 2026

The December 24 audit found all 116 example plans matched a fresh reading of their text. The 17 example woods reference 57 stories, counting repeated appearances. For 56 of these appearances, applying the grove defaults changed the key, tempo or both. The other difference was the input to the score. The editor passed the pitches determined by the physical tree layout, while Woods omitted them.

Original-song playback supplies the same layout information as the editor and retains each tree's settings. Shared tuning applies a common key and tempo with the layout information included. Both leave the source trees and their printable tuning intact. Opening an example builds from the current story reader. User-saved trees keep their edits.

## Design decisions

**Preserve complete stories.** The [GDC talk on adaptive music in Star Wars Outlaws](https://gdcvault.com/play/1035505/-From-Symphony-to-Scoundrel) discusses horizontal transitions in a dynamic orchestral score. [Audiokinetic's interactive music guide](https://www.audiokinetic.com/download/documents/WwiseProjectAdventure_en.pdf#page=168) distinguishes transitions at beats, bars, cues and segment exits. For Dodona I chose the end of each complete performance as the automatic exit. This lets a quiet ending or return of an earlier theme finish even when the next story has a very different pace. A listener can still choose **Next story** immediately.

**Follow the actual clock.** [Chris Wilson's Web Audio timing article](https://web.dev/articles/audio-scheduling) explains why main-thread timers drift under load. [MDN documents how suspension stops audio time](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/suspend). The player checks the sequencer's position against the existing score's variable tempo map every 120 ms. The display distinguishes the opening, story sections, climax, theme return and ending. It shows a connection description only when the two consecutive trees share a direct link. This matters when traversing back out of a branch.

**Keep the final rest.** [SpessaSynth's sequencer documentation](https://spessasus.github.io/spessasynth_core/interfaces/SequencerEvent/) distinguishes the end of a song from automatic playlist advances. Dodona loads one performance at a time. Once the sequencer reports completion, the player waits on the audio clock for the remaining written rest or 650 ms of release, whichever is longer. That release is a design choice. The previous player used the estimated duration plus 1.5 seconds for every change. The new handoff can still start late in a throttled tab or on a slow network. It does not promise sample-accurate joins.

**Prepare one story ahead.** Only the first entry needs to be ready to begin. The following entry's instrument banks preload through the existing shared loader and its score is prepared during browser idle time where supported. The fallback is a deferred main-thread task. This limits how much work happens before playback starts, though preparing a complex tree can still take a visible frame.

## Verification

Run `node tests/woods-listening.cjs` for the metadata audit and both playback modes. It substitutes layout and score adapters to inspect the inputs, and checks that the original collection is unchanged. Run `node tests/player.cjs` for cancellation races, playback position, preparation and final rests with a simulated sequencer. These are functional checks, not listening tests.
