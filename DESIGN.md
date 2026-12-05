---
version: alpha
name: Vanilia and Tint websites
description: Shared design for the editor homepages, documentation, examples, and stack demos.
colors:
  primary: "#171a21"
  page: "#f6f7fa"
  surface: "#ffffff"
  muted: "#5c6577"
  dark:
    page: "#0d0f13"
    text: "#eceff4"
  vanilia-accent: "oklch(0.58 0.19 258)"
  tint-accent: "oklch(0.52 0.21 292)"
typography:
  body:
    fontFamily: system-ui
    fontSize: 15px
    lineHeight: 1.6
  docs-heading:
    fontFamily: system-ui
    fontSize: 34px
  code:
    fontFamily: ui-monospace
    fontSize: 13px
    lineHeight: 1.6
rounded:
  button: 10px
  snippet: 12px
  card: 14px
spacing:
  page-inset: 18px
  sidebar-gap: 40px
components:
  page:
    backgroundColor: "{colors.page}"
    textColor: "{colors.primary}"
    typography: "{typography.body}"
    padding: "{spacing.page-inset}"
  page-dark:
    backgroundColor: "{colors.dark.page}"
    textColor: "{colors.dark.text}"
  sidebar:
    textColor: "{colors.muted}"
  card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.card}"
  code-block:
    typography: "{typography.code}"
    rounded: "{rounded.snippet}"
  vanilia-primary-button:
    backgroundColor: "{colors.vanilia-accent}"
    rounded: "{rounded.button}"
  tint-primary-button:
    backgroundColor: "{colors.tint-accent}"
    rounded: "{rounded.button}"
---

## Overview

The two websites share the same quiet documentation layout. The live editor and
short code examples are the focus. Navigation, typography, spacing, and
interaction work the same on both sites. The product accent, logo, editor
controls, and examples identify which editor is in use.

Vanilia owns this file and `static/shared/site.css`. Tint vendors the exact
files from a merged Vanilia commit under `DESIGN.md` and `site/shared/site.css`.
Both sites serve the stylesheet locally and load the product stylesheet after
it. CSS is the runtime source of truth; update this document alongside changes
to the shared design values.

## Colors

Use the shared `--page-bg`, `--card-bg`, `--subtle-bg`, `--card-border`, `--text`,
and `--muted` tokens. Neutral surfaces work in light and dark schemes. Use the
product `--accent` for links, primary actions, and the active navigation state;
use `--accent-soft` for its background tint. Vanilia uses blue; Tint uses violet.
The product stylesheet owns the accent and any editor-specific token mappings.

## Typography

Use the platform system font for the site and `--mono` for code. Use the compact
prose typography for docs and examples; the larger display heading is reserved
for the homepage. Preserve syntax-token colors in code samples across products.

## Layout

- The site container is at most 1120px wide, with 18px inline padding.
- Docs and examples use a 210px sidebar, a 40px gap, and a 46rem prose column.
  Stack demos use the wider 60rem prose variant.
- At widths of 860px and below, the sidebar becomes a drawer. Keep the same
  links and current-page state.
- At widths below 360px, tighten only the shared header spacing so its links,
  GitHub icon, and theme control remain usable without horizontal overflow.
- Keep Guide, Reference, and Examples in the top navigation. List live stack
  demos with framework-free examples in the Examples sidebar.

## Elevation & Depth

Use a thin border for cards, code blocks, and tables. Reserve stronger
elevation for the homepage editor and mobile drawer. A live demo editor uses
its own border; its preview wrapper adds no background, border, or inset.

## Shapes

Use the shared radii: 10px for buttons, 12px for code blocks, and 14px for
cards. Keep pill shapes for short badges.

## Components

- **Navigation:** `.site-nav`, `.with-sidebar`, `.sidebar-toggle`, `.sidebar`,
  and `.pager`.
- **Content:** `.hero`, `.features`, `.steps`, `.prose`, `.table-wrap`,
  `.ref-table`, and `.callout`.
- **Actions and examples:** `.btn`, `.code-block`, `.copy-btn`, and `site-tabs`.
- **Live demos:** `.demo-panel.example-preview` groups the editor and form.
  Use `.row` for the external form buttons and keep the editor flush with the
  tabs. Use the editor's native form behavior where applicable.

## Do's and Don'ts

- Change shared layout and component styles in Vanilia, then sync the merged
  files into Tint. Do not fork shared rules to make a one-site change.
- Keep the logo, accent, editor-specific appearance, and product copy local.
- Reuse the shared components before introducing a new pattern.
- Check light and dark modes at desktop and narrow widths after a shared
  visual change.
