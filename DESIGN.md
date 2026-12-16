# Tint website

The private Astro site uses the [Docs preset](https://github.com/peterszarvas94/docs/tree/master/preset)
and Starlight for navigation, typography, light and dark themes, search, code
blocks and tabs. Use the preset's reading column for guides and `docs-wide`
for reference tables and stack demos. Keep shared UI changes in Docs.

- Use `site/tint.svg` and the violet accents in `site/tint.css`. That stylesheet
  also styles editor controls in the standalone sample and classic script frame.
- Use Hypernova’s neutral backgrounds, tight sans-serif headings and OpenMono
  for code and section labels. Keep the studio mark small and Tint’s links violet.
  Separate sections with whitespace and fine rules rather than rounded panels.
- Keep Tint-specific reference styles in `docs/src/brand.css` and homepage
  styles in `docs/src/pages/index.astro` and `docs/src/components/EditorHero.astro`.
  Show the real editor, including uploads and mobile editing, on the homepage.
- Use `LiveExample` for snippets. The editor supplies its own surface. Keep
  previews out of search, and keep the classic script in its own document.
- Check desktop and narrow touch layouts, keyboard navigation, light and dark
  themes, and API deep links. Verify search in the embedded preview.
- Preview the studio build with `make docs-preview BASE_PATH=/tint`. Pass
  `--build-arg BASE_PATH=/tint` to Docker for the same mount. Omit it on
  the dedicated domain. The server accepts direct and prefix-stripped requests.
