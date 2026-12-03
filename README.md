# Life Tree — Build, Listen, Make

Build a tree from life-event blocks, hear an illustrative wind-driven soundscape and the melodies the wind composes from it, connect a real wind sensor through an Arduino, and export modular shape prototypes for 3D printing.

Live app: https://life-tree-wind-study.fairy-dune-5899.chatgpt.site

## Build

Select an open **+**, then choose Growth, Success, Failure, Conflict, Sadness, Friendship, Hope, Pause / block, or Voice leaf. Friendship creates two outlets. Pause and Voice leaf finish a path. Every block can be renamed, annotated, resized, or mirrored. Remove a branch and use Undo to restore it. Start a new tree or try the example.

The tree is a rooted graph, limited to 48 blocks. Every inlet has one parent and every outlet accepts one component. The app validates loaded designs against duplicate IDs, missing or occupied ports, disconnected roots, and cycles. Block sizes change geometry while connector dimensions remain shared.

## Listen

Attach Voice leaves to hear terminal paths. Wind speed, direction, and gust variation change their response. Estimated pitches use independent quarter-wave root-to-leaf paths at 20°C, with a small mouth correction. Audition octave shifts are explicitly preview-only and do not resize printed parts.

### Compose with the wind

The app composes a looping melody for each Voice leaf, using [Tone.js](https://tonejs.github.io/) (MIT), which is bundled in `dist/vendor/`. A phrase walks from the root to its leaf, one note per block:

- **Interval:** how far the block shifts sideways. A Success bend rises two scale steps, and mirroring the block makes it fall instead.
- **Rhythm:** the block's centerline length, from one to three eighth notes.
- **Ornament:** strongly winding blocks, such as Conflict and Hope, add a neighbour note.
- **Landing:** every phrase ends, held, on the scale note nearest its leaf's estimated pipe pitch.

The scale (pentatonic, major, natural minor, Dorian or whole tone) is rooted on the lowest leaf pitch and saved with the design. Phrases have different lengths, so they drift in and out of phase like wind chimes. Wind sets the tempo, from 56 to 140 bpm. A phrase plays only when the wind reaches its leaf, and gets louder with stronger local wind. As with the drone, the composer reads shapes, not block names.

### Real wind: Arduino

[arduino/](arduino/README.md) holds a sketch and wiring guide. The board reads a wind sensor (a potentiometer demo, an analog or pulse anemometer, or a microphone) and streams the speed to the app through Web Serial in desktop Chrome or Edge. Live wind then replaces the speed and gust sliders. The board also plays the composed melodies on a piezo buzzer, and when the app is closed it chimes the tree's notes by itself, paced by the wind.

This is an **uncalibrated sound sketch**. Printed channels form a coupled acoustic network, so real resonances can differ substantially. Onset thresholds, directional capture and harmonic balance are illustrative. Emotion names do not prescribe musical moods. A leaf's experimental wall window needs physical fan testing before it can be treated as a working wind instrument.

## Make

The Make workspace exports:

- A two-piece socket fit-test ZIP.
- A selected component as binary STL.
- A complete numbered print kit: component STLs, root base, assembly SVG, connection instructions, parts/mesh metadata, and editable design JSON.

Files are generated locally in a Web Worker. The UI shows a Download link when generation finishes. If the design changes while exporting, the old export is discarded. Bore, wall thickness, radial socket clearance, and printer build volume are configurable. The interface flags oversized parts and sampled possible planar overlaps.

The component geometry uses implicit solids for hollow swept paths and socket collars; friendship junctions have joined air channels. Pause ends are capped. Voice leaves have a capped tip and an experimental wall window. All STL coordinates are millimetres and parts should be imported at 100% scale. The same centerline model drives the editor, printed geometry, and path-length sound estimates.

**Print prototypes, not validated instruments or engineered structures.** Closed edge topology, nondegenerate faces and positive volume are checked before export. This does not certify fit, strength, base stability, printability, or acoustic performance. The STL meshing step is approximately 1.2 mm. Hollow bends may need a different orientation or split-shell redesign to avoid inaccessible supports. Print the socket coupon first and inspect all parts in a slicer.

No direct printer connection or G-code generation is implemented. Open the STLs in your printer's slicer, choose the actual printer/material/orientation/supports, review toolpaths, then use its normal software to send the print. Direct integration requires a known printer model and supported API.

## Save and privacy

Save stores the design only in the current browser. Download a JSON design for a portable backup; Open loads that JSON again. Labels and memories are not sent to a backend. Tone.js is served from this folder, and wind readings pass only between the Arduino and the browser. The earlier wind-study storage key is not overwritten. Optional Google Fonts are requested externally, with local font fallbacks.

## Run locally

No build step, package installation, backend, or API key is needed. With Python 3 installed:

```sh
python3 -m http.server 8000 --directory dist
```

Open http://localhost:8000 and click **Listen** to enable Web Audio. HTTP localhost or HTTPS is recommended for worker and file-download support.

## Source

- `dist/model.js`: graph validation, life-event paths, connection layout, dimensions, pitch estimates.
- `dist/app.js`: editor, local persistence, wind animation, audio, Tone.js sequencer, Web Serial sensor and export interactions.
- `dist/music.js`: tree-to-melody composer, scales, tempo, and the Arduino serial protocol.
- `dist/vendor/Tone.js`: Tone.js 15.1.22, unmodified apart from the removed source-map comment; licence in `dist/vendor/TONE-LICENSE.txt`.
- `arduino/life_tree_wind/`: wind-sensor and buzzer sketch; wiring and protocol in `arduino/README.md`.
- `dist/mesh.js`: implicit solids, marching tetrahedra, mesh checks, binary STL and uncompressed ZIP writer.
- `dist/export-worker.js`: component-kit generation and assembly notes.
- `dist/index.html`, `dist/style.css`: responsive interface.
- `tests/model-and-mesh.cjs`: graph, geometry, pitch-scaling and archive checks.
- `tests/music.cjs`: phrase structure, contour and mirroring, ornaments, looping, tempo, serial parsing and saved scale.

Run meaningful model/geometry checks with Node:

```sh
node tests/model-and-mesh.cjs
node tests/music.cjs
```

Compile the sketch with `arduino-cli compile --fqbn arduino:avr:uno arduino/life_tree_wind`.

Tests cover all nine block shapes, mirrored and extreme-size examples, root base, connector geometry output, coordinate finiteness, closed edge topology, positive volume, binary STL layout, design validation, and pitch scaling. Browser checks exercise editor operations, branching, audio controls, saving/reloading, and component-file generation. No physical print, acoustic calibration, or test with real Arduino hardware has been performed. The sketch compiles for Uno and Nano with all four sensor options.

## References

- [Tone.js](https://github.com/Tonejs/Tone.js)
- [Web Serial API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Serial_API)
- [Arduino tone()](https://docs.arduino.cc/language-reference/en/functions/advanced-io/tone/)
- [UNSW: Open versus closed pipes](https://www.phys.unsw.edu.au/jw/flutes.v.clarinets.html)
- [UNSW: Flute acoustics](https://www.phys.unsw.edu.au/jw/fluteacoustics.html)
- [Ali Miharbi: Wind Organ](https://www.delfinafoundation.com/whats-on/an-installation-for-horniman-gardens-by-ali-miharbi/)
- [Prusa: First print with a slicer](https://help.prusa3d.com/article/first-print-with-prusaslicer-3-0-0_1079761)
- [Prusa: Modeling with 3D printing in mind](https://help.prusa3d.com/article/modeling-with-3d-printing-in-mind_164135)
