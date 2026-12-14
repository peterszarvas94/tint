export const styles = `
  :host {
    display: block;
    --_border: var(--te-border, color-mix(in srgb, CanvasText 42%, Canvas));
    --_accent: var(--te-accent, LinkText);
    --_surface: var(--te-surface, Canvas);
    --_toolbar: var(--te-toolbar, color-mix(in srgb, CanvasText 5%, Canvas));
    --_space: var(--te-spacing, .5rem);
    --_radius: var(--te-radius, .65rem);
    --_editor-font: var(--te-font, max(1rem, 1em)/1.6 var(--me-font-mono, ui-monospace, SFMono-Regular, Consolas, monospace));
    color: var(--te-text, CanvasText);
    font: inherit;
    font-family: var(--te-font-ui, inherit);
  }
  :host([theme="dark"]) { color-scheme: only dark; }
  :host([theme="light"]) { color-scheme: only light; }
  :host(:is([theme="dark"], [theme="light"])) {
    background: var(--_surface);
    border-radius: var(--_radius);
    accent-color: var(--_accent);
  }
  :host([hidden]), [hidden] { display: none; }
  .frame {
    position: relative;
    min-inline-size: 0;
    border: 1px solid var(--_border);
    border-radius: var(--te-radius, .65rem);
    background: var(--_surface);
    overflow: hidden;
  }
  .toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    padding: calc(var(--_space) * .7);
    gap: calc(var(--_space) / 2);
    border-block-end: 1px solid var(--_border);
    background: var(--_toolbar);
  }
  .toolbar[hidden], .toolbar[popover]:not(:popover-open) { display: none; }
  .toolbar.bubble {
    position: fixed;
    inset: auto;
    z-index: 1;
    margin: 0;
    max-inline-size: calc(100dvw - .5rem);
    box-sizing: border-box;
    border: 1px solid var(--_border);
    border-radius: var(--_radius);
    background: var(--_surface);
    color: inherit;
    box-shadow: 0 .25rem 1rem #0002;
  }
  .status-bar {
    display: flex;
    gap: var(--_space);
    align-items: center;
    padding: var(--_space) calc(var(--_space) * 1.5);
    border-block-start: 1px solid var(--_border);
    font-size: .8125rem;
    color: color-mix(in srgb, currentColor 77%, var(--_surface));
  }
  .status-bar span:first-child { flex: 1; overflow-wrap: anywhere; }
  .group { display: inline-flex; flex-wrap: wrap; gap: .125rem; min-inline-size: 0; align-items: center; }
  .group + .group { margin-inline-start: .2rem; }
  .separator { inline-size: .4rem; block-size: 1.1rem; border-inline-start: 1px solid var(--_border); }
  button {
    box-sizing: border-box;
    font: inherit;
    color: inherit;
    cursor: pointer;
    border-radius: calc(var(--_radius) * .55);
  }
  .toolbar button {
    display: inline-grid;
    place-items: center;
    min-inline-size: 2rem;
    min-block-size: 2rem;
    padding: .25rem;
    border: 1px solid transparent;
    background: transparent;
  }
  :is(.toolbar, .find) button[aria-pressed="true"] {
    background: var(--te-button-pressed-bg, color-mix(in srgb, var(--_accent) 12%, var(--_toolbar)));
    color: var(--te-button-pressed-text, inherit);
    border-color: var(--te-button-pressed-border, var(--_accent));
  }
  button[aria-disabled="true"], button:disabled { color: GrayText; cursor: default; }
  @media (hover: hover) {
    :is(.toolbar, .find) button:hover:not(:disabled, [aria-disabled="true"], [aria-pressed="true"]) {
      background: var(--te-hover-bg, color-mix(in srgb, CanvasText 10%, var(--_toolbar)));
    }
  }
  :where(button, input, textarea):focus-visible {
    outline: 2px solid var(--_accent);
    outline-offset: -2px;
  }
  .toolbar :is(svg,img) { inline-size: var(--te-icon-size, 1.1rem); block-size: var(--te-icon-size, 1.1rem); }
  .heading-icon { font: 650 .85rem/1 system-ui, sans-serif; }
  textarea, .preview-text {
    font: var(--_editor-font);
    /* Keep Markdown markers like [x] visible as individual characters. */
    font-variant-ligatures: none;
  }
  textarea {
    position: relative;
    display: block;
    box-sizing: border-box;
    inline-size: 100%;
    min-block-size: var(--te-min-height, var(--me-min-height, 12rem));
    max-block-size: var(--te-max-height, none);
    resize: vertical;
    border: 0;
    padding: var(--te-padding, var(--me-padding, .85rem 1rem));
    background: transparent;
    color: inherit;
  }
  textarea:disabled { color: GrayText; }
  .text-layout {
    position: absolute;
    box-sizing: border-box;
    pointer-events: none;
    overflow: hidden;
    color: transparent;
    user-select: none;
  }
  .text-layout mark { color: transparent; background: var(--te-highlight-bg, #f8ba3244); }
  .text-layout [data-current] { background: var(--te-highlight-active-bg, #f8ba3288); outline: 1px solid var(--_accent); }
  dialog.find {
    --_dialog-field-size: 2rem;
    position: static;
    box-sizing: border-box;
    width: 100%;
    max-width: none;
    padding: var(--_space);
    margin: 0;
    color: inherit;
    background: var(--_toolbar);
    border: 0;
    border-block-end: 1px solid var(--_border);
    font-size: .875rem;
  }
  .find :is(search, div) { display: flex; align-items: end; gap: var(--_space); flex-wrap: wrap; }
  .find div { margin-block-start: var(--_space); }
  .find label { flex: 1 1 9rem; min-width: 0; margin: 0; }
  .find input { width: 100%; }
  .find input::placeholder { color: transparent; }
  .find output { align-self: end; line-height: var(--_dialog-field-size); }
  .find button {
    min-block-size: var(--_dialog-field-size);
    min-inline-size: var(--_dialog-field-size);
    padding: .25rem .5rem;
    background: var(--_surface);
    border: 1px solid var(--_border);
  }
  .find button:is([data-action=next],[data-action=previous],[data-action=close]) { font-size: 1.1rem; line-height: 1; }
  dialog:not(.fullscreen, .find) {
    --_dialog-muted: color-mix(in srgb, currentColor 75%, var(--_surface));
    --_dialog-small: .875em;
    --_dialog-field-size: 2.75rem;
    box-sizing: border-box;
    position: fixed;
    inset: 50% auto auto 50%;
    transform: translate(-50%, -50%);
    inline-size: min(26rem, calc(100% - 2rem));
    max-block-size: calc(100dvh - 2rem);
    overflow: auto;
    margin: 0;
    padding: calc(var(--_space) * 2.5);
    border: 1px solid var(--_border);
    border-radius: var(--_radius);
    background: var(--_surface);
    color: inherit;
    box-shadow: 0 .75rem 3rem #0003;
  }
  dialog:modal { overscroll-behavior: contain; }
  dialog::backdrop { background: #0007; overflow: hidden; overscroll-behavior: contain; }
  dialog h1 { margin: 0 0 calc(var(--_space) * 1.5); font-family: inherit; font-size: 1em; font-weight: 650; line-height: 1.3; }
  dialog label {
    display: grid;
    gap: calc(var(--_space) / 2);
    margin-block-end: calc(var(--_space) * 1.5);
    font-size: var(--_dialog-small);
  }
  dialog label > span:not(.file-control) { color: var(--_dialog-muted); }
  dialog input, .file-control {
    box-sizing: border-box;
    min-block-size: var(--_dialog-field-size);
    min-inline-size: 0;
    padding-inline: calc(var(--_space) * 1.25);
    border: 1px solid var(--_border);
    border-radius: calc(var(--_radius) * .55);
    background: var(--_surface);
    color: inherit;
    font: inherit;
    font-size: max(1rem, 1em);
  }
  dialog input:focus-visible, .file-control:has(input:focus-visible) {
    border-color: var(--_accent);
    outline: 2px solid var(--_accent);
    outline-offset: 1px;
  }
  .dialog-actions { display: flex; flex-wrap: wrap; justify-content: end; gap: var(--_space); }
  .file-control {
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, max-content) minmax(4ch, 1fr);
    padding: 0;
    overflow: hidden;
  }
  .file-button, .file-name {
    align-content: center;
    padding-inline: var(--_space);
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .file-button {
    padding-inline: calc(var(--_space) * 1.5);
    border-inline-end: 1px solid var(--_border);
    background: var(--_toolbar);
    font-weight: 600;
  }
  .file-control:has(input:enabled:hover) .file-button { background: color-mix(in srgb, currentColor 8%, var(--_toolbar)); }
  .file-control input[type=file] {
    position: absolute;
    inset: 0;
    inline-size: 100%;
    block-size: 100%;
    min-block-size: 0;
    opacity: 0;
  }
  .file-control input:enabled, .file-control input:enabled::file-selector-button { cursor: pointer; }
  .source-divider {
    display: flex;
    align-items: center;
    gap: var(--_space);
    margin-block-end: calc(var(--_space) * 1.5);
    color: var(--_dialog-muted);
    font-size: var(--_dialog-small);
  }
  .source-divider::before, .source-divider::after { content: ""; flex: 1; border-block-start: 1px solid var(--_border); }
  .upload-status {
    margin: 0;
    color: var(--_dialog-muted);
    font-size: var(--_dialog-small);
    overflow-wrap: anywhere;
  }
  .upload-status:not(:empty) { margin-block-end: calc(var(--_space) * 1.5); }
  .dialog-actions button {
    padding: var(--_space) calc(var(--_space) * 1.5);
    border: 1px solid var(--_border);
    background: var(--_toolbar);
    color: inherit;
  }
  .dialog-actions button[value="insert"]:enabled { background: var(--_accent); color: var(--te-accent-text, Canvas); }
  .dialog-actions button:disabled { color: GrayText; }
  .mobile-preview:not([hidden]) {
    position: relative;
    display: grid;
    gap: var(--_space);
    padding: var(--te-padding, .9rem);
    border: 1px solid var(--_border);
    border-radius: var(--te-radius, .65rem);
    background: var(--_surface);
  }
  .mobile-preview:has(.mobile-edit:focus-visible) {
    outline: 2px solid var(--_accent);
    outline-offset: 2px;
  }
  .preview-text {
    margin: 0;
    max-block-size: 12rem;
    overflow: hidden;
    overflow-wrap: anywhere;
    white-space: pre-wrap;
  }
  .mobile-button {
    min-block-size: 2.75rem;
    padding-inline: .85rem;
    border: 1px solid var(--_border);
    background: var(--_toolbar);
    color: var(--_accent);
  }
  .mobile-edit { justify-self: end; }
  .mobile-edit:not(:disabled)::after {
    content: "";
    position: absolute;
    inset: 0;
  }
  .fullscreen {
    box-sizing: border-box;
    position: fixed;
    inset: 0 auto auto 0;
    width: 100%;
    height: 100vh;
    height: 100dvh;
    max-width: none;
    max-height: none;
    margin: 0;
    padding: 0 0 env(safe-area-inset-bottom, 0px);
    border: 0;
    border-radius: 0;
    background: var(--_surface);
    color: inherit;
    box-shadow: none;
    overflow: hidden;
  }
  .fullscreen[open] { display: flex; flex-direction: column; }
  .fullscreen::backdrop { background: var(--_surface); }
  .fullscreen-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: .5rem;
    padding-block: max(.35rem, env(safe-area-inset-top, 0px)) .35rem;
    padding-inline: max(calc(var(--_space) * 1.5), env(safe-area-inset-left, 0px)) max(calc(var(--_space) * 1.5), env(safe-area-inset-right, 0px));
    border-block-end: 1px solid var(--_border);
  }
  .fullscreen-header h1 { margin: 0; font-size: 1rem; overflow-wrap: anywhere; }
  .fullscreen-header form { margin: 0; }
  .fullscreen .frame {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-block-size: 0;
    border: 0;
    border-radius: 0;
  }
  .fullscreen textarea {
    flex: 1;
    min-block-size: 0;
    max-block-size: none;
    resize: none;
    overscroll-behavior: contain;
  }
  .fullscreen .toolbar:not(.bubble) {
    flex: none;
    flex-wrap: nowrap;
    overflow-x: auto;
    overscroll-behavior: contain;
    border-block-start: 1px solid var(--_border);
    border-block-end: 0;
    padding-inline: max(.35rem, env(safe-area-inset-left, 0px)) max(.35rem, env(safe-area-inset-right, 0px));
  }
  .fullscreen .group { flex: none; flex-wrap: nowrap; }
  @media (pointer: coarse) {
    dialog:not(.fullscreen) { --_dialog-field-size: 2.75rem; }
    .find label { flex-basis: 6rem; }
    .find label span { display: none; }
    .find input::placeholder { color: GrayText; }
    .find :is(search, div) { gap: .25rem; justify-content: end; }
    .find output { order: 1; flex-basis: 100%; line-height: 1.4; }
    .find output:empty { display: none; }
    .find button { padding-inline: .35rem; }
    .fullscreen .find { max-height: 50%; overflow: auto; }
    .toolbar button, .dialog-actions button { min-block-size: 3rem; }
    .toolbar button { min-inline-size: 3rem; }
  }
  @media (forced-colors: active) {
    .toolbar button[aria-pressed="true"] { border-color: Highlight; }
    :where(button, input, textarea):focus-visible { outline-color: Highlight; }
  }
`;

