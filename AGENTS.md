# Tint agent notes

- Read [DESIGN.md](DESIGN.md) before changing the site. The private `docs/` project consumes `@peterszarvas94/docs` from a versioned archive in `docs/vendor/`. Upgrade the archive and docs lockfile together; shared layout and example components belong in Docs.
- Run `npm ci` and `npm ci --prefix docs`. Use `make docs` for hot reload and `make docs-preview` to check the embedded build and Pagefind. `go run ./cmd/site` serves only the API and redirects.
- Keep snippets executable from their actual files, with `LiveExample` and marked Go regions. Preserve extensionless links, member anchors, and the five code-only examples. Never edit `site/api.json` or staged output by hand.

## npm releases

- Every PR to `master` needs a fresh version, including docs-only changes. Fetch and update from `origin/master`, then run `npm run release:prepare` for a patch or `npm run release:prepare -- <version>` for an explicit version. Commit the generated files. The build syncs CDN examples from `package.json`.
- GitHub requires **Fresh release version** on an up-to-date PR. On merge, `publish.yml` publishes to npm with OIDC, tags that commit and creates the GitHub release. Retry a failed run on the same commit.
- Verify `npm view tint-editor@<version> version gitHead --prefer-online`, review the GitHub release notes and check the deployed site.
