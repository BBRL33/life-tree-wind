# Dodona changelog

## V4 · Wildlife and expanded locations

- Added a Layout map to Woods. Connected loops form rings. Drag habitats or use the arrow keys, choose a habitat size and select Connect trees to rebuild the landscape.
- Added nine Woods backgrounds with automatic matching, walking paths, railway stops and gradual blends between story filters.
- Choose for me now checks the entire collection before choosing a specialized background. From roofs to stars starts in the city.
- Matching habitats share rooftop footbridges, island gondolas, underground galleries, a seabed or a planetary landscape. In a mixed wood, walk down the stairs to caves, mines and tombs. Approach the yellow doors to see and enter the Backrooms.
- Added carved gateways, crystal and ice tunnels, and a burial hall with bronze coffins, jade seals and suspended chains.
- Rooftop gardens now share one skyline with consistent windows and lighting. Mixed woods use an enclosed lift with a floor display, moving doors and a two-sided cabin.
- Browse 17 example woods with preview images, search and a habitat size filter. Try Above the avenue, The last gondola, Beyond the lanterns and Between the reefs.

- Woods now shares the viewer’s WebGL lighting, shadows, water reflections and story filters. Select a tree or its number to move closer. Use Show all trees to return to the whole landscape.
- Added local weather, animated wildlife, detailed planting, waterfalls, city blocks and rooftop skylines. Cave walls and atrium galleries clear the orbit camera and stay solid in Walk.
- Added Render quality to Woods settings. Distant trees use fewer leaves to keep larger collections manageable.
- Woods brings up to 12 saved trees into one walkable 3D landscape. Select a tree to choose a starting point, or switch to Map for the story connections and shared music.
- Joined the 54 locations with blended terrain, shorelines, paths and entrances. A coral shelf sits beneath a lake you can walk into and out of.
- Added a rooftop elevator, a sky lift and spacecraft for lunar and alien trees. Press E or tap the ride button near a landing to travel in either direction.
- Added three example woods to explore the new routes. Try Two sides of the water, From roofs to stars and Below the streets.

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

This December 19, 2026 snapshot at `48b8c89` opens directly in the editor. It is the parent of `1b6c8c4`, which introduced Home and Viewer. The comparison with V1 spans 169 files, with 4,983 lines added and 561 removed. The archived application is unchanged. Its Render Blueprint explicitly points the hosted service at V4 so the archive cannot replace the live app.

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
