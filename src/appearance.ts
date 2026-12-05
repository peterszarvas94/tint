import type { TintCommand } from "./types.js";

export const styles = `
  :host {
    display: block;
    --_border: var(--te-border, color-mix(in srgb, CanvasText 42%, Canvas));
    --_accent: var(--te-accent, LinkText);
    --_surface: var(--te-surface, Canvas);
    --_toolbar: var(--te-toolbar, color-mix(in srgb, CanvasText 5%, Canvas));
    color: CanvasText;
    font: inherit;
  }
  :host([hidden]), [hidden] { display: none; }
  .frame {
    min-inline-size: 0;
    border: 1px solid var(--_border);
    border-radius: var(--te-radius, .65rem);
    background: var(--_surface);
    overflow: hidden;
  }
  textarea {
    display: block;
    box-sizing: border-box;
    inline-size: 100%;
    padding: var(--te-padding, .9rem);
    resize: vertical;
    border: 0;
    background: transparent;
    color: inherit;
    font: var(--te-font, 1rem/1.6 ui-monospace, SFMono-Regular, Consolas, monospace);
  }
  .toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    padding: .35rem;
    gap: .25rem;
    border-block-end: 1px solid var(--_border);
    background: var(--_toolbar);
  }
  .toolbar[hidden] { display: none; }
  .group { display: inline-flex; flex-wrap: wrap; gap: .125rem; min-inline-size: 0; align-items: center; }
  .group + .group { margin-inline-start: .2rem; }
  .separator { inline-size: .4rem; block-size: 1.1rem; border-inline-start: 1px solid var(--_border); }
  button {
    box-sizing: border-box;
    font: inherit;
    color: inherit;
    cursor: pointer;
    border-radius: .35rem;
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
  .toolbar button[aria-pressed="true"] {
    background: color-mix(in srgb, var(--_accent) 12%, var(--_toolbar));
    border-color: var(--_accent);
  }
  button[aria-disabled="true"], button:disabled { color: GrayText; cursor: default; }
  @media (hover: hover) {
    .toolbar button:hover:not(:disabled, [aria-disabled="true"], [aria-pressed="true"]) {
      background: color-mix(in srgb, CanvasText 10%, var(--_toolbar));
    }
  }
  :where(button, input, textarea):focus-visible {
    outline: 2px solid var(--_accent);
    outline-offset: -2px;
  }
  svg { inline-size: 1.1rem; block-size: 1.1rem; }
  .heading-icon { font: 650 .85rem/1 system-ui, sans-serif; }
  textarea {
    display: block;
    box-sizing: border-box;
    inline-size: 100%;
    min-block-size: var(--me-min-height, 12rem);
    resize: vertical;
    border: 0;
    padding: var(--me-padding, .85rem 1rem);
    background: transparent;
    color: inherit;
    font: max(1rem, 1em)/1.6 var(--me-font-mono, ui-monospace, monospace);
  }
  textarea:disabled { color: GrayText; }
  dialog {
    box-sizing: border-box;
    inline-size: min(26rem, calc(100% - 2rem));
    padding: 1.25rem;
    border: 1px solid var(--_border);
    border-radius: var(--te-radius, .65rem);
    background: var(--_surface);
    color: inherit;
    box-shadow: 0 .75rem 3rem #0003;
  }
  dialog:modal { overscroll-behavior: contain; }
  dialog::backdrop { background: #0007; overflow: hidden; overscroll-behavior: contain; }
  dialog h1 { margin: 0 0 1rem; font-size: 1.2em; }
  dialog label { display: grid; gap: .25rem; margin-block-end: .75rem; }
  dialog input {
    box-sizing: border-box;
    min-inline-size: 0;
    padding: .55rem .65rem;
    border: 1px solid var(--_border);
    border-radius: .35rem;
    font: inherit;
    font-size: max(1rem, 1em);
  }
  .dialog-actions { display: flex; flex-wrap: wrap; justify-content: end; gap: .5rem; }
  .dialog-actions button {
    padding: .5rem .85rem;
    border: 1px solid var(--_border);
    background: ButtonFace;
    color: ButtonText;
  }
  .dialog-actions button[value="insert"] { background: var(--_accent); color: var(--te-accent-text, Canvas); }
  .mobile-preview:not([hidden]) {
    position: relative;
    display: grid;
    gap: .5rem;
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
    font: var(--te-font, 1rem/1.6 ui-monospace, SFMono-Regular, Consolas, monospace);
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
    padding-inline: max(.75rem, env(safe-area-inset-left, 0px)) max(.75rem, env(safe-area-inset-right, 0px));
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
    resize: none;
    overscroll-behavior: contain;
  }
  .fullscreen .toolbar {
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
    .toolbar button, .dialog-actions button, dialog input { min-block-size: 3rem; }
    .toolbar button { min-inline-size: 3rem; }
  }
  @media (forced-colors: active) {
    .toolbar button[aria-pressed="true"] { border-color: Highlight; }
    :where(button, input, textarea):focus-visible { outline-color: Highlight; }
  }
`;

const paths = {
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

export function icon(name: TintCommand) {
  if (/^h[1-6]$/.test(name)) {
    return `<span class="heading-icon" aria-hidden="true">${name.toUpperCase()}</span>`;
  }
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths[name as keyof typeof paths]}</svg>`;
}
