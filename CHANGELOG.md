# Dodona changelog

## V7 · The Dodona workspace · December 30, 2026

- Reworked wildlife models, foot placement, flight, swimming and materials. [Compare the previous and current animals](docs/wildlife-v7/README.md), including the cat walk in motion.
- Fixed repeated silhouettes under animals and other thin objects in WebGPU and WebGL. The contact shading now varies its samples across pixels and filters them by depth.
- My trees opens directly to saved work. The empty page has an original botanical drawing, New tree and Open a design. The tutorial and optional sign-in cookie no longer interrupt each other.
- The desktop editor has two collapsible panels and a shared playback bar. Moments lists branches in score order. The phone layout keeps the scene above the editing tools.
- Score groups printing, notation, instrument data, recordings, video and pictures under Export.
- Woods separates Arrange, Listen and Print. The parts library groups real pieces by engraved prefix, with search and counts for each family.
- Source Sans 3 and Source Serif 4 are served locally. Titles, stories and controls share the same typography across the website, including cards and dialogs.
- Removed repeated instructions. Warnings about shared data, external readers and unsaved changes remain at the point of use.

- A musical D replaces the green tile across the site, printed cards and browser icons. Red ink is the new default accent. Previous accent choices remain available.
- Opening a tree shows its title and a matching still or an ink drawing. Woods shows the connected layout and the tree being prepared. The Plan fallback is still available on a slow start.
- Example categories show scene stills beside catalog details. The printed card follows the branch paths in the saved design.

[Design notes and screenshots](docs/ui-v7/README.md) · [Second interface review](docs/ui-v7/review.md)

## V6 · Modular printing · December 30, 2026

- Added **Parts library** on Home with 250 reusable parts in ten families. All 25 B branches now have curved, tapered forks and inclined joints. A dot above the ID identifies the angled revision. Earlier flat B parts seat differently.
- Added F01–F25, a family of wide leaf sprays. Automatic placement checks the surrounding wood and foliage at 30° intervals and retains smaller leaves in tight spaces. The **Use wider leaf sprays** setting is saved with the design.
- Full trees and bonsai always assemble from stock. Angled joints carry a bend through the crown. Growth stage, species and story moments guide the silhouette. Swaps persist with the design.
- Replaced the four display print modes with **Print colors together**. Mixed-color 3MF plates and single-color STL or 3MF plates use identical pieces. The preview shows their placement and filament slots. The wind instrument retains its own fittings.
- Added bin quantities, an illustrated offline assembly sheet, a two-piece joint test and bed checks for printer profiles or custom dimensions. Stock parts keep their scale on every printer.
- Preserved the V5 application at `0a747b6`. The new physical system uses a 12-sided joint shared by both sizes. Existing story-section keys and wind fittings are separate systems.

## V5 · Walkable Woods

The first shared 3D world for Woods landed in `ac75d69`. The December 21, 2026 release includes the portal, mine, bridge and volcano fixes through `7ee722e`. Compared with the V4 application at `984bbc8`, 36 files changed, with 6,793 lines added and 426 removed. These counts exclude the changelog and Render configuration.

### Story-shaped prints · December 27, 2026

- Added a saved, reproducible morphology profile from reviewed moments. Persistent threads, transitions and intensity now affect leader strength, secondary branching, crown density, blade proportions and bark development. The living view and solid print use the same profile.
- Solid foliage uses the existing leaf outlines, with stalks, alternate/opposite placement, curved blades, rounded needle bundles and palm fronds. Removable foliage pads follow the selected species.
- Added physical fissures, irregular bark plates and horizontal markings, fading toward young growth. Small branches grow toward available points inside each moment's crown. Voice leaves keep their foliage instead of becoming bare stumps.
- Added export tests that isolate leaf outlines and bark relief, and ensure wording-only edits preserve geometry. Story modules keep their fixed connectors and neighboring geometry when a moment's intensity changes.
- Whole tree and Bonsai now derive their main limbs, trunk bends, branch reach and open endings from reviewed story threads and moments. The print panel explains the mapping.
- Replaced rounded foliage lobes with fewer flattened solid blades and added narrower, irregular bark ridges. Story modules keep their joint positions while reflecting moment intensity, turning points and thread directions.
- Added mesh silhouette, deterministic wording and connectivity checks for story-derived geometry. Physical print and recognition testing remain outstanding.

### Play together · December 26, 2026

