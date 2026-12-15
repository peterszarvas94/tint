---
title: Styling & themes
sidebar:
  order: 11
---

Tint follows the page’s color scheme. Set CSS custom properties on an individual editor or on a shared selector.

```css
tint-editor {
  --te-accent: #573cc0;
  --te-accent-text: white;
  --te-radius: 0.5rem;
}
```

## CSS custom properties<span id="tokens"></span>

Pin the scheme with `theme="dark"` or `theme="light"`. Use `auto` to follow the page. In setup, use camelCase token names from `names.theme`.

```js
editor.theme = "dark";
editor.setup({ theme: {
  iconSize: "1.25rem", buttonPressedBg: "#52389f",
  buttonPressedText: "white", minHeight: "16rem",
} });
```

Use `--te-accent`, `--te-accent-text`, `--te-border`, `--te-surface`, `--te-toolbar`, `--te-radius`, `--te-padding` and `--te-font`.

## Shadow parts<span id="parts"></span>

Style `::part(frame)`, `::part(toolbar)`, `::part(textarea)`, `::part(dialog)`, `::part(bubble-menu)`, `::part(find)` and `::part(status-bar)` directly.

See [Custom theme](/examples/theme) for a complete snippet.
