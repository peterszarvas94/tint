---
title: Toolbar
sidebar:
  order: 8
---

Set a space-separated list of commands. Use `|` to separate groups.

```html
<tint-editor aria-label="Markdown" toolbar="bold italic | h2 h3 | link image"></tint-editor>
```

## From JavaScript<span id="javascript"></span>

```js
editor.toolbar = ["bold", "italic", "|", "link"];
editor.toolbar = null; // Restore the default
```

## Selection toolbar<span id="selection"></span>

Use `bubble-menu` for the standard selection controls or list your own commands. Press <kbd>Esc</kbd> to dismiss it.

```html
<tint-editor bubble-menu="bold italic strike | link"></tint-editor>
```

## Buttons and icons<span id="buttons"></span>

A button can use text, a named icon or trusted SVG or image markup from your app. Never use user content as icon markup.

```js
editor.setup({
  icons: { sign: '<img src="/pen.svg" alt="">' },
  buttons: {
    sign: {
      label: "Sign", icon: "sign", shortcut: "Mod+Shift+S",
      run: editor => editor.insertText("— Alex"),
    },
  },
});
editor.toolbar = "bold italic | link sign";
```

Use `isActive(editor)` for toggles and `isEnabled(editor)` to disable an action. [Try custom controls](/examples/setup).

## Your own controls<span id="headless"></span>

Use `toolbar="none"` to hide the toolbar and `editor.exec()` to run commands. See [Commands](/docs/commands) and the [JavaScript example](/examples/api).
