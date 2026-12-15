---
title: Mobile editing
sidebar:
  order: 10
tableOfContents: false
---

Add `mobile-fullscreen` to show a plain-text preview on touch screens narrower than 640 px. Tap **Edit** to open the editor full screen and **Done** to return to the preview.

```html
<tint-editor name="body" mobile-fullscreen></tint-editor>
```

The dialog uses the same textarea, so the selection, undo history, and form value carry over. The toolbar stays at the bottom, above the keyboard. Desktop editing stays inline.

Set `editor.mobileFullscreen` to enable or disable this behavior in JavaScript. [Try it on a phone.](/sample)
