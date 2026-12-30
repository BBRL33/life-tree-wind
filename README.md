# Dodona

Tell your life story and watch it grow into a tree, hear it as music, read it as sheet music, and 3D-print it as a wind instrument whose voices play your final chord.

**V6** adds a [parts library](https://dodona.ca/parts) for modular printing. [V5](https://github.com/BBRL33/life-tree-wind/tree/V5) preserves the previous print system and walkable Woods. [V4](https://github.com/BBRL33/life-tree-wind/tree/V4) preserves the last 2D Woods release. See the [changelog](CHANGELOG.md) for release details.

### Build from bins

Open **Parts library** on Home to browse and download individual STLs. There are 25 designs in each family. L marks a leaf cluster, B a branch tier, T a trunk section, S a rooted stump, V a bonsai vase and P a full-tree plinth. IDs are engraved on top. The vases have solid planting decks.

1. Open your tree and choose **Build → Full tree** or **Bonsai**, then **Modular kit**. The story and species suggest parts. A bonsai uses fewer, shorter pieces from the same stock.
2. Select a part on the 3D print or in **Assembly order**, then choose **Swap part**. Changing the number of tips updates the foliage count. Save the tree to keep your choices. Full and bonsai selections are independent.
3. Pick the three filament colors. Enter available quantities under **Pick list** for this visit. If you have everything, download just the guide. Open `Workbench.html` in the extracted ZIP to see each part and its orientation offline.
4. For missing parts, choose a printer or enter its X, Y and Z limits. Download the 3MF or STL ZIP. Each plate uses one color, marked by the hex value in the filename. Matching colors share plates. The layout reserves 5 mm around the bed and 4 mm between part bounds. Review your slicer's excluded zones, supports, brim and adhesion before printing. Reduce the usable bed dimensions if necessary.
5. Print the J01/J02 joint test at 100% before committing to the full set. The 12-sided post has a 4.55 mm corner radius and a 5.2 mm length. The socket has 0.26 mm extra radius and 0.65 mm extra depth. These prototype joints are untested on physical printers. Clear supports, dry-fit and test stability. Do not scale pieces individually. Older wind and story fittings use different interfaces.

The catalog is prebuilt in `dist/parts`. The offline CAD source in `tools/bin-parts.py` uses NumPy and manifold3d 4.0.0. Run `node tests/part-bank.cjs` to audit the meshes, example trees and packed plates. Keep issued IDs immutable for people with existing stock.

## Browser rendering

Start the local app with `npm start` and open [localhost](http://localhost:8000). Use **Settings → Graphics** to see the active renderer and quality level. Automatic tries WebGPU on supported browsers at localhost or HTTPS and switches to WebGL 2 if the device is unavailable. You can select either renderer directly. Preferences stay in this browser and **Reset graphics** restores automatic selection.

**Adaptive** adjusts render resolution, shadow maps, reflections, atmospheric sampling and ground cover using measured frame times. Pick Low, Medium, High or Ultra for a fixed budget. Low targets 30 fps and Ultra increases the pixel budget, shadow resolution and ground cover. Quality and renderer changes preserve the active story, camera and growth progress.

The live scene shares one Three.js scene graph between WebGL 2 and the WebGPU backend in `dist/gpu-stage.js`. WebGPU runs a compute pass for wind and liquid motion, then shadow, reflection, scene, light scattering and compositing passes. It approximates indirect light from nearby screen pixels and environment lighting. Off-screen surfaces cannot contribute to this screen-space effect. The two backends use different shaders and can differ visually. The separate fabrication preview keeps its own renderer.

Both renderers trace sunlight through gaps in the canopy at half resolution. Scene depth stops shafts at solid surfaces and guides smoothing around leaves and branches. Objects fading out of the camera’s way still cast their original shadows. The effect is strongest when you look toward the sun under a leafy crown on a clear day.

Blender is only needed to regenerate the nine pairs of ground meshes stored under `dist/vendor/habitat/`. Run `blender --background --factory-startup --python-exit-code 1 --python tools/blender-understory.py` from the repository root. The browser loads the relevant meshes per scene and changes detail at a distance. Update the asset query version in `dist/understory.js` when replacing the files. Run `node tests/graphics.cjs` and `node tests/scene-layout.cjs` for the rendering regressions. Check the badge and actual output in a WebGPU browser when changing shaders.

## Stories, music and Woods

This revision connects whole-story interpretation to composition, improves the physical grounding of scene objects, and adds practical print/electronics outputs. Existing v2 tree files still load; the new analysis is optional. The separate Woods file is version 1.

- **Story:** review a central idea, protagonist, desire, obstacle, stakes, decisive choice, change and resolution before growing. Source evidence is retained; unsupported quotes are removed. AI readers are asked for a causal account before event labels. The offline reader provides a deliberately tentative extraction with unanswered questions. Edit the musical gesture/ending and each moment’s dramatic role/tension to change the generated composition; prose edits record your interpretation.
- **Music:** newly interpreted trees use a dramatic form: sparse statement, pressure, a selected climax, consequences and a returning theme. Sections vary in length, instruments enter and withdraw, phrases breathe, and quartet/trio players are not assigned conflicting simultaneous jobs. A story’s musical identity remains stable when node IDs change. Old trees without narrative annotations retain the legacy composition path. MIDI/score tests establish structure and consistency, not professional performance quality; listening review is still needed.
- **Scene** lets you browse 54 places in six groups, then pick a variation. Use the Forest campsite for a tent and lantern, find a mineshaft under Cave, or explore the Backrooms under Liminal spaces. Season controls foliage. Time of day and weather are independent, so you can set a rainy dawn or a snowy night. Weather choices depend on the location and season.
- **Build** splits tall parts into hollow shells. The planner counts every physical copy, preserves print orientation, reserves bed margins and gaps, and supports in-plane rotation. **Preview print plates** shows conservative bounds; the exported `print-plates.svg` and `print-plan.json` use measured STL dimensions. Oversized parts stop export. This does not slice or automatically cut every oversized object into arbitrary segments; use a larger bed or a smaller complete kit when shells still cannot fit.
- **Electronics:** **Simulation + PCB kit** includes the sketch, standalone simulation runner and traces, wiring, BOM, connectivity schematic, carrier placement proposal and KiCad netlist. The simulator is checked against compiled firmware. The PCB is an unrouted prototype: routing, ERC/DRC, component footprints, power/servo loading and bench measurements remain work for a board revision.
- **Woods** opens from Home at `/woods`. Choose **+ Woods** on a saved tree to add it to the collection. Import up to 12 trees, connect pairs with the meaning of their relationship, and export one portable woods file. **Play together** turns the selected group into one composition. Lead instruments trade melodies, common images can inspire new themes, and every player joins the ending. With no links, all trees take part. Choose **In sequence** to hear complete songs. The music is generated locally and leaves saved designs and print tuning unchanged. See [Listen together](WOODS-LISTENING.md) for details.

Woods also exports a **docking prototype** for open chains of trees at the same print size. The kit contains 110 mm square tiles that cradle each root base, two removable bridges per connection, exact quantities and plate layouts. The underside has captive M3 nut pockets. Print two tiles and two bridges first; check M3 × 8 mm bolts against your actual washer stack, fit, stability and load. There is no air or electrical connection through a dock. Tall trees require a supporting board. No physical print, acoustic calibration or PCB fabrication has been performed.

Additional regressions: `tests/narrative-and-woods.cjs`, `tests/reader-schema.cjs`, `tests/examples-analysis.cjs`, `tests/player.cjs`, `tests/fabrication.cjs`, and `tests/scene-layout.cjs`. The existing story corpus covers 60 stories in 240 tree/score combinations; the Arduino suite also compiles the actual Nano ESP32 sketch when the installed toolchain is available.

## Story-based print geometry

Open **Print → Why this tree has this shape** for an explanation tied to the reviewed story moments. In Whole tree and Bonsai, overlapping recurring threads form separate main limbs; turning points bend the trunk; pauses have short, open branches while voice endings retain foliage; intensity controls reach. Moments occupy successive heights. Extra routing nodes and friendship voices do not count as extra story moments. Wording and node IDs do not seed the whole-tree silhouette. Existing saved stories use this geometry when their prints are regenerated.

Story parts retain fixed joint positions for replacements: recurring threads share branch directions, turning points bend and fork within their section, and intensity and pauses change branch reach. Voice leaves remain leafy endpoints. Modules do not reproduce the Whole tree's continuous forks or its space-colonized secondary growth.

The saved morphology profile derives leader strength, branching, crown density, leaf proportions and bark development from reviewed events. It is recomputed when a design is edited or imported. Whole tree and Bonsai grow secondary shoots toward available crown space; all solid modes use species-specific leaf outlines, stalks and physical bark relief (fissures, plates or horizontal markings). Needles have rounded sections, and removable pads follow the tree's leaf family. The living view shares the profile while retaining its own renderer. The print preview displays the exported mesh itself, so the relief survives single-color STL. Small foliage features are thickened before meshing to allow for the final print scale. Geometry checks cover connectivity, closed surfaces, positive volume, material boundaries, bed fit and joint clearance; physical print quality and story recognition still need user testing. See [the morphology research and implementation notes](PRINT-MORPHOLOGY-RESEARCH.md).

## Interface

Opening the site takes you to **My trees** at `/home`. Use **New tree** to write a story, browse examples, build by hand or import a design. Replay the introduction with **Tutorial**.

- **Edit** opens a saved tree in `/editor`. Click its title to rename it. In both Editor and Viewer, **Exit** returns to Home. It changes to **Save & exit** when the tree or story has unsaved changes. Personal trees are stored in this browser on this device. Use **Download design file** in the three-dot menu to keep a copy elsewhere. An existing local save and story draft are brought over on the first visit.
- Select a branch in 3D or Plan to replace **Paths** on the left with its controls. Click that branch again or select empty ground to return to Paths. **Story** includes a collapsible **Breakdown**. **Build** has the physical parts, print options and assembly guide.
- **3D**, **Plan** and **Print** sit above the tree. **Scene** changes location and weather. **Labels** starts off and remembers your choice in the editor. **Score → Music** controls the ensemble, key and tempo. **Print → Wind instrument** has **Hear wind** with Still, Breeze and Gusts presets.
- **View** opens `/viewer` with playback and an optional story panel. Switch between **View mode** and **Edit mode** without losing your current edits. Switching modes doesn't save the tree. Shared links stay read-only for visitors.
- On an unchanged example, choose **Switch template** beside **Exit** to browse other stories in the same mode. It hides when you edit the tree or story and returns if you undo all changes.
- Choose **Walk** to start beside the tree, facing the trunk. Move with WASD or the arrow keys. Enable **Jog by default** in Settings for the previous, faster travel pace. Hold Shift to sprint at either pace. Move the mouse to look around, or drag if the browser prevents mouse lock. On touchscreens, drag on the left to move and on the right to look.
- Press Space or double-tap on the right to jump. A standing jump clears about 1.16 metres. You can jump just after stepping off a ledge or press jump just before landing. At walking pace, use the middle stepping stones on wide crossings. Turn off **View bobbing and lean** or enable **Reduce motion** to disable the landing dip, head movement and automatic stair tilt.
- Press Escape or tap **Pause** for graphics, camera sensitivity, view bobbing, playback and exit options. Select **Resume walk** to recapture the mouse. **Exit walk** restores the previous camera view. On open terrain you can explore about half the map radius. You can climb gradual slopes up to 80° and jump onto reachable ledges. A steep wall gives no foothold. Moving diagonally into a wall lets you slide along it. The player can span cracks narrower than their stance. Wading, swimming and landing in water leave ripples. Rain creates smaller ripples across open water. In winter or snow, the surface freezes and supports your weight. Acid and lava stay liquid.
- **Settings** controls colour and motion across Home, the editor, Card and Woods. Camera sensitivity ranges from 20% to 250% and applies to both orbiting the tree and looking around in Walk.
- **Shadow strength** in Settings adjusts cast shadows from 0% to 100%. The default is 75%. The editor and viewer share the setting on this device. Ambient contact shading remains visible at 0%. Hills and shorelines cast shadows onto nearby ground, objects and water. Walk uses the visible terrain triangles for foot placement, including where the detailed foreground meets distant hills.
- **Show body in Walk** is off by default. Turn it on in Settings or the pause menu and look down to see your jacket, hands and boots. The head stays out of the first-person view. The entire figure casts a shadow in directional light with either setting. At rest, you can glance about 66° to either side before your shoulders and feet follow. Your character shifts weight gently without moving the camera. A 20-bone skeleton turns the hips, spine, shoulders and neck independently. A running jump carries the leading knee forward, extends the boots for contact and bends the knees on landing. While walking or running, the hips follow the direction of travel, including turns around obstacles. Moving backward uses a backpedal. The editor also offers graphics, speech and wind test settings.
- **Examples to show.** Home always lists six example trees below your own; **View** opens one in the viewer and **Make it mine** opens an editable copy. **Woods** offers three example woods, each four connected example stories that play in turn.
- **Home → People’s trees** opens a tree from the short code on its card. A signed-in helper can start a tree there for each person who shares a story. **Card** opens its printable card at `/card?tree=…`, with a QR code and the short code. Anyone with the QR code, link or code can view the tree and read its story.

On a phone or narrow window the stage sits on top and the panels follow below it.

### 3D view

The 3D view (the default for Story, Build and Music) shows the tree as a living tree. The limbs are the same ones as in the plan, drawn stout at the foot and fine at the tips. Around them grows a canopy that is not printed: boughs and twigs sprout from every limb and carry leaves, blossom and fruit. It is drawn with [Three.js](https://threejs.org/).

- **Canopy:** each moment grows in its own way. Growth, success, friendship and hope are leafy, with blossom or fruit where the moment has them; hope is pale new growth; sadness weeps; conflict keeps a few rust leaves; failure is nearly bare. Its leaves, bark, crown, blossom and fruit follow the kind of tree. The canopy thins in Build, so limbs and buds stay easy to reach. Make shows what is printed instead: the pipes at their true thickness with the clip-on leaf sprays. The coloured clip rings at the joints show in Build and Make.

- **Growth:** a tree grown from a story rises from its roots. A block you add grows out of its bud.
- **Wind:** limbs bend further toward their tips, leaves flutter, fruit swings, the meadow leans downwind and gusts roll across it. The wind is the same one the sound preview uses: the sliders, or a connected Arduino.
- **Music:** while the story plays, the block being played glows gold on the tree, its leaves stir with the loudness of the music, and its notes light up in the score. A Voice leaf glows when the wind reaches it.
- **Controls:** drag to look around, scroll to zoom, click a block to select it, click a bud to grow from it.

- **Labels:** each block carries a small tag with its kind (Growth, Sadness, Failure…). Turn **Labels** off to show natural branch tips and hide playback highlights. The music and score cursor continue, and the print preview still shows the physical voice parts. In Build, *Every moment* lists the blocks in the order the music plays them, and you can change a block's kind there or in its own panel; a kind that has no room for the limbs already growing from the block is greyed out.
- **Scene:** the tree stands in one of 54 places, in a season and under a sky (clear, golden evening, overcast, mist, rain, snow, storm or night). The season is on the tree itself: new leaf and blossom in spring, each kind's own colours and falling leaves in autumn, bare boughs and snow in winter (a pine stays green). Both readers use an explicit setting before fitting a landscape to the story's mood. Downtown, apartments and subway stories choose the city; a village station or railway town chooses the low-rise town. A train mentioned in a city story does not move it to the countryside. Anything not chosen is fitted to the tree and its story: autumn for loss, winter for an ending without comfort, spring for recovery, summer for happiness; a storm for conflict, rain or mist for sorrow, evening light for friendship. The **Scene** button changes the setting, season and sky. The lake mirrors the tree.
- **City and railway town:** buildings belong to a continuous place, with streets, pavements and a planted tree square. The town has low-rise main-street buildings, a station shelter, platforms and tracks; the city has varied connected blocks. Contemporary brick and stepped office buildings or European masonry façades share real entrances, recessed windows with jambs and sills, cornices, balconies and roof details. Pitched roofs, dormers, chimneys and parapets change the silhouettes. `dist/architecture.js` builds these from deterministic geometry, batches repeated pieces and lights selected windows at dusk. `dist/scene3d.js` places the blocks and street infrastructure together. Old city-skyline props are absorbed into a city setting instead of standing as towers in a meadow.
- **A set built for each story:** the reader can add a few meaningful objects (`scene.set`) to the chosen place: a bicycle beside the pavement, luggage by a station, or a boat at its pier. It chooses one to four parts in two near positions at most and one far position; the server enforces these limits. City and town already supply their architecture and infrastructure, so separate buildings, windows, doors, rails and platforms are absorbed into the setting. New reader outputs omit detached windows and building fragments in natural landscapes. Other parts come from `TreeModel.PARTS`, with a position (`left`, `right`, `back-left`, `far`, ...) and a tone. `dist/setkit.js` builds them in the tree's world, sharing its light, shadows and painting style. Parts at the same position form a group; locations without enough ground or clearance are omitted. The offline reader selects a small group from the words it finds. The tree grows from earth in natural places and from a planted opening in built streets; the stone plinth is shown only with the printed tree in Build. Use Scene → Objects to add an object, position it, choose its colour or remove it. You can keep up to ten objects. On slopes the terrain can form a small level spot beneath them.
- **Filter** offers Photo, Old photo, Realistic, Old tale and Anime. Photo and Realistic use screen-space contact shading. Old photo uses warm film grain. Old tale paints mineral colours and ink on silk. Anime uses distinct colour bands and ink outlines. The 3D scene uses branching woodland meshes, textured stone, drifting particles, snow on exposed surfaces and a depth-limited beam in caves.
- **A painted backdrop, only when asked for:** the reader also writes the setting in words (`scene.picture`). Under Scene, *Paint the setting* sends those words to an image service once (`POST /api/paint`) and hangs the picture behind the tree in place of the set. It is off unless pressed: a flat picture cannot share the tree's light or ground. The scene menu shows the words that were painted, and can paint again or go back to the plain place. The 30 examples include settings matched to their stories. *The Last Train* uses the city neighbourhood.
- **Courtyard:** a story set in a Chinese home stands in a courtyard house: a hall to the north, wing rooms east and west, a wall and gate to the south, with the roofs of the neighbouring lanes around it. The side between you and the tree is left out as you turn the view. At night the paper windows and the lanterns are lit; in winter the roofs carry snow. The brick and the paving are baked by `tools/blender-courtyard.py` into `dist/vendor/courtyard/`; the buildings themselves are built in `dist/scene3d.js` (`buildYard`). The offline reader chooses it when a story says 院子, 四合院, 胡同, courtyard or hutong more than in passing.

- **Underwater** scenes have light shafts from the rippling surface, deeper shade below the reef shelf and rising bubbles. Fish follow individual paths through each school. Walk adds a subtle moving distortion to the scene. Reduce motion disables it and freezes the water pattern.

The motion is slowed and exaggerated so it reads clearly. It is a visualisation, not a structural or aerodynamic simulation. With reduced motion turned on, sway is smaller and wind streaks are hidden. If both WebGPU and WebGL 2 are unavailable the app opens the Plan view.

## Examples

**Home → New tree → Browse examples** opens a searchable library with 116 stories across 54 places in six regions. Choose **Location** and a region, then open a card’s **Scene** menu. Each option shows a rendered preview of its own story, tree and setting. Opening it loads the corresponding generated score. For example, the crystal cavern opens *The Third Echo*, while the mineshaft opens *Number Forty-One*. **Instrument** lists ensembles and lead instruments separately. **Weather** and **Season** cover seven weather options and all four seasons. The first visit opens *The Last Train* with a jazz combo in a city square at night. A saved design takes priority on your next visit.

Try *Tea at Platform Two* for solo piano in a snowy railway town, *Above the Rain* for a violin and piano duet under jungle vines, or *The Room of Soft Clocks* for two pianos. All examples run offline.

The stories focus on the people and their choices. The library supplies the artwork and interpretation. The local reader derives the moments, key, tempo, lead, ensemble and musical development from the words. Run `node tests/examples-analysis.cjs` after a music change to check all 116 stories against fresh readings with the library lookup bypassed. The test compares every MIDI file and the full notation apart from its title.

Reading the unchanged text of any example with **Read my story** uses the same saved interpretation locally, even with an AI reader selected. Leave **Start a new tree** checked and the settings unchanged to reproduce the tree, sheet music and playback. Extra whitespace and smart quotes are fine. Edit the wording to get a new interpretation from the selected reader.

Choose **Home → New tree → Write a story** for a blank draft. **Build by hand** lets you choose a species and starts with a single growth block.

### New settings to explore

**Scene → Location** groups 54 places into six collections with 116 variations in total. There are 22 level sites and 32 with varied terrain. When a wall blocks the tree or the camera enters it, that section fades away completely. Smaller obstructing objects remain faintly visible at 5% opacity.

| Story | Setting | Tree | Music |
| --- | --- | --- | --- |
| Above the Rain | Forest | Jungle tree | Violin and piano |
| The Third Echo | Crystal cavern | Birch sapling | Trumpet and orchestra |
| The Second Moon | Alien world | Tideglass | Shelter and life in a current | Spreading turquoise fans with pearl-like light along the branches. |
| Emberheart | Renewal after a fire | Basalt bark, copper leaves and ember-like buds. |
| Litmus lantern | A warning of danger | Luminous pods over acid pools. |
| Starbloom | Vibraphone and jazz combo |
| The Forty-Ninth Floor | Skyscraper roof | Ginkgo | Jazz combo |
| Six Minutes of Green | Aurora glacier | Elder spruce | Jazz combo |
| The Summer We Outran Time | Windswept hill | Cherry | J-pop |
| The Missing Beat | Waterfall | Willow sapling | Trombone and wind band |

The offline reader recognizes phrases such as “on top of a skyscraper,” “inside a cave,” “an alien tree” and “under the northern lights.” **Scene** lets you choose the setting separately from the tree. Starbloom is a fictional species with a spiral trunk, luminous foliage and star-shaped printable sprays. The scene effects stay on screen.

## Kinds of tree

Dodona has 28 species. Automatic selection pairs Coral shelf with Tideglass, Volcanic fissure with Emberheart, Acid waste with Litmus lantern, and lunar and alien landscapes with Starbloom. You can override these pairings in Scene. Each species has its own growth habit, bark and foliage. In the 3D view, roots fork into the local soil, bark ridges change the outline of the trunk, and leaves have folded blades or clusters of needles. These surfaces live in `dist/botany.js` and leave the printed dimensions unchanged. **Scene → Growth form → Bonsai** gives any species a miniature, potted form. You can choose its growth stage independently. **Growth stage** applies to any species. A sapling has a slender stem, an adult carries the full crown, and a dying tree sheds leaves and keeps more bare wood. Automatic staging follows the story and can change as you add moments. Manual choices stay with the design.

| Tree | Stands for | Looks like |
|---|---|---|
| Apple | Learning and care: everyday effort that slowly bears fruit. | A round green crown hung with red apples. |
| Oak | Endurance and deep roots: a long, steady life that others lean on. | Broad and heavy, dark green, wide limbs on a stout furrowed trunk; acorns. |
| Willow | Grief carried with grace: bending without breaking, close to water. | Curtains of narrow yellow-green leaves hanging toward the ground. |
| Cherry | Youth, love and moments that pass quickly: a life told in its blossoming. | A cloud of pink blossom on dark, banded bark, hardly a leaf out. |
| Maple | Change: moving between places, seasons and selves. | A blaze of red, orange and gold star-shaped leaves. |
| Ginkgo | Memory and survival: elders, and what lasts across generations. | Upright and narrow, all gold fan-shaped leaves. |
| Persimmon | Home and family tables: a sweet harvest after patience. | Black boughs, almost bare, heavy with orange fruit. |
| Pine | Perseverance: staying green through hard seasons, often alone. | Tiers of dark needle tufts on plated red-brown bark; cones. |
| Birch | Fresh starts: light, quick growth on cleared ground. | Slender and white-barked with black marks, airy, limbs held close; catkins. |
| Spruce | Persistence through winter | A single tall leader and tiers of needles. |
| Cedar | Shelter across generations | Broad, level evergreen boughs. |
| Acacia | Offering shade after hardship | A wide umbrella of small leaves. |
| Jungle tree | Interwoven lives | An extended trunk and vines hanging from a high canopy. |
| Mangrove | Mutual support amid change | Low spreading branches and prop roots that reach into the water. |
| Juniper | Patience and careful shaping | Twisting stem and blue-green needle pads. |
| Giant sequoia | Time across generations | A towering crown over red bark. |
| Italian cypress | Remembrance | A tall, narrow evergreen column. |
| Baobab | Reserves through drought | A thick trunk with an open crown. |
| Banyan | A home shared by many | A spreading canopy with aerial roots. |
| Coconut palm | Following the wind | Arching fronds on a bent stem. |
| Olive | Peace and continuity | A gnarled trunk and silver leaves. |
| Magnolia | A first brave step | Large ivory blossoms. |
| Jacaranda | A familiar street in bloom | A violet canopy. |
| Lemon | The reward of steady care | Flowers and bright yellow fruit. |
| Starbloom | Encounters with unfamiliar life | A spiralling stem and luminous star leaves. |

Each kind has its own outline, and its boughs grow from the limbs out to that outline, so the crown is wide and full whatever the story's limbs are: an oak's broad dome, a willow's hanging dome with strands falling toward the ground, a cherry's low spreading dome, a ginkgo's pyramid, a pine's cone, a birch's oval. Each kind also keeps its stem as straight as that kind does (a pine's is a mast; a willow's may lean and wind).

A moment still colours its own part of the tree (dry leaves for a failure, greyed ones for sorrow), but only lightly, so the kind stays plain to see. Changing the kind re-settles the limbs, because each kind holds them at its own angle.

How the kind is chosen. A tree always has a kind that fits it; none is a default:
- **From a story:** an AI reader chooses the tree for the whole story and says why in one sentence. The offline reader chooses a tree the story keeps returning to; otherwise it goes by the story (loss by water: willow; a move: maple; home and food: persimmon; otherwise the feeling that fills most of it: loss, willow; hard seasons, pine; friendship and hope, cherry; things won, apple). Before you press Grow my tree you can choose another.
- For a tree you build by hand, automatic selection follows the words and feelings in its blocks.
- After **Read my story**, review the suggested species and stage under **Customize your tree**. For an existing tree, use **Scene** at the top right. The living view can add a hive during pressure, a nest at a bond and a rocky ledge for difficult beginnings. Stage, props and ornaments leave printed pipe dimensions unchanged.

A whole story (five moments or more) starts a new tree with the reader's title, kind and music. A few lines are added to the tree you have and leave its kind alone, unless you pick another kind in the story panel.

## Story

Type your story, speak it, or upload it as a `.txt`, `.md` or Word `.docx` file (you can also drop a file on the text box; a `.docx` is unpacked in the browser). A reader splits it into life events and picks each event's block. You choose the reader:
- **Sage:** the most careful AI reader.
- **Scribe:** a second AI reader, for another view of the same story.
- **Swift:** the quickest AI reader.

  The app never names the AI service behind a reader. That is set on the server only, so it can be changed at any time: `READER_SAGE`, `READER_SCRIBE` and `READER_SWIFT` in `.env` each take `service:model` (service is `anthropic`, `openai` or `deepseek`). By default Sage is `anthropic:claude-opus-5-5`, Scribe `openai:gpt-6.3-astra` and Swift `deepseek:deepseek-flash`. The server prints the mapping when it starts. A story read by an AI reader is sent to that outside service, and the app says so.
- **Offline keywords:** a small reader that runs in the browser, in English and Chinese. It is a fallback: it finds feeling by keywords, gathers a long story into at most 18 moments, and grows three threads (the path, the people, the trials). An AI reader understands far more.

An AI reader reads for feeling, not facts: it splits compound sentences and keeps the pressure, setbacks, people and pride behind them. It also names:
- each event's **thread of life** (rowing, family, a friend), which grows its own branch from a **Turning point** and its own voice in the music;
- an **intensity** (thicker limb, louder playing);
- whether the moment grows **leaves**, **flowers** or **fruit**;
- the **kind of tree** for the whole story, and why (see Kinds of tree);
- a title and a musical plan for the whole story: key (major or minor), tempo and a one-bar theme.

The reader is told to work only from the text in front of it (no names or details from a book it recognises), to write titles and labels in the language of the text, to let the length of the text set the number of events, and to choose the key by where the story ends.

**Grow my tree** starts a new tree for a whole story (five moments or more) and adds a shorter text to the tree you have; the switch above the button shows which, and you can change it. A tree whose every path has ended can still be added to: its last ending moves onto a side arm.

AI readers run through the local server, which keeps the keys in `.env` (or reads them from your shell environment). Your story text is sent to the AI service you pick, and the panel says which one before you press Read. Stories longer than 36,000 characters are read up to that point, and a reader returns at most 30 events. Review each type before growing the tree.
- A Friendship sentence adds the friend's voice on the fork's second outlet, once for each named friend.
- Pause and Voice-leaf sentences grow as side branches, so the story keeps going; the last one of a thread simply ends its limb.
- The stem belongs to one thread at a time. When that thread has said its last, the next new thread carries the stem on, so the tree keeps one leader.
- Each block grown from a story remembers its place in the story, so the music can follow the story (see Music).
- A tree holds 48 blocks. When a long story would not fit, friends' leaves are left out first, and the message says how many moments grew.
- As the tree grows, each block takes the shape and side that keeps limbs clear of each other (see Build).

Voice typing uses the browser's speech service; in Chrome, audio is sent to Google.

## Music

Each story generates a score when opened. The example library, playback and exports use the same composer. See the [listening guide, research and regression checks](MUSIC.md) for the V5 music update.

**1. Form.**
- Story moments share musical sections, typically 8–16 bars long. The melody can carry a pickup into the next moment, then change the harmony beneath a returning motif. **Phrases** sets a fixed length of 2, 4, 8 or 16 bars per developed moment. Pauses and Voice leaves remain short.
- A two-bar introduction opens the piece and a closing cadence ends it, where every Voice leaf sounds its own pitch in the last chord.
- A tree grown from a story plays the story in order: one moment after another, whichever limb each grew on, and the ending last. The glow on the tree follows the story from limb to limb.
- A tree built by hand has no story order, so it plays from the roots to the tips, and blocks at the same height sound together.

**2. Harmony.** The generator adapts shorter progressions to their place in the section. Interior phrases can lead directly to the next downbeat. A 16-bar phrase takes a detour through related chords before the theme returns. The harmony beneath a tuned Voice leaf must accommodate its pitch.

**3. Melody.** The introduction pairs the story’s theme with an answering bar. This two-bar phrase returns during the piece, usually about eight bars apart. The opening rhythm stays recognizable while the notes follow the chords. The strongest moment has space to develop separately. Open **Music → How this piece develops** and select **Opening** or a numbered bar to compare the tune across sections. An edited phrase, a pause or a tuned pipe keeps its own music.

| Moment | First bar: the theme is… | Second bar: the answer… | Harmony |
|---|---|---|---|
| Growth | stated | steps up and settles | moves away from home |
| Success | raised | leaps to a high chord tone | a full cadence |
| Failure | inverted | sinks | a deceptive cadence |
| Conflict | broken up, played short | breaks off | borrowed dominants |
| Sadness | slowed down | sighs | minor chords, a borrowed iv |
| Friendship | sung a third higher | echoes it | warm, plagal |
| Hope | played backwards, rising | climbs and stays open | stops on the dominant |
| Turning point | restated | lifts and holds | a turn toward a new chord |
| Pause | breaks off after a few notes | silence | one unresolved chord, held |
| Voice leaf | one sustained note | holds it | chords that contain that note |

Flowers add a grace note, fruit an octave, and intensity sets the dynamics.

**4. Counterpoint.**
- A **countermelody** can step forward for one or two bars at a strong emotional moment. Listen for the tenor saxophone’s reply in *The Missing Beat*. Its longer notes leave a fast tune room to move. When the tune slows down, the other player borrows its opening shape. The backing softens during the exchange, and the score gives each instrument its own staff.
- **Piano** uses right-hand chords and octave leaps for emphasis. Short, quiet sketches can stay with one pianist. In *The Room of Soft Clocks*, Piano I holds the bass while Piano II plays the moving figure. Listen to the two attacks on the same A in bar 3. The second pianist can pass fast arpeggios between hands.
- The **bass** gives each chord its root, then the fifth, then a step toward the next root. It drives in quarters in success and conflict and holds in still moments.

**5. Arrangement.** Eleven ensembles give the same theme different colours. The choice determines who leads each thread and how the accompaniment moves.

| Ensemble | Who carries the tune (one per thread) | Underneath | Suits |
|---|---|---|---|
| Chamber ensemble | violin, clarinet, cello, flute, English horn, horn | English horn countermelody, held strings, a harp figure, bass | an intimate story of several people or strands |
| Orchestra | violins, oboe, horn, flute, clarinet, trumpet | cellos, full strings, harp, basses; horns, timpani and the tune doubled an octave higher at the strongest moments | a large story with great heights and depths |
| Wind band | trumpet, clarinet, alto saxophone, flute, trombone, oboe | tenor saxophone, clarinets (trombones when it drives), horns after the beat, tuba, bass drum, snare and cymbal | striving in company: a school, a team, a celebration |
| Piano | one or more pianists | right-hand octaves and chords, broken chords and a ringing bass in the left hand | one person alone with their thoughts |
| Violin & piano | violin and piano | piano bass and right-hand replies | two people in conversation |
| Piano trio | violin, cello, piano | cello, the piano's broken chords and bass | two or three people close to one another |
| String quartet | violin, cello, viola, second violin | viola, the second violin's off-beat pulse, cello | a grief, a quiet tragedy |
| Jazz combo | tenor saxophone, trumpet, vibraphone, trombone, alto saxophone, clarinet | guitar, a piano placing chords off the beat, a walking bass, ride cymbal and hi-hat; the eighths swing | a city story, wit, irony, restlessness |
| Silk and bamboo | erhu, bamboo flute, pipa, yangqin | guzheng and plucked bass | family or folk stories with a Chinese setting |
| Song band | electric piano, guitar, flute, clarinet | acoustic guitar, bass guitar and drums | pop and contemporary stories |
| Folk band | fiddle, recorder, accordion, harmonica, clarinet, cello | harmonica, a picked guitar (strummed when it drives), a plucked bass on root and fifth | home, the countryside, childhood, a fable |

- **Who chooses.** An AI reader chooses the ensemble with the key and the tempo. The offline reader chooses one only when the story is itself about making music (it names a jazz band, a piano, an orchestra); otherwise, and for a tree built by hand, the tree chooses: its kind sets a leaning (an oak toward the orchestra, a willow toward the quartet, a maple toward jazz) and the story decides, by what it is mostly made of, how long it is, how fast, how dark, and how often its mood turns. A band and a jazz combo need a lively tempo. You can choose another under **Ensemble** in the **Score → Music** panel, or before growing in the Story tab; **Choose for me** gives the choice back to the tree.
- Each thread of the story has its own instrument, in the order the threads appear, and a thread that returns is heard returning. A tree built by hand gives each voice an instrument the same way. A Voice leaf keeps the sound of its pipe (pan flute), except where the ensemble has no place for one (piano, vibraphone, violin).
- **Registers.** Each instrument plays in the octave that keeps most of its notes within its compass (a flute's tune goes up an octave; cello, horn and trombone sound an octave below where they are written), and the held harmony stays in the middle, under the tune.
- A moment's feeling changes how the ensemble plays, not who plays. See Expression below.

**6. Expression.** Every kind of moment has its own manner: rhythm, register, texture, loudness and pace. The tempo you set is the piece's own pace, and each moment moves around it, more so the stronger the moment.

| Moment | Pace | How it is played |
| --- | --- | --- |
| Growth | at tempo, gaining a little | the ensemble's flowing figure, a walking bass, a countermelody under the tune |
| Success | faster (*più mosso*) | full chords struck again each half bar, a bass on every beat, the tune accented; an orchestra adds horns, timpani and an octave doubling |
| Failure | slowing all the way (*rit.*) | the figure falls, the bass steps down, the countermelody stops halfway, and the last bar is left to the tune and the bass |
| Conflict | pressing on (*agitato*) | short accented chords in threes across the bar, a tremolo, a bass hammering in eighths |
| Sadness | much slower (*meno mosso*) | the tune alone, with a sigh in each answer, over a low held chord whose third is held back by the note above it |
| Friendship | easy (*tranquillo*) | a second voice sings the tune's own rhythm a third or a sixth below, over a sway of bass note and chord |
| Hope | starts under tempo and speeds up (*accel.*) | thin and quiet at first: a waiting bass, a high harmony, a climbing figure; the countermelody joins halfway and it all grows louder |
| Pause | held | the phrase breaks off and the silence is held |

A slower moment is reached by slowing into it, and every phrase takes a little time at its end. The swell within a moment is sent as MIDI expression, so a held chord grows and fades too. While the music plays, the stage names the moment that is sounding, its kind and how that kind is played.
- The piece rises to its strongest moment and eases after it.

**Playing.** The arrangement is written out as MIDI and played by [SpessaSynth](https://github.com/spessasus/spessasynth_lib) (Apache-2.0) with instruments from the MuseScore_General and FluidR3 sound banks (both MIT), cut down to the ones used. All are served from `dist/vendor/`, so playing needs no internet connection. The main sounds (about 7 MB) load the first time you press Play. The others load the first time an ensemble needs them: the piano (15 MB, for piano, violin and piano, piano trio and jazz), the band's and the jazz combo's winds (7 MB) and their bass, vibraphone, guitar and drums (7 MB), and the folk band's accordion, harmonica and recorder (3 MB). In jazz the second eighth of each beat is played late, as a swing. Dynamics follow each moment's intensity, phrases swell and relax, the timing is slightly uneven as a player's would be, and the close slows down. If the browser cannot run the sampled instruments, abcjs's own synth plays the same notes with sounds from the internet.

**Taking it away.** In the score's header:
- **Recording** renders the whole piece offline (a two-minute piece takes about ten seconds) and shows a picture of its sound, drawn by [wavesurfer.js](https://wavesurfer.xyz/) (BSD-3-Clause), with every moment marked in its kind's colour. Click anywhere to hear from there, and download it as a WAV file.
- **Video** films the 3D stage with the music as the story plays and saves it (MP4 where the browser can, otherwise WebM). The panels, labels and caption are not in the video.
- **Picture** saves the stage as a PNG.

**Play it yourself.** In the **Score → Music** panel, eight keys (A S D F G H J K, or on screen) play the notes of the piece's key on a plucked voice made with [Tone.js](https://tonejs.github.io/) (MIT), so whatever you play fits. It is loaded the first time a key is pressed.

**The sheet.** The full concert-pitch score opens by default, with separate solo parts, percussion and accompaniment. Each pianist has a labeled grand staff. The full score, playback and MIDI export use the same hand assignments. When story voices occupy all four hands, the backing can rest. Additional independent story voices can require another keyboard. Toggle **Full score** for a lead sheet with chord symbols. Printing and ABC downloads always use the full arrangement. The MIDI file includes performance timing and dynamics. The app uses the bundled [abcjs](https://www.abcjs.net/) engraver.

Scroll through the score during playback to read ahead or look back. The music and note highlights continue while the page stays where you leave it. Select **Follow** to return to the current bar and resume automatic scrolling.

Select any block to rewrite the notes of its first bar: pitch, sharp or flat, length, rest, split and merge. You can also generate a variation, or hear the block's phrase with the ensemble. Choose the key, tempo and ensemble; play with the tree lighting up as it plays.

This is a rule-based composer. It writes a short, coherent chamber piece from the shape of the story, by the layers above; it does not write what a trained composer would. Its music has been checked by its notes (clashes, voice leading, order), not yet by ear.

Printed leaves are voiced as a chord. Each leaf takes a different home-chord note when a printable twig can reach one. The app names the printed chord (borrowed from Tube Chord Lab) and can sound or strum it. The air temperature where the tree will stand sets the speed of sound used for tuning.

## Arduino

The **Arduino kit** (**Score → Music** panel) generates three files for an Arduino Nano ESP32:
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

The tree grows the way a tree does:
- A limb that carries much of the tree is stiff. The trunk stands nearly upright and keeps only a hint of each block's shape; a twig shows its shape in full.
- A side limb settles toward the angle its kind of tree holds its limbs at: close and rising on a birch or a ginkgo, wide on an oak. An upright limb grows straight up.
- A weeping limb droops, but never so far that it curls back on itself.
- When a story grows a tree, each block tries its three shapes on both sides and keeps the one with the most room, so limbs do not cross, a side limb stays on its own side of the stem, and the crown is balanced.

Each limb is as thick as the number of tips it carries, the "pipe model" of tree growth, so the trunk is thickest and the twigs are thinnest. Foliage, knots, scars and rings appear on screen only.

The tree is a rooted graph, limited to 48 blocks. Every inlet has one parent and every outlet accepts one component. The app validates loaded designs against duplicate IDs, missing or occupied ports, disconnected roots, and cycles. Block sizes change geometry while connector dimensions remain shared. Every block type has three shapes (↻ Try another shape).

## Print view and wind test

Choose **Print** beside **3D** and **Plan**. The display models use the same geometry in the preview and the download. **Full tree** has a raised crown on a low plinth. Its whole-tree print scales up to 310 mm tall. **Bonsai** grows fewer tiers in a shallow oval pot and fits within 116 mm on its longest axis. Both shrink to fit the selected build volume. The preview reports X, Y and Z in millimeters.

- **Full tree → Story parts** gives each story moment a removable section. A turning point and any voices created for that moment stay with it. Manual blocks without a moment number get individual sections. The roots and crown are separate. Each piece fits the printer individually, so an assembled story may be much taller than the printer. Test stability and provide extra support for tall stacks.
- Print the two **joint test** pieces first. The default clearance is 0.30 mm per side. Adjust it if needed, then use the same setting, printer dimensions and 100% scale for the rest of the kit. Choose the STL or multi-material 3MF ZIP. Keep sockets clear when supporting the branches. Assemble from 00 upwards, lining up the D-shaped flats. Leave the joints unglued. To replace a section, click it in the preview or choose its number in the menu. Download its file, lift off the sections above it, swap the part and restack. Keep the original story order when making replacements.
- **Whole tree** prints in one job. Download the single-color STL or the multi-material 3MF. The [3MF Core](https://github.com/3MFConsortium/spec_core/blob/master/3MF%20Core%20Specification.md) assembly keeps the three solids aligned and includes the selected colors. OrcaSlicer also receives part names and logical slots. Slot 1 covers trunk and roots, slot 2 covers foliage, and slot 3 covers the pot or plinth. Disabling foliage omits part 2. Check the slot mapping and choose compatible filaments in the slicer. The file leaves machine and material profiles to the operator.
- **By material** grows flat seats on branch ends and uses interchangeable leaf clusters. Extract the ZIP, print the trunk and base once each, and duplicate the foliage STL to the quantity in its filename. Follow Assembly.txt to dry-fit and glue the pieces. This method adapts the branching and foliage for assembly, so check its own preview before downloading.
- For either display model, use 100% scale and check overhangs, organic supports, thin tips, adhesion and any purge tower in the slicer. Whole trees reserve 6 mm on each side and above the model. PLA estimates use a 0.95 mm skin and 12% infill, excluding supports and purging. Test the print before relying on fit or strength.

### Wind instrument

Select **Wind instrument** for the functional hollow kit and air simulation. The app samples the same solids as the print kit before splitting them for the print bed. It uses a coarser preview mesh and colours the components for clarity. Drag to orbit, scroll or pinch to zoom and use **Fit** to return to the full assembly. Select a sound bud in the left panel to see its window up close.

The arrows show wind direction relative to the front of the print. A sound bud is a Voice leaf with an opening near its tip. Each row shows the estimated pitch, local airflow and valve state. The pipe path lights up and a ring pulses at the opening when the model predicts a tone. A capped outlet stays silent. Set the valve to **Continuous** to explore direction, **Notes together** to pulse the valves at once or **Notes in turn** to stagger them. Sound is optional and stops on leaving Print. Smaller display scales keep the pipes silent.

Attach Voice leaves to hear terminal paths. Wind speed, direction, and gust variation change their response. Estimated pitches use independent quarter-wave root-to-leaf paths at 20°C, with a small mouth correction. Audition octave shifts are explicitly preview-only and do not resize printed parts.

With **Hear wind** on you also hear the wind itself: a rushing body that opens as the wind rises, leaves rustling in proportion to the foliage, and a low Aeolian moan at the vortex-shedding frequency of the thinnest limb (f ≈ 0.2 · U / d).

A **wind valve** cuts the airflow on and off so pipes speak as notes, not one held drone: a fast onset with a short breathy "chiff", a held tone, a soft release, then a rest. *Notes in turn* staggers the voices so they take turns. *Notes together* pulses them all at once. *Continuous* keeps the old steady drone. The valve is saved with the design.

This is an **uncalibrated sound sketch**. Printed channels form a coupled acoustic network, so real resonances can differ substantially. Onset thresholds, directional capture and harmonic balance are illustrative. Emotion names do not prescribe musical moods. A leaf's experimental wall window needs physical fan testing before it can be treated as a working wind instrument.

## Build

The Build workspace exports:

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
- Build lists how many of each to print and shows each spray's shape. Turn **Clip-on leaf sprays** off to export plain clips only.

In Build, the 3D view shows what the printer makes: the pipes at their true thickness (the living view draws the trunk stouter at the foot) with the printed sprays at the joints, in place of the living canopy.

**Print size.** A story of ten moments prints about 1.1 m tall and takes about 1 kg of filament, most of it in the thick lower trunk. *Print size* in Build exports the same kit smaller:

| Size | The ten-moment example | Use |
|---|---|---|
| Full size | about 1.1 m, roughly 1.1 kg | The size the sound is worked out for |
| Half size · 50% | about 55 cm, roughly 220 g | Display model |
| Miniature · 40% | about 44 cm, roughly 130 g | Desk model |

- Every part keeps its shape, its file name and its place in the assembly, so the parts list and the assembly guide are the same at every size.
- The gap in each socket and leaf slot is **not** scaled. It is widened in the full-size shape before scaling, so it prints at the socket clearance setting whatever the size. Scaling the full-size files in a slicer instead would shrink that gap and the joints would bind.
- Build shows the height and a filament estimate for the chosen size (PLA, three walls, 15% infill; good to about a fifth), and the part sizes and bed checks in real millimetres. Bore and wall stay written as full-size values.
- Below full size the pipes are too narrow to be expected to sound: a 14 mm bore prints at 5.6 mm in a miniature. 40% is the floor: pipe walls come out about 1 mm, clip lips and leaf sprays about 0.6 mm. Use a 0.4 mm nozzle or finer.
- No size has been physically printed. The fit test follows the chosen size; print it first.

**Assembly guide.** *Assembly guide · 3D* in Build shows how the printed tree goes together, and how it comes apart:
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

**Save & exit** stores a personal tree in the current browser and returns to Home. **Exit** leaves an unchanged tree without creating another copy. Download a JSON design for a portable backup and use **Open** to load it again. A tree started for a person under **People’s trees** is kept on the server with its story. Anyone with that tree's link, QR card or short code can read the story. The earlier wind-study storage key is preserved. AI readers, painting and voice typing can send content to external services.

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

Use the included Node server for navigation between Home, the editor, the viewer, Woods and QR cards. A static file server can preview individual HTML files but needs its own route mappings.

```sh
python3 -m http.server 8000 --directory dist
```

Open http://localhost:8000. Browsers start audio only after a click, so press **Play story** or **Hear wind**. HTTP localhost or HTTPS is recommended for worker and file-download support.

## Source

- `dist/music.js`: tree → piece, in layers: form, harmony, melody (theme development and answers), countermelody and bass, arrangement for one of eleven ensembles (and which one fits a tree); ABC notation, MIDI file, leaf notes.
- `dist/player.js`: the sampled ensemble (ES module): loads SpessaSynth and the main sound bank on first Play, and an ensemble's own sounds when it first plays.
- `dist/diary.js`: offline sentence → block reader.
- `dist/examples.js` contains the example stories, symbolic settings and editorial notes. It calls the local reader to generate each musical plan.
- `dist/example-picker.js` groups the stories and previews their settings and instruments. Each image in `dist/previews/` is named for its example ID.
- `dist/arduino.js`: flap timing, Nano ESP32 sketch, wiring diagram and parts list.
- `server.mjs`: local server for the AI readers (keys from `.env`).
- `dist/model.js`: graph validation, life-event paths, connection layout, dimensions, pitch estimates, the kinds of tree with their leaf outlines, the layout of the printed leaf sprays, and the assembly steps.
- `dist/app.js`: editor, story reading and upload, score playback, local persistence, wind and audio, Arduino link, export interactions and the assembly guide's controls.
- `dist/mesh.js`: implicit solids (pipes, clips, leaf clips, leaf sprays), marching tetrahedra, mesh checks, binary STL and uncompressed ZIP writer.
- `dist/export-worker.js`: component-kit generation and assembly notes.
- `dist/scene3d.js`: Three.js stage (ES module): limbs with a shared wind-bend shader, the procedural canopy (boughs, twigs, instanced leaves, blossom and fruit), meadow, air, growth, playback glow, camera and picking, and the assembly guide's parts and poses.
- `dist/home.html`, `dist/home.js` and `dist/library.js` manage the dashboard and browser saves.
- `dist/index.html` serves the editor and viewer. `dist/walk.js` controls walking and `dist/walk-body.js` animates the walker from movement, footing and water depth. `dist/appearance.css` shares theme and form styles across pages.
- `dist/vendor/`: Three.js (MIT), abcjs (MIT), SpessaSynth (Apache-2.0), the cut-down MuseScore_General and FluidR3 sound banks (MIT), Lucide icons (ISC) and the Fraunces and DM Sans typefaces (OFL), each with its licence.
- `tools/trim-soundbank.mjs`: rebuilds the cut-down sound banks from MuseScore_General.sf3 and FluidR3_GM.sf2; a drum kit is cut down to the drums that are played.
- `tools/story-lab.cjs`: runs stories through the reader, the tree and the music without a browser and measures the result (limbs touching, moments heard out of order, clashing notes, voices, print fit); writes a digest, a drawing and a MIDI file for each.
- `tests/story-corpus.cjs`: sixty well-known short stories, retold, with their saved AI readings: every one must grow a tree whose limbs keep clear and whose music follows the story.
- `tests/model-and-mesh.cjs`: graph, geometry, pitch-scaling and archive checks.

Local scripts and the stylesheet are requested with a shared `?v=` number (in `dist/index.html`, the worker start in `dist/app.js`, and `dist/export-worker.js`). Raise it when you change those files, so a browser never mixes a cached old script with new ones; `tests/shell.cjs` checks that the numbers match and that every element the scripts look up exists.

Run meaningful model/geometry checks with Node:

```sh
npm test
```

Tests cover all nine block shapes, split halves and upright print pieces, the note valve envelope, mirrored and extreme-size examples, root base, connector geometry output, coordinate finiteness, closed edge topology, positive volume, binary STL layout, design validation, and pitch scaling. `tests/story-corpus.cjs` grows a tree and a piece from each of sixty well-known short stories (in a few sentences and in a few hundred words, read by the offline reader and from a saved AI reading) and checks that limbs keep clear, every part fits the bed, moments are heard in story order, and voices and clashes stay few. Browser checks exercise editor operations, branching, audio controls, saving/reloading, and component-file generation. The music in the story tests was judged from its notes and measurements, not by ear. No physical print or acoustic calibration has been performed.

## References

- [UNSW: Open versus closed pipes](https://www.phys.unsw.edu.au/jw/flutes.v.clarinets.html)
- [UNSW: Flute acoustics](https://www.phys.unsw.edu.au/jw/fluteacoustics.html)
- [Ali Miharbi: Wind Organ](https://www.delfinafoundation.com/whats-on/an-installation-for-horniman-gardens-by-ali-miharbi/)
- [teardown: 3D simulators you can take apart](https://github.com/elvarofficial/teardown)
- [Prusa: First print with a slicer](https://help.prusa3d.com/article/first-print-with-prusaslicer-3-0-0_1079761)
- [Prusa: Modeling with 3D printing in mind](https://help.prusa3d.com/article/modeling-with-3d-printing-in-mind_164135)

## People and their trees (a shared site)

On a shared site, a helper signs in and starts a tree for each person who shares a story. The person is given a card with a QR code and a short code, and needs no account.

- **Before sharing the site**, set `HELPER_PASSWORD` in `.env` or the host's settings. Without it, anyone who can reach the server has helper access, including the list of people, what is written about them, edits, removal and AI features.
- **Sign in.** Open **People’s trees** on Home, allow the sign-in cookie and enter the helper password under **For helpers**. `/home?people` opens the same window.
- **Start a tree.** Choose **Start a tree for someone new**. Everything about the person is optional: a name or nickname, where they are from, a few words about them, a favourite colour, the picture style and music they like, an email, a phone number and a note for helpers. **Start their story** opens the editor for their story. If trees are saved in this browser, one of them can be used as the person's tree instead.
- **Save.** In the editor, **Save & exit** updates the person's tree on the server and returns to the list. Leaving with unsaved changes asks first.
- **What the choices do.** The picture style and the music become the starting choices when the story is read, and can still be changed before growing. Where the person is from and the few words about them go to the AI reader with the story, to help it choose the scene and music. The colour is shown beside their name and frames their card.
- **The card.** **Card** opens a printable card with the QR code and the short code (like `ABCD-2345`). Scanning the QR code opens the tree in the viewer. So does typing the code under **People’s trees** on Home, or the link `/viewer?tree=…`.
- **What stays private.** The link, QR code and short code open that one tree and its story. Everything written about the person is shown only to signed-in helpers. Nobody can list the trees without signing in. After 12 wrong codes from one address, codes stop working from that address for 15 minutes. **Remove** stops the card working and moves the tree to `trash/` on the server.
- **Who can use AI.** The AI readers and the painter work only for a signed-in helper, so a shared link cannot run up the bill.
- **Storage.** Trees are kept in `DATA_DIR` (default `./data`, git-ignored). Paintings are kept there too once `DATA_DIR` is set. Set `HOST=0.0.0.0` to listen beyond localhost.
- **Hosting on Render.** `render.yaml` sets up one web service with a 1 GB disk at `/var/data`. You enter `HELPER_PASSWORD`, `ANTHROPIC_API_KEY` and `OPENAI_API_KEY` in Render's dashboard.
