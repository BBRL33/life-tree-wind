# SpessaSynth

`spessasynth.min.js` is spessasynth_lib 4.4.12 (Apache-2.0, see LICENSE) bundled with esbuild so the browser can load it as one module;
it exports `WorkletSynthesizer`, `Sequencer`, `audioBufferToWav` and (from spessasynth_core) `BasicMIDI`, which the offline recording needs. `spessasynth_processor.min.js` is the audio worklet shipped with the package, unchanged.
Source: https://github.com/spessasus/spessasynth_lib
