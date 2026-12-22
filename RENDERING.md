# Light and materials in Dodona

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
