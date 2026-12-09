# Sound banks

`life-tree.sf3` and `life-tree-piano.sf3` are cut down from MuseScore_General.sf3 (version 0.2, MIT licence, see LICENSE.md),
downloaded from https://ftp.osuosl.org/pub/musescore/soundfont/MuseScore_General/.

`life-tree-winds.sf2` (trombone, tuba, alto and tenor saxophone), `life-tree-rhythm.sf2` (vibraphone, jazz guitar, acoustic bass,
and the few drums played from the jazz, brush and orchestra kits) and `life-tree-folk.sf2` (accordion, harmonica, recorder) are cut
down from FluidR3_GM.sf2 by Frank Wen (MIT licence; its README and COPYING are reproduced in LICENSE.md). MuseScore_General is
itself built on FluidR3, so the two sets sound alike. These three are not compressed.

Each file keeps only the instruments the Life Tree arrangements play. Only `life-tree.sf3` is loaded at the start; the others are
loaded the first time an ensemble needs them. To rebuild them, see `tools/trim-soundbank.mjs`.
