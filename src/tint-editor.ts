import { icon, styles } from "./appearance.js";
import { activeCommands, commands, destination, pasteLink, resourceMarkup, smartEnter } from "./commands.js";
import { EditHistory } from "./history.js";
import type {
  EditorSnapshot, HeadingLevel, ReplacementRange, SelectionDirection, TintCommand, TintCommandAlias, TintToolbarItem,
  TintImageUpload, TintLabels, TintPlugin, TintSetup, TintLabelName, TintLabel,
} from "./types.js";

export type { HeadingLevel, SelectionDirection, TintCommand, TintCommandAlias, TintToolbarItem, TintImageUpload, TintLabels, TintLabelMap, TintLabelName, TintPlugin, TintPluginCommand, TintPluginEditor, TintSetup } from "./types.js";

type ResourceCommand = "link" | "image";
type HistoryCommand = "undo" | "redo";
type ImageStatus = "uploading" | "readingImage" | "uploadFailed";
type PendingResource = { name: ResourceCommand; start: number; end: number; direction: SelectionDirection };

const defaultToolbar = "bold italic | h1 h2 h3 | bulletList taskList orderedList blockquote | code codeBlock | link image | undo redo";
const english: TintLabels = {
  formatting: "Formatting", formattingGroup: "Formatting group {number}", edit: "Edit", markdown: "Markdown",
  done: "Done", insert: "Insert", cancel: "Cancel", linkUrl: "URL", imageUrl: "Image URL",
  chooseImageFile: "Image file", chooseFile: "Choose File", noFileChosen: "No file chosen",
  orPasteUrl: "or paste URL", altText: "Alt text", linkText: "Link text", noTextYet: "No text yet",
  insertLink: "Insert link", insertImage: "Insert image",
  invalidLinkUrl: "Enter a valid URL.", invalidImageUrl: "Enter a valid image URL.",
  invalidImageFile: "Choose an image file.", uploadFailed: "Could not insert image. Try again.",
  uploading: "Uploading image…", readingImage: "Reading image…",
  valueMissing: "Please fill out this field.", editNamed: "{edit}: {name}", headingMark: "H{level}",
  imageUrlPlaceholder: "", altTextPlaceholder: "", linkUrlPlaceholder: "", linkTextPlaceholder: "",
  invalidUploadUrl: "Image upload must return a valid HTTP(S) URL.",
};
const defaultLabels: Readonly<TintLabels> = Object.freeze({
  ...Object.fromEntries(Object.entries(commands).map(([name, command]) => [name, command.label])),
  ...english,
});
const mobileWidth = "(width < 640px)";
const nativeFocusgroup = "focusGroup" in HTMLElement.prototype;
const aliases = new Map<string, TintCommand>([
  ["quote", "blockquote"],
  ["makeLink", "link"],
]);
const historyCommands = new Map<string, HistoryCommand>([["historyUndo", "undo"], ["historyRedo", "redo"]]);
const groupedInputs = new Set(["insertText", "deleteContentBackward", "deleteContentForward"]);
const shortcuts: Partial<Record<string, TintCommand>> = { b: "bold", i: "italic", k: "link" };

function isCommand(name: string | undefined): name is TintCommand {
  return name !== undefined && Object.hasOwn(commands, name);
}

function inlineImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

const template = document.createElement("template");
template.innerHTML = `
  <style>${styles}</style>
  <div class="mobile-preview" part="mobile-preview" hidden>
    <pre class="preview-text"></pre>
    <button class="mobile-button mobile-edit" type="button" aria-haspopup="dialog"
      aria-controls="fullscreen">Edit</button>
  </div>
  <div class="frame" part="frame">
    <div class="toolbar" part="toolbar" role="toolbar" aria-label="Formatting"
      aria-controls="source" focusgroup="toolbar wrap"></div>
    <textarea id="source" part="textarea" rows="9"></textarea>
  </div>
  <dialog class="fullscreen" id="fullscreen" part="fullscreen" aria-labelledby="fullscreen-title">
    <header class="fullscreen-header">
      <h1 id="fullscreen-title">Markdown</h1>
      <form method="dialog"><button class="mobile-button" type="submit">Done</button></form>
    </header>
  </dialog>
  <dialog part="dialog" aria-labelledby="resource-title">
    <form method="dialog">
      <h1 id="resource-title"></h1>
      <div class="image-source" hidden>
        <label>
          <span data-field-label></span>
          <span class="file-control">
            <span class="file-button"></span>
            <span class="file-name" aria-hidden="true"></span>
            <input type="file" name="file" accept="image/*">
          </span>
        </label>
        <span class="source-divider">or paste URL</span>
      </div>
      <label><span id="url-label">URL</span><input name="url" required autofocus inputmode="url"
        autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false"></label>
      <label><span id="resource-label"></span><input name="label"></label>
      <p class="upload-status" role="status"></p>
      <div class="dialog-actions">
        <button type="button" value="cancel">Cancel</button>
        <button type="submit" value="insert">Insert</button>
      </div>
    </form>
  </dialog>
`;

export class TintEditor extends HTMLElement {
  /** Built-in translation keys and English fallback text. */
  static get defaultLabels() { return defaultLabels; }
  static formAssociated = true;
  static observedAttributes = ["value", "required", "readonly", "disabled", "placeholder",
    "rows", "toolbar", "mobile-fullscreen", "aria-label", "aria-labelledby", "aria-describedby"];

  #internals = this.attachInternals();
  #root = this.attachShadow({ mode: "open", delegatesFocus: true });
  #textarea: HTMLTextAreaElement;
  #frame: HTMLDivElement;
  #toolbar: HTMLDivElement;
  #preview: HTMLDivElement;
  #previewText: HTMLPreElement;
  #edit: HTMLButtonElement;
  #fullscreen: HTMLDialogElement;
  #mobileQuery?: MediaQueryList;
  #viewport?: VisualViewport;
  #dialogViewport?: VisualViewport;
  #movingFullscreen = false;
  #dialog: HTMLDialogElement;
  #url: HTMLInputElement;
  #file: HTMLInputElement;
  #status: HTMLElement;
  #label: HTMLInputElement;
  #pending?: PendingResource;
  #dirty = false;
  #formDisabled = false;
  #history = new EditHistory();
  #observed: EditorSnapshot;
  #pendingInput?: EditorSnapshot;
  #composition?: { active: boolean };
  #committed = "";
  #buttons: HTMLButtonElement[] = [];
  #statusKey?: ImageStatus;
  #pluginLabels = new Map<string, TintLabel>();
  #instanceLabels = new Map<string, TintLabel>();
  #setupPlugins = new Map<string, TintPlugin>();
  #translate = (name: TintLabelName | (string & Record<never, never>), vars: Record<string, string | number> = {}) => this.#lookupLabel(name, vars);
  #fileName: HTMLElement;
  #uploadSequence = 0;
  #internalDrag = false;
  /** Optional host-owned upload hook for picked, pasted and dropped images. */
  declare imageUpload?: TintImageUpload;