- Woods now defaults to a single composition with simultaneous melodies, one shared accompaniment and a group ending. Connections and shared story details can inspire new musical material.
- Follow the participating trees in the map and 3D view, read the current theme, and download the performance as MIDI. Both sequential modes remain available.

### Printable trees · December 26, 2026

- Added Full tree and Bonsai display models with tapered growth, exposed roots, branching crowns and printer-aware sizing. The hollow instrument and wind preview remain available.
- Whole tree exports a watertight STL or one multi-material 3MF assembly. The pot or plinth has its own third material. Colors and print choices travel with the design.
- Full tree now offers removable story modules. Select one moment for a replacement STL or 3MF, or download the entire numbered kit. A two-piece fit test uses the same D-shaped key and adjustable socket clearance.
- By material exports a ZIP of flat-bottomed parts with a copy count and assembly instructions. The preview shows the adapted branch seats and leaf pads.
- Added mesh and export tests. Run `node tests/tree-print.cjs --all` to check both sizes and assembly methods for all 28 species.

### Listen together · December 24, 2026

- Woods now preserves each story’s key, tempo and layout tuning by default. Shared playback remains available for collections with a common key and tempo.
- The player shows the current story section, ensemble and next connection. It prepares the next entry while the current one plays and waits for playback to finish before advancing.
- See [Woods playback](WOODS-LISTENING.md) for the example audit, design decisions and limits.

### First-person movement · December 23, 2026

