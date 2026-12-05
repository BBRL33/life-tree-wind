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

The 3D view (the default for Story, Build and Music) shows the tree as a living tree. The limbs are the same ones as in the plan, drawn stout at the foot and fine at the tips. Around them grows a canopy that is not printed: boughs and twigs sprout from every limb and carry leaves, blossom and fruit. It is drawn with [Three.js](https://threejs.org/).

- **Canopy:** each moment grows in its own way. Growth, success, friendship and hope are leafy, with blossom or fruit where the moment has them; hope is pale new growth; sadness weeps; conflict keeps a few rust leaves; failure is nearly bare. Its leaves, bark, crown, blossom and fruit follow the kind of tree. The canopy thins in Build, so limbs and buds stay easy to reach. Make shows what is printed instead: the pipes at their true thickness with the clip-on leaf sprays. The coloured clip rings at the joints show in Build and Make.

- **Growth:** a tree grown from a story rises from its roots. A block you add grows out of its bud.
- **Wind:** limbs bend further toward their tips, leaves flutter, fruit swings, the meadow leans downwind and gusts roll across it. The wind is the same one the sound preview uses: the sliders, or a connected Arduino.
- **Music:** while the story plays, the block being played glows gold on the tree, its leaves stir with the loudness of the music, and its notes light up in the score. A Voice leaf glows when the wind reaches it.
- **Controls:** drag to look around, scroll to zoom, click a block to select it, click a bud to grow from it.

The motion is slowed and exaggerated so it reads clearly. It is a visualisation, not a structural or aerodynamic simulation. With reduced motion turned on, sway is smaller and drifting streaks and seeds are hidden. If WebGL is unavailable the app stays in the plan view.

## Examples

The Story tab has three examples: *Come up laughing* (a rower's year, a willow, D major), *Two kitchens* (a move from Chengdu to Ohio, a ginkgo, F major) and *院子里的柿子树* (in Chinese, a persimmon, G major). Clicking one loads its story, shows how the story was read into moments, grows its tree and sets its music, with no AI key needed. Press **Play story** to hear it. The first visit opens on the first example; after that the app opens on your saved tree. The examples live in `dist/examples.js`.

**New tree** (in the ⋯ menu) asks which kind of tree to plant, then starts with a sapling on the lawn with one bud, so there is always something to grow from.

## Kinds of tree

A life grows as one of nine kinds of tree. The kind sets the leaves, bark, shape of the crown, blossom and fruit in the 3D view, and the leaves that are printed. It does not change the story, the music or the pipes.

| Tree | Stands for |
|---|---|
| Apple | Learning and care: everyday effort that slowly bears fruit. |
| Oak | Endurance and deep roots: a long, steady life that others lean on. |
| Willow | Grief carried with grace: bending without breaking, close to water. |
| Cherry | Youth, love and moments that pass quickly: a life told in its blossoming. |
| Maple | Change: moving between places, seasons and selves. |
| Ginkgo | Memory and survival: elders, and what lasts across generations. |
| Persimmon | Home and family tables: a sweet harvest after patience. |
| Pine | Perseverance: staying green through hard seasons, often alone. |
| Birch | Fresh starts: light, quick growth on cleared ground. |

How the kind is chosen:
- **From a story:** an AI reader chooses the tree for the whole story and says why in one sentence. The offline reader chooses a tree the story names; otherwise it goes by the shape of the story (much loss: willow; a move: maple; home and food: persimmon; setbacks then success: pine; friendship and hope: cherry). Before you press Grow my tree you can choose another.
- **From scratch:** New tree asks which kind to plant.
- **Any time:** the **Tree** button at the top of the blocks opens the same chooser and changes the kind of the current tree.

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
- the **kind of tree** for the whole story, and why (see Kinds of tree);
- a title and a musical plan for the whole story: key (major or minor), tempo and a one-bar theme.

**Grow my tree** starts a new tree from the story by default. Untick it to add the story to the current tree.

AI readers run through the local server, which keeps the keys in `.env` (or reads them from your shell environment). Your story text is sent to the AI service you pick, and the panel says which one before you press Read. Stories longer than 36,000 characters are read up to that point, and a reader returns at most 30 events. Review each type before growing the tree.
- A Friendship sentence adds the friend's voice on the fork's second outlet.
- Pause and Voice-leaf sentences grow as side branches, so the story keeps going.

Voice typing uses the browser's speech service; in Chrome, audio is sent to Google.

## Music

The tree is the score. Roots to tips is time:
- Each block is one two-bar phrase in 4/4.
- Each fork adds a voice. The lowest voice still sounding leads its moment; the others move under it in half notes.
- An introduction opens the piece and a closing cadence ends it, where every Voice leaf sounds its own pitch in the last chord.

**The phrase.** One **theme** runs through the piece. In the first bar of its phrase a block develops the theme by its meaning; in the second bar it answers. One block in four uses a stock motif instead of the theme, for variety.

| Moment | First bar: the theme is… | Second bar: the answer… | Harmony |
|---|---|---|---|
| Growth | stated | steps up and settles | moves away from home |
| Success | raised | leaps to a high chord tone | a full cadence |
| Failure | inverted | sinks | a deceptive cadence |
| Conflict | broken up | breaks off | borrowed dominants |
| Sadness | slowed down | sighs | minor chords, a borrowed iv |
| Friendship | sung a third higher | echoes it | warm, plagal |
| Hope | played backwards, rising | climbs and stays open | stops on the dominant |
| Turning point | restated | lifts and holds | a turn toward a new chord |
| Pause | silence | held silence | none |
| Voice leaf | one sustained note | holds it | chords that contain that note |

Flowers add a grace note, fruit an octave, and intensity sets the dynamics.

**The harmony.** Each moment's two bars take a short chord pattern of its kind (the last column above). The pattern is chosen so that it follows on from the one before: dominants resolve, pre-dominants lead to a dominant, and the piece does not stand still. Notes on strong beats are chord tones, and a note held for a beat or more is never a semitone from one. A printed leaf can only sing its own pitch, so the chords under a leaf are chosen to contain it.

**The ensemble.** Under the tree's voices four parts play throughout:
- **Strings** hold the harmony in three parts, moving as little as possible from chord to chord.
- **Harp** keeps it moving in arpeggios (a guitar in friendship, rolled chords in success, silence in conflict).
- **Bass** carries the roots, plucked in lighter moments and bowed in heavier ones.
- **Colour:** when only one voice of the tree is sounding, a second instrument answers it: clarinet guide tones in growth, a horn call in success, a low cello in sadness, celesta in hope, a viola a sixth below in friendship.

In **Ensemble · by meaning** each phrase is played by the instrument of its meaning; cello and horn sound an octave below where they are written. Choosing a single instrument gives every voice of the tree that instrument over the same ensemble.
- Growth: flute
- Success: trumpet
- Failure: cello
- Conflict: pizzicato strings
- Sadness: English horn
- Friendship: clarinet
- Hope: violin
- Turning point: horn
- Voice leaf: pan flute

**Playing.** The arrangement is written out as MIDI and played by [SpessaSynth](https://github.com/spessasus/spessasynth_lib) (Apache-2.0) with instruments from the MuseScore_General sound bank (MIT), cut down to the ones used. Both are served from `dist/vendor/`, so playing needs no internet connection. The sounds (about 7 MB; the piano is a separate 15 MB, fetched only when you choose it) load the first time you press Play. Dynamics follow each moment's intensity, phrases swell and relax, the timing is slightly uneven as a player's would be, and the close slows down. If the browser cannot run the sampled instruments, abcjs's own synth plays the same notes with sounds from the internet.

**The sheet.** The score sheet shows the tree's voices with the life events and chord symbols above them. **Full score** adds the ensemble parts. Print it, or download it as ABC notation or as a MIDI file to open in MuseScore, GarageBand or any music program. Sheet music is drawn by [abcjs](https://www.abcjs.net/) (MIT), served from `dist/vendor/`.

Select any block to rewrite the notes of its first bar: pitch, sharp or flat, length, rest, split and merge. You can also generate a variation, or hear the block's two bars with the ensemble. Choose the key, tempo and instrument; play with the tree lighting up as it plays.

This is a rule-based arranger, not a composer. It writes a short, coherent chamber piece from the shape of the story; it does not write what a trained composer would.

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
- A complete numbered print kit: component STLs, clips, leaf clips and leaf sprays, root base, assembly SVG, connection instructions, parts/mesh metadata, and editable design JSON.

Parts **clip together like LEGO**, with no glue:
- Joints come in standard sizes (S to 3XL), so one bag of C-clips fits the whole tree.
- Each joint has a pair of flanges, and a printed C-clip snaps over both.
- Every open outlet gets a **bud cap** and a clip. The pipe stays airtight, and you can unclip the cap later to grow a new branch.
- The fit test includes a clip, a leaf clip and one leaf spray.

**Printed leaves.** The living canopy of the 3D view cannot be printed: its twigs are under a millimetre thick and hang in mid-air, and nothing may be cut into the airtight pipes. The kit carries the leaves as clip-on parts instead:
- A **leaf clip** is a C-clip with a slotted boss on each flank. It takes the place of the plain clip at every joint that carries leaves. The slots run straight through, so it prints flat with no supports. The back of the ring is left plain, because that is where a clip flexes to snap on.
- A **leaf spray** is a flat branch of twigs and leaves, 1.6 mm thick and up to about 12 cm across, printed lying down. Its tab pushes into a slot, so the spray stands out from the limb and rises along it. Each leaf clip takes two.
- The leaves have the outline of the tree's own kind (an oak's lobes, a ginkgo's fan, pine needles). Each moment has its own spray: full for growth and success, weeping for sadness (and for every willow), sparse for failure and conflict, small for hope and for a Voice leaf, with blossom or fruit where the moment has them. Pause ends carry none.
- Sprays keep clear of the limb and of the clip they stand on. Keep them away from the window of a Voice leaf when you assemble the tree.
- Make lists how many of each to print and shows each spray's shape. Turn **Clip-on leaf sprays** off to export plain clips only.

In Make, the 3D view shows what the printer makes: the pipes at their true thickness (the living view draws the trunk stouter at the foot) with the printed sprays at the joints, in place of the living canopy.

**Print size.** A story of ten moments prints about 1.1 m tall and takes about 1 kg of filament, most of it in the thick lower trunk. *Print size* in Make exports the same kit smaller:

| Size | The ten-moment example | Use |
|---|---|---|
| Full size | about 1.1 m, roughly 1.1 kg | The size the sound is worked out for |
| Half size · 50% | about 55 cm, roughly 220 g | Display model |
| Miniature · 40% | about 44 cm, roughly 130 g | Desk model |

- Every part keeps its shape, its file name and its place in the assembly, so the parts list and the assembly guide are the same at every size.
- The gap in each socket and leaf slot is **not** scaled. It is widened in the full-size shape before scaling, so it prints at the socket clearance setting whatever the size. Scaling the full-size files in a slicer instead would shrink that gap and the joints would bind.
- Make shows the height and a filament estimate for the chosen size (PLA, three walls, 15% infill; good to about a fifth), and the part sizes and bed checks in real millimetres. Bore and wall stay written as full-size values.
- Below full size the pipes are too narrow to be expected to sound: a 14 mm bore prints at 5.6 mm in a miniature. 40% is the floor: pipe walls come out about 1 mm, clip lips and leaf sprays about 0.6 mm. Use a 0.4 mm nozzle or finer.
- No size has been physically printed. The fit test follows the chosen size; print it first.

**Assembly guide.** *Assembly guide · 3D* in Make shows how the printed tree goes together, and how it comes apart:
- It opens on an **exploded view**: every part of the kit pulled apart along its joints, bent parts as their two halves with the cut face and air channel showing.
- **Play** assembles the tree from the base up, one part per step. Each step runs in the order you do it by hand: glue the two halves, push the socket over the outlet below, snap the clip, push in the two sprays. Bud caps go on last.
- The camera goes to the part being worked on and the part it joins. The step is written out beside it with the kit's file names (`03-failure-a`, `leaf-clip-3XL`, `spray-narrow-sparse`).
- **Take apart** runs the steps backward with their own wording (pull the sprays, unsnap the clip, pull the part off). Glued halves stay glued.
- Step with the arrows, drag the slider to any moment, or switch the exploded view on at any step. The wind is stilled while the guide is open.
- The same steps are printed in the kit's `ASSEMBLY-AND-PRINT.txt`. A parent always goes on before its children, whatever order the blocks were made in.

One number, the position along the steps, poses every part, so playing, stepping and scrubbing can never disagree. That way of building a model you can take apart follows [teardown](https://github.com/elvarofficial/teardown) (MIT); no code from it is included.

The slot follows the socket clearance setting. Like the rest of the kit, the leaf clip and the spray fit have not been physically tested: print the fit test first. A drop of glue fixes a loose spray.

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

To show it to someone else with the AI readers working, share the running app through a tunnel:

```sh
ngrok http 8000
```

The link works while this computer and `npm start` are running. Keys stay on this computer, but anyone with the link can use the AI readers, so the server allows 20 AI readings an hour in total (`READS_PER_HOUR` in `.env`). A static host such as GitHub Pages can serve `dist/` for the examples and the offline reader only.

Without AI (offline reader only), with Python 3:

```sh
python3 -m http.server 8000 --directory dist
```

Open http://localhost:8000. Browsers start audio only after a click, so press **Play story** or **Wind**. HTTP localhost or HTTPS is recommended for worker and file-download support.

## Source

- `dist/music.js`: tree → piece: theme development, phrase answers, harmony, the ensemble arrangement, ABC notation, MIDI file, leaf notes.
- `dist/player.js`: the sampled ensemble (ES module): loads SpessaSynth and the sound bank on first Play.
- `dist/diary.js`: offline sentence → block reader.
- `dist/examples.js`: the example stories with their readings and musical plans.
- `dist/arduino.js`: flap timing, Nano ESP32 sketch, wiring diagram and parts list.
- `server.mjs`: local server for the AI readers (keys from `.env`).
- `dist/model.js`: graph validation, life-event paths, connection layout, dimensions, pitch estimates, the kinds of tree with their leaf outlines, the layout of the printed leaf sprays, and the assembly steps.
- `dist/app.js`: editor, story reading and upload, score playback, local persistence, wind and audio, Arduino link, export interactions and the assembly guide's controls.
- `dist/mesh.js`: implicit solids (pipes, clips, leaf clips, leaf sprays), marching tetrahedra, mesh checks, binary STL and uncompressed ZIP writer.
- `dist/export-worker.js`: component-kit generation and assembly notes.
- `dist/scene3d.js`: Three.js stage (ES module): limbs with a shared wind-bend shader, the procedural canopy (boughs, twigs, instanced leaves, blossom and fruit), meadow, air, growth, playback glow, camera and picking, and the assembly guide's parts and poses.
- `dist/index.html`, `dist/style.css`: the interface: design tokens, the glass control layer, the score sheet and the phone layout.
- `dist/vendor/`: Three.js (MIT), abcjs (MIT), SpessaSynth (Apache-2.0), the cut-down MuseScore_General sound bank (MIT), Lucide icons (ISC) and the Fraunces and DM Sans typefaces (OFL), each with its licence.
- `tools/trim-soundbank.mjs`: rebuilds the cut-down sound bank from MuseScore_General.sf3.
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
- [teardown: 3D simulators you can take apart](https://github.com/elvarofficial/teardown)
- [Prusa: First print with a slicer](https://help.prusa3d.com/article/first-print-with-prusaslicer-3-0-0_1079761)
- [Prusa: Modeling with 3D printing in mind](https://help.prusa3d.com/article/modeling-with-3d-printing-in-mind_164135)