  constructor() {
    super();
    this.#root.append(template.content.cloneNode(true));
    this.#internals.role = "group";
    // These controls are supplied by the static shadow template above.
    this.#textarea = this.#root.querySelector("textarea")!;
    this.#frame = this.#root.querySelector<HTMLDivElement>(".frame")!;
    this.#toolbar = this.#root.querySelector<HTMLDivElement>(".toolbar")!;
    this.#preview = this.#root.querySelector<HTMLDivElement>(".mobile-preview")!;
    this.#previewText = this.#preview.querySelector("pre")!;
    this.#edit = this.#preview.querySelector("button")!;
    this.#fullscreen = this.#root.querySelector<HTMLDialogElement>(".fullscreen")!;
    this.#dialog = this.#root.querySelector<HTMLDialogElement>('[part="dialog"]')!;
    this.#url = this.#dialog.querySelector<HTMLInputElement>('[name="url"]')!;
    this.#file = this.#dialog.querySelector<HTMLInputElement>('[type="file"]')!;
    this.#fileName = this.#dialog.querySelector<HTMLElement>(".file-name")!;
    this.#status = this.#dialog.querySelector<HTMLElement>('[role="status"]')!;
    this.#label = this.#dialog.querySelector<HTMLInputElement>('[name="label"]')!;
    this.#observed = this.#snapshot();

    this.#textarea.addEventListener("beforeinput", (event) => this.#beforeInput(event));
    this.#textarea.addEventListener("input", (event) => this.#onInput(event as InputEvent));
    this.#textarea.addEventListener("compositionstart", () => {
      this.#composition = { active: true };
    });
    this.#textarea.addEventListener("compositionend", () => {
      if (this.#composition) this.#composition.active = false;
    });
    this.#textarea.addEventListener("select", () => this.#selectionChanged());
    this.#textarea.addEventListener("selectionchange", () => this.#selectionChanged());
    this.#textarea.addEventListener("keydown", (event) => this.#shortcut(event));
    this.#textarea.addEventListener("paste", (event) => this.#paste(event));
    this.#textarea.addEventListener("dragstart", () => {
      this.#internalDrag = this.selectionStart !== this.selectionEnd;
    });
    this.#textarea.addEventListener("dragend", () => {
      this.#internalDrag = false;
    });
    this.#textarea.addEventListener("dragover", (event) => {
      if (this.#internalDrag || !this.#canEdit || event.defaultPrevented || this.#dialog.open) return;
      const data = event.dataTransfer;
      if (!data) return;
      const imageFile = [...data.items].some((item) => item.kind === "file" && item.type.startsWith("image/"));
      const externalURL = ![...data.types].includes("Files")
        && (data.types.includes("text/uri-list") || data.types.includes("text/html"));
      if (imageFile || externalURL) event.preventDefault();
    });
    this.#textarea.addEventListener("drop", (event) => this.#drop(event));
    this.#root.addEventListener("focusout", (event) => {
      const { relatedTarget } = event as FocusEvent;
      if (this.#movingFullscreen || (this.#fullscreen.open && !relatedTarget)) return;
      if (relatedTarget instanceof Node && this.#root.contains(relatedTarget)) return;
      this.#commitChange();
    });
    this.addEventListener("click", (event) => {
      // Label activation targets the host directly.
      if (event.composedPath()[0] === this) this.focus();
    });

    this.#edit.addEventListener("click", () => this.#openFullscreen());
    this.#fullscreen.addEventListener("close", () => this.#restoreFullscreen());
    this.#fullscreen.querySelector("form")!.addEventListener("submit", (event) => event.stopPropagation());

    this.#toolbar.addEventListener("click", ({ target }) => {
      const name = (target as Element | null)?.closest("button")?.dataset.command;
      if (name && this.#hasCommand(name)) this.exec(name);
    });
    if (!nativeFocusgroup) {
      this.#toolbar.addEventListener("focusin", ({ target }) => {
        for (const button of this.#buttons) button.tabIndex = button === target ? 0 : -1;
      });
      this.#toolbar.addEventListener("keydown", (event) => this.#moveToolbarFocus(event));
    }

    this.#dialog.addEventListener("submit", (event) => this.#submitResource(event));
    this.#url.addEventListener("invalid", () => {
      if (this.#url.validity.valueMissing) this.#url.setCustomValidity(this.t(this.#pending?.name === "image" ? "invalidImageUrl" : "invalidLinkUrl"));
    });
    this.#dialog.querySelector('[value="cancel"]')!.addEventListener("click", () => this.#closeDialog());
    this.#dialog.addEventListener("input", (event) => {
      event.stopPropagation();
      this.#url.setCustomValidity("");
      this.#file.setCustomValidity("");
      if (event.target === this.#url && this.#url.value) this.#file.value = "";
      if (event.target === this.#file && this.#file.files?.length) this.#url.value = "";
      this.#url.required = !this.#file.files?.length;
      this.#setImageStatus();
      this.#syncFileName();
    });
    this.#dialog.addEventListener("close", () => {
      if (this.#dialog.open) return;
      this.#dialogViewport?.removeEventListener("resize", this.#positionDialog);
      this.#dialogViewport?.removeEventListener("scroll", this.#positionDialog);
      this.ownerDocument.defaultView?.removeEventListener("resize", this.#positionDialog);
      this.ownerDocument.defaultView?.removeEventListener("scroll", this.#positionDialog, true);
      this.#dialogViewport = undefined;
      this.#dialog.removeAttribute("style");
      this.#pending = undefined;
    });
  }

  connectedCallback() {
    // Preserve properties assigned by an embedder before the module loaded.
    for (const name of ["name", "defaultValue", "value", "toolbar", "disabled", "readOnly", "required", "placeholder", "rows", "mobileFullscreen", "options"]) {
      if (!Object.hasOwn(this, name)) continue;
      const value: unknown = Reflect.get(this, name);
      Reflect.deleteProperty(this, name);
      Reflect.set(this, name, value);
    }
    this.#syncTranslations(true);
    this.#watchMobile();
    this.#syncEditable();
  }

  disconnectedCallback() {
    this.#mobileQuery?.removeEventListener("change", this.#syncMobile);
    this.#mobileQuery = undefined;
    this.#closeDialog();
    this.#closeFullscreen();
  }

  attributeChangedCallback(name: string, previous: string | null, next: string | null) {
    if (previous === next) return;
    switch (name) {
      case "value":
        if (!this.#dirty) this.#load(this.defaultValue);
        break;
      case "toolbar":
        if (this.isConnected) this.#renderToolbar();
        break;
      case "mobile-fullscreen":
        if (this.isConnected) this.#watchMobile();
        break;
      case "aria-label":
      case "aria-labelledby":
      case "aria-describedby":
        if (this.isConnected) this.#syncLabel();
        break;
      case "rows":
      case "placeholder":
        if (next === null && name === "rows") this.#textarea.rows = 9;
        else if (next === null) this.#textarea.removeAttribute(name);
        else this.#textarea.setAttribute(name, next);
        if (name === "placeholder") this.#syncPreview();
        break;
      default:
        this.#syncEditable();
    }
  }

  get value(): string { return this.#textarea.value; }
  set value(value: string | null | undefined) {
    this.#dirty = true;
    this.#load(value);
  }
  get defaultValue(): string { return this.getAttribute("value") ?? ""; }
  set defaultValue(value: string | null | undefined) { this.setAttribute("value", value ?? ""); }
  get name() { return this.getAttribute("name") ?? ""; }
  set name(value) { this.setAttribute("name", value); }
  get disabled() { return this.hasAttribute("disabled"); }
  set disabled(value) { this.toggleAttribute("disabled", Boolean(value)); }
  get readOnly() { return this.hasAttribute("readonly"); }
  set readOnly(value) { this.toggleAttribute("readonly", Boolean(value)); }
  get required() { return this.hasAttribute("required"); }
  set required(value) { this.toggleAttribute("required", Boolean(value)); }
  get placeholder() { return this.#textarea.placeholder; }
  set placeholder(value) { this.setAttribute("placeholder", value); }
  get rows() { return this.#textarea.rows; }
  set rows(value: number) { this.setAttribute("rows", String(value)); }
  get mobileFullscreen() { return this.hasAttribute("mobile-fullscreen"); }
  set mobileFullscreen(value: boolean) { this.toggleAttribute("mobile-fullscreen", value); }

  get form() { return this.#internals.form; }
  get labels(): NodeListOf<HTMLLabelElement> { return this.#internals.labels as NodeListOf<HTMLLabelElement>; }
  get validity() { return this.#internals.validity; }
  get validationMessage() { return this.#internals.validationMessage; }
  get willValidate() { return this.#internals.willValidate; }
  checkValidity() { return this.#internals.checkValidity(); }
  reportValidity() { return this.#internals.reportValidity(); }

  formResetCallback() {
    this.#uploadSequence++;
    this.#dirty = false;
    this.#clearHistory();
    this.#load(this.defaultValue);
    this.#committed = this.value;
    this.#closeDialog();
    this.setSelectionRange(0, 0);
  }
  formStateRestoreCallback(state: string | File | FormData | null) {
    if (typeof state === "string") this.value = state;
  }
  formDisabledCallback(disabled: boolean) {
    this.#formDisabled = disabled;
    this.#syncEditable();
  }

  get toolbar(): string[] {
    const layout = (this.getAttribute("toolbar") ?? defaultToolbar).trim();
    if (layout.toLowerCase() === "none") return [];
    return layout.split("|").map((group) => group.trim().split(/\s+/)
      .map((name) => aliases.get(name) ?? name)
      .filter((name) => this.#hasCommand(name)))
      .filter((group) => group.length)
      .flatMap((group, index) => index ? ["|", ...group] : group);
  }
  set toolbar(layout: string | readonly TintToolbarItem[] | null | undefined) {
    if (layout == null) this.removeAttribute("toolbar");
    else this.setAttribute("toolbar", Array.isArray(layout) ? layout.join(" ") : String(layout));
  }

  setup(options: TintSetup = {}) {
    if (!options || typeof options !== "object") throw new TypeError("setup() takes an options object");
    if (options.labels) for (const [key, value] of Object.entries(options.labels)) {
      if (value == null || value === "") this.#instanceLabels.delete(key);
      else this.#instanceLabels.set(key, value);
    }
    if (options.plugins) for (const [name, plugin] of Object.entries(options.plugins)) {
      if (plugin == null) this.#setupPlugins.delete(name);
      else this.#setupPlugins.set(name, plugin);
    }
    this.#rebuildLabels();
    this.#syncTranslations(Boolean(options.plugins));
  }
  /** Apply per-editor settings; may also be assigned before the element upgrades. */
  set options(options: TintSetup) { this.setup(options); }
  get t() { return this.#translate; }

  #lookupLabel(name: string, vars: Record<string, string | number> = {}) {
    const label = this.#instanceLabels.get(name) ?? this.#pluginLabels.get(name)
      ?? (Object.hasOwn(defaultLabels, name) ? defaultLabels[name] : this.#pluginCommand(name)?.label);
    if (label === undefined) return name;
    if (typeof label === "function") return label(vars);
    return label.replace(/\{(\w+)\}/g, (match, key: string) => Object.hasOwn(vars, key) ? String(vars[key]) : match);
  }

  #rebuildLabels() {
    this.#pluginLabels.clear();
    for (const plugin of this.#setupPlugins.values()) {
      for (const [key, value] of Object.entries(plugin.labels ?? {})) {
        if (value != null && value !== "") this.#pluginLabels.set(key, value);
      }
    }
  }

  #pluginCommand(name: string) {
    if (!name || ["__proto__", "prototype", "constructor"].includes(name)) return undefined;
    for (const plugin of this.#setupPlugins.values()) {
      if (plugin.commands && Object.hasOwn(plugin.commands, name)) return plugin.commands[name];
    }
  }
  #hasCommand(name: string) { return isCommand(name) || Boolean(this.#pluginCommand(name)); }

  #resolveResourceLabels() {
    const image = this.#pending?.name === "image";
    this.#url.placeholder = this.t(image ? "imageUrlPlaceholder" : "linkUrlPlaceholder");
    this.#label.placeholder = this.t(image ? "altTextPlaceholder" : "linkTextPlaceholder");
    this.#dialog.querySelector("#url-label")!.textContent = this.t(image ? "imageUrl" : "linkUrl");
    this.#dialog.querySelector("#resource-label")!.textContent = this.t(image ? "altText" : "linkText");
    this.#dialog.querySelector("h1")!.textContent = this.t(image ? "insertImage" : "insertLink");
  }

  getMarkdown() { return this.value; }
  setMarkdown(markdown: string | null | undefined) { this.value = markdown; }
  focus(options?: FocusOptions) {
    if (this.#frame.hidden) this.#openFullscreen(options);
    else this.#textarea.focus(options);
  }
  get selectionStart() { return this.#textarea.selectionStart; }
  get selectionEnd() { return this.#textarea.selectionEnd; }
  get selectionDirection(): SelectionDirection { return this.#textarea.selectionDirection; }
  setSelectionRange(start: number, end: number, direction?: SelectionDirection) {
    this.#textarea.setSelectionRange(start, end, direction);
    this.#selectionChanged();
  }
  getSelectedText() { return this.value.slice(this.selectionStart, this.selectionEnd); }
  isActive(name: TintCommand | TintCommandAlias | "heading", { level }: { level?: HeadingLevel } = {}) {
    const command = name === "heading" ? `h${level}` : aliases.get(name) ?? name;
    const active = activeCommands(this.#textarea);
    return name === "heading" && level == null
      ? ([1, 2, 3, 4, 5, 6] as const).some((n) => active[`h${n}`])
      : isCommand(command) && active[command];
  }

  insertText(text: string | null | undefined) {
    return this.#canEdit && !this.#dialog.open && this.#replace(String(text ?? ""));
  }
  insertImage(url: string | URL, alt = "") {
    return this.#canEdit && !this.#dialog.open && this.#insertResource("image", url, String(alt));
  }
  exec(name: TintCommand | TintCommandAlias | (string & Record<never, never>), arg?: string | URL) {
    name = aliases.get(name) ?? name;
    if (!this.#canEdit || this.#dialog.open) return false;
    if (!isCommand(name)) {
      const command = this.#pluginCommand(name);
      if (command) return command.execute(this) !== false;
      return false;
    }
    const command = commands[name];
    if (name === "link" || name === "image") {
      if (arg === undefined) return this.#openResource(name);
      return this.#insertResource(name, arg, this.getSelectedText());
    }

    if (name === "undo" || name === "redo") return this.#restoreHistory(name);
    const edit = command.edit?.(this.#snapshot());
    return edit ? this.#replace(edit.text, edit) : false;
  }

  get #canEdit() {
    return this.isConnected && !this.#formDisabled && !this.disabled && !this.readOnly;
  }

  #load(value: string | null | undefined) {
    const text = String(value ?? "").replace(/\r\n?/g, "\n");
    if (this.value === text) return;
    this.#clearHistory();
    this.#textarea.value = text;
    this.#committed = this.value;
    this.#syncForm();
    this.#syncPressed();
    this.#closeDialog();
  }

  #syncForm() {
    this.#observed = this.#snapshot();
    this.#internals.setFormValue(this.value);
    const { validity } = this.#textarea;
    if (validity.valueMissing) {
      const anchor = this.#frame.hidden && !this.#edit.disabled ? this.#edit : this.#textarea;
      this.#internals.setValidity({ valueMissing: true }, this.t("valueMissing"), anchor);
    } else {
      this.#internals.setValidity({});
    }
    this.#syncPreview();
  }

  #syncEditable() {
    this.#textarea.disabled = this.#formDisabled || this.disabled;
    this.#textarea.readOnly = this.readOnly;
    this.#textarea.required = this.required;
    for (const button of this.#buttons) {
      button.disabled = this.#textarea.disabled;
      if (this.readOnly) button.setAttribute("aria-disabled", "true");
      else button.removeAttribute("aria-disabled");
    }
    if (!this.#canEdit) this.#closeDialog();
    this.#syncMobile();
  }

  #syncLabel() {
    const root = this.getRootNode() as Document | DocumentFragment;
    const resolve = (name: string) => (this.getAttribute(name) ?? "").split(/\s+/)
      .map((id) => root.getElementById?.(id)).filter((element) => element != null);
    const labelled = resolve("aria-labelledby");
    const label = this.getAttribute("aria-label");
    const labels = labelled.length ? labelled : label ? [] : [...this.#internals.labels].filter((node): node is HTMLLabelElement => node instanceof HTMLLabelElement);
    if ("ariaLabelledByElements" in this.#textarea) {
      this.#textarea.ariaLabelledByElements = labels.length ? labels : null;
      this.#textarea.ariaDescribedByElements = resolve("aria-describedby");
    }
    const accessibleName = labelled.length || !label
      ? labels.map((element) => element.textContent?.trim()).join(" ") || this.t("markdown")
      : label;
    this.#textarea.setAttribute("aria-label", accessibleName);
    this.#fullscreen.querySelector("h1")!.textContent = accessibleName;
    this.#edit.setAttribute("aria-label", this.t("editNamed", { edit: this.t("edit"), name: accessibleName }));
  }

  #syncFileName() {
    this.#fileName.textContent = this.#file.files?.[0]?.name || this.t("noFileChosen");
  }

  #setImageStatus(key?: ImageStatus) {
    this.#statusKey = key;
    this.#status.textContent = key ? this.t(key, { name: this.#file.files?.[0]?.name ?? "" }) : "";
  }

  #syncTranslations(rebuildToolbar: boolean) {
    this.#toolbar.setAttribute("aria-label", this.t("formatting"));
    this.#edit.textContent = this.t("edit");
    this.#fullscreen.querySelector("button")!.textContent = this.t("done");
    this.#syncFileName();
    this.#setImageStatus(this.#statusKey);
    if (this.#url.validity.customError) this.#url.setCustomValidity(this.t(this.#pending?.name === "image" ? "invalidImageUrl" : "invalidLinkUrl"));
    if (this.#file.validity.customError) this.#file.setCustomValidity(this.t("invalidImageFile"));
    this.#dialog.querySelector(".file-button")!.textContent = this.t("chooseFile");
    this.#dialog.querySelector("[data-field-label]")!.textContent = this.t("chooseImageFile");
    this.#dialog.querySelector(".source-divider")!.textContent = this.t("orPasteUrl");
    this.#dialog.querySelector('[value="cancel"]')!.textContent = this.t("cancel");
    this.#dialog.querySelector('[value="insert"]')!.textContent = this.t("insert");
    this.#resolveResourceLabels();
    this.#syncLabel();
    if (this.isConnected) {
      if (rebuildToolbar) this.#renderToolbar();
      else {
        for (const [index, group] of Array.from(this.#toolbar.children).entries()) {
          group.setAttribute("aria-label", this.t("formattingGroup", { number: index + 1 }));
        }
        for (const button of this.#buttons) this.#labelButton(button, button.dataset.command!);
        this.#syncForm();
      }
    }
  }

  #watchMobile() {
    this.#mobileQuery?.removeEventListener("change", this.#syncMobile);
    const view = this.ownerDocument.defaultView;
    // A touch device can report a fine primary pointer when a mouse is attached.
    const query = view?.navigator.maxTouchPoints ? mobileWidth : `${mobileWidth} and (pointer: coarse)`;
    this.#mobileQuery = this.mobileFullscreen ? view?.matchMedia(query) : undefined;
    this.#mobileQuery?.addEventListener("change", this.#syncMobile);
    this.#syncMobile();
  }

  #syncMobile = () => {
    const mobile = this.#mobileQuery?.matches ?? false;
    const wasOpen = this.#fullscreen.open;
    this.#preview.hidden = !mobile;
    this.#edit.disabled = !this.#canEdit;
    if (wasOpen && (!mobile || !this.#canEdit)) this.#closeFullscreen();
    this.#frame.hidden = mobile && !this.#fullscreen.open;
    this.#syncForm();
    if (wasOpen && !mobile && this.#canEdit) this.#textarea.focus({ preventScroll: true });
  };

  #syncPreview() {
    if (this.#preview.hidden || this.#fullscreen.open) return;
    const text = this.value || this.placeholder || this.t("noTextYet");
    if (this.#previewText.textContent !== text) this.#previewText.textContent = text;
  }

  #openFullscreen(options?: FocusOptions) {
    if (!this.#mobileQuery?.matches || !this.#canEdit || this.#fullscreen.open || !this.#frame.hidden) return;
    const { selectionStart, selectionEnd, selectionDirection } = this.#snapshot();
    this.#movingFullscreen = true;
    this.#frame.hidden = false;
    // Move the existing controls before opening the dialog. Toolbar order then
    // follows the visual order inside the dialog.
    this.#frame.append(this.#toolbar);
    this.#fullscreen.append(this.#frame);
    this.#textarea.autofocus = true;
    this.#fullscreen.showModal();
    this.#textarea.autofocus = false;
    if (!this.#fullscreen.open || !this.isConnected) {
      this.#movingFullscreen = false;
      return;
    }
    this.#viewport = this.ownerDocument.defaultView?.visualViewport ?? undefined;
    this.#viewport?.addEventListener("resize", this.#positionFullscreen);
    this.#viewport?.addEventListener("scroll", this.#positionFullscreen);
    this.#positionFullscreen();
    this.#textarea.focus(options);
    this.setSelectionRange(selectionStart, selectionEnd, selectionDirection);
    this.#movingFullscreen = false;
    this.#syncForm();
  }

  #positionFullscreen = () => {
    const viewport = this.#viewport;
    if (!viewport) return;
    Object.assign(this.#fullscreen.style, {
      left: `${viewport.offsetLeft}px`,
      top: `${viewport.offsetTop}px`,
      width: `${viewport.width}px`,
      height: `${viewport.height}px`,
    });
  };

  #positionDialog = () => {
    if (!this.#dialog.open) return;
    const win = this.ownerDocument.defaultView;
    if (!win) return;
    if (!win.matchMedia("(width < 640px), (pointer: coarse) and (height < 500px)").matches) {
      for (const property of ["left", "top", "max-width", "max-height", "transform"]) {
        this.#dialog.style.removeProperty(property);
      }
      return;
    }
    const viewport = this.#dialogViewport;
    const x = viewport?.offsetLeft ?? 0;
    const y = viewport?.offsetTop ?? 0;
    const width = viewport?.width ?? win.innerWidth;
    const height = viewport?.height ?? win.innerHeight;
    const frame: Element = this.#fullscreen.open ? this.#fullscreen : this;
    const rect = frame.getBoundingClientRect();
    let left = Math.max(x, rect.left);
    let right = Math.min(x + width, rect.right);
    let top = Math.max(y, rect.top);
    let bottom = Math.min(y + height, rect.bottom);

    if (!frame.matches(":modal")) {
      for (let parent: Element | null = frame.parentElement; parent;) {
        const style = win.getComputedStyle(parent);
        if (style.overflowX !== "visible" || style.overflowY !== "visible") {
          const bounds = parent.getBoundingClientRect();
          if (style.overflowX !== "visible") {
            left = Math.max(left, bounds.left + parent.clientLeft);
            right = Math.min(right, bounds.left + parent.clientLeft + parent.clientWidth);
          }
          if (style.overflowY !== "visible") {
            top = Math.max(top, bounds.top + parent.clientTop);
            bottom = Math.min(bottom, bounds.top + parent.clientTop + parent.clientHeight);
          }
        }
        if (parent.matches(":modal, :popover-open")) break;
        const ancestor = parent.parentElement;
        const root = parent.getRootNode();
        parent = ancestor ?? (root instanceof ShadowRoot ? root.host : null);
      }
    }

    const gutter = 8;
    const availableWidth = right > left ? right - left : width;
    this.#dialog.style.maxWidth = `${Math.max(0, availableWidth - 2 * gutter)}px`;
    this.#dialog.style.maxHeight = `${Math.max(0, height - 2 * gutter)}px`;
    const centerX = right > left ? (left + right) / 2 : x + width / 2;
    const centerY = bottom > top ? (top + bottom) / 2 : y + height / 2;
    const { offsetWidth, offsetHeight } = this.#dialog;
    Object.assign(this.#dialog.style, {
      left: `${Math.max(x + gutter, Math.min(centerX - offsetWidth / 2, x + width - offsetWidth - gutter))}px`,
      top: `${Math.max(y + gutter, Math.min(centerY - offsetHeight / 2, y + height - offsetHeight - gutter))}px`,
      transform: "none",
    });
  };

  #closeFullscreen() {
    if (this.#fullscreen.open) {
      this.#closeDialog();
      this.#fullscreen.close();
    }
    this.#restoreFullscreen();
  }

  #restoreFullscreen() {
    if (this.#fullscreen.open || this.#frame.parentElement !== this.#fullscreen) return;
    this.#movingFullscreen = true;
    const { selectionStart, selectionEnd, selectionDirection } = this.#snapshot();
    this.#frame.hidden = this.#mobileQuery?.matches ?? false;
    this.#frame.prepend(this.#toolbar);
    this.#preview.after(this.#frame);
    this.setSelectionRange(selectionStart, selectionEnd, selectionDirection);
    this.#viewport?.removeEventListener("resize", this.#positionFullscreen);
    this.#viewport?.removeEventListener("scroll", this.#positionFullscreen);
    this.#viewport = undefined;
    this.#fullscreen.removeAttribute("style");
    this.#movingFullscreen = false;
    this.#syncForm();
    if (this.isConnected) this.#commitChange();
  }

  #commitChange() {
    if (this.value === this.#committed) return;
    this.#committed = this.value;
    this.dispatchEvent(new Event("change", { bubbles: true, composed: true }));
  }

  #labelButton(button: HTMLButtonElement, name: string) {
    const label = this.t(name);
    button.title = label;
    button.setAttribute("aria-label", label);
    if (!isCommand(name)) button.textContent = label;
    else if (commands[name].level) button.firstElementChild!.textContent = this.t("headingMark", { level: commands[name].level });
  }

  #renderToolbar() {
    const layout = this.toolbar;
    this.#toolbar.replaceChildren();
    this.#toolbar.hidden = !layout.length;
    this.#buttons = [];
    let group: HTMLDivElement | undefined;
    for (const name of layout) {
      if (name === "|" || !group) {
        group = this.ownerDocument.createElement("div");
        group.className = "group";
        group.setAttribute("role", "group");
        group.setAttribute("aria-label", this.t("formattingGroup", { number: this.#toolbar.children.length + 1 }));
        if (name === "|") {
          const separator = this.ownerDocument.createElement("span");
          separator.className = "separator";
          separator.setAttribute("role", "separator");
          separator.setAttribute("aria-orientation", "vertical");
          group.append(separator);
        }
        this.#toolbar.append(group);
        if (name === "|") continue;
      }

      const command = isCommand(name) ? commands[name] : this.#pluginCommand(name);
      if (!command) continue;
      const button = this.ownerDocument.createElement("button");
      button.type = "button";
      button.dataset.command = name;
      if ("dialog" in command && command.dialog) button.setAttribute("aria-haspopup", "dialog");
      if (isCommand(name) && (commands[name].format || commands[name].level || commands[name].active)) button.setAttribute("aria-pressed", "false");
      if (!nativeFocusgroup) button.tabIndex = this.#buttons.length ? -1 : 0;
      if (isCommand(name)) button.innerHTML = icon(name);
      this.#labelButton(button, name);
      group.append(button);
      this.#buttons.push(button);
    }
    this.#syncEditable();
    this.#syncPressed();
  }

  #syncPressed() {
    if (!this.#buttons.length) return;
    const active = activeCommands(this.#textarea);
    for (const button of this.#buttons) {
      const name = button.dataset.command;
      if (button.hasAttribute("aria-pressed") && isCommand(name)) {
        button.setAttribute("aria-pressed", String(active[name]));
      }
    }
  }

  #moveToolbarFocus(event: KeyboardEvent) {
    const { key, target } = event;
    const index = this.#buttons.indexOf(target as HTMLButtonElement);
    if (index < 0 || !["Home", "End", "ArrowLeft", "ArrowRight"].includes(key)) return;
    const last = this.#buttons.length - 1;
    const rtl = getComputedStyle(this.#toolbar).direction === "rtl";
    const step = (key === "ArrowRight") !== rtl ? 1 : -1;
    const next = key === "Home" ? 0 : key === "End" ? last : (index + step + last + 1) % (last + 1);
    event.preventDefault();
    this.#buttons[next].focus();
  }

  #shortcut(event: KeyboardEvent) {
    if (event.defaultPrevented) return;
    if (event.key === "Enter" && !event.shiftKey && !event.altKey && !event.ctrlKey && !event.metaKey
      && !event.isComposing && event.keyCode !== 229 && this.#canEdit && !this.#dialog.open) {
      const edit = smartEnter(this.#snapshot());
      if (edit) {
        event.preventDefault();
        this.#replace(edit.text, edit);
        return;
      }
    }
    if (event.defaultPrevented || !this.#canEdit || this.#dialog.open || event.isComposing
      || this.#composition?.active || !(event.metaKey || event.ctrlKey) || event.altKey) return;
    const key = event.key.toLowerCase();
    let name: TintCommand | undefined;
    if (key === "z") name = event.shiftKey ? "redo" : "undo";
    else if (key === "y" && event.ctrlKey && !event.metaKey && !event.shiftKey) name = "redo";
    else if (!event.shiftKey) name = shortcuts[key];
    if (!name) return;
    event.preventDefault();
    this.exec(name);
  }

  #paste(event: ClipboardEvent) {
    if (event.defaultPrevented || !this.#canEdit || this.#dialog.open) return;
    const data = event.clipboardData;
    if (!data) return;
    const file = [...data.files].find((item) => item.type.startsWith("image/"));
    if (file) {
      event.preventDefault();
      void this.#uploadImage(file);
      return;
    }
    const text = data.getData("text/plain").trim();
    const snapshot = this.#snapshot();
    if (snapshot.selectionStart === snapshot.selectionEnd || /\s/.test(text) || !/^(?:https?:\/\/|mailto:)/i.test(text)) return;
    const url = destination(text, false);
    if (!url) return;
    event.preventDefault();
    const edit = pasteLink(snapshot, url);
    this.#replace(edit.text, edit);
  }

  #drop(event: DragEvent) {
    if (this.#internalDrag || event.defaultPrevented || !this.#canEdit || this.#dialog.open) return;
    const data = event.dataTransfer;
    if (!data) return;
    const file = [...data.files].find((item) => item.type.startsWith("image/"));
    const uri = data.getData("text/uri-list").split(/\r?\n/)
      .map((line) => line.trim()).find((line) => line && !line.startsWith("#"));
    const html = data.getData("text/html");
    const template = this.ownerDocument.createElement("template");
    template.innerHTML = html;
    const image = template.content.querySelector("img");
    const anchor = template.content.querySelector("a");
    const imageSource = image?.getAttribute("src")?.trim();
    // Browsers can supply both a hosted image and a local copy of its pixels.
    if (file && !(imageSource && /^https?:\/\//i.test(imageSource) && destination(imageSource, true))) {
      event.preventDefault();
      this.#setDropCaret(event);
      void this.#uploadImage(file);
      return;
    }
    const imageAlt = image?.getAttribute("alt")?.trim() ?? "";
    const anchorSource = anchor?.getAttribute("href")?.trim();
    const anchorText = anchor?.textContent?.trim() ?? "";
    const plain = data.getData("text/plain").trim();
    const candidate = imageSource || uri || anchorSource || plain;
    if (!candidate || !/^(?:https?:\/\/|mailto:)/i.test(candidate)) return;
    const isImage = Boolean(imageSource)
      || /\.(?:avif|gif|jpe?g|png|svg|webp)(?:[?#]|$)/i.test(candidate);
    if (isImage && !/^https?:\/\//i.test(candidate)) return;
    const url = destination(candidate, isImage);
    if (!url) return;
    event.preventDefault();
    this.#setDropCaret(event);
    const label = isImage ? imageAlt
      : anchorText ? anchorText : plain && plain !== candidate ? plain : candidate;
    this.#replace(resourceMarkup(url, label, isImage));
  }

  #setDropCaret(event: DragEvent) {
    const doc = this.ownerDocument as Document & {
      caretPositionFromPoint?: (x: number, y: number, options?: { shadowRoots?: ShadowRoot[] }) => { offsetNode: Node; offset: number } | null;
      caretRangeFromPoint?: (x: number, y: number) => Range | null;
    };
    const caret = doc.caretPositionFromPoint?.(event.clientX, event.clientY, { shadowRoots: [this.#root] })
      ?? (() => {
        const range = doc.caretRangeFromPoint?.(event.clientX, event.clientY);
        return range ? { offsetNode: range.startContainer, offset: range.startOffset } : null;
      })();
    if (caret?.offsetNode === this.#textarea) {
      const point = Math.max(0, Math.min(this.value.length, caret.offset));
      this.setSelectionRange(point, point);
    } else {
      // Textarea caret APIs commonly retarget to the host. Preserve the
      // current selection rather than replacing it with a drop-derived range.
      this.setSelectionRange(this.selectionStart, this.selectionStart);
    }
  }

  async #uploadImage(file: File, pending?: PendingResource) {
    if (!this.#canEdit) return;
    const snapshot = this.#snapshot();
    const range: ReplacementRange = pending ?? {
      start: snapshot.selectionStart,
      end: snapshot.selectionEnd,
      direction: snapshot.selectionDirection,
    };
    const sequence = ++this.#uploadSequence;
    const current = () => sequence === this.#uploadSequence && this.#canEdit
      && this.#dialog.open === Boolean(pending) && this.#pending === pending
      && this.value === snapshot.value;
    const alt = pending ? this.#label.value : file.name;
    try {
      if (!/^image\/[\w.+-]+$/i.test(file.type)) throw new TypeError(this.t("invalidImageFile"));
      const upload = this.imageUpload;
      const url = upload ? await upload(file) : await inlineImage(file);
      const safeUrl = typeof url === "string" || url instanceof URL
        ? (upload ? destination(url, true) : String(url)) : null;
      if (!current() || (!pending && (this.selectionStart !== snapshot.selectionStart
        || this.selectionEnd !== snapshot.selectionEnd))) return;
      if (!safeUrl) throw new TypeError(this.t("invalidUploadUrl"));
      if (pending) this.#closeDialog();
      this.#replace(resourceMarkup(safeUrl, alt, true), range, Boolean(pending));
    } catch (error) {
      if (current()) {
        if (pending) this.#setImageStatus("uploadFailed");
        this.dispatchEvent(new CustomEvent("imageuploaderror", { detail: error, bubbles: true, composed: true }));
      }
    } finally {
      if (pending && this.#pending === pending) this.#setUploading(false);
    }
  }

  #setUploading(busy: boolean) {
    this.#file.disabled = this.#url.disabled = this.#label.disabled = busy;
    this.#dialog.querySelector<HTMLButtonElement>('[value="insert"]')!.disabled = busy;
  }

  #openResource(name: ResourceCommand) {
    const image = name === "image";
    this.#uploadSequence++;
    this.#setUploading(false);
    this.#setImageStatus();
    this.#file.value = "";
    this.#fileName.textContent = this.t("noFileChosen");
    this.#file.setCustomValidity("");
    this.#url.required = true;
    this.#file.autofocus = image;
    this.#url.autofocus = !image;
    this.#dialog.querySelector<HTMLElement>(".image-source")!.hidden = !image;
    this.#pending = {
      name, start: this.selectionStart, end: this.selectionEnd, direction: this.selectionDirection,
    };
    this.#resolveResourceLabels();
    this.#dialog.returnValue = "";
    this.#url.value = "";
    this.#url.setCustomValidity("");
    this.#label.value = this.getSelectedText().replace(/\n/g, " ");
    this.#dialog.showModal();
    this.#dialogViewport = this.ownerDocument.defaultView?.visualViewport ?? undefined;
    this.#dialogViewport?.addEventListener("resize", this.#positionDialog);
    this.#dialogViewport?.addEventListener("scroll", this.#positionDialog);
    this.ownerDocument.defaultView?.addEventListener("resize", this.#positionDialog);
    this.ownerDocument.defaultView?.addEventListener("scroll", this.#positionDialog, true);
    this.#positionDialog();
    this.ownerDocument.defaultView?.requestAnimationFrame(this.#positionDialog);
    return true;
  }

  #submitResource(event: SubmitEvent) {
    event.preventDefault();
    const pending = this.#pending;
    if (!pending || !this.#canEdit) return;
    const url = this.#url.value.trim();
    const image = pending.name === "image";
    const file = image && this.#file.files?.[0];
    if (file) {
      if (this.#file.disabled) return;
      if (!/^image\/[\w.+-]+$/i.test(file.type)) {
        this.#file.setCustomValidity(this.t("invalidImageFile"));
        this.#file.reportValidity();
        return;
      }
      this.#setUploading(true);
      this.#setImageStatus(this.imageUpload ? "uploading" : "readingImage");
      void this.#uploadImage(file, pending);
      return;
    }
    const safeDestination = destination(url, image);
    if (!safeDestination) {
      this.#url.setCustomValidity(this.t(image ? "invalidImageUrl" : "invalidLinkUrl"));
      this.#url.reportValidity();
      return;
    }
    const markup = resourceMarkup(safeDestination, this.#label.value || (image ? "" : url), image);
    this.#closeDialog();
    this.#replace(markup, pending);
  }

  #closeDialog() {
    this.#pending = undefined;
    if (this.#dialog.open) this.#dialog.close();
  }

  #insertResource(name: ResourceCommand, url: string | URL, label: string) {
    const image = name === "image";
    const safeDestination = url == null ? null : destination(url, image);
    if (!safeDestination) return false;
    return this.#replace(resourceMarkup(safeDestination, label || (image ? "" : String(url).trim()), image));
  }

  #replace(text: string, {
    start = this.selectionStart,
    end = this.selectionEnd,
    direction = this.selectionDirection,
    selectStart,
    selectEnd,
    selectDirection = direction,
  }: ReplacementRange = {}, focus = true) {
    const before = this.#snapshot();
    text = text.replace(/\r\n?/g, "\n");
    if (focus) this.focus({ preventScroll: true });
    if (text !== before.value.slice(start, end)) this.#textarea.setRangeText(text, start, end, "end");
    this.#textarea.setSelectionRange(selectStart ?? start + text.length, selectEnd ?? start + text.length, selectDirection);
    const after = this.#snapshot();
    this.#pendingInput = this.#composition = undefined;
    if (before.value === after.value) {
      this.#selectionChanged();
      return false;
    }
    this.#history.record(before, after);
    this.#notifyEdit("insertReplacementText", text);
    return true;
  }

  #snapshot(): EditorSnapshot {
    const { value, selectionStart, selectionEnd, selectionDirection } = this.#textarea;
    return { value, selectionStart, selectionEnd, selectionDirection };
  }

  #selectionChanged() {
    if (this.value === this.#observed.value) this.#observed = this.#snapshot();
    this.#syncPressed();
  }

  #clearHistory() {
    this.#history.clear();
    this.#pendingInput = this.#composition = undefined;
  }

  #beforeInput(event: InputEvent) {
    if (!event.defaultPrevented && this.#canEdit && !this.#dialog.open
      && event.inputType === "insertParagraph"
      && event.cancelable && !event.isComposing && !this.#composition?.active) {
      const edit = smartEnter(this.#snapshot());
      if (edit) {
        event.preventDefault();
        this.#replace(edit.text, edit);
        return;
      }
    }
    const command = historyCommands.get(event.inputType);
    if (command && event.cancelable && !event.defaultPrevented) {
      event.preventDefault();
      this.#pendingInput = undefined;
      this.exec(command);
      return;
    }
    this.#pendingInput = this.#snapshot();
  }

  #onInput(event: InputEvent) {
    const before = this.#pendingInput ?? this.#observed;
    this.#pendingInput = undefined;
    const { inputType, isComposing, timeStamp, composed } = event;
    const historyCommand = historyCommands.get(inputType);
    if (historyCommand) {
      // Some browser-driven history actions can't be canceled in beforeinput.
      event.stopPropagation();
      this.#writeSnapshot(before);
      this.exec(historyCommand);
      return;
    }

    const after = this.#snapshot();
    const composition = this.#composition;
    const composing = composition && (composition.active || isComposing || /Composition/.test(inputType));
    let group;
    if (composing) {
      group = composition;
    } else {
      this.#composition = undefined;
      if (before.selectionStart === before.selectionEnd && groupedInputs.has(inputType)) group = inputType;
    }
    this.#history.record(before, after, group, timeStamp);
    this.#dirty = true;
    this.#syncForm();
    this.#syncPressed();
    if (!composed && before.value !== after.value) this.#emitInput(inputType || "insertReplacementText", event.data);
  }

  #writeSnapshot({ value, selectionStart, selectionEnd, selectionDirection }: EditorSnapshot) {
    this.#textarea.value = value;
    this.#textarea.setSelectionRange(selectionStart, selectionEnd, selectionDirection);
  }

  #restoreHistory(name: HistoryCommand) {
    const state = this.#history[name]();
    if (!state) return false;
    this.#pendingInput = this.#composition = undefined;
    this.focus({ preventScroll: true });
    this.#writeSnapshot(state);
    this.#notifyEdit(name === "undo" ? "historyUndo" : "historyRedo");
    return true;
  }

  #notifyEdit(inputType: string, data?: string) {
    this.#dirty = true;
    this.#syncForm();
    this.#syncPressed();
    this.#emitInput(inputType, data);
  }

  #emitInput(inputType: string, data: string | null = null) {
    this.dispatchEvent(new InputEvent("input", { bubbles: true, composed: true, inputType, data }));
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "tint-editor": TintEditor;
  }
}

if (!customElements.get("tint-editor")) customElements.define("tint-editor", TintEditor);
