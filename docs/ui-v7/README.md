# Dodona V7 • Interface audit

[Follow-up review with 32 additional checks, including the logo, loading screens and colors](review.md)

A person can write a memory here, find it on a branch, hear it in a score and build it from numbered pieces. Those connections give Dodona its identity. V6 often presented each of those tasks as another set of floating boxes with instructions. V7 makes the differences between the tasks visible in the layout.

| Home in V6 | Home in V7 |
| --- | --- |
| [![V6 home with a landscape banner and three feature cards](home-v6.webp)](home-v6.webp) | [![V7 home with a pen drawing of a tree growing from a staff](home-v7.webp)](home-v7.webp) |
| **Editor in V6** | **Editor in V7** |
| [![V6 editor with floating controls over The Last Train](editor-v6.webp)](editor-v6.webp) | [![V7 editor with the same story between two work panels](editor-v7.webp)](editor-v7.webp) |
| **Parts in V6** | **Parts in V7** |
| [![V6 catalog with introductory banner and wrapping filters](parts-v6.webp)](parts-v6.webp) | [![V7 catalog with engraved prefixes beside actual pieces](parts-v7.webp)](parts-v7.webp) |

## What the research supports

“AI feel” is a perception. A typeface, a corner radius or a line of copy cannot establish how a site was made. The useful question is whether a design choice seems to come from the work someone is trying to do here.

