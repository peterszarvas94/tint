# Tint agent notes

- Read [DESIGN.md](DESIGN.md) before changing site UI. Vanilia owns the common stylesheet and guide. Tint's `site/shared/site.css` and `DESIGN.md` are pinned copies. Use the sync command in [README.md](README.md) to update them from a merged Vanilia commit.
- Keep Tint branding and editor settings in `site/tint.css`. Shared layouts and components belong in Vanilia's `static/shared/site.css`.

## npm releases

- Check the last published version with `npm view tint-editor version`. Update `package.json`, the lockfile and the site's CDN examples. Run `npm run build` and `npm run check`, and commit the generated files.
- The publish-only GitHub Actions workflow `.github/workflows/publish.yml` runs on `master`. It checks the package and publishes new versions using npm Trusted Publishing (OIDC). It can also be run manually on `master`.
- Verify with `npm view tint-editor@<version> version --prefer-online`, then tag the published commit and create the GitHub release.
