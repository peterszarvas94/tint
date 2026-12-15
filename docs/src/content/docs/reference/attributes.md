---
title: Attributes
slug: docs/attributes
sidebar:
  order: 1
tableOfContents: false
---

HTML attributes for `<tint-editor>`.

<div class="ref-wrap" tabindex="0" role="region" aria-label="Editor attributes">
  <table class="ref-table">
    <thead><tr><th scope="col">Attribute</th><th scope="col">Description</th></tr></thead>
    <tbody>
      <tr id="attr-value"><th scope="row"><code>value</code></th><td>Initial Markdown and the value restored on form reset. <span class="ref-meta">Default: empty</span></td></tr>
      <tr id="attr-name"><th scope="row"><code>name</code></th><td>Key used when the form submits.</td></tr>
      <tr id="attr-form"><th scope="row"><code>form</code></th><td>ID of the associated form, if it is outside an enclosing form.</td></tr>
      <tr id="attr-required"><th scope="row"><code>required</code></th><td>Blocks submission when the editable field is empty.</td></tr>
      <tr id="attr-readonly"><th scope="row"><code>readonly</code></th><td>Prevents editing and formatting. The value is still submitted.</td></tr>
      <tr id="attr-disabled"><th scope="row"><code>disabled</code></th><td>Prevents interaction and omits the field from submission.</td></tr>
      <tr id="attr-toolbar"><th scope="row"><code>toolbar</code></th><td>Command names separated by spaces, with <code>|</code> between groups. Set to <code>none</code> to hide the toolbar.</td></tr>
      <tr id="attr-plugins"><th scope="row"><code>plugins</code></th><td>Enable plugins by name, disable with <code>-name</code> or start with <code>none</code>. See <a href="/docs/plugins">Plugins</a>.</td></tr>
      <tr id="attr-bubble-menu"><th scope="row"><code>bubble-menu</code></th><td>Show formatting controls on selection. Optionally supply a toolbar layout.</td></tr>
      <tr id="attr-shortcuts"><th scope="row"><code>shortcuts</code></th><td>Set to <code>none</code> to turn off command bindings.</td></tr>
      <tr id="attr-theme"><th scope="row"><code>theme</code></th><td>Choose <code>light</code>, <code>dark</code> or <code>auto</code> (inherit).</td></tr>
      <tr id="attr-rows"><th scope="row"><code>rows</code></th><td>Initial textarea height in lines. <span class="ref-meta">Default: 9</span></td></tr>
      <tr id="attr-placeholder"><th scope="row"><code>placeholder</code></th><td>Hint displayed when the textarea is empty.</td></tr>
      <tr id="attr-mobile-fullscreen"><th scope="row"><code>mobile-fullscreen</code></th><td>Show a preview and open the editor full screen on narrow touchscreens. See <a href="/docs/mobile">Mobile editing</a>.</td></tr>
    </tbody>
  </table>
</div>
