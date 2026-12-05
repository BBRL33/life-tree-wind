# Life Tree — Build, Listen, Make

Build a tree from life-event blocks, watch it move in the wind in 3D, hear an illustrative wind-driven soundscape and the melodies the wind composes from it, connect a real wind sensor through an Arduino, and export modular shape prototypes for 3D printing.

Live app: https://life-tree-wind-study.fairy-dune-5899.chatgpt.site

## Interface

The tree and its meadow fill the whole window. Controls float above them on frosted glass, and the stage keeps the tree centred in the space the panels leave free:

- **Top:** the tree's name (click to rename), the Build · Listen · Make switch, the 3D / Plan switch, Fit, Undo, Save and a menu for design files, New tree and the example.
- **Left:** the block palette. Each block's icon is its real shape, drawn from the same centreline as the printed part. The line above the list says which bud the next block grows from. In Make it lists the parts.
- **Right:** details for the current mode: the selected block, the wind and sound, or printing.
- **Bottom:** the wind. **Hear the wind** starts and stops the sound, with the live wind speed and direction, Still · Breeze · Gusts, and each leaf's pitch.

On a phone or narrow window the stage sits on top and the palette and details follow below it.

Open-source pieces, all served from `dist/vendor/` so the app works offline: [Three.js](https://threejs.org/) (MIT) for the scene, [Tone.js](https://tonejs.github.io/) (MIT) for sound, [Lucide](https://lucide.dev/) (ISC) for interface icons, and the [Fraunces](https://github.com/undercasetype/Fraunces) and [DM Sans](https://github.com/googlefonts/dm-fonts) typefaces (OFL) from [Fontsource](https://fontsource.org/). The glass panels use the browser's `backdrop-filter`; where that is missing they fall back to solid panels. Menus use the native popover.

## Build

Click a bud on the tree, then choose Growth, Success, Failure, Conflict, Sadness, Friendship, Hope, Voice leaf, Flower, Fruit, or Pause. After each block the app picks the next open bud for you. Friendship creates two outlets. Voice leaf, Flower, Fruit and Pause finish a path: a leaf that can sound, a tulip in bloom, a fruit hanging from its stalk, or a pruned stub. Every block can be renamed, annotated, resized, or mirrored. Remove a branch and use Undo to restore it. Start a new tree or try the example. A new block grows out of its bud, and a loaded tree grows up from its roots.

### Tree anatomy

The tree is shaped like a living one, and the same shapes are printed:

- **Trunk, branches, twigs:** wood is thickest where it carries the most tree. A point's outer radius follows the centreline length beyond it, after Leonardo's rule that a trunk's cross-section is shared out among its branches. The trunk is up to 2.4 times the bare pipe and twigs are the bare pipe. The radius is continuous across joints, and the air bore never changes.
- **Growing up:** every branch bends gently toward the light, so its end leans at most about 40° from vertical. The bend keeps each block's length, so estimated pitches do not change. Failure dips back and turns up again; Sadness droops and lifts at the tip; Friendship forks into a crotch. Fruit always hangs straight down.
- **Bark and colour:** each life event tints its wood and colours the ring at its joint, so the tree reads as wood while the events stay visible.

The tree is a rooted graph, limited to 48 blocks. Every inlet has one parent and every outlet accepts one component. The app validates loaded designs against duplicate IDs, missing or occupied ports, disconnected roots, and cycles. Block sizes change geometry while connector dimensions remain shared.

## 3D wind view

The app opens on the 3D view: the tree grows up from its roots and moves in the breeze. **Hear the wind** in the bottom bar turns the sound on (browsers start audio only after a click). Use **3D · Plan** at the top right to switch views; Build and Listen open in 3D, Make opens the plan, and each mode remembers the view you last chose. In 3D, the tree stands on a stone plinth in a meadow, rendered with [Three.js](https://threejs.org/) (MIT, bundled in `dist/vendor/three/`):

- **Tree:** the same centrelines and tapering wood as the printed parts, in bark, with a socket collar and the event's colour ring at every joint, buds on open ends, and the root flare on its base.
- **Wind:** the tree bends further along each path, the meadow leans downwind, gust bands roll across it, and streaklines and seeds drift with the wind direction. Speed and gusts come from the sliders or a live Arduino sensor, the same values the audio uses.
- **Ends:** leaves flutter, tulips nod and fruit swings on its stalk. A Voice leaf glows while the wind reaches it, and a ring spreads from it each time its melody plays a note.
- **Controls:** drag to orbit, scroll to zoom, hover for a block's name and click to select it. Click a bud to grow from it, then choose a block. **Fit** reframes the tree.

The motion is slowed and exaggerated so it reads clearly. It is a visualisation, not a structural or aerodynamic simulation. With reduced motion turned on, sway is smaller and the streaks and seeds are hidden. If the browser has WebGL turned off, the 3D button is disabled and the plan view still works.

## Listen

Attach Voice leaves to hear terminal paths. Wind speed, direction, and gust variation change their response. Estimated pitches use independent quarter-wave root-to-leaf paths at 20°C, with a small mouth correction. Audition octave shifts are explicitly preview-only and do not resize printed parts.

### Hear the wind

With sound on, the wind itself plays, built with Tone.js and driven by the same gusting wind as the tree:

- **Body:** pink noise whose filter opens as the wind rises and swells with each gust.
- **Rustle:** high, fluttering noise that grows with the number of leaves, flowers and fruit on the tree.
- **Moan:** air streaming past a thin cylinder sheds vortices at about f = 0.2 · U / d (an Aeolian tone). The app uses the thinnest wood on your tree for d, so the moan rises with wind speed and changes as the tree changes. It is quiet in a breeze and clear in strong gusts.

The wind pans slowly with its direction. Turn it off with the *Wind* switch in Listen. The wind sound is a sketch of these effects, not a recording or an acoustic simulation of the printed tree.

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

The component geometry uses implicit solids for hollow swept paths and socket collars; friendship junctions have joined air channels. Walls thicken toward the trunk around the constant bore. Each part's inlet socket is sized to the end of the part below it, so parts fit only in their numbered places, and wood is cut square at each outlet so it seats fully. The fit-test pieces use the bare-pipe size; clearance is the same at every joint, but larger joints have not been fit-tested. Pause ends are capped. Voice leaves have a capped tip and an experimental wall window. Flower and Fruit close their air channel a short way in and continue as a solid stalk to a thin-walled tulip cup or a solid fruit; both may need supports. The root base has a disc, a peg, a skirt that flares around the root socket and five half-buried roots. Thick parts make large files: the example's full kit is about 130 MB. All STL coordinates are millimetres and parts should be imported at 100% scale. The same centerline model drives the editor, printed geometry, and path-length sound estimates.

**Print prototypes, not validated instruments or engineered structures.** Closed edge topology, nondegenerate faces and positive volume are checked before export. This does not certify fit, strength, base stability, printability, or acoustic performance. The STL meshing step is approximately 1.2 mm. Hollow bends may need a different orientation or split-shell redesign to avoid inaccessible supports. Print the socket coupon first and inspect all parts in a slicer.

No direct printer connection or G-code generation is implemented. Open the STLs in your printer's slicer, choose the actual printer/material/orientation/supports, review toolpaths, then use its normal software to send the print. Direct integration requires a known printer model and supported API.

## Save and privacy

Save stores the design only in the current browser. Download a JSON design for a portable backup; Open loads that JSON again. Labels and memories are not sent to a backend. Tone.js and Three.js are served from this folder, and wind readings pass only between the Arduino and the browser. The earlier wind-study storage key is not overwritten. Fonts are served from this folder; nothing is requested from other sites.

## Run locally

No build step, package installation, backend, or API key is needed. With Python 3 installed:

```sh
python3 -m http.server 8000 --directory dist
```

Open http://localhost:8000 and click **Listen** to enable Web Audio. HTTP localhost or HTTPS is recommended for worker and file-download support.

## Source

- `dist/model.js`: graph validation, life-event paths, growth toward the light, connection layout, wood taper, flower, fruit and base dimensions, pitch estimates.
- `dist/app.js`: editor, local persistence, wind animation, audio, Tone.js sequencer, Web Serial sensor and export interactions.
- `dist/scene3d.js`: Three.js stage (ES module): tree tubes with a shared wind-bend shader, meadow, air, leaves, sound rings, camera and picking.
- `dist/style.css`: design tokens (colour, type, spacing, motion), the glass control layer and the phone layout.
- `dist/vendor/lucide/`, `dist/vendor/fonts/`: interface icons and typefaces, with their licences.
- `dist/vendor/three/`: Three.js r170 module build with OrbitControls and RoomEnvironment, unmodified; licence in `LICENSE.txt`.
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
