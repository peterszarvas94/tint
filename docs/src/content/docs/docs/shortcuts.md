---
title: Keyboard shortcuts
sidebar:
  order: 9
---

Use these shortcuts from the textarea. On macOS, use <kbd>⌘</kbd> instead of <kbd>Ctrl</kbd>.

<div class="table-wrap" tabindex="0" role="region" aria-label="Keyboard shortcuts">
  <table>
    <thead><tr><th scope="col">Shortcut</th><th scope="col">Action</th></tr></thead>
    <tbody>
      <tr><th scope="row"><kbd>Ctrl</kbd> + <kbd>B</kbd></th><td>Bold</td></tr>
      <tr><th scope="row"><kbd>Ctrl</kbd> + <kbd>I</kbd></th><td>Italic</td></tr>
      <tr><th scope="row"><kbd>Ctrl</kbd> + <kbd>K</kbd></th><td>Insert link</td></tr>
      <tr><th scope="row"><kbd>Ctrl</kbd> + <kbd>F</kbd></th><td>Find and replace</td></tr>
      <tr><th scope="row"><kbd>Ctrl</kbd> + <kbd>E</kbd></th><td>Inline code</td></tr>
      <tr><th scope="row"><kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>X</kbd></th><td>Strikethrough</td></tr>
      <tr><th scope="row"><kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>7</kbd> or <kbd>8</kbd></th><td>Numbered or bulleted list</td></tr>
      <tr><th scope="row"><kbd>Ctrl</kbd> + <kbd>]</kbd> or <kbd>[</kbd></th><td>Indent or outdent a list item</td></tr>
      <tr><th scope="row"><kbd>Ctrl</kbd> + <kbd>Z</kbd></th><td>Undo</td></tr>
      <tr><th scope="row"><kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>Z</kbd></th><td>Redo</td></tr>
    </tbody>
  </table>
</div>

<kbd>Ctrl</kbd> + <kbd>Y</kbd> also redoes an edit. Use the arrow keys to move between toolbar buttons and <kbd>Esc</kbd> to dismiss a URL dialog.

Press <kbd>Enter</kbd> to continue a list or quote. Numbered lists advance by one, and new tasks start unchecked. Press <kbd>Enter</kbd> on an empty item to exit.

<kbd>Tab</kbd> nests an item under its previous sibling. <kbd>Shift</kbd> + <kbd>Tab</kbd> moves it back. When no change applies, focus moves normally.

## Change shortcuts<span id="remap"></span>

Join modifiers and a key with `+`. Use `Mod` for Ctrl or ⌘, or specify `Ctrl`, `Meta`, `Alt` and `Shift`.

```js
editor.setup({ shortcuts: {
  bold: ["Mod+B", "F2"], italic: [], link: null,
} });
console.log(editor.getShortcuts());
```

Use `[]` to disable a binding or `null` to inherit it. Button tooltips and `aria-keyshortcuts` reflect the active bindings. Set `shortcuts="none"` to disable them all. List editing keys still work.
