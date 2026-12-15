---
title: Framework integrations
sidebar:
  order: 13
---

Tint exposes `value` and ordinary input events for reactive bindings. Inside a form, it submits as a named field.

<span id="image-uploads"></span>To store images in your app, set [`editor.onImageUpload`](/docs/uploads).

## Integration demos<span id="demos"></span>

- [Script tag](/demos/script-tag) — save a draft with a native HTML form.
- [Datastar](/demos/datastar) — bind Markdown to a signal, submit it with POST, and receive the response over SSE.
- [htmx](/demos/htmx) — send the editor with the form and swap the result.
- [Alpine.js](/demos/alpine) — bind both ways through `x-model`.
