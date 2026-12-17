# Tint

Tint is a form-associated Markdown editor. Copy `tint-editor.js` to a static
site and import it directly. It includes the styles and editing engine.
The `tint-editor` npm package also includes TypeScript declarations.
For a classic script, load `tint-editor.iife.js` instead. It registers the
same element and exposes `Tint.setup()`, `Tint.TintEditor` and the other
named exports on `window.Tint`.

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
  validity APIs. `editor.setCustomValidity(message)` blocks submission until
  you clear the message with `editor.setCustomValidity("")`.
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
  `link` (`makeLink`), `image`, `undo`, `redo`, `indent`, `outdent`, `find`,
  `strike`, `horizontalRule`, `clearFormatting`. Strikethrough writes `~~text~~`
  for renderers with this extension. `link` and `image` open a URL dialog when
  no URL is passed. Place the caret inside a reference to edit it in place.
  Use `insertImage(url, alt)` to specify alt text
  directly. Relative URLs work; absolute URLs use HTTP(S) or, for links,
  `mailto:`. Ctrl/⌘+B, Ctrl/⌘+I and Ctrl/⌘+K work from the textarea.
- In a list, Tab and Shift+Tab indent and outdent items when possible;
  otherwise they move focus. Press Enter to continue a list or quote. New tasks are unchecked;
  Enter on an empty item exits. To make a link, select its label and paste
  an HTTP(S) or `mailto:` URL. Selecting text in an inline link updates its
  destination. With no selection, the URL is pasted as ordinary text. Drop
  external URLs into the editor to insert a link; dropped hosted image URLs
  insert image Markdown.
