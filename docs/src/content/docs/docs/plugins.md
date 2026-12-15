---
title: Plugins
sidebar:
  order: 4
---

Built-in features and custom plugins use the same API. Disabling a plugin removes its commands, shortcuts and controls. Hiding a toolbar button only removes the button.

```html
<tint-editor plugins="-image"></tint-editor>
<tint-editor plugins="none inlineFormatting link"></tint-editor>
<tint-editor plugins="none"></tint-editor>
```

Use `-` to disable a plugin or `none` to start with just the textarea. Typing, selection, undo and form submission still work. [Try the built-in plugins](/examples/plugins).

## Built-in plugins<span id="built-in"></span>

- `inlineFormatting`: bold, italic, strikethrough, inline code and code blocks.
- `headings`: headings 1–6.
- `lists`: bulleted, numbered and task lists, including continuation on Enter.
- `blockquote`: quotes and continuation on Enter.
- `link`: insert links, paste over a selection or drop a URL.
- `image`: insert by URL or embed local files as base64 data URLs by default. To upload files instead, set [`onImageUpload`](/docs/uploads).
- `history`: undo and redo controls and commands.
- `horizontalRule` and `clearFormatting`: insert a rule or remove formatting.
- `find`: highlight, navigate and replace literal matches.
- `statusBar`: word and image counts, upload feedback and custom metrics from `ctx.setMetric(key, text)`. Pass empty text to remove a metric.
- `bubbleMenu`: opt in with `bubble-menu` to show a toolbar on selection.
- `mobileFullscreen`: [full-screen editing](/docs/mobile). Opt in with `mobile-fullscreen` or enable the plugin.

## Configure plugins<span id="configuration"></span>

```js
import tint from "tint-editor";

tint.setup({ plugins: { image: false } });
const editor = document.querySelector("tint-editor");
editor.setup({ plugins: { image: true } });

editor.getPlugins(); // Active names
editor.getPlugin("image")?.getUpload(); // Current upload handler

editor.setup({ plugins: { image: null } }); // Use the page setting
```

The `plugins` attribute wins over editor setup, then page setup, then plugin defaults. You can change these settings without replacing the draft.

## Add a plugin<span id="custom"></span>

```js
import tint from "tint-editor";

tint.definePlugin({
  name: "signature",
  commands: {
    sign: {
      label: "Sign",
      execute: editor => editor.insertText("— Alex"),
    },
  },
  shortcuts: { sign: "Mod+Shift+s" },
});

const editor = document.querySelector("tint-editor");
editor.setup({ plugins: { signature: true } });
editor.toolbar = "bold italic | sign";
```

Use `Mod` for Ctrl or ⌘. Custom plugins are off by default. To replace a built-in on the page, register its name with `defaultEnabled: true`. Call `tint.undefinePlugin(name)` to restore the original.

For just one editor, pass a plugin object instead of `true`. Use `false` to disable it or `null` to remove the override.

## Plugin lifecycle<span id="lifecycle"></span>

`setup(ctx)` runs once per activation. Use `ctx.signal` to remove listeners when the plugin is disabled, replaced or disconnected.

```js
tint.definePlugin({
  name: "length",
  defaultEnabled: true,
  setup({ editor }) {
    return { api: { count: () => editor.value.length } };
  },
});

editor.getPlugin("length").count();
```

Return a cleanup function or an object with `api` and `destroy()`. In TypeScript, extend `TintPluginMap` to type your API.
