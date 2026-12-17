---
title: Installation
sidebar:
  order: 1
---

Choose one build. Each includes the styles and registers `<tint-editor>`.

## Files

| File | Size (gzip) | What |
| --- | --- | --- |
| [`tint-editor.js`](/tint-editor.js) | ~25 kB | ES module with the element, CSS, and editing engine. |
| [`tint-editor.iife.js`](/tint-editor.iife.js) | ~25 kB | Classic script with a global `Tint` API. |

## Script tag

Add a module script to your page:

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/tint-editor@0.2.3/tint-editor.js"></script>
```

Then add the element in the body:

```html
<label for="notes">Notes</label>
<tint-editor id="notes" name="body"></tint-editor>
```

### Classic script<span id="classic"></span>

For a page without modules, load this file instead. [Try the demo](/demos/script-tag).

```html
<script src="https://cdn.jsdelivr.net/npm/tint-editor@0.2.3/tint-editor.iife.js"></script>
<script>
  Tint.setup({ labels: { bold: "Strong" } });
</script>
```

### Using the API<span id="script-api"></span>

Wait for the element to be registered before reading its value or calling its methods.

```html
<script type="module">
  await customElements.whenDefined("tint-editor");
  const editor = document.querySelector("tint-editor");
  editor.addEventListener("input", () => console.log(editor.value));
</script>
```

### Versions and unpkg<span id="cdn"></span>

Pin the version to keep the same build. The module is also available on unpkg:

```html
<script type="module" src="https://unpkg.com/tint-editor@0.2.3/tint-editor.js"></script>
```

## ES module with an import map<span id="import-map"></span>

```html
<script type="importmap">
  {
    "imports": {
      "tint-editor": "https://cdn.jsdelivr.net/npm/tint-editor@0.2.3/tint-editor.js"
    }
  }
</script>
<script type="module">
  import "tint-editor";
</script>
```

:::note
Place the import map before any module that imports Tint.
:::

## Self-hosting the file<span id="self-host"></span>

```bash
curl -LO https://cdn.jsdelivr.net/npm/tint-editor@0.2.3/tint-editor.js
```

Serve the file with your site and use its URL in the script tag or import map.

## npm and bundlers<span id="npm"></span>

### From npm<span id="npm-install"></span>

```bash
npm install tint-editor
```

```js
import "tint-editor";

const editor = document.querySelector("tint-editor");
```

The package includes TypeScript declarations. No stylesheet import is needed.
