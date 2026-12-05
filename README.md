# Life Tree — Story, Build, Music, Make

Tell your life story and watch it grow into a tree, hear it as music, read it as sheet music, and 3D-print it as a wind instrument whose voices play your final chord.

## Interface

The tree and its meadow fill the whole window, and the controls float above them on frosted glass. The stage keeps the tree centred in the space the panels leave free.

- **Top:** the tree's name (click to rename), the Story · Build · Music · Make switch, the 3D / Plan switch, Fit, Undo, Save, and a menu for design files, New tree and the example.
- **Left:** the block palette. Each block's icon is its real shape. The line above the list says where the next block will grow. In Make it lists the parts.
- **Right:** the panel for the current step: your story, the selected block and its notes, the music and Arduino, or printing.
- **Bottom:** **Play story** plays the music, **Score** opens the sheet music, and **Wind** lets you hear the printed pipes in the wind, with the live wind speed and Still · Breeze · Gusts.

On a phone or narrow window the stage sits on top and the panels follow below it.

### 3D view

The 3D view (the default for Story, Build and Music) shows the same tree as the plan: the same limbs and girth, bark, foliage, blossom, fruit, knots, pruning cuts and Voice leaves. It is drawn with [Three.js](https://threejs.org/).

- **Growth:** a tree grown from a story rises from its roots. A block you add grows out of its bud.
- **Wind:** limbs bend further toward their tips, leaves flutter, fruit swings, the meadow leans downwind and gusts roll across it. The wind is the same one the sound preview uses: the sliders, or a connected Arduino.
- **Music:** while the story plays, the block being played glows gold on the tree and its notes light up in the score. A Voice leaf glows when the wind reaches it.
- **Controls:** drag to look around, scroll to zoom, click a block to select it, click a bud to grow from it.

The motion is slowed and exaggerated so it reads clearly. It is a visualisation, not a structural or aerodynamic simulation. With reduced motion turned on, sway is smaller and drifting streaks and seeds are hidden. If WebGL is unavailable the app stays in the plan view.

## Examples

The Story tab has three examples: *Come up laughing* (a rower's year, D major), *Two kitchens* (a move from Chengdu to Ohio, F major) and *院子里的柿子树* (in Chinese, G major). Clicking one loads its story, shows how the story was read into moments, grows its tree and sets its music, with no AI key needed. Press **Play story** to hear it. The first visit opens on the first example; after that the app opens on your saved tree. The examples live in `dist/examples.js`.

**New tree** (in the ⋯ menu) starts with a twig on the lawn with one bud, so there is always something to grow from.

## Story

Type your story, speak it, or upload it as a `.txt`, `.md` or Word `.docx` file (you can also drop a file on the text box; a `.docx` is unpacked in the browser). A reader splits it into life events and picks each event's block. You choose the reader:
- **Claude:** `claude-opus-5-5`.
- **ChatGPT:** `gpt-5.5`.
- **DeepSeek:** `deepseek-flash`.
- **Offline keywords:** a small reader that runs in the browser, in English and Chinese.

An AI reader reads for feeling, not facts: it splits compound sentences and keeps the pressure, setbacks, people and pride behind them. It also names:
- each event's **thread of life** (rowing, family, a friend), which grows its own branch from a **Turning point** and its own voice in the music;
- an **intensity** (thicker limb, louder playing);
- whether the moment grows **leaves**, **flowers** or **fruit**;
- a title and a musical plan for the whole story: key (major or minor), tempo and a one-measure theme.

**Grow my tree** starts a new tree from the story by default. Untick it to add the story to the current tree.

AI readers run through the local server, which keeps the keys in `.env` (or reads them from your shell environment). Your story text is sent to the AI service you pick, and the panel says which one before you press Read. Stories longer than 36,000 characters are read up to that point, and a reader returns at most 30 events. Review each type before growing the tree.
- A Friendship sentence adds the friend's voice on the fork's second outlet.
- Pause and Voice-leaf sentences grow as side branches, so the story keeps going.

Voice typing uses the browser's speech service; in Chrome, audio is sent to Google.

## Music

The tree is the score. Roots to tips is time:
- Each block is one 4/4 measure.
- Each fork adds a voice.
- Every measure carries a chord, so the voices harmonise.

One **theme** runs through the piece, and each block develops it by meaning. These are the defaults; one block in four uses a stock motif instead, for variety:
- **Growth** states it.
- **Success** raises it.
- **Failure** inverts it.
- **Conflict** fragments and syncopates it.
- **Sadness** slows it down.
- **Friendship** sings it a third higher.
- **Hope** plays it backwards, rising.
- **Turning point** starts a new voice with it.

Flowers add a grace note, fruit an octave, and intensity sets the dynamics.

**Ensemble · by meaning** plays each block on its own instrument, with harp chords underneath:
- Growth: flute
- Success: trumpet
- Failure: cello
- Conflict: pizzicato strings
- Sadness: English horn
- Friendship: guitar
- Hope: clarinet
- Turning point: horn
- Voice leaf: pan flute

The stock motifs, used when the theme isn't:
- **Growth** climbs.
- **Success** leaps to a bright chord.
- **Failure** falls.
- **Conflict** clashes.
- **Sadness** turns minor.
- **Friendship** splits.
- **Hope** rises.
- **Pause** is a held silence.
- **Voice leaf** sustains.

Select any block to rewrite its notes: pitch, sharp or flat, length, rest, split and merge. You can also generate a variation. Choose the key, tempo and instrument; play with the tree lighting up as it plays; print the score; or download ABC notation. Sheet music is drawn by [abcjs](https://www.abcjs.net/) (MIT), served from `dist/vendor/`. Its sampled instrument sounds are downloaded when you press Play, so playing needs an internet connection; the score, the tree and printing do not.

Printed leaves are voiced as a chord. Each leaf takes a different home-chord note when a printable twig can reach one. The app names the printed chord (borrowed from Tube Chord Lab) and can sound or strum it. The air temperature where the tree will stand sets the speed of sound used for tuning.

## Arduino

The **Arduino kit** (Music tab) generates three files for an Arduino Nano ESP32:
- a sketch
- a wiring diagram
- a parts list

The board sends wind speed and direction (cup anemometer plus vane) to the app over USB. **Connect board** uses Web Serial, so it needs Chrome or Edge.

What live wind does:
- It drives the wind preview.
- It can start the music.
- One servo flap per Voice leaf uncovers that leaf's window whenever the score plays its note, so the printed tree plays the moments it can.

Without the app, the board plays the score on its own when the wind is strong enough. The sketch compiles for the Nano ESP32 (`node tests/arduino.cjs`, with `arduino-cli`). Wiring, flap travel and sound have not been bench-tested, and the flap mounts are not yet in the STL kit.

Each printed Voice leaf's twig is lengthened so its root-to-leaf pipe resonates at its sustained note, an octave or more lower. If no octave fits a printable twig, it takes the nearest home-chord note, and the score shows exactly what the pipe plays.

Live app: https://life-tree-wind-study.fairy-dune-5899.chatgpt.site

## Build

Select an open **+**, then choose Growth, Success, Failure, Conflict, Sadness, Friendship, Hope, Pause / block, or Voice leaf. Friendship creates two outlets. Pause and Voice leaf finish a path. Every block can be renamed, annotated, resized, or mirrored. Remove a branch and use Undo to restore it. Start a new tree or try the example.

Blocks behave like a real tree:
- **Growth** is a straight leader.
- **Success** is a vigorous upward limb in full leaf.
- **Failure** is a snapped limb, with a regrowth shoot rising from below the break.
- **Conflict** is gnarled and knotted.
- **Sadness** weeps, drooping with yellowing leaves.
- **Friendship** is a diverging fork.
- **Hope** is a shoot turning back toward the light.
- **Pause** is a pruning cut with growth rings.
- **Voice leaf** is a leafy twig.

Limbs bend back toward vertical as they grow (gravitropism), except Sadness and Pause. Each limb is as thick as the number of tips it carries, the "pipe model" of tree growth, so the trunk is thickest and the twigs are thinnest. Foliage, knots, scars and rings appear on screen only.

The tree is a rooted graph, limited to 48 blocks. Every inlet has one parent and every outlet accepts one component. The app validates loaded designs against duplicate IDs, missing or occupied ports, disconnected roots, and cycles. Block sizes change geometry while connector dimensions remain shared. Every block type has three shapes (↻ Try another shape).

## Listen

Attach Voice leaves to hear terminal paths. Wind speed, direction, and gust variation change their response. Estimated pitches use independent quarter-wave root-to-leaf paths at 20°C, with a small mouth correction. Audition octave shifts are explicitly preview-only and do not resize printed parts.

With **Wind** on you also hear the wind itself: a rushing body that opens as the wind rises, leaves rustling in proportion to the foliage, and a low Aeolian moan at the vortex-shedding frequency of the thinnest limb (f ≈ 0.2 · U / d).

A **wind valve** cuts the airflow on and off so pipes speak as notes, not one held drone: a fast onset with a short breathy "chiff", a held tone, a soft release, then a rest. *Notes in turn* staggers the voices so they take turns. *Notes together* pulses them all at once. *Continuous* keeps the old steady drone. The valve is saved with the design.

This is an **uncalibrated sound sketch**. Printed channels form a coupled acoustic network, so real resonances can differ substantially. Onset thresholds, directional capture and harmonic balance are illustrative. Emotion names do not prescribe musical moods. A leaf's experimental wall window needs physical fan testing before it can be treated as a working wind instrument.

## Make

The Make workspace exports:

- A two-piece socket fit-test ZIP.
- A selected component as binary STL.
- A complete numbered print kit: component STLs, root base, assembly SVG, connection instructions, parts/mesh metadata, and editable design JSON.

Parts **clip together like LEGO**, with no glue:
- Joints come in standard sizes (S to 3XL), so one bag of C-clips fits the whole tree.
- Each joint has a pair of flanges, and a printed C-clip snaps over both.
- Every open outlet gets a **bud cap** and a clip. The pipe stays airtight, and you can unclip the cap later to grow a new branch.
- The fit test includes a clip.

Files are generated locally in a Web Worker. The UI shows a Download link when generation finishes. If the design changes while exporting, the old export is discarded. Bore, wall thickness, radial socket clearance, and printer build volume are configurable. The interface flags oversized parts and sampled possible planar overlaps.

Every part is exported ready to print with **supports off**. Support material inside a closed tube can't be removed, and leftovers narrow the bore, shift the pitch, and can silence a voice. So:

- **Growth and Pause** export upright, standing on their socket.
- **Every bent part** exports as two halves, `-a` and `-b`, split along the bore centre. Print both cut-face down, then glue them into one airtight tube. A Voice leaf's window is on `-b`; print it with fine layers and keep the window edges sharp.

`ASSEMBLY-AND-PRINT.txt` has the full print plan, including gluing, sealing and how many walls to use. `parts.json` records each piece's orientation and each leaf's estimated pitch.

Printed parts follow the same taper: only the outer wall thickens. The 14 mm bore and the shared socket never change. Each outlet's last 12 mm steps back to the standard tube so it still fits the next part, and each inlet collar grows to match its limb, like a real branch collar. A part's shape depends on its place in the tree (thickness and gravitropic bend), so re-export after editing upstream blocks.

The component geometry uses implicit solids for hollow swept paths and socket collars; friendship junctions have joined air channels. Pause ends are capped. Voice leaves have a capped tip and an experimental wall window. All STL coordinates are millimetres and parts should be imported at 100% scale. The same centerline model drives the editor, printed geometry, and path-length sound estimates.

**Print prototypes, not validated instruments or engineered structures.** Closed edge topology, nondegenerate faces and positive volume are checked before export. This does not certify fit, strength, base stability, printability, or acoustic performance. The STL meshing step is approximately 1.2 mm. Print the socket coupon first and inspect all parts in a slicer.

No direct printer connection or G-code generation is implemented. Open the STLs in your printer's slicer, choose the actual printer/material/orientation/supports, review toolpaths, then use its normal software to send the print. Direct integration requires a known printer model and supported API.

## Save and privacy

Save stores the design only in the current browser. Download a JSON design for a portable backup; Open loads that JSON again. Labels and memories are not sent to a backend. The earlier wind-study storage key is not overwritten. Fonts, icons and libraries are served from this folder; the only outside requests are a story you send to an AI reader, instrument samples when you press Play, and voice typing.

## Run locally

With the AI readers (Node 22+):

```sh
npm install
cp .env.example .env   # add any of ANTHROPIC_API_KEY, OPENAI_API_KEY, DEEPSEEK_API_KEY
npm start              # http://localhost:8000, listens on this computer only
```

Without AI (offline reader only), with Python 3:

```sh
python3 -m http.server 8000 --directory dist
```

Open http://localhost:8000. Browsers start audio only after a click, so press **Play story** or **Wind**. HTTP localhost or HTTPS is recommended for worker and file-download support.

## Source

- `dist/music.js`: tree → score, chords, motifs, ABC notation, leaf notes.
- `dist/diary.js`: offline sentence → block reader.
- `dist/examples.js`: the example stories with their readings and musical plans.
- `dist/arduino.js`: flap timing, Nano ESP32 sketch, wiring diagram and parts list.
- `server.mjs`: local server for the AI readers (keys from `.env`).
- `dist/model.js`: graph validation, life-event paths, connection layout, dimensions, pitch estimates.
- `dist/app.js`: editor, story reading and upload, score playback, local persistence, wind and audio, Arduino link and export interactions.
- `dist/mesh.js`: implicit solids, marching tetrahedra, mesh checks, binary STL and uncompressed ZIP writer.
- `dist/export-worker.js`: component-kit generation and assembly notes.
- `dist/scene3d.js`: Three.js stage (ES module): limbs with a shared wind-bend shader, foliage, meadow, air, growth, playback glow, camera and picking.
- `dist/index.html`, `dist/style.css`: the interface: design tokens, the glass control layer, the score sheet and the phone layout.
- `dist/vendor/`: Three.js (MIT), abcjs (MIT), Lucide icons (ISC) and the Fraunces and DM Sans typefaces (OFL), each with its licence.
- `tests/model-and-mesh.cjs`: graph, geometry, pitch-scaling and archive checks.

Local scripts and the stylesheet are requested with a shared `?v=` number (in `dist/index.html`, the worker start in `dist/app.js`, and `dist/export-worker.js`). Raise it when you change those files, so a browser never mixes a cached old script with new ones; `tests/shell.cjs` checks that the numbers match and that every element the scripts look up exists.

Run meaningful model/geometry checks with Node:

```sh
npm test
```

Tests cover all nine block shapes, split halves and upright print pieces, the note valve envelope, mirrored and extreme-size examples, root base, connector geometry output, coordinate finiteness, closed edge topology, positive volume, binary STL layout, design validation, and pitch scaling. Browser checks exercise editor operations, branching, audio controls, saving/reloading, and component-file generation. No physical print or acoustic calibration has been performed.

## References

- [UNSW: Open versus closed pipes](https://www.phys.unsw.edu.au/jw/flutes.v.clarinets.html)
- [UNSW: Flute acoustics](https://www.phys.unsw.edu.au/jw/fluteacoustics.html)
- [Ali Miharbi: Wind Organ](https://www.delfinafoundation.com/whats-on/an-installation-for-horniman-gardens-by-ali-miharbi/)
- [Prusa: First print with a slicer](https://help.prusa3d.com/article/first-print-with-prusaslicer-3-0-0_1079761)
- [Prusa: Modeling with 3D printing in mind](https://help.prusa3d.com/article/modeling-with-3d-printing-in-mind_164135)
