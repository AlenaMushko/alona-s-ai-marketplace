# Design: Marketplace website
Design ID: marketplace-website-design
Spec: [`spec.md`](spec.md) (`marketplace-website`, status approved)
Created: 2026-12-23
Status: approved (2026-12-23), revision 9
Spec: revision 1 merged into [`spec.md`](spec.md); change record in [`spec-revision-1.md`](spec-revision-1.md)

This document records the **approved Figma Make prototype** as the visual target for the UI/UX stage that the spec deferred (colours, typography, final component design). It describes what the prototype does; it does not propose an alternative design. Where the prototype and the spec disagree, the disagreement is listed in [Discrepancies and scope changes](#discrepancies-and-scope-changes) and nothing is resolved silently.

## Source and method

| Item | Value |
| :- | :- |
| File | Figma Make "Marketplace Website", key `o4t7DIqEb81EzVlXjO7mgH` (`https://www.figma.com/make/o4t7DIqEb81EzVlXjO7mgH/Marketplace-Website`) |
| Retrieved | 2026-12-23, through the Figma MCP (1 `get_design_context` call, 3 resource reads) |
| Read | `src/App.tsx` (single file holds every component, the router and the mock data), `src/index.css` (theme tokens), `package.json` |
| Not read | `index.html`, `main.tsx`, `vite.config.ts`, `tsconfig.json`, `public/favicon.png`, six PNG files under `make/image/`. `App.tsx` imports no image, so none of the PNGs is used by the code; their purpose is unknown |
| Saved locally | [`design-reference/tokens.css`](design-reference/tokens.css) (both themes, verbatim) and [`design-reference/icons.md`](design-reference/icons.md) (all 22 icon paths, verbatim). The prototype source stays in Figma; this document extracts what implementation needs so the MCP need not be called again |

**Limitations (reported, not guessed):**
1. `get_design_context` returned resource links only, with **no screenshot**. `get_screenshot` and `get_metadata` do not support Make files. Everything below comes from the prototype's source code, not from a rendering. Pixel measurements are therefore the Tailwind values in the code, not measured from a canvas. A visual comparison of the built site against the running prototype is part of the UI/UX review.
2. Contrast ratios of the token pairs were **not computed**. Spec NFR requires 4.5:1 (text) and 3:1 (UI); this must be checked by a script at implementation (a unit test over `tokens.css`).
3. The prototype is a styling and behaviour demo. Its search, data, installs and ratings are mock code (see the discrepancies), so no behaviour there is evidence for the spec's search requirements.

## Themes

The prototype has two themes, switched by a `data-concept` attribute on the root element (`atlas` default, `graphite`). Atlas is the base token set; Graphite overrides it. In the prototype the switch is in-memory React state. **Approved for production:** Light, Dark or System; System (the default) follows `prefers-color-scheme`; an explicit Light or Dark choice is the only thing stored (`localStorage`), see [Completed states](#completed-states-same-design-system).

- **Atlas (light):** lavender-tinted whites, violet accent `#624bc6`, dark violet ink `#272040`.
- **Graphite (dark):** near-black neutrals (`#141619` page), teal accent `#5ec9b5`, `color-scheme: dark`.

### Colour tokens

| Token | Role | Atlas | Graphite |
| :- | :- | :- | :- |
| `--page` | Page background | `#f3f1ff` | `#141619` |
| `--header` | Header band | `#faf8ff` | `#191c20` |
| `--sidebar` | Filter sidebar, top bar, footer-adjacent bands | `#faf8ff` | `#191c20` |
| `--panel` | Cards, panels, inputs, buttons | `#fdfbff` | `#202429` |
| `--soft` | Chips, icon tiles, code boxes, tag pills | `#f1edfd` | `#191c20` |
| `--hover` | Hover background | `#eee8fa` | `#292e35` |
| `--line` | Decorative borders, dividers | `#d8cfee` | `#353b43` |
| `--control-line` | Borders of interactive controls (input, buttons, select) | `#8d7caa` | `#747f8d` |
| `--ink` | Body text | `#272040` | `#f1f3f5` |
| `--muted` | Secondary text | `#554c6d` | `#a4adb9` |
| `--accent` | Logo tile, dots, focus ring, hover border, checkbox | `#624bc6` | `#5ec9b5` |
| `--accent-ink` | Accent text (links, selected filter, eyebrow) | `#553baa` | `#5ec9b5` |
| `--accent-soft` | Selected filter, `<mark>`, copy-button hover | `#e9dffc` | `#292e35` |
| `--on-accent` | Text on `--accent` | `#ffffff` | `#141619` |
| `--art-bg`, `--art-grid`, `--art-card`, `--art-outline` | Hero artwork | `#e9e0fb`, `#baa7e4`, `#faf7ff`, `#947cd4` | `#292e35`, `#49525e`, `#202429`, `#74808e` |

**Type colours** (text colour of the type badge and type icon; the type is always also written as text, so colour is never the only signal):

| Type | Atlas | Graphite |
| :- | :- | :- |
| Plugin `--type-plugin` | `#553baa` | `#cab9f4` |
| Skill `--type-skill` | `#255778` | `#a5c7e7` |
| Agent `--type-agent` | `#7e3e63` | `#e0abcc` |
| Command `--type-command` | `#78501c` | `#e6bc86` |
| Hook `--type-hook` | `#884337` | `#e6a79d` |
| MCP `--type-mcp` | `#286568` | `#9bcfca` |

Theme-switch dots in the top bar use literals `#6652d8` (Atlas) and `#5ec9b5` (Graphite).

### Shape, spacing, elevation
- Radius: `--radius` 22 px (panels, cards, search box, sidebar); `--small-radius` 12 px (buttons, inputs, code box, icon tiles, disclosure rows); full-round for badges, tag pills and count chips; 8 px (`rounded-lg`) for filter rows; 2 px for `<mark>`.
- Page container: max width **1240 px**, centred, horizontal padding **20 px** (below 640 px) and **40 px** (640 px and up). Header minimum height 68 px.
- Spacing is on Tailwind's 4 px scale: card padding 16 px (20 px from 1280 px); panel padding 20 px (28 px from 640 px); grid gaps 12 px (16 px from 640 px) between cards, 20 px between panels.
- Borders are 1 px. Shadow: only the setup-guide popover (`shadow-lg`). No other elevation.
- Minimum interactive height **44 px** (`min-h-11`) for buttons, inputs, selects, filter rows, summaries and links. This exceeds the spec's 24 × 24 px floor.

### Typography
- Display and headings: `--display: Georgia, serif` (system font; **no web font is loaded**, which fits the spec's CSP `font-src 'self'` and "no third party"). Body, buttons and controls: the browser default sans stack (the prototype sets none). Version and eyebrow: `font-mono`. Anti-aliased smoothing is set on `html`.
- Scale as used:

| Use | Size / weight / tracking |
| :- | :- |
| Home title (h1) | `clamp(2.5rem, 5.5vw, 4.5rem)`, 600, line-height .99, tracking −.06em; second line in `--accent-ink` |
| Detail title (h1) | 36 px (60 px from 640 px), 600, tracking −.045em |
| Section title (h2) | 24 px (28 px from 640 px for the results title), 600, tracking −.035em to tight |
| Side-panel title (h2) | 20 px, 600 |
| Card title (h3) | 22 px, 600, leading tight |
| Lead paragraph | 16 px (18 px from 640 px), line-height 24 px (28 px) |
| Body / README | 16 px, line-height 28 px (README) |
| Controls, meta, descriptions | 14 px (`text-sm`), line-height 20 px; semibold for buttons and labels |
| Badge, version, tag pill | 12 px (`text-xs`) |
| Eyebrow | 12 px mono, uppercase, tracking .13em, semibold |

- Reading width: lead 49–58 ch, README 68 ch. Numbers in counts use `tabular-nums`.

### Icons
22 inline SVG icons drawn in the prototype (see `design-reference/icons.md`), all on a 24 × 24 grid, 1.65 px stroke, `currentColor`, round caps, `aria-hidden`. Used sizes: 14, 15, 16, 17, 18, 20, 21, 22, 23, 28 px. Type icons: Plugin `box`, Skill `skill`, Agent `agent`, Command `terminal`, Hook `pulse`, MCP `graph`. `check` replaces `copy` after copying and marks the selected type filter. No icon library, no image, no third-party asset. `download` and `star` exist only for the mock metrics (see discrepancies).

## Page layout

Shell (all views): skip link; **top bar** (demo only, see below); **header** (logo link left, "Setup guide" disclosure right); `main`; **footer**. Routes are hash routes exactly as in the spec: `#/`, `#/?q=…`, `#/plugin/<name>`, `#/plugin/<name>/<type>/<slug>` (`<type>` lower case, e.g. `mcp`), anything else is Not found.

### Header
- Logo: 36 px rounded tile in `--accent` holding the `logo` icon, then the brand text in Georgia (16 px, 19 px from 640 px). The link goes to `#/` and clears the query when already on home.
- "Setup guide": a native `<details>`; its `summary` is an outline button with `terminal` icon, label and `chevron`. The panel shows "Add the marketplace", one sentence, and the marketplace step for "VS Code / Cursor" or "Terminal" (two toggle buttons) with compact copy controls. It closes on route change and on Escape (focus returns to the summary). On widths under 640 px the panel is positioned against the header; from 640 px against the button. Width `min(21rem, 100vw − 2.5rem)`.

### Home (`#/`)
1. **Hero panel** (radius 22): two columns from 640 px (text 1fr, artwork .7fr), one column below. Eyebrow with dot ("The Claude Code marketplace"), the title "Find your next building block.", a lead sentence, and a decorative SVG artwork (hidden below 640 px, max 340 px wide, theme tokens `--art-*` and `--accent`).
2. **Search**: visible `<label>` "Search the marketplace" above a panel-styled row (min height 58 px) with a `search` icon, a `type="search"` input (native cancel button hidden), and a 44 px clear (`x`) button once there is text. `maxLength` 200. Focus: border and 2 px ring in `--accent`. Hint line below: "Matches keywords and common typos." (state-specific hints in [States](#states)).
3. **Catalogue area** (top border, 20 px gap): from 1024 px a two-column grid, filter sidebar 13 rem (14 rem from 1280 px) and results; below 1024 px the filters collapse above the results.
4. **Results header**: h2 ("Marketplace catalogue", or "Search results" when there is a query), a polite count ("12 results", tabular numbers), and a "Sort by" select on the right.
5. **Card grid**: 1 column; 2 columns from 640 px; 3 columns from 1150 px. 20 cards, then a centred "Show more" outline button (adds 20).

### Filter sidebar
`<aside aria-label="Catalogue filters">`, `--sidebar` background, radius 22. Below 1024 px: a 48 px "Filters" toggle button (`filter` icon, active-count chip, rotating chevron, `aria-expanded`, `aria-controls`) that shows or hides the panel. From 1024 px the panel is always open. Contents: heading "Filters" with a "Clear all" button (disabled when nothing is active), then three groups separated by dividers:
- **Type**: checkbox group (whole row clickable, native checkboxes): Plugins, Skills, Agents, Commands, Hooks, MCP and, last, All (selects every type), each with a right-aligned count. Several types can be selected at once.
- **Keywords**: checkbox list with counts.
- **Authors**: checkbox list with counts.
Counts are faceted (each group ignores its own selection). Selected rows use `--accent-soft`, semibold, `--accent-ink`.

### Plugin detail (`#/plugin/<name>[/<type>/<slug>]`)
- "← Back to catalogue" link (returns to the home URL with the query that was active).
- Optional "Component not found. Showing the plugin instead." status panel.
- **Title block:** 56 px tile (64 px from 640 px) with the plugin icon, type badge and `v<version>`, h1, description (max 58 ch).
- **Two columns from 1024 px:** main (1fr) and a sidebar `minmax(19rem, 24rem)`; the sidebar is placed in the first row. Below 1024 px everything stacks in DOM order, so the sidebar (Installation) comes **after** the main sections.
  - Main: **README** panel; **Components** panel (groups by type with an h3 each; each component is a `<details>` row with type icon, name and rotating chevron; opened content has an h4, description and instructions text, and a "Link to component" link); **Declared by this plugin** panel (notice paragraph, a definition list per component: "Tools declared by the skill" with a mono list, or the type and instructions; and "Prerequisites").
  - Sidebar: **Installation** panel ("VS Code / Cursor" and "Terminal" toggle buttons, then an ordered list of steps with compact copy controls; see `search-cards/AC-15`) and **Plugin info** panel (Author, License, Version).
- Opening a component link opens that row's `<details>` and moves focus to its h4.

### Not found
A panel with an h1 "Not found", one sentence and a "Back to catalogue" outline button.

### Footer
Top border, items spread on one row and wrapping on narrow widths. Prototype: brand left, a prototype note right. Production content: see Completed states.

### Top bar (prototype tooling)
A `--sidebar` band above the header with "Design preview / Fictional catalogue", the **theme toggle** (Atlas, Graphite buttons with `aria-pressed`) and a "Demo state" select (Default, Loading, Empty catalogue, No results, Load error). The demo-state select and the "Design preview" label are review tools and are **not shipped**. The theme toggle moves into the header (see Completed states).

## Reusable components

| Component | Description | Notes for implementation |
| :- | :- | :- |
| `Icon` | Inline SVG from a name map, size prop | Keep inline; no sprite or font |
| `Badge` | Pill with border, `--soft` fill, type text in the type colour | Text is the type name |
| `Card` | `<article>` panel: top row (44 px icon tile left; badge and `v<version>` right), h3 title with `<mark>` highlighting, "Installs with **<plugin>**" line (components only), description clamped to 3 lines, keyword pills, a footer block (author, "Updated <date>"; the mock install and rating row is **not shipped**), then two equal buttons "Copy install" and "View details →". A polite status line appears under the buttons | Hover: border to `--accent`, background `--hover`. Copy label becomes "Copied" with `check`. Aria labels: "Copy install command for <plugin> (<component>)" and "View details for <name>" |
| `CopyCommand` | `<code>` in a `--soft` box with a 44 px-high copy button on the right (icon + "Copy" or icon only when compact) | `role="status"` text below: "Copied" (2 s) or "Press Ctrl/Cmd+C to copy." (the text is also selected programmatically) |
| `Highlight` | Wraps matched words in `<mark>` (`--accent-soft`, inherited colour, 2 px radius) created as React nodes | The prototype matches with its own scorer; production must use the shared `analyze` |
| `FilterSidebar`, `FilterOptions` | See above | Radios for type, checkboxes for the rest, counts right-aligned |
| `StateMessage` | Centred panel: 48 px `--accent-soft` icon tile, h3, body, optional actions | One component for loading, empty, error and no-results |
| `DetailsView` | See above | |
| Outline button | 44 px, 12 px radius, `--control-line` border, `--panel` fill, 14 px semibold, `--hover` on hover | Used for Setup guide, Retry, Show more, Clear search/filters, sort select |
| Artwork | Decorative SVG | `aria-hidden` |

## Interaction states

| Element | Default | Hover | Focus-visible | Active / selected | Disabled |
| :- | :- | :- | :- | :- | :- |
| Buttons, links, summaries, selects | See above | `--hover` fill (or `--accent-ink` text for the back link, underline for "Clear all") | 2 px `currentColor` outline, 2 px offset (global rule) | Theme button: `--accent-soft` fill, semibold, `--accent-ink` | "Clear all" turns `--muted`, default cursor; search input `not-allowed` cursor |
| Card | `--panel`, `--line` border | Border `--accent`, fill `--hover` (colour transition only) | Via inner controls | n/a | n/a |
| Filter row | Transparent | `--hover` | 2 px `--accent` outline (radio rows) | `--accent-soft`, semibold, `--accent-ink`; checked checkbox in `--accent` | n/a |
| Search box | `--control-line` border | none | Border and 2 px ring `--accent` (the input outline is removed; the ring on the wrapper replaces it) | n/a | Input disabled in loading, empty and error states |
| Copy button | Copy icon | `--accent-soft` fill | outline | "Copied" with `check` for 2 s | n/a |
| Disclosure rows | Chevron down | `--hover` | outline | Open: chevron rotated 180° | n/a |

Motion: only colour transitions on cards, the chevron rotation and one loading spinner (`animate-spin`, disabled under reduced motion). A global `prefers-reduced-motion` rule shortens all animation and transition durations to 0.01 ms and disables smooth scrolling.

Behaviours worth keeping exactly: search debounce 85 ms; query truncated to 200 characters; query mirrored with `history.replaceState` to `#/?q=…`; "Show more" adds 20; autofocus on the input only when `(min-width: 768px) and (pointer: fine)`; on route change focus goes to the new h1 (or the component h4) and scroll resets to the top; the skip link prevents the default hash change (it would collide with the router) and focuses the h1; results below 15 % of the top score are dropped; type, sort and filter changes reset the page size to 20; sort choice is remembered per mode (browse and search) in memory only.

## States

All use `StateMessage` (search and filters change as listed). Filters and the result count are hidden in loading, empty and error; the search input is disabled in those three states.

| State | Prototype content | Hint under the input |
| :- | :- | :- |
| Default | Cards, filters, count, sort (the mock-data notice line is not shipped) | "Matches keywords and common typos." |
| Loading | Spinner with "Loading plugins and search data…"; after 10 s becomes the error state | "Search will be available when the catalogue loads." |
| Empty catalogue | Dedicated panel (revision 8): token-only illustration, "Something great is coming.", "The marketplace is just getting started.", "New plugins, skills and agents will appear here as they are published.", an "Explore on GitHub" outline link; the filter panel stays beside it | "Search is unavailable until plugins are published." |
| Error | "Couldn’t load the catalogue", names `catalog.json`, **Retry** button | "Retry loading the catalogue to search." |
| No matching results | "No matching results", "Try adjusting your search or removing some filters.", **Clear filters** (when a filter is selected; keeps the query) and **Clear search** (when a query is active) | n/a |
| Not found | See above | n/a |
| Component not found | Status panel above the detail title | n/a |

## Responsive behaviour

| Width | Behaviour |
| :- | :- |
| < 640 px | Single column; 20 px gutters; artwork hidden; "/ Fictional catalogue" in the top bar hidden; filters collapsed behind a toggle; detail stacks; header button wraps under the logo if needed |
| ≥ 640 px (`sm`) | 40 px gutters; hero two columns with artwork; 2-column cards; larger titles; popover aligned to the button |
| ≥ 768 px | Search input autofocus allowed (with a fine pointer) |
| ≥ 1024 px (`lg`) | Filter sidebar always open beside the results; detail view two columns |
| ≥ 1150 px | 3-column card grid |
| ≥ 1280 px (`xl`) | Sidebar 14 rem; card padding 20 px |

All text containers use `min-w-0` and `overflow-wrap: anywhere` where commands or titles can be long, so 320 px reflow is intended by the code. It is **not verified** (no rendering was available); the spec's axe and manual reflow checks stay the gate.

## Accessibility (as built into the prototype)

Present in the prototype and to be kept: skip link; one h1 per view with `tabindex="-1"` for programmatic focus; heading order h1 → h2 → h3 (h4 for the open component); visible label on the search input; `aria-describedby` hint; `role="status"` on the result count, copy messages and loading text; `aria-pressed` on theme buttons; `aria-expanded`/`aria-controls` on the filter toggle; `fieldset`/`legend` for filter groups; native `<details>` for disclosures and the setup popover (Escape closes it); `aria-hidden` on decorative icons; screen-reader-only text for counts; button names that include the plugin; 44 px targets; focus outlines; reduced-motion handling; type is text, not colour only.

To be added when the spec is applied (the prototype does not do these): `<html lang="en">` and the document title from the catalogue; `<noscript>`; focus not obscured by sticky elements (none are sticky today); a contrast test over both themes; the polite, debounced live region for the count (the prototype re-announces on every change).

## Approved decisions (maintainer, 2026-12-23)

| # | Decision | Effect on this design |
| :- | :- | :- |
| D1 | Atlas and Graphite both ship. Light (Atlas), Dark (Graphite) and System; System is the default; only the theme preference is stored in `localStorage` | Tokens unchanged. `search-cards/AC-24`, `ci-deploy/AC-9` |
| D2 | Filters (type, keyword, author), counts, Clear all, mobile filter panel and Setup guide ship | As in the prototype |
| D3 | Sort: Relevance, Newest, Recently updated, Name A–Z, Name Z–A | Mock options "Most installed" and "Highest rated" are removed. Dates come from Git history (`data-pipeline/AC-14`): Newest uses `createdAt`, Recently updated uses `updatedAt` |
| D4 | Installation counts and ratings are deferred | Removed: `download` and `star` icons in cards, the "Mock" pill, the mock-data notice, both mock sorts |
| D5 | Plain CSS with custom properties; React, Vite, TypeScript | `design-reference/tokens.css` is the token file. Tailwind utility classes in the prototype are translated, not imported. No new dependency |
| D6 | Brand "Alona’s AI Marketplace" | Header, document titles, footer |
| D7 | Footer: brand, GitHub repository, documentation, actual licence | See Completed states |
| D8 | Browsing lists plugins; searching without an explicit Type covers every type; an explicit Type constrains; "Copy install" always targets the parent plugin | Prototype's mixed default list is not followed |
| D9 | Missing states are completed in the same design system | See next section |

Rule for D8 (`search-cards/AC-21`): until the visitor picks a Type, browsing lists plugins (Plugins reads checked) and searching covers every type (All reads checked). An explicit selection is exact: one or several types list those types, and unchecking every type lists nothing and shows the "Something great is coming." panel. "No matching results" appears only when a selected type, filter or query matches nothing. "Clear all" and "Clear filters" remove keywords and authors and check every type (All), so every entry is listed; the query is kept. Per-type counts count every document.

## Completed states (same design system)

Only tokens, radii, type scale, icons and components already defined above are used. Nothing here introduces a new colour, radius or font.

**Theme control** (approved 2026-12-23). One 44 px icon-only button in the header, between the logo and "Setup guide": a sun while the theme is Atlas (Light), a moon while it is Graphite (Dark); it switches to the other. Its accessible name states the action ("Switch to dark theme" or "Switch to light theme"). Nothing is stored at first, so the system preference decides and follows live changes (System). Choosing the theme that equals the system preference removes the stored key, which is System again; there is no separate System control (`search-cards/AC-24`). The same-origin head script prevents a flash.

**Filter panel.** The panel is always rendered beside the results from 1024 px, including the empty-catalogue state (controls disabled, counts zero). **Spacing.** The header and the hero are separated by 32 px, and the hero has 28 to 32 px of top padding. Both reuse the existing 4 px scale.

**Filter panel under 1024 px.** Approved as in the prototype: the collapsible in-flow panel with a toggle (count chip, `aria-expanded`), no modal overlay (`search-cards/AC-22`).

**Footer.** Same band as the prototype; one wrapping row: brand "Alona’s AI Marketplace" (muted), then text links "GitHub repository", "Documentation" (the repository `README.md`) and the licence, labelled with the SPDX identifier detected from `LICENSE` and linking to it ("License" when none is detected; no licence name is written in the code). Links use `--muted`, `--accent-ink` and an underline on hover, 44 px targets, `rel="noopener noreferrer"`. URLs come from `build.repository` and `build.commit` (`search-cards/AC-25`).

**Card.** "Updated <date>" shows the plugin's `updatedAt`, the Git-derived date its current version was integrated on `main`, not a guaranteed publication time (UTC, `MMM d, yyyy`, never local time; the prototype used local time). Keyword pills show at most five. The plugin tile uses the generic `box` icon (no per-plugin icon data exists). Component cards use their type icon and show their parent's author, dates and keywords.

**Sort.** One select as in the prototype. "Relevance" is disabled while there is no query (prototype behaviour). Defaults (approved): browse mode "Newest", search mode "Relevance". Selections and filters live in memory and are not in the URL, as in the prototype.

**Markdown reading styles** (README, docs, component documents; none exist in the prototype):
- Body text 16/28, `--muted`; max width 68 ch. Document headings are shifted below the page's h1/h2 and drawn in the display font at 20, 18, 16 and 14 px, 600.
- Lists indented 24 px; inline code on `--soft`, 8 px radius, mono 14 px; code blocks on `--soft` with a `--line` border, `--small-radius`, mono 14 px, horizontal scroll, `tabindex="0"` so keyboard users can scroll.
- Tables inside a horizontal scroll container, `--line` borders, `--soft` header row, header cells semibold.
- Block quotes: 3 px left border in `--control-line`. Rules: `--line`.
- Links: `--accent-ink`, underline, offset 4 px (as "Link to component"). A link that the policy turns into text is plain text. Images appear as their alt text.
- Task-list checkboxes: native, disabled, `--accent`.

**Document disclosures** (CHANGELOG, `docs/**`, component documents): the same `<details>` row as components (icon, name, chevron). A truncated document shows a status panel under its content: "This document is truncated" with a link to the source.

**"Declared by this plugin" rows.** The panel and notice are the prototype's. Inside: an h3 per kind (Hooks, MCP servers, Agents, Skills, Dependencies, Prerequisites) in 14 px 600 `--muted`. Each item is a row: name semibold, then a definition list. Commands and arguments sit in a mono `--soft` box with a maximum height and scrolling; a command over 500 characters ends with "truncated" and a source link. Environment and header key names are shown as the keyword pills. `declared.notes` appear as a plain muted sentence. No icon or colour implies safety.

**Notices** (all use the prototype's status panel: `--panel`, `--line` border, radius 22, 14 px text, `role="status"`): "Renamed from <old>" (once per navigation), "Component not found. Showing the plugin instead.", and the document-load error with a "Reload page" outline button. "This plugin was removed" and the unknown-plugin view use the Not found panel with the "Back to catalogue" button.

**States still to match the spec exactly.** The prototype's states are kept; the spec adds the repository link to the error state, a link to `CONTRIBUTING.md` and the disabled-input explanation to the empty state, and a `<noscript>` message. They use the same `StateMessage` and outline-button components.

## Consistency with `spec.md` (revision 1)

| Design element | Spec |
| :- | :- |
| Themes, header control, no-flash script | `search-cards/AC-24`; `ci-deploy/AC-9` (one key), `AC-8` (same-origin script) |
| Filters, counts, Clear all, filter panel | `search-cards/AC-21`, `AC-22`, EC-3 (filters variant) |
| Sort and default order | `search-cards/AC-9`, `AC-11`, `AC-20` |
| Card content (author, keywords, Updated) | `search-cards/AC-13`; dates `data-pipeline/AC-14` |
| Setup guide, footer | `search-cards/AC-23`, `AC-25`; licence `data-pipeline/AC-15` |
| Plain CSS, brand constant | Architecture in brief; `ci-deploy/AC-15` unchanged |
| Document title with the brand | `plugin-detail/AC-16` |
| Markdown styles, declared rows, notices | Completed here; behaviour in `plugin-detail/AC-4` to `AC-15` |

Not carried into production: the top-bar "Design preview" label and demo-state select, mock installs and ratings, the mock-data notice, the "Mock" pill, "Most installed" and "Highest rated" sorts, per-plugin icons, fictional copy, hard-coded licence and brand in titles.

## Verification plan for the design (implementation stage)

- **Contrast:** a unit test reads `tokens.css` and checks every text-on-surface pair used (ink, muted, accent-ink and the type colours on `--panel`, `--soft`, `--hover`, `--accent-soft`; `--on-accent` on `--accent`) at 4.5:1, and control borders and focus rings against their surfaces at 3:1, in both themes. A failing pair is a change to the approved design and needs the maintainer's approval. Not yet computed.
- **Responsive:** Playwright at 320, 640, 1024, 1150 and 1280 px and 200 % zoom (the spec's breakpoints; the prototype's 768 px rule only gates autofocus): no horizontal scroll, grid columns, filter panel, target sizes; axe in both themes on every view listed in `search-cards` NFR.
- **Visual:** screenshots of both themes from the maintainer (below) compared with the built site at 390 and 1280 px.

## Blockers and open items

1. **Figma screenshots (maintainer):** you will provide them; I will not call the MCP for them. Suggested files in `design-reference/`: `atlas-home.png`, `graphite-home.png`, `atlas-detail.png`, `graphite-detail.png`, `atlas-mobile-filters.png`, `graphite-mobile-filters.png`. Until then the visual check rests on the prototype source only.
2. **Contrast and responsive results** are implementation-stage checks, as agreed; none is computed yet.
3. **Remote CI** on `main` (research Phase A, spec A-1) is still unconfirmed locally, and the dates depend on `check.mjs --require-base` running there (A-14).
4. **Implementation start** stays blocked on A-1 and on the maintainer setting Pages source to GitHub Actions.

**Hover, motion and selects** (approved 2026-12-23). Every interactive element has `cursor: pointer` (default cursor when disabled) and a 150 ms colour, border and background transition. Native selects use a custom chevron with 14 px right inset and 40 px of right padding. The mobile filter panel opens and closes with a 250 ms height and opacity transition (none under `prefers-reduced-motion`).

Detail page refinements (approved 2026-12-23, from the Figma page): copy controls are one bordered box with the Copy button attached on the right; Plugin info is a two-column list (label left, value right); main panel titles are 24 px, side panel titles 20 px; group labels (Skills, Agents, Hooks) are 14 px sans muted text; component row icons take the type colour; the "Declared by this plugin" items are plain titled blocks ("Tools declared by the skill · <name>", "Hook · <event>", "MCP server · <name>", Prerequisites) without cards.
