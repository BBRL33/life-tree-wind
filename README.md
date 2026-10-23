# Life Tree — Build, Listen, Make

Build a tree from life-event blocks, hear an illustrative wind-driven soundscape, and export modular shape prototypes for 3D printing.

Live app: https://life-tree-wind-study.fairy-dune-5899.chatgpt.site

## Build

Select an open **+**, then choose Growth, Success, Failure, Conflict, Sadness, Friendship, Hope, Pause / block, or Voice leaf. Friendship creates two outlets. Pause and Voice leaf finish a path. Every block can be renamed, annotated, resized, or mirrored. Remove a branch and use Undo to restore it. Start a new tree or try the example.

The tree is a rooted graph, limited to 48 blocks. Every inlet has one parent and every outlet accepts one component. The app validates loaded designs against duplicate IDs, missing or occupied ports, disconnected roots, and cycles. Block sizes change geometry while connector dimensions remain shared.

## Listen

Attach Voice leaves to hear terminal paths. Wind speed, direction, and gust variation change their response. Estimated pitches use independent quarter-wave root-to-leaf paths at 20°C, with a small mouth correction. Audition octave shifts are explicitly preview-only and do not resize printed parts.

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

Save stores the design only in the current browser. Download a JSON design for a portable backup; Open loads that JSON again. Labels and memories are not sent to a backend. The earlier wind-study storage key is not overwritten. Optional Google Fonts are requested externally, with local font fallbacks.

## Run locally

No build step, package installation, backend, or API key is needed. With Python 3 installed:

```sh
python3 -m http.server 8000 --directory dist
```

Open http://localhost:8000 and click **Listen** to enable Web Audio. HTTP localhost or HTTPS is recommended for worker and file-download support.

## Source

- `dist/model.js`: graph validation, life-event paths, connection layout, dimensions, pitch estimates.
- `dist/app.js`: editor, local persistence, wind animation, audio and export interactions.
- `dist/mesh.js`: implicit solids, marching tetrahedra, mesh checks, binary STL and uncompressed ZIP writer.
- `dist/export-worker.js`: component-kit generation and assembly notes.
- `dist/index.html`, `dist/style.css`: responsive interface.
- `tests/model-and-mesh.cjs`: graph, geometry, pitch-scaling and archive checks.

Run meaningful model/geometry checks with Node:

```sh
node tests/model-and-mesh.cjs
```

Tests cover all nine block shapes, mirrored and extreme-size examples, root base, connector geometry output, coordinate finiteness, closed edge topology, positive volume, binary STL layout, design validation, and pitch scaling. Browser checks exercise editor operations, branching, audio controls, saving/reloading, and component-file generation. No physical print or acoustic calibration has been performed.

## References

- [UNSW: Open versus closed pipes](https://www.phys.unsw.edu.au/jw/flutes.v.clarinets.html)
- [UNSW: Flute acoustics](https://www.phys.unsw.edu.au/jw/fluteacoustics.html)
- [Ali Miharbi: Wind Organ](https://www.delfinafoundation.com/whats-on/an-installation-for-horniman-gardens-by-ali-miharbi/)
- [Prusa: First print with a slicer](https://help.prusa3d.com/article/first-print-with-prusaslicer-3-0-0_1079761)
- [Prusa: Modeling with 3D printing in mind](https://help.prusa3d.com/article/modeling-with-3d-printing-in-mind_164135)
