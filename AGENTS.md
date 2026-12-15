# Tint agent notes

- Read [DESIGN.md](DESIGN.md) before changing the site. The private `docs/` project consumes `@peterszarvas94/docs` from a versioned archive in `docs/vendor/`. Upgrade the archive and docs lockfile together; shared layout and example components belong in Docs.
- Run `npm ci` and `npm ci --prefix docs`. Use `make docs` for hot reload and `make docs-preview` to check the embedded build and Pagefind. `go run ./cmd/site` serves only the API and redirects.
- Keep snippets executable from their actual files, with `LiveExample` and marked Go regions. Preserve extensionless links, member anchors, and the five code-only examples. Never edit `site/api.json` or staged output by hand.

## npm releases

- Check the last published version with `npm view tint-editor version`. Update `package.json`, the lockfile and the site's CDN examples. Run `npm run build` and `npm run check`, and commit the generated files.
- The publish-only GitHub Actions workflow `.github/workflows/publish.yml` runs on `master`. It checks the package and publishes new versions using npm Trusted Publishing (OIDC). It can also be run manually on `master`.
- Verify with `npm view tint-editor@<version> version --prefer-online`, then tag the published commit and create the GitHub release.
