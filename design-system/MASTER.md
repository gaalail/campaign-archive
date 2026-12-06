# Campaign Archive — Design System Master Specification

> **Source of Truth** for all UI, layout, typography, color, accessibility, and interaction decisions across the Campaign Archive Reader, Catalogues, Knowledge Graph, and Character Builder. Distilled from `ui-ux-pro-max` design-system principles and tailored to our dark-fantasy TTRPG reference aesthetic.

---

## 1. Visual Direction & Theme Tokens
**Theme:** *Obsidian Archival Codex* — high-legibility dark stone surfaces anchored by warm candlelit amber, with arcane violet reserved for spells/companions and crimson rose reserved for Curse of Strahd campaign lore.

| Role | Canonical Tailwind Token | Usage |
| :--- | :--- | :--- |
| **Page Canvas** | `bg-stone-950` | App root background and deep containers (`#0c0a09`) |
| **Elevated Surface** | `bg-stone-900` / `bg-stone-900/80` | Cards, panels, modals, toolbars |
| **Sub-Surface / Inset** | `bg-stone-950/90` | Architecture hubs, nested definition cells, search inputs |
| **Borders & Dividers** | `border-stone-800` / `border-stone-800/80` | Structural grid hairlines (`1px`), card outlines |
| **Primary Text** | `text-stone-100` / `text-stone-200` | Headings, feature names, body prose |
| **Secondary / Label Text** | `text-stone-300` / `text-stone-400` | Captions, table headers, subtitles (**never** lower than `400` for body copy) |
| **Input Placeholders** | `placeholder:text-stone-500` | Minimum muted contrast on `stone-900`/`stone-950` (**never** `stone-600`) |
| **Primary Accent (Brass)** | `text-amber-300` / `border-amber-500/50` | Active tabs, primary actions, class progression accents |
| **Arcane / Companion Accent** | `text-violet-300` / `border-violet-900/50` | Spell lists, Pact Magic, Familiars & Companions |
| **Builder Selection Accent** | `text-cyan-300` / `border-cyan-500` | Selected builder cards, pools, active character choices |
| **Gothic Realm Accent** | `text-rose-200` / `border-rose-900/60` | Curse of Strahd chronicle headers & borders |

> **Rule:** Prefer `stone-*` across all new and updated surfaces to avoid `slate-*`/`stone-*` visual drift.

---

## 2. Typography Hierarchy
1. **Display & Section Headers (`font-fantasy`)**: Uses `"Cinzel"` (optical weights `400`–`600`), reserved for `h1`–`h3` page/section titles and monograph headings (`text-balance`). Avoid heavy bold uppercase shouting.
2. **Literary Book Serif (`font-serif`)**: Uses `"Crimson Pro"` for flavor quotes, plate captions, epigraphs, lore summaries, and `h3`/`h4` prose subheadings—giving narrative text authentic sourcebook cadence.
3. **UI Copy & Controls (`font-sans`)**: Uses `"Plus Jakarta Sans"` (wired via `@theme --font-sans`). All buttons, filter tabs, compact captions (`text-xs`, `text-[11px]`), and dense rule mechanics MUST remain `font-sans` for crisp legibility.
4. **Numeric & Rule Values (`font-mono tabular-nums`)**: Uses `"JetBrains Mono"` (wired via `@theme --font-mono`). Apply `font-mono tabular-nums` to every level badge (`Lv 2`), count, hit die, AC/HP/DC/modifier, CR, and progression table value so columns and counts align cleanly.

---

## 3. Layout & Component Grammar
- **Domain-Native 5e Iconography (`GothicIcons.tsx`)**: Never use generic SaaS `Sparkles` or `Layers` icons for fantasy concepts. Use bespoke 5e tabletop SVGs (`SpellTome`, `ArcaneSigil`, `QuillScroll`, `LanternIcon`, `HeraldicBanner`, `CrossedSwords`, `DragonShield`, `D20GothicIcon`, `GothicBat`, `GothicRaven`, `GothicChalice`) paired with crisp `TaperedRule` PHB section dividers.
- **Archival Definition Lists (`<dl>`) & Hairline Grids**: Group dense stats (Hit Die, Saving Throws, Proficiencies, Customization Axes) inside shared outer `border border-stone-800 rounded-xl` containers separated by `divide-x` / `divide-y divide-stone-800/80`, rather than scattering disconnected floating boxes.
- **No Thick Left Accent Borders**: Separate blockquotes and callouts with subtle all-around hairline borders, inset surface contrast, and `TaperedRule` accents rather than `border-l-4`/`border-l-2` stripes.
- **No Pill-in-Pill Nesting**: Avoid putting rounded pill chips inside bordered pill buttons or tiny cards; render compact metadata as flat inline text (`font-mono text-xs`) or table cells.
- **No Decorative Status Dots**: Never use empty `rounded-full` colored dots (`w-1.5 h-1.5` / `w-2 h-2`) next to headings or list items. Use crisp typography, icons, or subtle border states instead.
- **Single Primary Action per Context**: Avoid duplicate primary CTA buttons (e.g., repeating `"Open in Builder"` in both a page header and an overview sub-header).
- **Resilient Button & Label Wrapping**: Add `whitespace-nowrap shrink-0` to action buttons, filter tabs, and segmented controls so multi-word labels never awkwardly stack vertically.

---

## 4. Accessibility & Interaction Standards (WCAG AA)
- **Keyboard Focus Visibility**: Every interactive element (`button`, `a`, `input`, `select`, `textarea`) must show a clear `:focus-visible` amber ring (`2px`) without breaking mouse click aesthetics.
- **Pointer Clarity**: All clickable buttons, interactive summary cards, and navigation links must carry `cursor-pointer`.
- **Contrast Floor**: Body text and form labels must maintain at least `4.5:1` contrast against dark backgrounds (`text-stone-400` minimum on `stone-900/950`; reserve `stone-600` strictly for `aria-hidden` ornamental glyphs).
- **Heading Hierarchy**: Never skip heading levels (`h1 → h3`) in either Markdown content or React components, and give scrollable section headings `scroll-mt-20` for smooth anchor jumps.
- **Reduced Motion & Print**: Honor `prefers-reduced-motion: reduce` and preserve clean white-paper `@media print` overrides for character sheets.

---

## 5. Pre-Delivery Quality Checklist
Run through these checks before shipping any UI or content update:
- [ ] **No Token Drift:** New/edited surfaces use `stone-950/900/800` and canonical accents (`amber`, `violet`, `cyan`, `rose`).
- [ ] **Typography Clean:** `font-fantasy` on display headings only; `font-sans` on controls/body; `font-mono tabular-nums` on all metrics.
- [ ] **Contrast & Focus:** Zero `text-stone-600`/`slate-600` readable copy or placeholders; `:focus-visible` verified for keyboard navigation.
- [ ] **Zero Structural Redundancy:** No duplicate inline `.base` tables when Reader tabs already display them, no duplicate `H1` headers, and no duplicate CTA buttons.
- [ ] **No AI Slop:** Zero decorative status dots, zero nested pills, zero marketing hype or unrequested telemetry/status banners.
- [ ] **Responsive Check:** Action bars wrap cleanly (`flex-wrap`) with `whitespace-nowrap shrink-0` buttons across mobile and desktop.
