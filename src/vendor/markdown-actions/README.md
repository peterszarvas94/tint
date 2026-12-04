# markdown-actions 1.3.0

Source: https://github.com/panphora/markdown-actions

Published release: https://registry.npmjs.org/markdown-actions/-/markdown-actions-1.3.0.tgz

Integrity: `sha512-SiQ+wowIL+FbBGNT4VrLrpnN2EsXKV7fDKMb5ptAahcz0QjlwZdtYUlrzufXCi7URuZRg1ZaIu22VEXRKd+vyQ==`

These are adaptations of the source identified by the release's ESM source map
(`src/index.js`, not `src/index-new.js`). `emphasis.js` retains the bold and
italic rules and their word boundaries, `lines.js` retains the list and quote
rules and selection mapping, and `detection.js` retains their active states.
Tint uses its own headings, code, and resource commands. The adapted rules take
a value and selection and return edits; Tint applies them to the textarea and
owns input events and undo. Upstream insertion, debugging, configuration, and
other commands are omitted.

The upstream MIT notice is in `LICENSE` and included in the standalone bundle.
