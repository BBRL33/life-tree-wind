# How the animals move in Dodona

Watch the cat’s front legs as its weight moves forward. In the earlier version the lower leg stretches and the knee has a visible seam. In the revision the shoulder travels forward, the elbow bends and a continuous surface follows the bones. The head still turns while the paws carry weight.

![Four seconds of the original and revised cat walk, with the camera following the body](cat-walk.webp)

The comparisons use Dodona’s own meshes and animations from V7 at `5c2b8ff` on the left and the revised build on the right. Both use the same seed, elapsed time, neutral lighting and viewing angle. The stills are framed to show each silhouette. The animation holds framing fixed relative to the cat. The animals can be at different points in a stride.

## What made them feel artificial

There was a mismatch between the cues. The cat had whiskers and individual toes, yet its glassy eyes sat outside the brow and its leg pieces stretched like rubber. The mammals shared much of one body plan. At a distance, every flyer beat its wings and coasted on almost the same schedule. Up close, butterflies wore the same guard-hair texture as the cat.

These are observations about the artwork and the code. The models are built procedurally in [wildlife.js](../../dist/wildlife.js) and [habitats.js](../../dist/habitats.js). Their appearance alone cannot establish who authored the code. A score from a detector trained on photographs would need validation on game renders before it meant much here. [NIST discusses this dependence on evaluation data](https://nvlpubs.nist.gov/nistpubs/ai/NIST.AI.100-4.pdf#page=39). No classifier was run.

## Mammals

![Earlier and revised cat, fox, camel and ibex](mammals.webp)

- **Shape.** The cat has a reshaped muzzle, eyes under the brow, cheek markings, pale toes and broken stripes that follow the flank. Its tail bends through a continuous coat. The fox has a fuller brush, the camel has a deeper muzzle and the ibex and bighorn have curved ridged horns. Shoulder height, chest depth and flank shape vary by species.
- **Contact.** Every leg samples the path at the time its foot will bear weight. During stance the world contact stays fixed even as travel speeds up or slows down. The elbow or knee follows the intersection of two fixed-length segments. The shoulder can move to take up the remaining distance. [Cat forelimb research](https://pubmed.ncbi.nlm.nih.gov/1164673/) describes the role of scapular motion. [A perception study of animated human movement](https://mprazak.info/assets/sca2011.pdf) motivated checking small slips separately from joint shape.
- **Timing.** Stride length, time on the ground, speed and rest duration vary. A cat blinks and follows a sound with its ears. Grazers can lower the neck for longer. A shallow bend in each route changes the turn rate. The same curve is checked for clearance and used for foot placement.

## Flight and swimming

![Earlier and revised eagle, swallow, butterfly and moth](flight.webp)

- **Flight.** Broad wings, long pointed wings and forked tails now have different outlines. Wrists fold during recovery, the tail trims through turns and short bursts of flapping alternate with glides or folded-wing bounds. The [review of bird and bat flight](https://pmc.ncbi.nlm.nih.gov/articles/PMC5493806/) explains why these pauses differ. Butterflies and moths have distinct forewings and hindwings with veins, margins and pigment on both faces.
- **Water.** Ducks pitch into a feeding dip and leave wakes based on distance travelled. Reef fish hold the head steady while a wave grows toward the tail. Surface normals follow the bend so highlights move with the fin. Fish vary their speed along the group and give one another room during close passes. The design draws on [measurements of swimming in 44 fish species](https://pmc.ncbi.nlm.nih.gov/articles/PMC8670443/) and [observations of speed changes in schooling fish](https://pubmed.ncbi.nlm.nih.gov/21795604/).
- **Light.** Fur, feathers, insect scales, membranes and smooth skin use separate surface treatments. The cat’s eyes have a separate gloss. Fur and feather edges pick up a small amount of the available light, inspired by [research on fibre scattering](https://sites.cs.ucsb.edu/~lingqi/project_page/fur2/index.html). This is a lightweight approximation. Scenery grain no longer changes animal highlights in WebGPU.
- **Surroundings.** Kelp bends according to the location of its roots. Cave dust drifts in separate currents. The two volcanic lights respond to different pulses. The cave opens with the obstructing wall already out of view, the crystals have uneven facets and colour bands, and the WebGPU film grain fades out in deep shadows.

## What to check

| Example | Where to look |
| --- | --- |
| [The Last Train](https://dodona.ca/viewer?example=lasttrain) | Watch a full walk, pause and restart beside the café. Look at the paws against the paving joints. |
| [A Choir of Clicks](https://dodona.ca/viewer?example=reef-original) | Watch two fish pass, then compare the motion of nearby kelp tufts. |
| [The Third Echo](https://dodona.ca/viewer?example=echo) | Follow a bat through a turn and watch how dust moves in the light. |

Run `node tests/wildlife.cjs` to check the nine mammal rigs across 20 seconds each, 18 flying species and the duck. Run `node tests/scene-layout.cjs` for habitat placement, swimming, shader bindings, terrain and Walk. The flat-ground checks measure planted feet and bone lengths. Sharp terrain, external pushes and close-up appearance still warrant visual review.

The animals remain stylized. They follow repeating routes with procedural gestures. Head turns are timed gestures. Animals do not listen for the player. The flight and swimming models approximate visible motion without simulating air or water forces.