const paths = {
  find: '<circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6"/>',
  horizontalRule: '<path d="M3 12h18M10 5h4m-4 14h4"/>',
  strike: '<path d="M17 6c-1-3-10-4-10 1 0 2 2 3 5 4m5 4c2 6-9 7-11 3M3 12h18"/>',
  clearFormatting: '<path d="M6 4h14m-7 0-5 16m-3 0h6m4-6 6 6m0-6-6 6"/>',
  indent: '<path d="M3 5h18M3 19h18M12 10h9m-9 4h9M4 9l3 3-3 3"/>',
  outdent: '<path d="M3 5h18M3 19h18M12 10h9m-9 4h9M7 9l-3 3 3 3"/>',
  bold: '<path d="M6 4h7a4 4 0 0 1 0 8H6zm0 8h8a4 4 0 0 1 0 8H6z"/>',
  italic: '<path d="M19 4h-9m4 0-4 16m4 0H5"/>',
  bulletList: '<path d="M9 5h11M9 12h11M9 19h11M4 5h.01M4 12h.01M4 19h.01"/>',
  taskList: '<path d="m3 6 2 2 4-5m3 3h9m-9 11h9"/><rect x="3" y="14" width="6" height="6" rx="1"/>',
  orderedList: '<path d="M10 6h10m-10 6h10m-10 6h10M4 4h1v5M4 13a1.5 1.5 0 1 1 2.5 1l-2.5 3h3"/>',
  blockquote: '<path d="M11 5c-4 1-6 4-6 7v5h5v-5H5m15-7c-4 1-6 4-6 7v5h5v-5h-5"/>',
  code: '<path d="m8 6-6 6 6 6m8-12 6 6-6 6m-2-14-4 16"/>',
  codeBlock: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m10 9-3 3 3 3m4-6 3 3-3 3"/>',
  link: '<path d="m10 13 4-4m-6 7-1 1a3.5 3.5 0 0 1-5-5l4-4a3.5 3.5 0 0 1 5 0m5 0 1-1a3.5 3.5 0 0 1 5 5l-4 4a3.5 3.5 0 0 1-5 0" transform="translate(0 1)"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="9" r="1"/><path d="m3 17 4-4 3 3 5-6 6 7"/>',
  undo: '<path d="M8 5 3 10l5 5m-5-5h12a5 5 0 0 1 0 10h-3"/>',
  redo: '<path d="m16 5 5 5-5 5m5-5H9a5 5 0 0 0 0 10h3"/>',
};

export function icon(name: string) {
  if (/^h[1-6]$/.test(name)) {
    return '<span class="heading-icon" aria-hidden="true"></span>';
  }
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths[name as keyof typeof paths]}</svg>`;
}
