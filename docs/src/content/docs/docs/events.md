---
title: Events
sidebar:
  order: 12
---

Tint sends ordinary bubbling `input` and `change` events.

```js
editor.addEventListener("input", () => console.log(editor.value));
```

- `input` fires as the user types, formats, inserts or undoes.
- `change` fires when the edited value is committed by leaving the editor.

Assignments to `editor.value` and form reset do not fire edit events.

## Editor state<span id="state"></span>

Listen for `editorupdate` or `te:update` for the initial state and changes to content, selection, history or configuration. Tint groups synchronous updates into one snapshot.

```js
editor.addEventListener("editorupdate", ({ detail }) => {
  const { markdown, words, images, active, canUndo, canRedo,
    selectionStart, selectionEnd, selectionDirection } = detail;
  console.log(words, active.bold, markdown.slice(selectionStart, selectionEnd));
});
```

Listen for `imageuploaderror` to handle [upload errors](/docs/uploads#errors).