- **Recognizable defaults.** Anthropic describes how its model tends to repeat safe layouts and type choices. Its [frontend cookbook](https://platform.claude.com/cookbook/coding-prompting-for-frontend-aesthetics) and [interface evaluation criteria](https://www.anthropic.com/research/harness-design-long-running-apps) are practitioner observations about generation. They informed the checks for interchangeable decoration, generic claims and uniform component styling.
- **Familiarity matters too.** Tuch and colleagues found that visual complexity and familiar web conventions influenced rapid judgments of appeal in [two experiments](https://research.google/pubs/the-role-of-visual-complexity-and-prototypicality-regarding-first-impression-of-websites-working-towards-understanding-aesthetic-judgments/). The larger changes here are to page composition. Search, undo, playback, settings and standard form controls stay recognizable.
- **Hierarchy and grouping.** [Nielsen Norman Group’s visual design principles](https://www.nngroup.com/articles/principles-visual-design/) explain how size, contrast and proximity guide attention. A score, its playback position and its export formats belong together. The six formats do not each need a permanent place beside the score.
- **Copy and first use.** [GOV.UK’s interface writing guidance](https://www.gov.uk/service-manual/design/writing-for-user-interfaces) recommends starting with less copy. [IBM Carbon’s empty-state guidance](https://www.carbondesignsystem.com/building-blocks/core/patterns/empty-states) focuses on what someone can do next. V7 removes explanations of obvious actions and keeps help available on demand.
- **Legibility and access.** [WCAG 2.2](https://www.w3.org/TR/WCAG22/) informed the checks for contrast, keyboard focus, zoom and reflow. [Adobe Source Sans](https://github.com/adobe-fonts/source-sans) was designed for interfaces. [Source Serif](https://github.com/adobe-fonts/source-serif) is its companion for reading. Both are served locally, with system fallback for characters outside the installed subsets.
- **Check the result.** The [Design Theater preprint](https://arxiv.org/abs/2607.22928) reports discrepancies between generated design explanations and actual implementations. The comparisons below use rendered pages. They measure specific changes, not the likelihood that a visitor will perceive AI.

## What changed on screen

Same local Chrome setup, 1400 × 880 CSS pixels, light theme, each version’s default accent (Spruce in V6 and Red ink in V7), reduced motion, empty personal library, sign-in cookie declined, tutorial already seen. The editor uses **The Last Train**. Values are for this viewport and state.

| Observation | V6 | V7 |
| --- | ---: | ---: |
| Words in visible paragraphs on My trees | 61 | 0 |
| Words in visible paragraphs on empty Woods | 39 | 0 |
| Words in visible paragraphs above or beside the parts grid | 42 | 0 |
| Words in visible paragraphs in the example editor | 75 | 0 |
| Editor elements with an active backdrop filter | 8 | 0 |
| Distance from the top of the page to the first catalog item | 607 px | 325 px |

Counts use visible `p` elements intersecting the viewport outside dialogs and popovers. Words are separated by whitespace. Labels, headings, text in the story field, collapsed help and the score are excluded. This measures the specific issue of extra explanation. Important status messages can still appear. The screenshot pairs show actual browser output with the same built-in content. Tree growth and lighting can vary by frame.

## Review checklist

These are the signals checked for this product, including conventions worth keeping. No single item is a reliable test of authorship.

### Content and first use

| Signal | V7 decision |
| --- | --- |
| A tagline that could introduce any dashboard | The empty library opens with New tree and Open a design. The staff beneath the tree connects it to music. |
| Hero image unrelated to the workflow | The original pen drawing joins branches to a musical staff. A related grove appears only in empty Woods. |
| Three symmetrical feature cards on an empty account | Removed the cards. New tree and Open a design are available immediately. |
| Illustrative statistics or sample work mixed into a personal collection | Home shows saved trees and their real previews. Examples stay inside New tree. |
| Consent followed immediately by onboarding | The optional sign-in prompt sits in the page. The tour is available independently. |
| A paragraph under every heading | Removed routine instructions from Story, Scene, Music, Build, Woods and the catalog. |
| A control repeats its own label in smaller type | Simplified the model selector, preferences, reader messages and start choices. |
| A standing reminder explaining Save & exit | Removed for personal trees. The notice appears when saving changes to a shared story. |
| Cheerleading after ordinary operations | Shortened growth, connection, import and playback feedback. |
| Decorative example prose in form fields | Kept a short memory prompt, a real part ID and a plain optional relationship field. |
| Choices affecting consent, money, safety or data loss buried for visual neatness | Kept reader disclosure, microphone information, sharing warnings, discard confirmation and print limitations. |
| Artificial urgency, invented ratings, testimonials or customer counts | No promotional proof blocks were added. Counts represent real stories, pieces and links. |

### Visual language

| Signal | V7 decision |
| --- | --- |
| The same rounded type for navigation, prose and titles | Source Sans 3 for working controls. Source Serif 4 for titles, written memories and reading. |
| Compressed letter spacing, oversized display type everywhere | The large heading belongs to an empty home. Saved work and dense tools use a smaller scale. |
| Repeated uppercase labels and generic section badges | Removed redundant page labels. Kept useful identifiers such as B12, voice numbers and bar positions. |
| One color tint applied to every surface and all text | Neutral white and charcoal in light mode. In dark mode the chosen accent tints the neutrals more subtly. |
| Stacked glass, shadows, halos and shiny gradients | Opaque editor panels, a continuous toolbar and fine dividing rules. Shadows still distinguish temporary overlays. |
| Every control is a capsule | Modest corners for fields and buttons. Round swatches, switch thumbs and map pins preserve their visual meaning. |
| Cards nested inside more cards | Open gallery rows, a separate parts index and unboxed controls beside the Woods map. |
| Decorative icons or sparkles attached to every title | New tree uses the map symbol for examples. Editors keep the path shapes that actually describe branches. |
| Abstract filler pictures or the same illustration across unrelated pages | Personal previews, 3D story thumbnails, real part silhouettes and a tree card drawn from the saved design. |
| Superficial differentiation by recoloring identical layouts | The library is an index, the editor is a workspace, the viewer is a scene and the card is a print preview. |
| A branded skin that stops at dialogs | Shared type and colors extend to native form controls, menus, settings, score exports, helper forms and print controls. |
| Excess movement or decoration that runs forever | The new plates draw on demand. Existing reduced-motion preferences still apply. |

### Interaction and information architecture

| Signal | V7 decision |
| --- | --- |
| Important work hidden in an overflow menu | New tree remains prominent and opening a saved file takes one click from Home. |
| Desktop tools competing with the subject | Both side panels collapse. Opening a branch restores its tools and the camera uses the available space. |
| A tool only discoverable by precise 3D pointing | Moments provides a keyboard-accessible list in playback order with the starting bar. |
| Every possible action visible at once | Score keeps Music and the score view handy. Export groups print, ABC, MIDI, WAV, video and tree images. |
| A single long settings form | Appearance and motion are immediately available. Lighting, walking and rendering controls are grouped by task. |
| Showing all configuration before content exists | Empty Woods retains scenery and habitat size. Connections, listening and printing appear when a tree is present. |
| Repeating controls for the same map or dialog | One Layout opener and one example entry point in each Woods state. |
| A generic card grid for hundreds of physical objects | Part families show actual engraved prefixes and counts. Search accepts an ID or name. Selecting a piece opens its model. |
| Filters that silently hide results | The current family is marked, the result count updates and search can be cleared. |
| A dialog where cancel, discard and save are unclear | Save and exit, exit without changes and confirmed discard remain distinct states. |
| A desktop page scaled down to fit a phone | Narrow editors stack the working areas under the scene. The part index moves above the grid. |
| A print layout treated as a screenshot of a web page | The QR keeps a white backing and the A6 print rules hide navigation and controls. |
| Styling that relies on color alone | Current navigation is underlined. Selected controls expose pressed or expanded state. Focus indicators and labels remain. |
| A redesign that removes real functionality | The story generator, composition engine, saved designs, printer geometry and existing file formats are unchanged. |

## Verification and limits

Browser checks included saved and empty libraries, the tutorial, cookie choices, the example chooser, the editor and viewer, panel collapse and restore, branch selection, score export menu, print preview, Woods examples and layout, card preview with a test record, and parts search. The screenshots use a clean local profile. They contain no personal stories.

The V7 changes are an expert design pass. No study with Dodona users has measured whether the site feels more personal. Chrome emulation cannot establish device-specific touch behavior or assistive technology compatibility. A useful follow-up is to watch first-time users create a tree, find a musical passage and locate a specific print part without coaching. If a control repeatedly goes unnoticed, revise its label or location before adding another paragraph.
