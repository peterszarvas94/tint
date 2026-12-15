---
title: Configuration
sidebar:
  order: 3
---

Configure each editor with [HTML attributes](/docs/attributes), then use [properties](/docs/api) to change its settings from JavaScript.

```html
<tint-editor id="notes" aria-label="Notes"
  toolbar="bold italic | link" rows="5"
  placeholder="Write a note…"></tint-editor>
```

## From JavaScript<span id="javascript"></span>

```js
const editor = document.querySelector("#notes");
editor.toolbar = "bold italic | link image";
editor.rows = 7;
```

## Page and editor settings<span id="defaults"></span>

Use `tint.setup()` for current and future editors. Override individual keys with `editor.setup()`. Calls merge; pass `null` for a key to inherit it again.

```js
import tint, { defaults, names } from "tint-editor";

tint.setup({
  labels: { bold: "Strong" },
  shortcuts: { strike: "Mod+Shift+S" },
  theme: { radius: "8px" },
});
const editor = document.querySelector("#notes");
editor.setup({ shortcuts: { strike: [] } });
editor.setup({ labels: { bold: defaults.labels.bold } });
console.log(names.plugins, names.theme);
```

The `plugins` attribute takes precedence over setup. Set [`onImageUpload`](/docs/uploads) to `null` to restore the default base64 data URLs. See [all settings](/docs/api#setup) and [custom controls](/examples/setup).
