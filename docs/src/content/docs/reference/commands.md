---
title: Commands
slug: docs/commands
sidebar:
  order: 3
---

Run a command with `editor.exec()` or show it in the `toolbar` layout.

## Command list<span id="list"></span>

<div class="ref-wrap" tabindex="0" role="region" aria-label="Editor commands">
  <table class="ref-table">
    <thead><tr><th scope="col">Command</th><th scope="col">Action</th></tr></thead>
    <tbody>
      <tr><th scope="row"><code>bold</code>, <code>italic</code></th><td>Toggle inline emphasis.</td></tr>
      <tr><th scope="row"><code>strike</code></th><td>Toggle <code>~~strikethrough~~</code>. Requires a renderer with this Markdown extension.</td></tr>
      <tr><th scope="row"><code>horizontalRule</code></th><td>Insert a blank-line-separated thematic break.</td></tr>
      <tr><th scope="row"><code>clearFormatting</code></th><td>Remove formatting markers from the selection or current line.</td></tr>
      <tr><th scope="row"><code>indent</code>, <code>outdent</code></th><td>Move list items and their children one level.</td></tr>
      <tr><th scope="row"><code>find</code></th><td>Search the source. Use Enter or Shift + Enter for the next or previous match. Replace all is one undo step.</td></tr>
      <tr><th scope="row"><code>h1</code>–<code>h6</code></th><td>Toggle an ATX heading.</td></tr>
      <tr><th scope="row"><code>bulletList</code>, <code>orderedList</code>, <code>taskList</code>, <code>blockquote</code></th><td>Format lines as bullets, numbered items, tasks, or quotes. <code>quote</code> aliases <code>blockquote</code>.</td></tr>
      <tr><th scope="row"><code>code</code>, <code>codeBlock</code></th><td>Toggle inline or fenced code.</td></tr>
      <tr><th scope="row"><code>link</code>, <code>image</code></th><td>Open a URL dialog or insert directly when given a URL. <code>makeLink</code> aliases <code>link</code>.</td></tr>
      <tr><th scope="row"><code>undo</code>, <code>redo</code></th><td>Restore text and selection from Tint’s edit history.</td></tr>
    </tbody>
  </table>
</div>

## Running commands<span id="running"></span>

```js
editor.exec("bold");
editor.exec("makeLink", "https://example.com");
editor.insertImage("/photo.jpg", "A caption for the photo");
```

Place the caret inside an existing inline link or image and use its toolbar button to edit it. Tint preserves the title. Links allow HTTP(S), relative URLs and `mailto:`. Images allow HTTP(S) and relative URLs.

Select text and paste an HTTP(S) or `mailto:` URL to link it. Inside an inline link, this updates its destination. With no selection, the URL stays plain text.

## Keyboard shortcuts<span id="shortcuts"></span>

From the textarea, use <kbd>Ctrl</kbd>/<kbd>⌘</kbd> with <kbd>B</kbd>, <kbd>I</kbd>, or <kbd>K</kbd> for Bold, Italic, and Link. Use the arrow keys to navigate toolbar buttons.