- Pick a file in **Insert image**, paste or drop it, or enter an image URL.
  Use `editor.onImageUpload` to [handle local images in your app](#image-uploads).
- `focus()`, `selectionStart`, `selectionEnd`, `selectionDirection`,
  `setSelectionRange(start, end, direction?)`, `getSelectedText()`,
  `insertText(text)`, and `isActive(name, { level }?)` support external controls.
  Active formatting is inferred from Markdown near the selection.

Add `mobile-fullscreen` (or set `editor.mobileFullscreen = true`) for a Markdown
preview and full-screen editing on touch screens narrower than 640 px.
Use `bubble-menu` for a floating selection toolbar, or set a layout like
`bubble-menu="bold italic | link"`. Use Ctrl/⌘+F to search, Enter or Shift+Enter
to navigate, and Escape to close. Replace all is one undo step.

Style with `--te-accent`, `--te-accent-text`, `--te-border`, `--te-surface`,
`--te-toolbar`, `--te-radius`, `--te-spacing`, `--te-padding`, `--te-font-ui`,
or `--te-font`. `--te-font-ui` sets the UI font family; `--te-font` sets the
editor and preview font shorthand. Legacy `--me-min-height`, `--me-padding`,
and `--me-font-mono` remain available for textarea sizing and fallback font.
You can also style `::part(frame)`, `::part(toolbar)`, `::part(textarea)`,
`::part(fullscreen)`, `::part(dialog)`, `::part(bubble-menu)`, `::part(find)`
and `::part(status-bar)`. `theme="light"` or `theme="dark"` pins the scheme.

The standalone sample at `index.html` (`/sample` on the website) uses the form
submit event and `FormData`. Reset restores the last saved draft. Refreshing
starts over. Persistence belongs to the surrounding application.

## Setup

`tint.setup()` sets page defaults for current and future editors. `editor.setup()`
merges local overrides. Use `null` on a map entry to inherit it again. Before the
element upgrades, assign `editor.options` instead.

```js
import tint, { defaults, names } from "tint-editor";

tint.setup({
  theme: { radius: "8px", iconSize: "1.25rem" },
  icons: { sign: '<img src="/pen.svg" alt="">' },
  buttons: {
    sign: {
      label: "Sign", icon: "sign", shortcut: "Mod+Shift+S",
      run: editor => editor.insertText("— Alex"),
    },
  },
});
const editor = document.querySelector("tint-editor");
editor.setup({ shortcuts: { bold: ["Mod+B", "F2"], italic: [] } });
editor.toolbar = `${defaults.toolbar} | sign find`;
console.log(names.theme, editor.getShortcuts());
```

Icon markup must come from trusted application code. `Mod` means ⌘ on Apple
devices and Ctrl elsewhere. Use `[]` for no bindings or `shortcuts="none"`
to disable all command bindings. Tooltips show the active shortcuts.

`editorupdate` and `te:update` carry the same `TintEditorDetail`: Markdown
(`value` and `markdown`), selection offsets and direction, `words`, `images`,
`active`, `canUndo` and `canRedo`. They report initial and programmatic
state as well as edits; synchronous changes share one snapshot.

## Plugins

Tint's built-ins and custom plugins share one API. The defaults are
`inlineFormatting` (including code blocks), `headings`, `lists`, `blockquote`,
`link`, `image`, `history`, `find`, `horizontalRule`, `clearFormatting`
and `statusBar`. `mobileFullscreen` and `bubbleMenu` are opt-in.

```html
<tint-editor plugins="-image"></tint-editor>
<tint-editor plugins="none inlineFormatting link"></tint-editor>
<tint-editor plugins="none"></tint-editor>
```

Disabling a plugin removes its controls, commands, shortcuts and event handlers.
`toolbar="none"` only hides controls. Editing, selection, native undo and form
submission work without plugins.

```js
import tint from "tint-editor";

tint.definePlugin({
  name: "signature",
  commands: {
    sign: { label: "Sign", execute: editor => editor.insertText("— Alex") },
  },
  shortcuts: { sign: "Mod+Shift+s" },
});

const editor = document.querySelector("tint-editor");
editor.setup({ plugins: { signature: true, image: false } });
editor.toolbar = "bold italic | link sign";
```

The `plugins` attribute takes precedence over `editor.setup({ plugins })`,
then `tint.setup({ plugins })` for the whole page, then `defaultEnabled`.
Custom plugins default to off. Register a built-in name with
`defaultEnabled: true` to replace it across the page;
`tint.undefinePlugin(name)` restores the original. For a single editor you can
pass a plugin object in place of `true`; `false` disables it and `null` removes
the local override.

`tint.getDefinedPlugins()` lists registered names. `editor.getPlugins()` lists
active ones. A plugin's `setup(ctx)` runs once per activation and can return
`{ api, destroy }` or a cleanup function. `editor.getPlugin(name)` returns that
API. Register listeners with `{ signal: ctx.signal }` to remove them on disable,
replacement or disconnect. Use `ctx.replace(text, range)` to apply a selection
edit with history and form updates. Use `ctx.setMetric(key, text)` to show a
status item alongside word and image counts and upload feedback. Empty text
removes the item. See `TintPluginContext`, `TintPluginInstance`
and `TintPluginMap` for the TypeScript contracts.

## Image uploads

**By default, Tint embeds local images as base64 data URLs.** Picking, pasting
or dropping a file puts the image directly in the Markdown, for example
`![Map](data:image/png;base64,…)`. Tint sends no upload request. Existing
image URLs are used as supplied.

The live demos use `onImageUpload` to upload files and insert short URLs
instead. To do the same, set a callback that accepts a `File` and returns a
relative or HTTP(S) URL as a string, a `URL` or a promise for either.
Your app handles validation, permissions and storage.

```js
const editor = document.querySelector("tint-editor");
editor.onImageUpload = async (file) => {
  const body = new FormData();
  body.append("file", file);
  const response = await fetch("/uploads", { method: "POST", body });
  if (!response.ok) throw new Error("Upload failed.");
  return (await response.json()).url;
};
```

Here `/uploads` is your own endpoint. Returning `/uploads/map.png` with alt
text `Map` inserts `![Map](/uploads/map.png)`. If the handler throws, rejects
or returns an invalid URL, Tint fires `imageuploaderror` with the error in
`event.detail` and leaves the Markdown alone.

You can also use `editor.setup({ onImageUpload })`. The original `imageUpload`
property is an alias for the same handler. Set `editor.onImageUpload = null`
to restore the base64 default.

For a custom picker, use `await editor.getPlugin("image")?.insertImageFile(file)`.
The image plugin also exposes `insertImage(url, alt)`, `openDialog()`,
`closeDialog()`, `setUpload(handler)`, `getUpload()` and `unsetUpload()`.
The plugin's upload override wins over the editor setting until cleared or
the plugin is unmounted.

## Development

The editor source is strict TypeScript in `src/`. Run `npm ci`, `npm run build`,
and `npm run check`. The development build uses Vite+ to generate
`tint-editor.js`, `tint-editor.iife.js` and `tint-editor.d.ts`. The site and browser use the checked-in
bundle directly; importing it requires no build or separate stylesheet.

The build also generates `site/api.json` from TypeScript and JSDoc, updates
the CDN pins and calculates gzip sizes. `npm run check` verifies these files
and compiles a strict TypeScript consumer against the packed tarball with
NodeNext and bundler resolution. Run `npm run release:prepare -- <version>`
to update the package and lockfile, build and check before committing.

Formatting rules in `src/commands.ts` describe a text replacement and selection;
the editor applies them to the textarea. Tint uses the textarea's
`setRangeText()` for scripted edits and keeps one undo history for typing, paste,
and formatting. Use the toolbar or Ctrl/⌘+Z, Ctrl/⌘+Shift+Z, or Ctrl+Y.
Replacing the value from JavaScript or resetting the form starts a new history.

### Website

Use Node.js 24 LTS, npm, Go 1.25+, Bash and Make. From the repository root:

```sh
npm ci
npm ci --prefix docs
make docs
```

Astro serves the site on port **4341** with hot reload. Go serves the API
on **4342**. Astro proxies the API, uploads and redirects with the original
host. Restart after Go changes. Override `PORT`, `API_PORT`, `PREVIEW_PORT`
or `DOCS_HOST` as needed. `go run ./cmd/site` starts the API alone.

The Datastar and htmx demos render submitted Markdown on the
Go server with Goldmark. Each page keeps drafts in memory and starts a separate
server session on the first upload. Refreshing or leaving the page resets the
demo and ends its session. The Go server keeps up to 40 images (64 MiB total)
in memory and expires sessions after an hour if the browser disappears.
The installed editor does not need the Go server.

Write guides in `docs/src/content/docs/docs/` with a title and optional
`sidebar.order`. Reference pages set `slug: docs/...` to preserve their URLs.
The API tables read `site/api.json` at build time. For a live example, import
the HTML with `?raw` from `docs/src/examples/` or `docs/src/demos/` in MDX.
`Example` and `Demo` use the preset’s `LiveExample`. Use `preview={false}`
on `Example` for source only. On `Demo`, use `classic` for an isolated script
or `region` for a handler in `cmd/site/integrations.go`. See `demos/datastar.mdx`.

`npm --prefix docs run check` checks Astro and TypeScript. `make docs-preview`
builds the editor and site with Pagefind and serves the embedded executable
on **4343**. `make docs-build` builds `.bin/tint-site` without starting it.
Run that file anywhere with `-addr :3000`. The Docker image uses the same
port. `GET /healthz` returns 204. Set `DOCS_SITE` to the public origin for
canonical URLs and a sitemap, or pass it as a Docker build argument.

The private site pins [Docs](https://github.com/peterszarvas94/docs) in
[`docs/package.json`](docs/package.json). See [DESIGN.md](DESIGN.md) for Tint
styling. To upgrade from a merged Docs checkout, pack the preset there and
install the new archive in Tint. Keep the versioned archive and
`docs/package-lock.json` together.

```sh
npm pack ../docs/preset --pack-destination docs/vendor
npm install --prefix docs --save-exact ./docs/vendor/peterszarvas94-docs-<version>.tgz
```

## Credits and licenses

Tint builds on [markdown-actions 1.3.0](src/vendor/markdown-actions/README.md),
derived from GitHub's markdown-toolbar-element. Both JavaScript builds and the
TypeScript declarations include the [original MIT notice](src/vendor/markdown-actions/LICENSE).

The website uses Astro Starlight and Docs. Its original design came from
[Vanilia](site/LICENSE-vanilia). The SSE demo uses [Datastar](site/vendor/LICENSE-datastar).
See `/docs/credits` on the site for the project links and license texts.
