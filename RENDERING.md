# Rendering and movement in Dodona

## First-person movement

To inspect the animation, open **The Last Train**, start **Walk**, then choose **Show body in Walk** in Settings. Look down and walk across the pavement joints. Watch the foot nearest a joint as the body passes over it. Try a quick glance to one side, then a larger turn. The head follows the glance. The shoulders and feet catch up on the larger turn. The head and neck remain visible only to the shadow pass.

### How the movement works

1. **Start with travel.** Ubisoft's [motion matching presentation](https://www.gdcvault.com/play/1022985/) describes choosing motion from a large animation library. [Epic's Lyra sample](https://dev.epicgames.com/documentation/unreal-engine/animation-in-lyra-sample-game-in-unreal-engine) combines distance matching and stride warping. Dodona uses its existing procedural skeleton. It measures distance after collision handling and uses it to advance the legs and camera together. Slipping on ice, jumping and swimming have separate rules.
2. **Set a plausible pace.** A [review of 35 studies of outdoor walking](https://pubmed.ncbi.nlm.nih.gov/33030707/) reports a fast walking average of 1.72 m/s and about 127 steps per minute. Dodona's default is 1.78 m/s at roughly 127 steps per minute. At the old pace of 3.28 m/s and 108 steps per minute, a single step would have covered 1.82 m. The new jog covers the same distance with about 162 steps per minute. Sprinting still reaches 5.84 m/s.
3. **Anchor the boot.** [Daniel Holden's foot locking study](https://www.theorangeduck.com/page/inverse-kinematics-foot-locking) discusses contact targets, two-bone inverse kinematics and releasing constraints. Here the stance target stays in world axes as the character moves over it. The ankle rolls around the heel and toe, and the knee bends to meet the target. Each boot samples ground at both ends. A rapid reversal releases the lock and the remaining offset decays over the swing. For a standing pivot, one foot moves while the other supports the body.
4. **Turn in layers.** [Epic's pose warping documentation](https://dev.epicgames.com/documentation/unreal-engine/pose-warping-in-unreal-engine?lang=en-US) describes distributing rotation through the spine. In Dodona the legs respond to the resolved path and the upper body turns toward the gaze. The neck has a limited range. Acceleration, braking and a change of heading affect the pelvis and chest. Elbows and wrists follow the shoulder with a phase offset.
5. **Keep aim responsive.** [Léna Piquet's first-person camera study](https://www.froyok.fr/blog/2018-06-true-first-person-camera-in-unreal-engine-4/) covers update order and head stabilization. Dodona keeps aim independent of the animated joints. Small mouse and touch motions apply immediately. Extra motion from a fast sweep is consumed at the next frame, with a limit for extreme spikes. Nothing remains queued after that frame. Sharp movements during pointer capture or a large burst can still be limited deliberately.
6. **Soften movement around the aim point.** The stair response uses a critically damped spring, as described in [Holden's spring guide](https://www.theorangeduck.com/page/spring-roll-call). A small secondary camera roll follows moving turns. The view levels when you stop. Following [Xbox accessibility guidance on camera movement](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/117), both disabling bobbing and enabling reduced motion remove the extra roll, nod, bob, automatic slope tilt and landing dip. Physical jumps and changes in floor height remain visible.

### Contact and camera checks

For a first-person check, look all the way down during a jog and then hold Shift. The hips and spine lean forward with speed. As the leading knee rises, the opposite hand comes forward. The boot starts sweeping back just before contact. The camera stays independent of the animation, and looking down leaves the foot targets in place. On level ground, the running ankle should pass close to the vertical line below the eyes.

Measured on December 23, 2026 with the old rig from `3b6907c` and the revised rig. For a fixed-speed, straight, level route, sample at 120 Hz for three seconds and discard the first second. Only compare consecutive frames where heel and toe are both within 14 mm of the ground. Sum the horizontal displacement of a fixed point midway along the sole and divide by the measured contact time.

| Speed | Previous sole drift | Revised sole drift |
| --- | ---: | ---: |
| 3.28 m/s | 2.08 m/s | 0.0019 m/s |
| 5.84 m/s | 1.65 m/s | 0.0016 m/s |

These are measurements of the steady flat part of stance. The swing, heel roll, a sudden stop and turns on uneven terrain have different contact conditions. Shortening a step near a wall and reaching over a sharp ledge can still produce some visible movement.

`node tests/workspace.cjs` checks the rig, flat-foot drift, uphill stance, turn support, camera sensitivity, input bursts, jumps and reduced motion. `node tests/woods-world.cjs` covers the crossings at walking and jogging speeds. `node tests/scene-layout.cjs` checks the starting positions and routes out of all example scenes.

## Light and materials

Start with **WebGPU** and **High** in the editor or viewer. Choose **Photo** or **Realistic** for the full lighting treatment. Compare the same story, weather and camera angle at different settings. Wind and wildlife can move between runs.

| Story | Where to look |
| --- | --- |
| Yellow Lines | Move past the red car. Reflections track the windows across the wet road and break up where the pavement is rough. |
| The Last Train | Look under the benches and around the streetlamp bases. Turn away from a shadow caster while keeping its shadow in view. Compare the light, blinds and curtains in neighbouring windows. |
| The Bear in Act Two | Move around the canopy with the sun behind it. Look at how the backlit leaves separate from the shaded foliage. |
| The Blue Poncho | Compare the strands of falling water, the lamps on the left and the edges of branches against the sky. |
| The North Ridge | Look toward the sun and then away from it. Compare the colour of the hills at different distances. |

## What transferred from game rendering

**Shadow and indirect light.** [Activision's research on ambient occlusion](https://www.activision.com/cdn/research/PracticalRealtimeStrategiesTRfinal.pdf) relates the horizons around a surface to how much indirect light reaches it. [Intel's XeGTAO notes](https://github.com/GameTechDev/XeGTAO) discuss failure cases around thin geometry. Dodona reconstructs nearby surfaces from depth, favours the closer neighbour on each axis for normals, and searches a short distance along each screen direction. It keeps the highest obstruction in each direction. A small amount of nearby colour returns to the shaded area. The half-resolution result is blended using depth to preserve boundaries. This is an approximation. Only surfaces in the camera image contribute to that colour.

**Direct light.** A bench can cast a shadow even when it is outside the camera frame. For nearby spotlights the renderer checks the scene from each lamp's perspective, writes the closest depths into separate tiles of one texture and compares them when shading the scene. The maps fade between 26 and 48 scene units from the camera. A short screen-space contact test covers light sources without a full shadow map. Dense instances of small plant parts use fitted shapes for the local shadow pass. Their visible meshes and sunlight shadows keep the original geometry.

**Material response.** [Brian Karis's Unreal Engine shading notes](https://de45xmedrsdbp.cloudfront.net/Resources/files/2013SiggraphPresentationsNotes-26915738.pdf) and the [Filament material model](https://google.github.io/filament/main/filament.html) informed how roughness changes reflected light. Sun and lamps use a GGX highlight with masking and angle-dependent Fresnel response. Surface grain changes the reflection locally. [Guerrilla's vegetation work on Horizon Zero Dawn](https://media.gdcvault.com/gdc2018/presentations/gilbert_sanders_between_tech_and.pdf#page=62) informed the dependence of leaf transmission on the material, light direction and viewing angle.

**Wet ground.** In rain, opaque road and paving materials mark where a film of water can collect. Taking the depth test idea from [McGuire and Mara](https://jcgt.org/published/0003/04/04/), Dodona traces a reflected ray against the camera depth buffer. It uses up to 24 steps and four refinements. It rejects implausible depth jumps, softens the reflection with roughness and fades near the frame edge. If the reflected object leaves the image the underlying sky response remains. This is a separate effect from the water surface's planar reflection.

**Distance and bright light.** [Epic's sky atmosphere documentation](https://dev.epicgames.com/documentation/en-us/unreal-engine/sky-atmosphere-component-in-unreal-engine) describes aerial perspective. Dodona approximates it from outdoor distance, height and sun direction. [Jorge Jimenez's presentation on Call of Duty](https://www.iryoku.com/next-generation-post-processing-in-call-of-duty-advanced-warfare/) informed the bloom pyramid. Progressively smaller images spread bright light at several scales. A soft threshold retains lamp colour. The [Khronos PBR Neutral implementation](https://github.com/KhronosGroup/ToneMapping/blob/main/PBR_Neutral/pbrNeutral.glsl) illustrates how highlights can lose saturation gradually. Dodona keeps its own tone curve and artistic filters.

## Quality and cost

| WebGPU setting | Photo and Realistic |
| --- | --- |
| Low | Basic material shading. Skips the extra contact and bloom buffers. |
| Medium | Six directions with two depth samples each for contact shading. Up to four bloom levels. |
| High | Eight directions with three samples each, up to five bloom levels, wet pavement reflections and up to eight local spotlight maps at 384 pixels per side. |
| Ultra | The same local effects with 512-pixel spotlight maps and a larger underlying render budget. |

On High and Ultra, the main camera uses four samples per pixel up to 2.2 million internal pixels. The cap limits the extra colour and depth storage to about 100 MiB. Camera positions stay fixed during sampling. Auto can adjust quality. WebGL, including connected Woods, gets the bloom, contact shading, highlight and shared asset improvements. The spotlight atlas and wet street tracing run on WebGPU. All scenes still use procedural geometry. These techniques approximate light transport within a browser frame budget.

### Checks on December 22, 2026

In headless Chrome on one NVIDIA Lovelace system at 1000 × 736 with WebGPU High, the median interval between draw calls was about 20 ms before and after the changes for The Last Train, The Bear in Act Two, The Blue Poncho and Yellow Lines. Each run used about four seconds of continuous input after warm-up. This measures application pacing, including scheduling. It gives no direct measurement of GPU time. JavaScript draw submission took more time, rising from roughly 0.7–1.3 ms to 1.6–2.2 ms in these runs.

An intermediate build took about 30 ms between draws in Yellow Lines. Five lamp maps drew about 19 million triangles per frame, largely from dense foliage. Using the simplified plant shapes in those depth passes brought that scene back to 20 ms. Larger displays, integrated GPUs and scenes with different geometry can perform differently.

Run `node tests/graphics.cjs` to check the render target lifecycle, pass dependencies, quality changes and small or odd-sized framebuffers. These checks exercise the allocation logic. Use the scenes above in a real browser to verify shader compilation and visual results.

## Models and geometry

### What to model

At walking height, compare the gap between each tire and its fender in **Yellow Lines** with the much longer roof and quarter windows of the wagon in **The Orange Vest**. In **The Last Train**, approach a bench from the side. Check that the frame is open under the seat and that light catches the beveled slats.

- **Silhouette and surface continuity.** [Google's geometry guide](https://developer.android.com/games/optimize/geometry) recommends spending triangles on outlines and managing hard edges through normals. [Ali Ismail's car modeling study](https://www.carbodydesign.com/article/59531-modeling-cars-in-polygons/) shows how a reflection reveals a break in an otherwise smooth panel. In [vehicles.js](dist/vehicles.js), the same wheel centers define both the tire profiles and the arch cutouts. The glass and pillars share a curved surface. Creases and gaskets get separate normals. Four cars reuse two body profiles. Within each car, parts are grouped into five finishes so every bolt or spoke does not add another draw call.
- **Reusable details.** [Insomniac's Sunset Overdrive trim workflow](https://www.gdcvault.com/play/1022324/The-Ultimate-Trim-Texturing-Technique) standardizes how repeated edges and materials are built. Dodona's small procedural equivalent uses one board mesh and one mipmapped wood-grain texture across the bench seats, backs and bin staves. Iron supports and fasteners share batches. Existing scene placement and camera fading are preserved.
- **Plant structure.** [Guerrilla's Horizon Zero Dawn vegetation talk](https://media.gdcvault.com/gdc2018/presentations/gilbert_sanders_between_tech_and.pdf#page=78) treats the detail of individual plant components separately. A blossom in [botany.js](dist/botany.js) now uses 87 vertices and 100 triangles. Five double-sided petal surfaces curl around a pollen center. The previous six closed spheres used 400 triangles. In The Second Moon, 8,937 flowers occupy the same positions with the same animation phases. The geometry for one full pass falls from 3,574,800 to 893,700 triangles.
- **Spatial grouping.** A single batch for the entire outer reef made even distant colonies expensive. [The habitat builder](dist/habitats.js) groups the outer sponges in 18-unit cells, which the camera and shadow passes cull separately. Each level preserves the ten tube centers, tilt, height and open mouths. The closest point on a cell's bounding sphere determines its detail. A cell changes to medium beyond 12 units and returns to full detail inside 10. The far transition uses 32 and 28. The gap prevents repeated switching near a threshold. The extra cells increased camera draw calls in this view from 113 to 130.

### How the geometry is stored

[Meshoptimizer's indexing and quantization notes](https://meshoptimizer.org/) describe the tradeoff between vertex reuse, attribute seams and precision. [Nature.js](dist/nature.js) shares smooth rock corners that agree in position, UV and normal direction. It keeps the original triangle connectivity, sharp fractures and texture seam. The same points are available for Walk collision tests.

In [the WebGPU uploader](dist/gpu-stage.js), positions and UVs retain their 32-bit precision. Normals use signed normalized 16-bit components. Vertex colors and growth distance use half floats. Together these occupy 36 bytes per vertex, down from 48. [WebGPU supports both index widths](https://developer.mozilla.org/en-US/docs/Web/API/GPURenderPassEncoder/setIndexBuffer). Short index buffers with an odd number of indices receive a padding word to satisfy the [four-byte upload alignment](https://www.w3.org/TR/webgpu/#dom-gpuqueue-writebuffer). Draw counts exclude that padding. WebGL shares the geometry improvements and uses its own buffer layout. Fabrication geometry is unchanged.

### Measurements against 5fb9dc4

Each row compares the opening camera of the same viewer example in Chrome at 1000 × 736 on WebGPU High. The first two columns count submitted triangles across the entire frame, including shadow maps, mirrors when present and full-screen passes. The final two columns estimate mesh vertex and index storage in MiB.

| Example | Before, triangles | Revised, triangles | Before, MiB | Revised, MiB |
| --- | ---: | ---: | ---: | ---: |
| Yellow Lines | 11,894,407 | 8,417,019 | 3.58 | 2.80 |
| The Room of Soft Clocks | 3,347,603 | 2,358,803 | 5.59 | 3.69 |
| Ten Quiet Minutes | 8,871,467 | 4,624,469 | 10.80 | 7.06 |
| The Bear in Act Two | 1,811,802 | 1,797,182 | 19.21 | 13.74 |
| The Last Train | 7,531,379 | 5,910,323 | 4.55 | 3.05 |
| The Second Moon | 10,967,456 | 5,605,256 | 12.01 | 8.05 |
| The Tide Marks | 3,531,883 | 3,531,883 | 18.28 | 12.93 |
| The Blue Poncho | 5,231,681 | 5,231,681 | 55.84 | 32.95 |

For each draw, multiply vertex or index count by instance count and divide by three. For storage, count each distinct mesh geometry once under visible scene nodes before camera culling. Multiply its vertex count by the stride and add index bytes rounded up to a multiple of four. This estimate excludes textures, render targets, instance data, temporary buffers and driver overhead. These figures measure geometry cost. Frame rate also depends on lighting, pixel load, CPU work and device limits.

### GPU time

On the same machine, I temporarily enabled timestamp queries in a test copy of the renderer. The interval starts at the first compute pass and ends at the last composite pass. Each build ran twice per scene, with the build order reversed for the second run. Each run includes 90 samples after warm-up. Values are mean GPU milliseconds per frame. Lower values indicate less time on the GPU.

| Example | Before, run 1 | Revised, run 1 | Before, run 2 | Revised, run 2 |
| --- | ---: | ---: | ---: | ---: |
| The Second Moon | 7.45 | 3.97 | 6.21 | 2.72 |
| Ten Quiet Minutes | 4.75 | 3.36 | 4.73 | 3.02 |
| Yellow Lines | 13.11 | 9.52 | 15.87 | 9.41 |
| The Blue Poncho | 7.15 | 6.57 | 5.83 | 5.98 |

Both runs favored the new models in the first three scenes. The waterfall results were mixed. Its clearest benefit is smaller buffers while retaining the rock silhouettes. These short tests on one GPU exclude CPU scene generation, frame pacing and display latency. The shipped app does not request timestamp access.

Run `node tests/graphics.cjs` for buffer precision, padded and large indices, dynamic updates and flower budgets. Run `node tests/scene-layout.cjs` for reef transitions, vehicle placement and collision, stone detail and all example layouts.

## Ground detail and motion

### Where details belong

Start with a feature that changes where something else could grow or collect. A fallen log creates shelter and takes up space. A kerb channels runoff toward a grate. At walking height a few clustered clues make those relationships visible.

- [Guerrilla's procedural placement talk](https://www.guerrilla-games.com/read/gpu-based-procedural-placement-in-horizon-zero-dawn) explains how authored rules can describe whole environments. [Lane and Prusinkiewicz](https://www.algorithmicbotany.org/papers/eco.gi2002.html) examine how distributions at several scales produce plant communities. Dodona chooses sites on the CPU when a story changes. It places logs and stones first, then samples plants near successful sites with separate seeded random streams. The gaps between clusters are deliberate. This is a visual approximation of habitat preferences.
- [Epic's City Sample](https://dev.epicgames.com/documentation/unreal-engine/city-sample-project-unreal-engine-demonstration?lang=en-US) uses spatial data derived from the road network for other systems. Dodona uses its existing crossing, platform, lamp, bench and drain positions to place small features. The supports and the parts they hold share coordinates.
- [Chrome's large scene guide](https://developer.chrome.com/docs/modern-web-guidance/guides/performance/large-scene-rendering) discusses choosing how to batch and cull repeated objects. Dodona groups static geometry at build time. Camera movement only needs to change which groups get drawn. The visibility checks run in JavaScript.

| Area | Placement rule | How cost is limited |
| --- | --- | --- |
| Forest floor | Ferns gather near shelter. Mushroom colonies grow beside logs and damp vegetation outside winter. A log must fit at both ends. | One instanced mushroom mesh with up to 47 specimens at density 1, or 76 in autumn. |
| Desert and rock | Succulents grow in uneven groups near stones. Chips of varying size collect along exposed edges. The granite and slate models have different sloping fracture planes. | Each new family shares a mesh. The budgets at density 1 are 80 rosettes and 240 chips. Blender bakes both stone resolutions offline. |
| Banks and roots | Test the soil height, slope, water and available space for each small plant. Fallen leaves use two surface heights so they tilt with the ground. | Reserve some clusters for the near view without adding a second population. Give small chips contact through placement and shading. |
| Street and station | Raised warning tiles meet the crosswalks and boarding area. Leaves lodge behind seat legs and beside gratings. Tie plates and bolts follow the actual rail gauge. | One mesh for street litter. Studs share a batch and skip shadow passes. The track bed uses a repeating gravel texture and hardware is concentrated near the platform. |

### What happens during a turn

In WebGPU, a large grass field uses one instance buffer in spatial order. The renderer tests up to 64 padded cells against each view and combines adjacent visible ranges. The reflection gets its own test. Small fields and WebGL keep one draw. Ground cover uses bounds that fit both detail levels, and its distance calculation includes parent transforms in Woods. Wide building batches have separate visibility tests for the camera, each lamp, the sun and the water.

Animated geometry can overwrite its vertex buffer when the layout and index data still match. It can also keep the instance transforms when only the vertices move. Frame and lamp bindings survive until their resources change. Every 12 submissions the renderer checks inactive textures and buffers, retiring the oldest above an estimated 32 MiB inactive budget or after 150 unused frames. This trades some memory for fewer uploads when the camera turns back. The budget excludes visible resources, driver overhead and CPU storage.

### Moving-camera comparison against ab9f29a

Measured locally on December 22, 2026 in isolated Chrome, WebGPU High, 1000 × 736 viewport, at device scale 1. Each run warmed up for 12 frames and measured two 144-frame circuits. At angle `a = frame * pi / 72`, the camera followed `x = 2.5 + 5 sin(a)`, `z = 4.8 + 2 sin(2a)` at eye height with ground adjustment, looking six units ahead at twice the angular rate and 1.1 units down. The route stresses changes in visibility. It bypasses walking physics.

Each pair shows the original value followed by the revised value. Buffer counts cover 288 frames. Draws and submitted triangles are per-frame averages across render passes, including reflections and shadows. CPU time covers the draw function. GPU timestamps bracket the first compute pass through final output. The 95th percentile (p95) shows the slower end of typical work. [WebGPU Fundamentals on timing](https://webgpufundamentals.org/webgpu/lessons/webgpu-timing.html) explains why these measures and frame cadence answer different questions.

| Story | New buffers | Draws | Triangles, millions | CPU p95, ms | GPU p95, ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| The Bear in Act Two | 188 → 18 | 410 → 412 | 1.77 → 1.58 | 1.7 → 1.8 | 5.37 → 4.59 |
| Yellow Lines | 88 → 6 | 853 → 490 | 8.16 → 5.22 | 2.1 → 1.7 | 8.85 → 6.09 |
| The Blue Poncho | 717 → 10 | 550 → 555 | 4.67 → 4.41 | 2.8 → 2.4 | 5.44 → 4.92 |
| The Last Train | 72 → 6 | 790 → 483 | 5.60 → 3.14 | 2.2 → 1.7 | 5.96 → 4.33 |
| Ten Quiet Minutes | 767 → 27 | 195 → 195 | 4.19 → 4.19 | 1.5 → 1.1 | 5.70 → 4.06 |

The five routes created 67 buffers in total, down from 1,832. Median time between draw starts stayed at 20 ms. The final runs had no intervals above 28 ms. An intermediate forest run had one 79.9 ms interval, which did not recur in three repeats. GPU timing varies between runs, especially on the reef where submitted geometry barely changed. These short traces cover one machine and steady movement. They cannot predict startup time, display latency or rare stalls on other devices.

Run `node tests/graphics.cjs`, `node tests/settlement.cjs`, `node tests/scene-layout.cjs` and `node tests/woods-world.cjs` to check placement, draw ranges, resource lifetimes and habitat connections. The timing instrumentation stays outside the shipped viewer.
