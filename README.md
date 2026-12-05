# Tint

Tint is a form-associated Markdown editor. Copy `tint-editor.js` to a static
site and import it directly. It includes the styles and editing engine.
The `tint-editor` npm package also includes TypeScript declarations.

```html
<script type="module" src="./tint-editor.js"></script>
<form action="/notes" method="post">
  <label for="notes">Notes</label>
  <tint-editor id="notes" name="markdown" value="# Draft" required></tint-editor>
  <button type="submit">Save</button>
  <button type="reset">Reset</button>
</form>
```

The textarea holds the CommonMark source. Tint does not parse, render, or
reserialize it. Like a native textarea, it normalizes line endings to LF in
JavaScript. When setting defaults in HTML, escape attribute content as usual.

- `value` (attribute) and `defaultValue` (property) set the initial and reset
  value. `editor.value` (property), `getMarkdown()` and `setMarkdown(markdown)`
  read or replace the live value. A live assignment is silent and leaves the
  reset value alone. Later default changes update the live value only while
  pristine or after a reset.
- `name`, `form`, `required`, `readonly`, `disabled`, `placeholder`, and `rows`
  work as HTML attributes. `readonly` is `readOnly` in JavaScript. Named,
  enabled editors submit as a normal form field. Use the usual form reset and
  validity APIs.
- `input` reports edits including formatting, insertion and undo. `change`
  reports a changed value when focus leaves the editor, including its toolbar.
- `toolbar="bold italic | h2 h3 | bulletList orderedList | link image"` sets
  button order and groups; `toolbar="none"` hides it. In JavaScript, assign a
  string, a flat array with `"|"` separators, or `null` to restore the default.
- Use `editor.setup({ labels })` to translate controls, dialogs, validation,
  and status messages. Plugins can supply their own labels and commands.
  For example, `editor.setup({ labels: { chooseFile: "Tallózás", noFileChosen: "Nincs fájl" } })`
  changes the file chooser captions. The system picker uses the browser or OS language.
- `exec(name, url?)` runs a command. Names: `bold`, `italic`, `h1`–`h6`,
  `bulletList`, `orderedList`, `taskList`, `blockquote` (`quote`), `code`, `codeBlock`,
  `link` (`makeLink`), `image`, `undo`, `redo`. `link` and `image` open a URL
  dialog if no URL is passed. Use `insertImage(url, alt)` to specify alt text
  directly. Relative URLs work; absolute URLs use HTTP(S) or, for links,
  `mailto:`. Ctrl/⌘+B, Ctrl/⌘+I and Ctrl/⌘+K work from the textarea.
- Press Enter in a list or quote to continue it. New tasks are unchecked;
  Enter on an empty item exits. To make a link, select its label and paste
  an HTTP(S) or `mailto:` URL. Selecting text in an inline link updates its
  destination. With no selection, the URL is pasted as ordinary text. Drop
  external URLs into the editor to insert a link; dropped hosted image URLs
  insert image Markdown.
- Pick a file in **Insert image**, paste or drop it, or enter an image URL.
  Set `editor.imageUpload` to a function that receives the local
  image `File` and returns its URL (or a promise for it). Tint inserts Markdown;
  your app handles storage, validation, and permissions. Without the callback,
  Tint embeds the file as a data URL in the Markdown without sending it anywhere.
  Use the callback if your Markdown renderer blocks data URLs or your app limits
  draft size. Listen for `imageuploaderror` to show a failure.
- `focus()`, `selectionStart`, `selectionEnd`, `selectionDirection`,
  `setSelectionRange(start, end, direction?)`, `getSelectedText()`,
  `insertText(text)`, and `isActive(name, { level }?)` support external controls.
  Active formatting is inferred from Markdown near the selection.

Add `mobile-fullscreen` (or set `editor.mobileFullscreen = true`) for a Markdown
preview and full-screen editing on touch screens narrower than 640 px.

Style with `--te-accent`, `--te-accent-text`, `--te-border`, `--te-surface`,
`--te-toolbar`, `--te-radius`, `--te-spacing`, `--te-padding`, `--te-font-ui`,
or `--te-font`. `--te-font-ui` sets the UI font family; `--te-font` sets the
editor and preview font shorthand. Legacy `--me-min-height`, `--me-padding`,
and `--me-font-mono` remain available for textarea sizing and fallback font.
You can also style `::part(frame)`, `::part(toolbar)`, `::part(textarea)`,
`::part(fullscreen)`, and `::part(dialog)`.

The sample at `index.html` uses the real form submit event and `FormData` to
save to browser storage. Reload restores the saved source; Reset restores the
sample without changing the saved draft. Serve the repository over HTTP and
open `/` for the standalone sample (or `/sample` from the Go site). Persistence in other
embeds belongs to the surrounding application.

## Development

The editor source is strict TypeScript in `src/`. Run `npm ci`, `npm run build`,
and `npm run check`. The development build uses Vite+ to generate
`tint-editor.js` and `tint-editor.d.ts`. The site and browser use the checked-in
bundle directly; importing it requires no build or separate stylesheet.

Formatting rules in `src/commands.ts` describe a text replacement and selection;
the editor applies them to the textarea. Bold, italic, lists, and quotes are
adapted from [`markdown-actions` 1.3.0](src/vendor/markdown-actions/README.md). The generated
`tint-editor.js` includes the upstream MIT notice. Tint uses the textarea's
`setRangeText()` for scripted edits and keeps one undo history for typing, paste,
and formatting. Use the toolbar or Ctrl/⌘+Z, Ctrl/⌘+Shift+Z, or Ctrl+Y.
Replacing the value from JavaScript or resetting the form starts a new history.

Run `go run ./cmd/site` from the repository root for the website. It serves
the docs, framework-free examples, and live Datastar, htmx, Alpine.js, and
plain HTML demos. The Datastar and htmx demos render submitted Markdown on the
Go server with Goldmark. The installed editor does not need the Go server.

### Shared website design

[DESIGN.md](DESIGN.md) documents the shared design. Vanilia owns that file and
the shared stylesheet, website tabs script, and mobile popup positioning helper.
Tint uses exact copies from the commit recorded in
`site/shared/vanilia-revision`. Keep Tint's accent and editor settings in
`site/tint.css`.

From the Tint checkout, with a fetched Vanilia checkout alongside it:

```sh
bash scripts/sync-site-design.sh ../vanilia                   # sync origin/master
bash scripts/sync-site-design.sh ../vanilia <merged-commit>   # sync a specific revision
bash scripts/sync-site-design.sh --check ../vanilia           # verify the pin
```

The site templates and syntax highlighting are adapted from Vanilia.
The MIT notice is in `site/LICENSE-vanilia`.
