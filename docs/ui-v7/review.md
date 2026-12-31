# Dodona V7 · Second interface review

[First review and V6 comparisons](README.md) · [Home](home-v7.webp) · [Editor](editor-v7.webp) · [Parts](parts-v7.webp)

The first pass left three highly visible reminders of the previous interface. A sprout inside an app tile still introduced every page. A different sprout occupied the opening screen. Green tinted the paper, dialog backgrounds, photography and printed card. This pass starts with the letter D, a note suspended inside it and a much narrower use of color.

| Opening The Last Train | Choosing a story |
| --- | --- |
| [![The selected city scene with its caption and current loading status](opening-v7.webp)](opening-v7.webp) | [![Four rows of photographs with catalog details beside them](examples-v7.webp)](examples-v7.webp) |

## What the research adds

- In a controlled comparison of ten models across ten briefs, [HumanSignal](https://humansignal.com/blog/ai-has-a-house-style-we-measured-it-across-10-labs/) observed clusters of similar palettes. The amount of convergence depended on the brief. Teal or serif type alone says very little about who designed a page. The review looks for combinations of predictable choices, especially when repeated across unrelated tasks.
- A [study of generative interface tools](https://arxiv.org/abs/2607.22928) compared design explanations with the resulting interfaces. That suggested a practical test for Dodona. Open an actual tree, test the controls at several sizes, and see which decisions survive in the browser.
- [Apple’s icon guidance](https://developer.apple.com/design/human-interface-guidelines/app-icons/) emphasizes recognition at small sizes. [Nielsen Norman Group’s homepage research](https://www.nngroup.com/articles/homepage-links/) supports keeping a direct way home alongside a linked wordmark. The new D also stands alone on a tab. My trees remains a text link in navigation.
- [IBM Carbon’s color system](https://www.carbondesignsystem.com/building-blocks/foundations/color/overview) separates surface hierarchy from action colors. [WCAG contrast guidance](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) supplies a measurable legibility check. Settings still offers all five previous accent names.
- [Carbon’s loading patterns](https://www.carbondesignsystem.com/building-blocks/core/patterns/loading) and [Nielsen Norman Group’s progress guidance](https://www.nngroup.com/articles/progress-indicators/) distinguish activity from measurable progress. Woods knows which tree it is on. The editor cannot predict when a particular graphics driver will finish a frame.
- [Microsoft’s interface writing guide](https://learn.microsoft.com/en-us/windows/win32/uxguide/text-ui) discusses repetition across headings, instructions and controls. The Home example picker provided a useful test. A count of available places helps someone decide where to look. A sentence telling them to make a choice adds little.

## 32 checks against the working site

The first column describes what can make a design feel interchangeable. The second records the change or the reason to retain a convention. These are design judgments for this project. They are unsuitable for inferring authorship.

### Identity and artwork

| Check | Decision |
| --- | --- |
| 1. Generic rounded app tile beside the name | Replaced the tile with the first letter of the wordmark. |
| 2. Symmetrical seedling as shorthand for any nature product | Drew the D with a note suspended from the inside of the bowl. The letter connects the name to the music. |
| 3. Tiny details that disappear on a browser tab | One silhouette and an open counter. The icon file includes 16, 32, 48 and 64 px images. The public PNG is 192 px. |
| 4. A second, unrelated brand illustration during startup | The selected scene and its title occupy that space. |
| 5. A logo lockup squeezed into document chrome | The editor and viewer use the initial next to the project title. The title remains editable in the editor. |
| 6. Brand color hard-coded into an external asset | The initial, full wordmark and tab use the chosen accent. The tab follows the system’s light or dark preference. |
| 7. A matching logo at the cost of a recognizable route home | The linked wordmark has an accessible name. My trees remains visible alongside it. Exit still handles unfinished work. |
| 8. An interchangeable sticker on every printed card | The ink drawing uses the saved plan’s branch paths. Small twigs, roots and hatching are decorative. |

### Color, depth and print

| Check | Decision |
| --- | --- |
| 9. Cream paper, sage surfaces and mint buttons applied as a set | Red ink on a neutral page is the fresh-install default. Existing accent selections are respected. |
| 10. Recoloring every leaf when the user selects a color | Charcoal outlines and foliage stay neutral. The staff’s fallen notes carry the accent. |
| 11. Dark mode that turns the whole page into one saturated color | Graphite surfaces take a small amount of the accent. Buttons and active states carry the stronger color. |
| 12. A single foreground value used against both light and dark | Each accent has a separate light-page and dark-page foreground. |
| 13. A group of bright candy-like color dots | Rectangular samples share a row. A check and an outline indicate selection. |
| 14. A browser theme bar that belongs to an earlier palette | Updated the initial page metadata and derive its live color from the page surface. |
| 15. Green haze behind unrelated dialogs | Replaced tinted blur layers with one neutral scrim. Error messages keep a stronger background. |
| 16. Action and destructive controls using the same accent | The destructive action has a dedicated danger color. Discard still requires confirmation. |
| 17. The web theme leaking onto physical paper | The card stays white in dark mode. The QR area has its own white background and the name and code use dark ink. |
| 18. Color alone doing all the work | Kept underlined navigation, pressed states, check marks, visible labels and numbered trees. |

### Opening a tree or Woods

| Check | Decision |
| --- | --- |
| 19. A launch poster that is identical for every story | The editor and viewer open on the current title and its scene when available. |
| 20. A stock landscape standing in for a personal design | A local image must match the saved revision. Missing images fall back to an illustration of the selected plan. |
| 21. Unrelated content flashing before a shared tree arrives | Shared links wait for their own design. Local preview lookups stay on the saved-tree path. |
| 22. A fake example on a blank project | A new tree uses the botanical drawing and a brief New tree caption. |
| 23. Looping progress with no relation to work completed | Removed the oscillating bar. The live region follows the renderer and texture lifecycle. |
| 24. Making every user wait through a brand animation | No minimum display time. The first stable rendered frames close the opening screen. |
| 25. Waiting indefinitely when graphics initialization fails | Kept Open Plan after eight seconds, automatic fallback at thirty seconds and error handling. |
| 26. A generic wait message for a multi-tree job | Woods draws the actual layout, links and numbered positions. The active tree is circled and identified by title and index. |
| 27. A second scrollbar or page movement behind a modal | Lock the underlying document while the opening dialog is active. The dialog can scroll on small screens. |

### Text and browsing

| Check | Decision |
| --- | --- |
| 28. An empty account reading like a product pitch | Removed the last introductory sentence. New tree and Open a design sit beside the illustration. |
| 29. Four identical gradient posters with text over the photos | The example browser pairs unfiltered scene stills with labels on the page surface. |
| 30. Stock subtitles that could be written without knowing the catalog | Instrument, region, place and weather counts come from actual entries. Season names reflect available stories. |
| 31. Extra instructions attached to search results | Removed the prompt to choose how to explore and shortened no-result feedback. Search, breadcrumbs and scene choices remain. |
| 32. Gallery tiles with repeated heavy borders and small headings | Woods keeps the views needed to compare habitats. It uses open rows, a fine rule and larger story titles. |

## Verification

- Local Chrome checks covered 19 viewport widths from 320 to 1,400 CSS pixels on Home, Parts, Card, Woods, the clean and edited workspace and Viewer. The checks looked for horizontal page overflow and collisions between major controls. They do not measure every element.
- With all six accents in light and dark mode, the lowest measured contrast was 5.86 to 1 for accent on page, 6.23 to 1 for accent on panel and 6.71 to 1 for secondary text on page. These tests cover the named pairs only.
- A deliberately slow local module response made the opening view easy to inspect. Production adds no delay for that screenshot. The project tests also cover the Plan fallback, preview cleanup and invalid images.
- A fresh profile exercised writing, growing, saving, reopening and discarding edits. Other checks covered the example browser, Woods loading and map switching, plus the QR card with test data in print emulation.

The visual result still needs feedback from people who use Dodona. The measurements above cover layout and behavior. They cannot tell us how personal a visitor finds the result.