- Walk now defaults to a brisk human pace. Enable **Jog by default** to restore the previous travel speed. Shift still sprints. Both the viewer and Woods use these controls.
- Boots plant, roll off the toes and adjust to slopes. The hiker takes alternating steps on standing turns. The shoulders, hips and arms respond to acceleration, direction and pace. Raised urban tree beds support both feet.
- Looking down during forward travel now shows the hiker leaning into each step. Boots land closer beneath the hips and the opposite arm comes forward as the knee rises.
- Updated mouse and touch rotation, stair smoothing and camera lean. **View bobbing and lean** and **Reduce motion** control secondary camera effects. High and Ultra allow active first-person turns to follow the display refresh rate.
- See the [motion study](RENDERING.md#first-person-movement) for references, measurements and test conditions.

### Ground detail and motion · December 22, 2026

- Forest undergrowth now gathers around logs, stones and fern patches. Deserts have small succulent colonies, and rock fragments collect on banks and stony slopes. Rebuilt both rock models in Blender and varied the grass silhouettes.
- Closed gaps at street corners. Added tactile paving, lamp fittings, leaf drifts, gravel and track fasteners. Corrected the height of the rails over the sleepers.
- WebGPU reuses buffers during motion and checks building and plant visibility independently for the camera, lights and reflections. Woods now selects plant detail in each habitat's local coordinates.
- Across five moving-camera tests, new GPU buffer allocations dropped from 1,832 to 67. Median time between frames stayed at 20 ms. The [ground detail study](RENDERING.md#ground-detail-and-motion) covers measurements, tradeoffs and sources.

### Models and geometry · December 22, 2026

- Rebuilt cars in Yellow Lines and The Orange Vest. Two body styles share parts, with open wheel arches, curved glass and collision shapes for the hood, cabin and rear deck. City and railway squares gained slatted benches with iron frames and matching bins. Five example thumbnails now show the changes.
- Replaced the six spheres in each blossom with folded petals and a raised center. The outer reef now draws colonies in groups and changes their detail with viewing distance. Smooth rock surfaces share vertices while fractures keep distinct normals.
- Packed WebGPU vertex data and kept short indices where possible. Across eight comparison views, estimated vertex and index storage fell by 22–41%. See the [asset study](RENDERING.md#models-and-geometry) for methods, tradeoffs and measurements.

### Light and materials · December 22, 2026

- In WebGPU, nearby streetlights cast individual shadows and rain brings out reflections in the pavement. Backlit leaves transmit sunlight, and distant hills pick up the colour of the sky. Try **High** with the **Photo** or **Realistic** filter.
- Bright windows, lanterns and waterfalls gained finer detail. Lights spread more smoothly and objects sit more convincingly on the ground in both WebGPU and WebGL, including Woods.
- The [rendering notes](RENDERING.md) explain the research, quality settings and frame timing checks, with scenes to try.

### Thematic development · December 22, 2026

- Each story can introduce a second theme, develop it through shorter fragments or longer notes and later combine it with the first. The melody can enter after the accompaniment. Repeated images in the text help place the returns.
- The final phrase approaches the tuned leaf in its actual octave. Across all 116 examples, the chord sequences and 153 printed leaf pitches stayed the same. The composer leaves hand-edited notes in place.
- The 116 example songs now use 93 opening rhythms and 34 different schedules for returning to the opening. The [listening guide](MUSIC.md) gives exact bars to compare and explains how to run the new music audit.

### Music · December 22, 2026

- The lead now plans a line across changes of instrument. Short fragments of the opening return inside phrases, while longer rests and held notes mark stronger endings.
- Jazz piano follows the preceding chord voicing. Faster swing brings the offbeat closer to even eighths. The score cursor uses the same timing as sampled playback.
- The accompaniment leaves room for busy solos. A longer swell and release connects story moments within a phrase.
- All 116 example melodies and MIDI performances changed. Each still follows the original chord sequence. Examples and Woods generate audio from the current score when played. See the [listening guide and research notes](MUSIC.md).

### Explore connected stories

- Explore up to 12 saved trees in a single landscape. Select a tree to start Walk, follow the story connections or switch to Map for an overview.
- Arrange habitats in Layout, choose their spacing and rebuild the terrain. Browse 17 example woods by name and size. Switching away from an unchanged example skips the replacement prompt.
- Woods uses the Viewer's WebGL lighting, shadows, reflections and story filters. Weather, terrain and colours blend between habitats. Automatic scenery selection considers the entire collection before choosing a specialized background.
- Matching habitats can share a seabed, planetary landscape, roof network or underground galleries. Mixed woods use lakes, enclosed lifts, gondolas, spacecraft and walkable entrances to reach different elevations.

### Follow the paths

- Connected caverns mix winding rock tunnels and timbered mine galleries. Their slopes, rails and map lines follow the same routes. Lantern light stays with each fixture as you walk.
- City streets run between blocks and below rooftop gardens. Station cafés have brick paving. The shared reef has coral banks, kelp and sand channels between the trees.
- Floating islands use wooden zipline handles. Press E or tap at a platform to ride.
- Trails follow the saved links, even after rearranging a wood. Map and 3D use the same routes and crossings. River bridges, logs, stepping stones, obsidian causeways and refinery catwalks meet the paths on both banks.
- Railways and rivers extend beyond the walk boundary. Waterfalls join the downstream channel. Winter ice fractures into drifting pieces that respond to contact with the walker.
- Cave, mine and tomb entrances have lined stairways. The Backrooms doorway shows the space beyond it. Fixed black frames at close viewing angles and reduced stalls when crossing thresholds.
- Mine rails curve into a gated side tunnel. The stair cable hangs from the timber supports. Volcanic smoke rises and drifts, and lava cools into a fractured crust at the lower basin.

### Rendering and controls

- View mode and Edit mode share a toolbar position, button style and keyboard behaviour. Home uses the same eye and pencil icons on saved trees.
- Settings sliders share a single design across all pages. Home gives search and sorting separate rows on narrow phones.
- Added independent lighting distance controls for WebGL and WebGPU, plus a render quality control in Woods.
- Unified rooftop skylines, enclosed elevator cabins and corrected roof surfaces. Stabilized painted views during camera movement and reduced distant foliage detail in large woods.

## V4 · Wildlife, Walk and the last 2D Woods map

V4 preserves the application from December 20, 2026 at `984bbc8`. It is the last commit before `ac75d69` introduced a shared 3D world for Woods. Individual trees already have a 3D Editor, Viewer and Walk mode. Woods connects stories on a 2D map, plays their music together and exports the docking kit.

The application changes from V3 at `f19411e` span 149 files, with 2,685 lines added and 248 removed. These counts exclude the changelog and Render configuration.

- Added animated visitors matched to location, season, weather and time. Deer, camels and six-wheel rovers follow ground routes. Birds bank and flap, while ducks disturb the water.
- Added two-way Walk contact for mobile visitors and individual reef fish. A heavier animal or vehicle displaces the player more than a small swimmer does.
- Expanded location variations beyond the editable prop list. Examples include a working fjord waterfront, an expedition base, cable crossings, gardens and a greenhouse library. Paths reserve space in nearby vegetation.
- Extended city streets with more building fronts and distant windows. Kept the Backrooms camera inside the three-storey atrium and sealed gaps beyond the wallpaper and ceiling.
- Rendered new example previews for all 116 variations across 54 locations.
- Moved example browsing back under New tree and removed the six featured trees from Home.
- My trees now stores 3D previews in the browser and creates missing previews for older saves.
- Smoothed Walk camera movement, tightened collision shapes around props and buildings, and restored the native mouse cursor and sensitivity when pausing or leaving Walk.
- Refined animal proportions, foot placement and wing movement, including the railway café cat. Added rooftop detail and corrected window fittings that crossed lit panes.
- Walk now takes mouse capture on centered Start and Resume buttons. Escape restores the native pointer at that click with normal sensitivity.
- Removed the separate soil hill under living trees. Grass, roots, leaves and footsteps now follow the same terrain. Reeds follow the waterline.
- Added a shadow distance setting and fixed slider fills when reopening settings.

## V3 · Home, Viewer and Walk

The previous V2 branch ended at `f19411e` on December 20, 2026. That snapshot is preserved here. The comparison with editor-only V2 spans 52 files, with 4,922 lines added and 756 removed.

- Added the Home library, separate Editor and Viewer pages, a tutorial and switching between unmodified examples.
- Added first-person Walk with pointer lock, sprinting, jumping, settings and a skeletal player with an optional visible body and a shadow.
- Added object collision, water wakes, independent oars, drifting leaves and walkable winter ice.
- Added individual fish motion and underwater lighting. Made terrain cast shadows and placed feet and props on the visible triangles.
- Brought in the material fix for fading objects, personal trees, optional details, short codes and autosave. Added sample trees and example Woods to explore from Home.

## V2 · Last editor-only release

This December 19, 2026 snapshot at `48b8c89` opens directly in the editor. It is the parent of `1b6c8c4`, which introduced Home and Viewer. The comparison with V1 spans 169 files, with 4,983 lines added and 561 removed. The archived application is unchanged. At the time of archiving, its Render Blueprint pointed to the production branch then named V4.

- Renamed the site Dodona and introduced WebGPU alongside WebGL, adaptive quality and streamed ground detail.
- Reworked the coast, volcanic terrain, urban settings, water and atmospheric lighting. Corrected shadow bounds and tied precipitation to wind.
- Made hidden labels leave a natural tree silhouette. Falling foliage starts on the tree.
- Updated themes, Card, Woods and the example library with rendered scene previews.

## V1 · Living scenery

This is the December 19, 2026 rendering snapshot at `c67ebd6`. It contains 13,234 nonempty source lines across 58 files. Comparing the tips of prototype-3.0 and V1 gives 20 changed files, 864 added lines and 562 removed.

These snapshots diverged at `2e9f81d`. The rendering branch added 728 lines and removed 216 across 11 files from that shared point. It introduced a nature module, more varied foliage, terrain shading, flowing water and more detailed materials on scenery and props. Scene tests expanded to check placement and surface contact.

The other branch continued developing personal tree accounts and autosave. V1 still uses the earlier resident workflow. The personal-tree changes came back into the release line in V3.

## prototype-3.0 · Stories, scores and sharing

The former `full-version` snapshot at `ec53c56` from December 19, 2026 contains 12,925 nonempty source lines across 57 files. The comparison with prototype-2.0 spans 132 tracked files, with 32,771 added lines and 886 removed across all text files.

- Introduced story interpretation, named examples, different tree species, rendered settings and painting styles.
- Connected each story to its score and expanded the instrument, tuning and playback controls.
- Added a preview of the assembled instrument, fabrication checks, print plates and electronics guidance.
- Added hosted storage, Woods, personal trees, QR cards, short codes and autosave.

## prototype-2.0 · A 3D instrument

The former `wind-music-arduino` snapshot at `94ad5b7` from December 5, 2026 contains 1,152 nonempty source lines across 12 files. The comparison with prototype-1.0 spans 25 tracked files, with 3,217 added lines and 80 removed across all text files.

- Added a 3D stage, visible tree anatomy and a translucent editing interface.
- Added wind-driven melodies with Tone.js, wind sound and an Arduino wind sensor sketch.
- Kept the modular design and component export workflow.

## prototype-1.0 · Modular wind tree

The first editor let people assemble life events into a tree, hear wind-driven sound and export individual STL components. This is the former `main` snapshot at `a74bd91` from October 23, 2026. It contains 180 nonempty source lines across 8 files.

The prototype numbers follow the size of these snapshots. Counts use nonempty lines in tracked JS, MJS, CJS, HTML, CSS, Arduino, C++, header and Python files, including tests and tools. Vendor code, generated folders and previews are excluded. Compact formatting makes line counts an approximate measure of scope.
