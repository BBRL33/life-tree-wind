# Making story trees distinguishable in one color

Research and code audit, 27 December 2026. The revision below has now been implemented locally. The original screenshots supplied by Jeff showed different trunk silhouettes but repeated foliage, bark, branch rhythm, and root treatment. Passing mesh checks or a silhouette-distance threshold does not establish that people can recognize distinct story identities.

Implementation: `model.morphology` saves a derived profile with event references and recomputes it on import/edit. The living renderer consumes the profile; the print preview uses the same mesh as export. `tree-print.js` uses curved polygon blades, rounded needles, fronds, three geometric bark families, and bounded space colonization for secondary growth in whole trees. Modules keep fixed interfaces and derive local leaf/bark development from their own moment so neighboring modules remain stable. Removable pads retain the existing clearance cylinder. Small foliage features are thickened to allow for estimated final scaling before meshing; this is a design allowance, not a measured slicer guarantee. Physical print and human recognition testing remain outstanding.

Validation completed: 112 whole-tree / removable-pad combinations across 28 species, plus 76 long-stack modules covering pine, maple, willow and palm at the coarsest grid. Tests check watertightness, winding, connectivity, material volumes, bed fit, connector dimensions, local replacement stability and wording invariance. Separate regressions hold the scaffold constant while changing leaf outlines or bark family, verifying that those features reach exported geometry. Exported STLs were rendered in neutral gray to inspect species detail and same-species story-structure variation. These are developer checks, not new example stories or a comparison page in the site.

## What the previous implementation lost

- `dist/tree-print.js`, `leafSpray`: every spray is four broad or five slender blades assembled from flattened tapered segments. The solid printer does not use the eight leaf outlines already defined in `dist/model.js`. Shared attachment points create the repeated finger/star appearance.
- `bark`: eleven wandering ridges are applied to every trunk and main limb. Changing their phase does not create another bark structure.
- `grow` / `shoot`: shoots share a five-segment construction and a similar alternating twig pattern. Story changes move and resize these parts, but mostly preserve their construction.
- The removable foliage pad also uses the same broad spray regardless of species.
- `leaf` and `pause` both become short, bare branches. In the model, a Voice leaf is a terminal instrument component; a terminal path does not necessarily mean a dead or abandoned chapter. That semantic distinction needs preserving in the sculpture.
- `dist/tree-print-ui.js` passes species, stage, nodes, and print settings to the worker. Shape reads selected event metadata, rather than interpreting the complete narrative directly. Richer story meaning must be represented explicitly upstream.
- `dist/scene3d.js` already has more varied species profiles and bark shading. Shader detail is not physical relief in an STL.

## Research that changes the approach

**Growth behavior creates the architecture.** Pałubicki et al. combine local branching rules with competition for light/space and internal signaling. Their experiments vary apical control: the degree to which the main leader suppresses lateral growth. This offers a useful control over upright, trunk-dominated versus spreading forms. For this project, vary leader persistence, lateral development, branch retention, and branching hierarchy together, rather than only changing branch angles. [Self-organizing tree models for image synthesis, 2009](https://algorithmicbotany.org/papers/selforg.sig2009.html).

**Branches can grow into available crown space.** Runions et al. use attraction points to guide growth and remove points as branches reach them. My proposed adaptation is to keep the main story limbs explicit, then use constrained space colonization for smaller branches. Crown envelopes, attraction density, and growth bias would produce filled regions and deliberate gaps without placing the same spray at every event. The algorithm alone does not supply a story interpretation. [Modeling Trees with a Space Colonization Algorithm, 2007](https://algorithmicbotany.org/papers/colonization.egwnp2007.html).

**Bark needs different structures.** Wang et al. model distinct bark features, including fractures, tessellation, furrowed cork, and lenticels, through height fields. For our printable geometry, use a small set of explicit relief families: longitudinal fissures, irregular plates, and smoother surfaces with short horizontal marks. Their relative dimensions and placement should change coherently along the tree. These are proposed geometric adaptations, not an implementation of the paper's image-processing system. [Interactive Modeling of Tree Bark](https://www.microsoft.com/en-us/research/publication/interactive-modeling-of-tree-bark/).

**Species and personal history are different sources of variation.** Cornell describes leaf arrangement and margins as relatively stable species traits, while age and growing conditions affect other characteristics; mature bark first develops near the stem base. Preserve a coherent species identity. Within that identity, vary leaf proportions, orientation, canopy distribution, and bark development. A person's difficult memory should not automatically assign them an unrelated leaf species or “damaged” bark. [Features of Trees Useful for Identification](https://smallfarms.cornell.edu/2021/01/features-of-trees-useful-for-identification/).

**Evaluate detail at the final print size.** Thin features depend on nozzle diameter and extrusion width; Prusa explicitly treats its wall-width examples as approximations dependent on slicer settings. Set relief, blade thickness, attachment thickness, and gaps in exported millimeters. Verify them in the slicer and with sample prints. Finer mesh resolution alone cannot make an undersized feature printable. [Modeling with 3D printing in mind](https://help.prusa3d.com/article/modeling-with-3d-printing-in-mind_164135).

## Revision inside the existing site

1. Introduce one saved morphology profile shared by preview and solid export. Separate species traits, reviewed story-driven growth choices, and print dimensions. Record which moments justify each story-driven choice. Use deterministic variation for natural irregularity, not to invent personal meaning.
2. Replace common sprays with thickened, slightly curved versions of the existing leaf outlines. Place blades along short twigs using the selected botanical arrangement, with readable stalks and gaps. Handle needles and fronds as their own printable structures. Apply the same profile to removable foliage.
3. Replace the common shoot recipe with a branch hierarchy. Persistent threads maintain leaders; overlapping threads can compete for crown space; explicit transitions redirect subsequent growth; an explicitly closed thread can stop growing. A Voice leaf remains a leafy endpoint unless the reviewed story indicates otherwise. These mappings are artistic conventions, not botanical or psychological findings.
4. Add geometric bark families, with coarser mature relief near thicker older wood and smoother young growth. Story-derived growth episodes can affect the distribution and development of relief within that family. Keep branch collars and ridge directions continuous through junctions.
5. Preserve modular connector positions and tolerances. Adapt local growth around those interfaces; unrestricted whole-tree growth and interchangeable modules have different geometric constraints.

## Evidence required before calling it improved

Use the user's existing stories in the existing site, with no new fictional-story showcase. Compare the previous and revised generator at equal size, lighting, and single-color material. Inspect whole trees, foliage-hidden branch structure, and bark/leaf close-ups separately.

Check both same-species story variation and species-specific morphology. Ask viewers to describe the differences before showing the story explanations, then test whether they can associate trees with stories and explain their choices. Looking different and communicating a story are separate outcomes.

Retain geometry, determinism, connectivity, and connector checks. Add targeted checks that selected leaf/bark families reach exported geometry. Print a small bark-and-leaf sample at the intended scale before printing complete trees. No physical print result or human recognition result is established by this research.
