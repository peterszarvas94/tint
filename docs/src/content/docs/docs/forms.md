---
title: Forms & validation
sidebar:
  order: 7
---

Tint participates in native forms through `ElementInternals`. Set `name` to include the field in submission.

```html
<form method="post" action="/notes">
  <label for="notes">Notes</label>
  <tint-editor id="notes" name="body" value="# Draft" required></tint-editor>
  <button type="submit">Save</button>
  <button type="reset">Reset</button>
</form>
```

## Validation and reset<span id="validation"></span>

`required` blocks submission for an empty editable field. Reset restores the default. `readonly` prevents edits but still submits; `disabled` omits the field.

Set a custom message to block submission. Clear it with an empty string.

```js
editor.addEventListener("input", () => {
  editor.setCustomValidity([...editor.value].length > 280 ? "Use 280 characters or fewer." : "");
});
```

## Reading the submitted value<span id="formdata"></span>

```js
const markdown = new FormData(form).get("body");
```

See the live [htmx example](/demos/htmx) for a form that posts to Go.
