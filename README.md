# Life Tree — Wind Study

A browser-based sound sketch for an installation representing a teenager's expectations of life: growth, turns, detours, blocked paths, and possibilities. Curved pipe branches and leaf-shaped mouths respond to changing wind.

Live prototype: https://life-tree-wind-study.fairy-dune-5899.chatgpt.site

## Run locally

No build step, package installation, backend, or API key is required. With Python 3 installed, run from the repository root:

```sh
python3 -m http.server 8000 --directory dist
```

Open http://localhost:8000 and click **Start listening**. A browser gesture is required to enable Web Audio.

## Controls

- Wind speed, direction, and gust variation.
- Seven individually selectable curved pipe branches.
- Air-column length, internal diameter, and mouth-facing angle.
- Slit / whistle-edge excitation or a bare, noise-only opening.
- Open or capped far end; mouth obstruction is controlled separately.
- Browser-local design saving and reset.

## Files

- `dist/index.html`: interface and SVG sculpture.
- `dist/style.css`: responsive styling; optional Google Fonts with local fallbacks.
- `dist/app.js`: wind animation, resonance calculations, Web Audio synthesis, and browser-local persistence.

## Acoustic model and limitations

This is an **uncalibrated audible design study**, not a prediction of the exact sound of a fabricated sculpture.

Each visual branch is treated as an isolated cylindrical air-column resonator. The supporting trunk does not acoustically couple branches. At 20°C, the model takes sound speed as 343 m/s and uses an approximate end correction of 0.6 tube radii for each open end. The slit mouth is simplified as an open acoustic end. Fundamental frequency is `343 / (2 * effectiveLength)` for open–open tubes and `343 / (4 * effectiveLength)` for closed–open tubes.

Wind capture versus angle, sound-onset thresholds, tone strength, harmonic balance, and breath noise are illustrative. They have not been measured against a physical tube. Bare openings are modeled as breath noise only, rather than asserting that arbitrary tubes will whistle. Capping a far end changes the modeled resonance; obstructing a mouth reduces the modeled excitation.

The drawing is schematic. Editing an air-column length changes the modeled sound, not the drawn centerline. This version does not solve CFD, actual slit-jet oscillation, bend and taper effects, branch coupling, wind shielding, or vibration of the tube material. Its synthetic sound has not been validated against recordings.

The next physical experiment is one curved tube with an adjustable slit mouth, tested with measured fan speeds and angles. Record onset, frequency, and timbre to calibrate the simulator.

## References

- [UNSW: Open versus closed pipes](https://www.phys.unsw.edu.au/jw/flutes.v.clarinets.html)
- [UNSW: Flute acoustics](https://www.phys.unsw.edu.au/jw/fluteacoustics.html)
- [Ali Miharbi: Wind Organ — wind-powered slit whistles](https://www.delfinafoundation.com/whats-on/an-installation-for-horniman-gardens-by-ali-miharbi/)
- [Web Audio API](https://www.w3.org/TR/webaudio-1.0/)

## Validation

JavaScript syntax checked with `node --check dist/app.js`. Browser checks covered audio activation and stopping, still air, branch selection, obstruction, end-cap tuning, bare-opening mode, direction controls, saving, and restoration after reload.
